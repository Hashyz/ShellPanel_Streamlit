import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { Server } from "@shared/schema";

interface EditServerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  server: Server | null;
  onSave: (data: { name: string; username: string; password?: string }) => void;
  isLoading: boolean;
}

export default function EditServerDialog({
  open,
  onOpenChange,
  server,
  onSave,
  isLoading,
}: EditServerDialogProps) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (server) {
      setName(server.name);
      setUsername(server.username);
      setPassword("");
    }
  }, [server]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!server) return;
    
    const updateData: { name: string; username: string; password?: string } = {
      name,
      username,
    };
    
    // Only include password if it was actually entered
    if (password) {
      updateData.password = password;
    }
    
    onSave(updateData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Server</DialogTitle>
        </DialogHeader>
        
        {server && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="name">Server Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Server"
                required
                data-testid="input-edit-name"
              />
            </div>

            <div>
              <Label htmlFor="host">Host</Label>
              <Input
                id="host"
                value={server.host}
                disabled
                className="bg-muted"
                data-testid="input-edit-host"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Host cannot be changed
              </p>
            </div>

            <div>
              <Label htmlFor="port">Port</Label>
              <Input
                id="port"
                value={server.port}
                disabled
                className="bg-muted"
                data-testid="input-edit-port"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Port cannot be changed
              </p>
            </div>

            <div>
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="root"
                required
                data-testid="input-edit-username"
              />
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password (leave blank to keep current)"
                data-testid="input-edit-password"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Leave blank to keep the current password
              </p>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading} data-testid="button-save-server">
                {isLoading ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}