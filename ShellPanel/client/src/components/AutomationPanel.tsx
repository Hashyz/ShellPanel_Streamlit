import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Play, Pause, Trash2, Clock, List, Zap, Plus, Loader2 } from "lucide-react";
import type { AutomationTask, TaskExecution } from "@shared/schema";
import CreateTaskDialog from "./CreateTaskDialog";

interface AutomationPanelProps {
  servers: Array<{ id: string; name: string }>;
}

export default function AutomationPanel({ servers }: AutomationPanelProps) {
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const { toast } = useToast();

  const { data: tasks = [] } = useQuery<AutomationTask[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: executions = [] } = useQuery<TaskExecution[]>({
    queryKey: ["/api/executions"],
    refetchInterval: 5000,
  });

  const { data: queueStatus } = useQuery<{ queueLength: number; isProcessing: boolean }>({
    queryKey: ["/api/queue/status"],
    refetchInterval: 2000,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/tasks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Task deleted" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      apiRequest("PATCH", `/api/tasks/${id}`, { enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Task updated" });
    },
  });

  const executeMutation = useMutation({
    mutationFn: (id: string) => apiRequest("POST", `/api/tasks/${id}/execute`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/executions"] });
      toast({ title: "Task queued for execution" });
    },
  });

  const getTaskTypeIcon = (type: string) => {
    switch (type) {
      case "scheduled": return <Clock className="w-4 h-4" />;
      case "batch": return <Zap className="w-4 h-4" />;
      case "template": return <List className="w-4 h-4" />;
      default: return <List className="w-4 h-4" />;
    }
  };

  const getTaskTypeColor = (type: string) => {
    switch (type) {
      case "scheduled": return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      case "batch": return "bg-purple-500/10 text-purple-500 border-purple-500/20";
      case "template": return "bg-green-500/10 text-green-500 border-green-500/20";
      default: return "bg-gray-500/10 text-gray-500 border-gray-500/20";
    }
  };

  const getExecutionStatus = (status: string) => {
    switch (status) {
      case "completed": return <Badge className="bg-green-500/10 text-green-500">Completed</Badge>;
      case "failed": return <Badge className="bg-red-500/10 text-red-500">Failed</Badge>;
      case "running": return <Badge className="bg-blue-500/10 text-blue-500">Running</Badge>;
      default: return <Badge className="bg-gray-500/10 text-gray-500">Pending</Badge>;
    }
  };

  const taskExecutions = selectedTaskId
    ? executions.filter(e => e.taskId === selectedTaskId)
    : executions;

  return (
    <div className="flex h-full gap-4">
      <div className="flex-1">
        <Card className="h-full flex flex-col">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="font-mono font-medium">Automation Tasks</h2>
            <div className="flex items-center gap-2">
              {queueStatus && (
                <Badge variant="outline" className="font-mono">
                  Queue: {queueStatus.queueLength} {queueStatus.isProcessing && <Loader2 className="w-3 h-3 ml-1 animate-spin" />}
                </Badge>
              )}
              <Button size="sm" onClick={() => setCreateTaskOpen(true)} data-testid="button-create-task">
                <Plus className="w-4 h-4 mr-1" />
                Create Task
              </Button>
            </div>
          </div>

          <ScrollArea className="flex-1 p-4">
            {tasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No automation tasks</p>
            ) : (
              <div className="space-y-3">
                {tasks.map((task) => (
                  <Card
                    key={task.id}
                    className={`p-4 cursor-pointer hover-elevate ${selectedTaskId === task.id ? 'ring-2 ring-primary' : ''}`}
                    onClick={() => setSelectedTaskId(task.id)}
                    data-testid={`task-card-${task.id}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge className={`${getTaskTypeColor(task.type)} border`}>
                            <span className="flex items-center gap-1">
                              {getTaskTypeIcon(task.type)}
                              {task.type}
                            </span>
                          </Badge>
                          {task.enabled ? (
                            <Badge className="bg-green-500/10 text-green-500">Active</Badge>
                          ) : (
                            <Badge variant="outline">Disabled</Badge>
                          )}
                        </div>
                        <h3 className="font-medium mb-1">{task.name}</h3>
                        {task.description && (
                          <p className="text-sm text-muted-foreground mb-2">{task.description}</p>
                        )}
                        <div className="text-xs text-muted-foreground space-y-1">
                          <div>Commands: {task.commands.length}</div>
                          <div>Servers: {task.serverIds.length}</div>
                          {task.schedule && <div className="font-mono">Schedule: {task.schedule}</div>}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        {task.type === "scheduled" ? (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleMutation.mutate({ id: task.id, enabled: !task.enabled });
                            }}
                            data-testid={`button-toggle-${task.id}`}
                            title={task.enabled ? "Pause scheduled task" : "Resume scheduled task"}
                          >
                            {task.enabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          </Button>
                        ) : (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              executeMutation.mutate(task.id);
                            }}
                            data-testid={`button-execute-${task.id}`}
                            title="Execute task now"
                          >
                            <Play className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteMutation.mutate(task.id);
                          }}
                          data-testid={`button-delete-${task.id}`}
                          title="Delete task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>
        </Card>
      </div>

      <div className="w-96">
        <Card className="h-full flex flex-col">
          <div className="p-4 border-b">
            <h2 className="font-mono font-medium">Execution History</h2>
          </div>
          <ScrollArea className="flex-1 p-4">
            {taskExecutions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No executions</p>
            ) : (
              <div className="space-y-3">
                {taskExecutions.map((execution) => (
                  <Card key={execution.id} className="p-3">
                    <div className="flex items-start justify-between mb-2">
                      {getExecutionStatus(execution.status)}
                      <span className="text-xs text-muted-foreground">
                        {new Date(execution.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                    {execution.output && (
                      <pre className="text-xs bg-muted p-2 rounded mt-2 overflow-x-auto font-mono">
                        {execution.output.substring(0, 200)}
                        {execution.output.length > 200 && '...'}
                      </pre>
                    )}
                    {execution.error && (
                      <p className="text-xs text-red-500 mt-2">{execution.error}</p>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>
        </Card>
      </div>

      <CreateTaskDialog
        open={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        servers={servers}
      />
    </div>
  );
}
