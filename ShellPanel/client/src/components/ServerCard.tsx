import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Terminal, Trash2, Edit, Plug, Unplug } from "lucide-react";

export interface ServerCardProps {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  status: "connected" | "disconnected" | "connecting";
  lastActive?: string;
  onConnect: (id: string) => void;
  onDisconnect: (id: string) => void;
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function ServerCard({
  id,
  name,
  host,
  port,
  username,
  status,
  lastActive,
  onConnect,
  onDisconnect,
  onOpen,
  onEdit,
  onDelete,
}: ServerCardProps) {
  const statusColors = {
    connected: "bg-chart-1",
    disconnected: "bg-destructive",
    connecting: "bg-chart-2",
  };

  return (
    <Card className="p-4 hover-elevate" data-testid={`card-server-${id}`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <div className={`w-2 h-2 rounded-full ${statusColors[status]} ${status === "connecting" ? "animate-pulse" : ""}`} data-testid={`status-${id}`} />
            <h3 className="font-mono font-medium text-sm truncate" data-testid={`text-servername-${id}`}>
              {name}
            </h3>
          </div>
          <p className="text-xs text-muted-foreground font-mono truncate" data-testid={`text-host-${id}`}>
            {username}@{host}:{port}
          </p>
          {lastActive && (
            <p className="text-xs text-muted-foreground mt-1">
              Last active: {lastActive}
            </p>
          )}
        </div>
        <Badge variant={status === "connected" ? "default" : "secondary"} className="text-xs font-mono" data-testid={`badge-status-${id}`}>
          {status}
        </Badge>
      </div>
      <div className="flex gap-2">
        {status === "connected" ? (
          <>
            <Button
              size="sm"
              variant="default"
              className="flex-1"
              onClick={() => onOpen(id)}
              data-testid={`button-open-${id}`}
            >
              <Terminal className="w-3 h-3 mr-1" />
              Open
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onDisconnect(id)}
              data-testid={`button-disconnect-${id}`}
            >
              <Unplug className="w-3 h-3" />
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="default"
            className="flex-1"
            onClick={() => onConnect(id)}
            data-testid={`button-connect-${id}`}
            disabled={status === "connecting"}
          >
            <Plug className="w-3 h-3 mr-1" />
            {status === "connecting" ? "Connecting..." : "Connect"}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onEdit(id)}
          data-testid={`button-edit-${id}`}
        >
          <Edit className="w-3 h-3" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onDelete(id)}
          data-testid={`button-delete-${id}`}
        >
          <Trash2 className="w-3 h-3" />
        </Button>
      </div>
    </Card>
  );
}
