import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { 
  File, 
  Folder, 
  Upload, 
  Download, 
  Trash2, 
  Edit, 
  Plus, 
  Search,
  ChevronRight,
  ChevronDown,
  Home,
  RefreshCw,
  FileText,
  FileCode,
  FileJson,
  FileImage,
  FileArchive,
  FileLock,
  Copy,
  Scissors,
  Clipboard
} from "lucide-react";
import type { FileInfo } from "@shared/schema";

interface FileManagerProps {
  serverId: string;
  onFileEdit?: (path: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function getFileIcon(file: FileInfo) {
  if (file.isDirectory) return Folder;
  
  const extension = file.name.split('.').pop()?.toLowerCase();
  switch (extension) {
    case 'txt':
    case 'md':
    case 'log':
      return FileText;
    case 'js':
    case 'ts':
    case 'jsx':
    case 'tsx':
    case 'py':
    case 'java':
    case 'c':
    case 'cpp':
    case 'go':
    case 'rs':
      return FileCode;
    case 'json':
    case 'yaml':
    case 'yml':
    case 'xml':
      return FileJson;
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'gif':
    case 'svg':
    case 'webp':
      return FileImage;
    case 'zip':
    case 'tar':
    case 'gz':
    case 'rar':
    case '7z':
      return FileArchive;
    default:
      return File;
  }
}

export default function FileManager({ serverId, onFileEdit }: FileManagerProps) {
  const [currentPath, setCurrentPath] = useState("/");
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "size" | "date">("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(["/"]))
  const [renameDialog, setRenameDialog] = useState<{ open: boolean; file?: FileInfo }>({ open: false });
  const [newName, setNewName] = useState("");
  const [newFolderDialog, setNewFolderDialog] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFileDialog, setNewFileDialog] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Fetch files for current path
  const { data: files = [], isLoading, refetch } = useQuery<FileInfo[]>({
    queryKey: ["/api/servers", serverId, "files", currentPath],
    queryFn: async () => {
      const response = await fetch(`/api/servers/${serverId}/files?path=${encodeURIComponent(currentPath)}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to fetch files");
      }
      return response.json();
    },
    enabled: !!serverId,
  });

  // Sort and filter files
  const sortedFiles = [...files]
    .filter(file => {
      if (!searchQuery) return true;
      return file.name.toLowerCase().includes(searchQuery.toLowerCase());
    })
    .sort((a, b) => {
      // Directories first
      if (a.isDirectory && !b.isDirectory) return -1;
      if (!a.isDirectory && b.isDirectory) return 1;
      
      let comparison = 0;
      switch (sortBy) {
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "size":
          comparison = a.size - b.size;
          break;
        case "date":
          comparison = new Date(a.modifiedAt).getTime() - new Date(b.modifiedAt).getTime();
          break;
      }
      
      return sortOrder === "asc" ? comparison : -comparison;
    });

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (files: FileList) => {
      const formData = new FormData();
      formData.append("file", files[0]);
      formData.append("path", currentPath);
      
      const response = await fetch(`/api/servers/${serverId}/files/upload`, {
        method: "POST",
        body: formData,
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to upload file");
      }
      
      return response.json();
    },
    onSuccess: () => {
      // Invalidate the query cache to refresh the file list
      queryClient.invalidateQueries({
        queryKey: ["/api/servers", serverId, "files", currentPath]
      });
      toast({ title: "File uploaded successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (filePath: string) => {
      return apiRequest("DELETE", `/api/servers/${serverId}/files?path=${encodeURIComponent(filePath)}`);
    },
    onSuccess: () => {
      // Invalidate the query cache to refresh the file list
      queryClient.invalidateQueries({
        queryKey: ["/api/servers", serverId, "files", currentPath]
      });
      toast({ title: "File deleted successfully" });
      setSelectedFiles(new Set());
    },
    onError: (error: Error) => {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    },
  });

  // Rename mutation
  const renameMutation = useMutation({
    mutationFn: async ({ oldPath, newPath }: { oldPath: string; newPath: string }) => {
      return apiRequest("PATCH", `/api/servers/${serverId}/files/rename`, { oldPath, newPath });
    },
    onSuccess: () => {
      // Invalidate the query cache to refresh the file list
      queryClient.invalidateQueries({
        queryKey: ["/api/servers", serverId, "files", currentPath]
      });
      toast({ title: "File renamed successfully" });
      setRenameDialog({ open: false });
      setNewName("");
    },
    onError: (error: Error) => {
      toast({ title: "Rename failed", description: error.message, variant: "destructive" });
    },
  });

  // Create directory mutation
  const createDirMutation = useMutation({
    mutationFn: async (name: string) => {
      const fullPath = currentPath === "/" ? `/${name}` : `${currentPath}/${name}`;
      return apiRequest("POST", `/api/servers/${serverId}/files/directory`, { path: fullPath });
    },
    onSuccess: () => {
      // Invalidate the query cache to refresh the file list
      queryClient.invalidateQueries({
        queryKey: ["/api/servers", serverId, "files", currentPath]
      });
      toast({ title: "Folder created successfully" });
      setNewFolderDialog(false);
      setNewFolderName("");
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create folder", description: error.message, variant: "destructive" });
    },
  });

  // Create file mutation
  const createFileMutation = useMutation({
    mutationFn: async (name: string) => {
      const fullPath = currentPath === "/" ? `/${name}` : `${currentPath}/${name}`;
      return apiRequest("POST", `/api/servers/${serverId}/files/file`, { path: fullPath });
    },
    onSuccess: () => {
      // Invalidate the query cache to refresh the file list
      queryClient.invalidateQueries({
        queryKey: ["/api/servers", serverId, "files", currentPath]
      });
      toast({ title: "File created successfully" });
      setNewFileDialog(false);
      setNewFileName("");
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create file", description: error.message, variant: "destructive" });
    },
  });

  // Handle file download
  const handleDownload = async (file: FileInfo) => {
    if (file.isDirectory) {
      toast({ title: "Cannot download directories", variant: "destructive" });
      return;
    }

    const downloadUrl = `/api/servers/${serverId}/files/download?path=${encodeURIComponent(file.path)}`;
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Handle file selection
  const handleSelect = (file: FileInfo, event: React.MouseEvent) => {
    if (event.ctrlKey || event.metaKey) {
      const newSelection = new Set(selectedFiles);
      if (newSelection.has(file.path)) {
        newSelection.delete(file.path);
      } else {
        newSelection.add(file.path);
      }
      setSelectedFiles(newSelection);
    } else if (event.shiftKey && selectedFiles.size > 0) {
      // Implement range selection
      const lastSelected = Array.from(selectedFiles).pop();
      const lastIndex = sortedFiles.findIndex(f => f.path === lastSelected);
      const currentIndex = sortedFiles.findIndex(f => f.path === file.path);
      const start = Math.min(lastIndex, currentIndex);
      const end = Math.max(lastIndex, currentIndex);
      const newSelection = new Set<string>();
      for (let i = start; i <= end; i++) {
        newSelection.add(sortedFiles[i].path);
      }
      setSelectedFiles(newSelection);
    } else {
      setSelectedFiles(new Set([file.path]));
    }
  };

  // Handle double click
  const handleDoubleClick = (file: FileInfo) => {
    if (file.isDirectory) {
      setCurrentPath(file.path);
      setSelectedFiles(new Set());
    } else if (onFileEdit) {
      onFileEdit(file.path);
    }
  };

  // Handle drag and drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      uploadMutation.mutate(files);
    }
  };

  // Generate breadcrumb path
  const pathSegments = currentPath.split('/').filter(Boolean);
  const breadcrumbs = [{ name: 'Home', path: '/' }];
  let accPath = '';
  for (const segment of pathSegments) {
    accPath += '/' + segment;
    breadcrumbs.push({ name: segment, path: accPath });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-3 border-b">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            data-testid="button-upload-file"
          >
            <Upload className="w-4 h-4 mr-1" />
            Upload
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                uploadMutation.mutate(e.target.files);
              }
            }}
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => setNewFolderDialog(true)}
            data-testid="button-new-folder"
          >
            <Plus className="w-4 h-4 mr-1" />
            New Folder
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setNewFileDialog(true)}
            data-testid="button-new-file"
          >
            <File className="w-4 h-4 mr-1" />
            New File
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetch()}
            data-testid="button-refresh-files"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
        
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 w-64"
              data-testid="input-search-files"
            />
          </div>
        </div>
      </div>

      {/* Breadcrumb navigation */}
      <div className="flex items-center px-3 py-2 border-b text-sm">
        {breadcrumbs.map((crumb, index) => (
          <div key={crumb.path} className="flex items-center">
            {index > 0 && <ChevronRight className="w-4 h-4 mx-1 text-muted-foreground" />}
            <button
              className="hover:text-primary transition-colors"
              onClick={() => {
                setCurrentPath(crumb.path);
                setSelectedFiles(new Set());
              }}
              data-testid={`button-breadcrumb-${index}`}
            >
              {crumb.name}
            </button>
          </div>
        ))}
      </div>

      {/* File list */}
      <ScrollArea 
        className={`flex-1 p-3 ${isDragging ? 'bg-accent/50' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Loading files...</div>
        ) : sortedFiles.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {searchQuery ? "No files match your search" : "This folder is empty"}
          </div>
        ) : (
          <div className="grid gap-1">
            {sortedFiles.map(file => {
              const Icon = getFileIcon(file);
              const isSelected = selectedFiles.has(file.path);
              
              return (
                <ContextMenu key={file.path}>
                  <ContextMenuTrigger>
                    <div
                      className={`flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors ${
                        isSelected ? 'bg-accent' : 'hover:bg-accent/50'
                      }`}
                      onClick={(e) => handleSelect(file, e)}
                      onDoubleClick={() => handleDoubleClick(file)}
                      data-testid={`file-item-${file.name}`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span className="flex-1 truncate">{file.name}</span>
                      {!file.isDirectory && (
                        <span className="text-sm text-muted-foreground">
                          {formatFileSize(file.size)}
                        </span>
                      )}
                      <span className="text-sm text-muted-foreground">
                        {new Date(file.modifiedAt).toLocaleDateString()}
                      </span>
                      <span className="text-xs text-muted-foreground font-mono">
                        {file.permissions}
                      </span>
                    </div>
                  </ContextMenuTrigger>
                  <ContextMenuContent>
                    {file.isDirectory ? (
                      <ContextMenuItem onClick={() => handleDoubleClick(file)}>
                        Open
                      </ContextMenuItem>
                    ) : (
                      <>
                        {onFileEdit && (
                          <ContextMenuItem onClick={() => onFileEdit(file.path)}>
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                          </ContextMenuItem>
                        )}
                        <ContextMenuItem onClick={() => handleDownload(file)}>
                          <Download className="w-4 h-4 mr-2" />
                          Download
                        </ContextMenuItem>
                      </>
                    )}
                    <ContextMenuSeparator />
                    <ContextMenuItem onClick={() => {
                      setRenameDialog({ open: true, file });
                      setNewName(file.name);
                    }}>
                      <Edit className="w-4 h-4 mr-2" />
                      Rename
                    </ContextMenuItem>
                    <ContextMenuItem 
                      onClick={() => deleteMutation.mutate(file.path)}
                      className="text-destructive"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              );
            })}
          </div>
        )}

        {isDragging && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-background/90 p-8 rounded-lg border-2 border-dashed">
              <Upload className="w-12 h-12 mx-auto mb-2 text-muted-foreground" />
              <p className="text-muted-foreground">Drop files here to upload</p>
            </div>
          </div>
        )}
      </ScrollArea>

      {/* Rename dialog */}
      <Dialog open={renameDialog.open} onOpenChange={(open) => setRenameDialog({ open })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename File</DialogTitle>
            <DialogDescription>
              Enter a new name for "{renameDialog.file?.name}"
            </DialogDescription>
          </DialogHeader>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New name"
            data-testid="input-rename-file"
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRenameDialog({ open: false });
                setNewName("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (renameDialog.file && newName) {
                  const dir = renameDialog.file.path.substring(0, renameDialog.file.path.lastIndexOf('/'));
                  const newPath = dir ? `${dir}/${newName}` : `/${newName}`;
                  renameMutation.mutate({
                    oldPath: renameDialog.file.path,
                    newPath,
                  });
                }
              }}
              disabled={!newName || renameMutation.isPending}
              data-testid="button-confirm-rename"
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New folder dialog */}
      <Dialog open={newFolderDialog} onOpenChange={setNewFolderDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Folder</DialogTitle>
            <DialogDescription>
              Enter a name for the new folder
            </DialogDescription>
          </DialogHeader>
          <Input
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Folder name"
            data-testid="input-folder-name"
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setNewFolderDialog(false);
                setNewFolderName("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => createDirMutation.mutate(newFolderName)}
              disabled={!newFolderName || createDirMutation.isPending}
              data-testid="button-create-folder"
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New file dialog */}
      <Dialog open={newFileDialog} onOpenChange={setNewFileDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New File</DialogTitle>
            <DialogDescription>
              Enter a name for the new file
            </DialogDescription>
          </DialogHeader>
          <Input
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            placeholder="File name (e.g., index.html, script.js)"
            data-testid="input-file-name"
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setNewFileDialog(false);
                setNewFileName("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => createFileMutation.mutate(newFileName)}
              disabled={!newFileName || createFileMutation.isPending}
              data-testid="button-create-file"
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}