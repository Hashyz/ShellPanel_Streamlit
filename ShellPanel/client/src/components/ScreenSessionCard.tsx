import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Monitor, Eye, Terminal, Trash2 } from "lucide-react";

export interface ScreenSessionCardProps {
  id: string;
  name: string;
  pid: number;
  status: "attached" | "detached" | "running";
  uptime: string;
  command?: string;
  isDisconnected?: boolean;
  onViewOutput: (id: string) => void;
  onExecute: (id: string) => void;
  onKill: (id: string) => void;
}

export default function ScreenSessionCard({
  id,
  name,
  pid,
  status,
  uptime,
  command,
  isDisconnected = false,
  onViewOutput,
  onExecute,
  onKill,
}: ScreenSessionCardProps) {
  const isAttached = status === "attached";

  const renderButton = (
    button: React.ReactNode,
    tooltipText: string
  ) => {
    if (isDisconnected) {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="flex-1">
                {button}
              </span>
            </TooltipTrigger>
            <TooltipContent>
              <p>{tooltipText}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }
    return button;
  };

  return (
    <Card className="p-3 hover-elevate" data-testid={`card-session-${id}`}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Monitor className="w-4 h-4 text-muted-foreground" />
            <h4 className="font-mono font-medium text-sm truncate" data-testid={`text-sessionname-${id}`}>
              {name}
            </h4>
          </div>
          <p className="text-xs text-muted-foreground font-mono" data-testid={`text-pid-${id}`}>
            PID: {pid} • Uptime: {uptime}
          </p>
          {command && (
            <p className="text-xs text-muted-foreground font-mono mt-1 truncate" data-testid={`text-command-${id}`}>
              {command}
            </p>
          )}
        </div>
        <Badge
          variant={isAttached ? "default" : "secondary"}
          className="text-xs font-mono"
          data-testid={`badge-session-status-${id}`}
        >
          {status}
        </Badge>
      </div>
      <div className="flex gap-2">
        {renderButton(
          <Button
            size="sm"
            variant="secondary"
            className="flex-1"
            onClick={() => !isDisconnected && onViewOutput(id)}
            disabled={isDisconnected}
            data-testid={`button-view-output-${id}`}
          >
            <Eye className="w-3 h-3 mr-1" />
            View Output
          </Button>,
          "Reconnect to server to view session output"
        )}
        {renderButton(
          <Button
            size="sm"
            variant="default"
            className="flex-1"
            onClick={() => !isDisconnected && onExecute(id)}
            disabled={isDisconnected}
            data-testid={`button-execute-${id}`}
          >
            <Terminal className="w-3 h-3 mr-1" />
            Execute
          </Button>,
          "Reconnect to server to execute commands"
        )}
        {renderButton(
          <Button
            size="sm"
            variant="ghost"
            onClick={() => !isDisconnected && onKill(id)}
            disabled={isDisconnected}
            data-testid={`button-kill-${id}`}
          >
            <Trash2 className="w-3 h-3" />
          </Button>,
          "Reconnect to server to kill session"
        )}
      </div>
    </Card>
  );
}
