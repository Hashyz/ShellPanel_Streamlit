import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Copy, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export interface TerminalOutput {
  id: string;
  command: string;
  output: string;
  timestamp: Date;
  success: boolean;
}

export interface TerminalPanelProps {
  serverId: string;
  serverName: string;
  outputs: TerminalOutput[];
  onExecute: (command: string) => void;
  onClear: () => void;
}

export default function TerminalPanel({
  serverId,
  serverName,
  outputs,
  onExecute,
  onClear,
}: TerminalPanelProps) {
  const [command, setCommand] = useState("");
  const { toast } = useToast();

  const handleExecute = () => {
    if (command.trim()) {
      onExecute(command);
      setCommand("");
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      duration: 2000,
    });
  };

  return (
    <Card className="flex flex-col h-full" data-testid={`terminal-${serverId}`}>
      <div className="flex items-center justify-between p-3 border-b">
        <h3 className="font-mono font-medium text-sm" data-testid={`text-terminal-title-${serverId}`}>
          Terminal - {serverName}
        </h3>
        <Button
          size="sm"
          variant="ghost"
          onClick={onClear}
          data-testid={`button-clear-${serverId}`}
        >
          <Trash2 className="w-3 h-3 mr-1" />
          Clear
        </Button>
      </div>

      <ScrollArea className="flex-1 p-4 bg-[#0d1117] font-mono text-sm">
        {outputs.length === 0 ? (
          <p className="text-muted-foreground text-xs" data-testid="text-no-output">
            No output yet. Execute a command to get started.
          </p>
        ) : (
          <div className="space-y-4" data-testid="container-outputs">
            {outputs.map((output) => (
              <div key={output.id} data-testid={`output-${output.id}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-chart-2">$ {output.command}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2"
                    onClick={() => handleCopy(output.output)}
                    data-testid={`button-copy-${output.id}`}
                  >
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
                <pre
                  className={`whitespace-pre-wrap break-words text-xs leading-relaxed ${output.success ? "text-chart-1" : "text-destructive"}`}
                  data-testid={`text-output-${output.id}`}
                >
                  {output.output}
                </pre>
                <p className="text-xs text-muted-foreground mt-1">
                  {output.timestamp.toLocaleTimeString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      <div className="p-3 border-t">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-chart-2 font-mono">
              $
            </span>
            <Textarea
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Enter command..."
              className="resize-none font-mono text-sm pl-8 min-h-9"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleExecute();
                }
              }}
              data-testid={`input-command-${serverId}`}
            />
          </div>
          <Button onClick={handleExecute} data-testid={`button-execute-${serverId}`}>
            <Send className="w-4 h-4 mr-1" />
            Execute
          </Button>
        </div>
      </div>
    </Card>
  );
}
