import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Terminal, Loader2, AlertTriangle } from "lucide-react";

interface SessionExecuteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string | null;
  sessionName?: string;
}

export default function SessionExecuteDialog({
  open,
  onOpenChange,
  sessionId,
  sessionName,
}: SessionExecuteDialogProps) {
  const [command, setCommand] = useState("");
  const { toast } = useToast();

  const executeMutation = useMutation({
    mutationFn: ({ id, cmd }: { id: string; cmd: string }) => 
      api.sessions.execute(id, cmd),
    onSuccess: (data) => {
      toast({ 
        title: "Command Executed", 
        description: data.message 
      });
      setCommand("");
      onOpenChange(false);
    },
    onError: (error: any) => {
      // Check if it's a connection error
      if (error.status === 503) {
        toast({ 
          title: "Server Disconnected", 
          description: "Server disconnected. Please reconnect to execute commands.",
          variant: "destructive" 
        });
      } else {
        toast({ 
          title: "Execution Failed", 
          description: error.message || "Failed to execute command in session",
          variant: "destructive" 
        });
      }
    },
  });

  // Check if the error is a connection error
  const isConnectionError = executeMutation.error && (executeMutation.error as any).status === 503;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sessionId && command.trim()) {
      executeMutation.mutate({ id: sessionId, cmd: command });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-mono flex items-center gap-2">
            <Terminal className="w-5 h-5" />
            Execute in Session: {sessionName || "Unknown"}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            {isConnectionError && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Server disconnected. Please reconnect to execute commands.
                </AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="command">Command</Label>
              <Input
                id="command"
                placeholder="Enter command to execute..."
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                className="font-mono"
                autoFocus
                disabled={isConnectionError}
                data-testid="input-session-command"
              />
              <p className="text-xs text-muted-foreground">
                This command will be sent to the screen session
              </p>
            </div>
          </div>

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={executeMutation.isPending}
              data-testid="button-cancel-execute"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!command.trim() || executeMutation.isPending}
              data-testid="button-submit-execute"
            >
              {executeMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Executing...
                </>
              ) : (
                "Execute"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}