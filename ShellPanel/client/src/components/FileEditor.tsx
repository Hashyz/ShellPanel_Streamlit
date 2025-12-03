import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import Editor from "@monaco-editor/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Save, X, FileCode, AlertCircle } from "lucide-react";

interface FileEditorProps {
  serverId: string;
  filePath: string;
  onClose: () => void;
}

function getLanguageFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  
  const languageMap: Record<string, string> = {
    'js': 'javascript',
    'jsx': 'javascript',
    'ts': 'typescript',
    'tsx': 'typescript',
    'py': 'python',
    'java': 'java',
    'c': 'c',
    'cpp': 'cpp',
    'cs': 'csharp',
    'go': 'go',
    'rs': 'rust',
    'php': 'php',
    'rb': 'ruby',
    'swift': 'swift',
    'kt': 'kotlin',
    'scala': 'scala',
    'r': 'r',
    'lua': 'lua',
    'perl': 'perl',
    'sh': 'shell',
    'bash': 'shell',
    'zsh': 'shell',
    'fish': 'shell',
    'ps1': 'powershell',
    'bat': 'batch',
    'cmd': 'batch',
    'html': 'html',
    'htm': 'html',
    'xml': 'xml',
    'css': 'css',
    'scss': 'scss',
    'sass': 'scss',
    'less': 'less',
    'json': 'json',
    'yaml': 'yaml',
    'yml': 'yaml',
    'toml': 'toml',
    'ini': 'ini',
    'conf': 'ini',
    'cfg': 'ini',
    'md': 'markdown',
    'markdown': 'markdown',
    'sql': 'sql',
    'dockerfile': 'dockerfile',
    'makefile': 'makefile',
    'cmake': 'cmake',
    'nginx': 'nginx',
    'apache': 'apache',
    'vim': 'vim',
    'tex': 'latex',
  };

  return languageMap[ext || ''] || 'plaintext';
}

export default function FileEditor({ serverId, filePath, onClose }: FileEditorProps) {
  const [content, setContent] = useState("");
  const [originalContent, setOriginalContent] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [unsavedChangesDialog, setUnsavedChangesDialog] = useState(false);
  const { toast } = useToast();

  const fileName = filePath.split('/').pop() || 'Untitled';
  const language = getLanguageFromPath(filePath);

  // Fetch file content
  const { data, isLoading, error } = useQuery<{ content: string; path: string }>({
    queryKey: ["/api/servers", serverId, "files/content", filePath],
    queryFn: async () => {
      const response = await fetch(`/api/servers/${serverId}/files/content?path=${encodeURIComponent(filePath)}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to fetch file content");
      }
      return response.json();
    },
    enabled: !!serverId && !!filePath,
  });

  useEffect(() => {
    if (data) {
      setContent(data.content);
      setOriginalContent(data.content);
      setIsDirty(false);
    }
  }, [data]);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (newContent: string) => {
      return apiRequest("PUT", `/api/servers/${serverId}/files/content`, {
        path: filePath,
        content: newContent,
      });
    },
    onSuccess: () => {
      toast({ title: "File saved successfully" });
      setOriginalContent(content);
      setIsDirty(false);
      queryClient.invalidateQueries({ 
        queryKey: ["/api/servers", serverId, "files/content", filePath] 
      });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Failed to save file", 
        description: error.message, 
        variant: "destructive" 
      });
    },
  });

  const handleEditorChange = (value: string | undefined) => {
    if (value !== undefined) {
      setContent(value);
      setIsDirty(value !== originalContent);
    }
  };

  const handleSave = () => {
    saveMutation.mutate(content);
  };

  const handleClose = () => {
    if (isDirty) {
      setUnsavedChangesDialog(true);
    } else {
      onClose();
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (isDirty) {
        handleSave();
      }
    }
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [content, isDirty]);

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-2">
            <FileCode className="w-4 h-4" />
            <span className="font-medium">{fileName}</span>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-muted-foreground">Loading file content...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-2">
            <FileCode className="w-4 h-4" />
            <span className="font-medium">{fileName}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-destructive" />
            <p className="text-destructive">Failed to load file</p>
            <p className="text-sm text-muted-foreground mt-2">
              {error instanceof Error ? error.message : 'Unknown error'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-3">
            <FileCode className="w-4 h-4" />
            <span className="font-medium">{fileName}</span>
            {isDirty && (
              <Badge variant="secondary" className="text-xs">
                Modified
              </Badge>
            )}
            <Badge variant="outline" className="text-xs">
              {language}
            </Badge>
          </div>
          
          <div className="flex items-center gap-2">
            <Button 
              size="sm" 
              onClick={handleSave}
              disabled={!isDirty || saveMutation.isPending}
              data-testid="button-save-file"
            >
              <Save className="w-4 h-4 mr-1" />
              Save
            </Button>
            <Button 
              size="sm" 
              variant="ghost" 
              onClick={handleClose}
              data-testid="button-close-editor"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Editor */}
        <div className="flex-1 overflow-hidden">
          <Editor
            height="100%"
            language={language}
            value={content}
            onChange={handleEditorChange}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 13,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              automaticLayout: true,
              tabSize: 2,
              insertSpaces: true,
              formatOnPaste: true,
              formatOnType: true,
              renderWhitespace: 'selection',
              rulers: [80, 120],
              bracketPairColorization: {
                enabled: true,
              },
            }}
          />
        </div>

        {/* Status bar */}
        <div className="flex items-center justify-between px-3 py-1 border-t text-xs text-muted-foreground">
          <div className="flex items-center gap-4">
            <span>{filePath}</span>
            <span>{content.split('\n').length} lines</span>
            <span>{content.length} characters</span>
          </div>
          <div className="flex items-center gap-2">
            {saveMutation.isPending && <span>Saving...</span>}
            {isDirty ? (
              <span className="text-warning">Unsaved changes</span>
            ) : (
              <span className="text-success">Saved</span>
            )}
          </div>
        </div>
      </div>

      {/* Unsaved changes dialog */}
      <Dialog open={unsavedChangesDialog} onOpenChange={setUnsavedChangesDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unsaved Changes</DialogTitle>
            <DialogDescription>
              You have unsaved changes. Do you want to save them before closing?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setUnsavedChangesDialog(false);
                onClose();
              }}
            >
              Discard Changes
            </Button>
            <Button
              onClick={() => {
                handleSave();
                setUnsavedChangesDialog(false);
                onClose();
              }}
              data-testid="button-save-and-close"
            >
              Save and Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}