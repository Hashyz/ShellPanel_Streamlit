import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { api } from "@/lib/api";
import type { CommandSnippet, InsertCommandSnippet, UpdateCommandSnippet } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  Code,
  Plus,
  Search,
  MoreVertical,
  Edit2,
  Trash2,
  Play,
  Star,
  Hash,
  Folder,
} from "lucide-react";

interface CommandSnippetsProps {
  serverId?: string;
  onInsertCommand: (command: string) => void;
}

export default function CommandSnippets({
  serverId,
  onInsertCommand,
}: CommandSnippetsProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState<CommandSnippet | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    command: "",
    category: "",
    tags: "",
    isGlobal: true,
  });
  const { toast } = useToast();

  const { data: snippets = [], isLoading } = useQuery({
    queryKey: ["/api/snippets", serverId],
    queryFn: () => api.snippets.list(serverId),
  });

  const createMutation = useMutation({
    mutationFn: api.snippets.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/snippets"] });
      setIsCreateDialogOpen(false);
      resetForm();
      toast({ title: "Snippet created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create snippet", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCommandSnippet }) =>
      api.snippets.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/snippets"] });
      setEditingSnippet(null);
      resetForm();
      toast({ title: "Snippet updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update snippet", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: api.snippets.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/snippets"] });
      toast({ title: "Snippet deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete snippet", variant: "destructive" });
    },
  });

  const useSnippetMutation = useMutation({
    mutationFn: api.snippets.use,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/snippets"] });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      command: "",
      category: "",
      tags: "",
      isGlobal: true,
    });
  };

  const handleSave = () => {
    const data = {
      ...formData,
      tags: formData.tags ? formData.tags.split(",").map((t) => t.trim()) : [],
      serverId: formData.isGlobal ? undefined : serverId,
    };

    if (editingSnippet) {
      updateMutation.mutate({ id: editingSnippet.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleUseSnippet = (snippet: CommandSnippet) => {
    onInsertCommand(snippet.command);
    useSnippetMutation.mutate(snippet.id);
  };

  const handleEdit = (snippet: CommandSnippet) => {
    setFormData({
      name: snippet.name,
      description: snippet.description || "",
      command: snippet.command,
      category: snippet.category || "",
      tags: snippet.tags?.join(", ") || "",
      isGlobal: snippet.isGlobal,
    });
    setEditingSnippet(snippet);
  };

  // Filter snippets based on search and category
  const filteredSnippets = snippets.filter((snippet: CommandSnippet) => {
    const matchesSearch =
      searchQuery === "" ||
      snippet.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      snippet.command.toLowerCase().includes(searchQuery.toLowerCase()) ||
      snippet.description?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      !selectedCategory || snippet.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Get unique categories
  const categories = Array.from(
    new Set(snippets.map((s: CommandSnippet) => s.category).filter(Boolean))
  );

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-medium flex items-center gap-2">
            <Code className="w-4 h-4" />
            Command Snippets
          </h3>
          <Button
            size="sm"
            onClick={() => setIsCreateDialogOpen(true)}
            data-testid="button-create-snippet"
          >
            <Plus className="w-3 h-3 mr-1" />
            New
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search snippets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
            data-testid="input-search-snippets"
          />
        </div>

        {categories.length > 0 && (
          <div className="flex gap-1 flex-wrap">
            <Badge
              variant={!selectedCategory ? "default" : "outline"}
              className="cursor-pointer text-xs"
              onClick={() => setSelectedCategory(null)}
              data-testid="badge-category-all"
            >
              All
            </Badge>
            {categories.map((cat: string) => (
              <Badge
                key={cat}
                variant={selectedCategory === cat ? "default" : "outline"}
                className="cursor-pointer text-xs"
                onClick={() => setSelectedCategory(cat)}
                data-testid={`badge-category-${cat}`}
              >
                <Folder className="w-3 h-3 mr-1" />
                {cat}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <ScrollArea className="flex-1 p-4">
        {isLoading ? (
          <div className="text-center py-8 text-sm text-muted-foreground">
            Loading snippets...
          </div>
        ) : filteredSnippets.length === 0 ? (
          <div className="text-center py-8">
            <Code className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {searchQuery ? "No snippets found" : "No command snippets yet"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Create snippets to save frequently used commands
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredSnippets.map((snippet: CommandSnippet) => (
              <Card
                key={snippet.id}
                className="p-3 hover-elevate cursor-pointer"
                onClick={() => handleUseSnippet(snippet)}
                data-testid={`card-snippet-${snippet.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium text-sm truncate">
                        {snippet.name}
                      </h4>
                      {snippet.usageCount > 5 && (
                        <Star className="w-3 h-3 text-yellow-500" />
                      )}
                    </div>
                    <code className="text-xs font-mono text-muted-foreground block truncate">
                      {snippet.command}
                    </code>
                    {snippet.description && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {snippet.description}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      {snippet.category && (
                        <Badge variant="outline" className="text-xs">
                          <Folder className="w-3 h-3 mr-1" />
                          {snippet.category}
                        </Badge>
                      )}
                      {snippet.tags?.map((tag: string) => (
                        <Badge key={tag} variant="secondary" className="text-xs">
                          <Hash className="w-3 h-3" />
                          {tag}
                        </Badge>
                      ))}
                      {snippet.usageCount > 0 && (
                        <span className="text-xs text-muted-foreground">
                          Used {snippet.usageCount} times
                        </span>
                      )}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => e.stopPropagation()}
                        data-testid={`button-snippet-menu-${snippet.id}`}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUseSnippet(snippet);
                        }}
                      >
                        <Play className="w-4 h-4 mr-2" />
                        Use Snippet
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(snippet);
                        }}
                      >
                        <Edit2 className="w-4 h-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteMutation.mutate(snippet.id);
                        }}
                        className="text-destructive"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </Card>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Create/Edit Dialog */}
      <Dialog
        open={isCreateDialogOpen || !!editingSnippet}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateDialogOpen(false);
            setEditingSnippet(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingSnippet ? "Edit Snippet" : "Create Command Snippet"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="e.g., Check disk usage"
                data-testid="input-snippet-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="command">Command *</Label>
              <Textarea
                id="command"
                value={formData.command}
                onChange={(e) =>
                  setFormData({ ...formData, command: e.target.value })
                }
                placeholder="e.g., df -h"
                className="font-mono"
                data-testid="textarea-snippet-command"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="Optional description"
                data-testid="input-snippet-description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Input
                id="category"
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
                placeholder="e.g., System, Network, Docker"
                data-testid="input-snippet-category"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input
                id="tags"
                value={formData.tags}
                onChange={(e) =>
                  setFormData({ ...formData, tags: e.target.value })
                }
                placeholder="e.g., monitoring, disk, linux"
                data-testid="input-snippet-tags"
              />
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="isGlobal"
                checked={formData.isGlobal}
                onChange={(e) =>
                  setFormData({ ...formData, isGlobal: e.target.checked })
                }
                className="rounded"
                data-testid="checkbox-snippet-global"
              />
              <Label htmlFor="isGlobal">
                Available for all servers (global snippet)
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateDialogOpen(false);
                setEditingSnippet(null);
                resetForm();
              }}
              data-testid="button-cancel-snippet"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!formData.name || !formData.command}
              data-testid="button-save-snippet"
            >
              {editingSnippet ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}