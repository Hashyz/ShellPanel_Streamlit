import { Button } from "@/components/ui/button";
import { Copy, Play, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export interface CommandHistoryItemProps {
  id: string;
  command: string;
  timestamp: Date;
  success: boolean;
  output?: string;
  onExecute: (command: string) => void;
}

export default function CommandHistoryItem({
  id,
  command,
  timestamp,
  success,
  output,
  onExecute,
}: CommandHistoryItemProps) {
  const { toast } = useToast();

  const handleCopy = () => {
    navigator.clipboard.writeText(command);
    toast({
      title: "Command copied",
      duration: 2000,
    });
  };

  return (
    <div
      className="p-3 border-b last:border-b-0 hover-elevate"
      data-testid={`history-item-${id}`}
    >
      <div className="flex items-start gap-2">
        {success ? (
          <CheckCircle className="w-4 h-4 text-chart-1 mt-0.5 flex-shrink-0" data-testid={`icon-success-${id}`} />
        ) : (
          <XCircle className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" data-testid={`icon-error-${id}`} />
        )}
        <div className="flex-1 min-w-0">
          <p className="font-mono text-sm break-all mb-1" data-testid={`text-command-${id}`}>
            {command}
          </p>
          <p className="text-xs text-muted-foreground" data-testid={`text-timestamp-${id}`}>
            {timestamp.toLocaleString()}
          </p>
          {output && (
            <p className="text-xs text-muted-foreground mt-1 truncate" data-testid={`text-preview-${id}`}>
              {output.substring(0, 100)}...
            </p>
          )}
        </div>
        <div className="flex gap-1 flex-shrink-0">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            onClick={handleCopy}
            data-testid={`button-copy-history-${id}`}
          >
            <Copy className="w-3 h-3" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            onClick={() => onExecute(command)}
            data-testid={`button-replay-${id}`}
          >
            <Play className="w-3 h-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}
