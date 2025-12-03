import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  servers: Array<{ id: string; name: string }>;
}

export default function CreateTaskDialog({ open, onOpenChange, servers }: CreateTaskDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"template" | "scheduled" | "batch">("template");
  const [commands, setCommands] = useState("");
  const [schedule, setSchedule] = useState("");
  const [selectedServers, setSelectedServers] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      resetForm();
    }
    onOpenChange(newOpen);
  };

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/tasks", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      resetForm();
      onOpenChange(false);
      toast({ title: "Task created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create task", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setName("");
    setDescription("");
    setType("template");
    setCommands("");
    setSchedule("");
    setSelectedServers(new Set());
  };

  const toggleServer = (serverId: string) => {
    const newSet = new Set(selectedServers);
    if (newSet.has(serverId)) {
      newSet.delete(serverId);
    } else {
      newSet.add(serverId);
    }
    setSelectedServers(newSet);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !commands.trim() || selectedServers.size === 0) {
      toast({ title: "Please fill in all required fields", variant: "destructive" });
      return;
    }

    if (type === "scheduled" && !schedule.trim()) {
      toast({ title: "Schedule is required for scheduled tasks", variant: "destructive" });
      return;
    }

    const commandList = commands.split("\n").filter(cmd => cmd.trim());

    createMutation.mutate({
      name: name.trim(),
      description: description.trim() || null,
      type,
      commands: commandList,
      serverIds: Array.from(selectedServers),
      schedule: type === "scheduled" ? schedule.trim() : null,
      enabled: true,
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Automation Task</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Task Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Backup database"
              data-testid="input-task-name"
            />
          </div>

          <div>
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Daily database backup to S3"
              data-testid="input-task-description"
            />
          </div>

          <div>
            <Label htmlFor="type">Task Type *</Label>
            <Select value={type} onValueChange={(v: any) => setType(v)}>
              <SelectTrigger data-testid="select-task-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="template">Template (Manual/Sequential)</SelectItem>
                <SelectItem value="scheduled">Scheduled (Cron)</SelectItem>
                <SelectItem value="batch">Batch (Parallel)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              {type === "template" && "Run commands sequentially on demand"}
              {type === "scheduled" && "Run automatically on a cron schedule"}
              {type === "batch" && "Run commands in parallel across all servers"}
            </p>
          </div>

          {type === "scheduled" && (
            <div>
              <Label htmlFor="schedule">Cron Schedule *</Label>
              <Input
                id="schedule"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                placeholder="0 2 * * * (Every day at 2 AM)"
                className="font-mono"
                data-testid="input-task-schedule"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Format: second minute hour day month weekday
              </p>
            </div>
          )}

          <div>
            <Label htmlFor="commands">Commands * (one per line)</Label>
            <Textarea
              id="commands"
              value={commands}
              onChange={(e) => setCommands(e.target.value)}
              placeholder="cd /var/www&#10;git pull origin main&#10;npm install&#10;pm2 restart app"
              className="font-mono h-32"
              data-testid="textarea-task-commands"
            />
          </div>

          <div>
            <Label>Target Servers * ({selectedServers.size} selected)</Label>
            <div className="border rounded-md p-3 mt-2 max-h-48 overflow-y-auto space-y-2">
              {servers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No servers available</p>
              ) : (
                servers.map((server) => (
                  <div key={server.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`server-${server.id}`}
                      checked={selectedServers.has(server.id)}
                      onCheckedChange={() => toggleServer(server.id)}
                      data-testid={`checkbox-server-${server.id}`}
                    />
                    <label
                      htmlFor={`server-${server.id}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {server.name}
                    </label>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-task">
              {createMutation.isPending ? "Creating..." : "Create Task"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
