import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Loader2, RefreshCw, Activity, AlertTriangle } from "lucide-react";

interface SessionOutputDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string | null;
  sessionName?: string;
}

export default function SessionOutputDialog({
  open,
  onOpenChange,
  sessionId,
  sessionName,
}: SessionOutputDialogProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);

  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ["/api/sessions", sessionId, "output"],
    queryFn: async () => {
      if (!sessionId) return null;
      try {
        return await api.sessions.getOutput(sessionId);
      } catch (err: any) {
        if (err.status === 503) {
          // Disable auto-refresh on disconnect
          setAutoRefresh(false);
        }
        throw err;
      }
    },
    enabled: !!sessionId && open,
    refetchInterval: autoRefresh ? 2000 : false, // Auto-refresh every 2 seconds when enabled
    retry: (failureCount, err: any) => {
      // Don't retry 503 errors
      if (err?.status === 503) return false;
      return failureCount < 3;
    },
  });

  // Check if this is a connection error
  const isConnectionError = error && (error as any).status === 503;

  // Auto-scroll to bottom when new content arrives
  useEffect(() => {
    if (shouldAutoScroll && scrollAreaRef.current && data?.output) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [data?.output, shouldAutoScroll]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl h-[70vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-mono flex items-center justify-between">
            <span>Session Output: {sessionName || "Unknown"}</span>
            <div className="flex items-center gap-4">
              {autoRefresh && (
                <div className="flex items-center gap-1">
                  <Activity className="w-4 h-4 text-green-500 animate-pulse" />
                  <span className="text-xs text-green-500">LIVE</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Label htmlFor="auto-refresh" className="text-sm">
                  Auto-refresh
                </Label>
                <Switch
                  id="auto-refresh"
                  checked={autoRefresh}
                  onCheckedChange={setAutoRefresh}
                  data-testid="switch-auto-refresh"
                />
              </div>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 border rounded-md bg-black/90 overflow-hidden">
          {isConnectionError ? (
            <div className="h-full flex items-center justify-center p-8">
              <Alert className="max-w-md bg-background">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Server disconnected. Please reconnect to view session output.
                </AlertDescription>
              </Alert>
            </div>
          ) : (
            <ScrollArea className="h-full p-4" ref={scrollAreaRef}>
              {isLoading && !data ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-white" />
                </div>
              ) : error ? (
                <div className="flex items-center justify-center py-8">
                  <Alert variant="destructive" className="max-w-md">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      {(error as Error).message || "Failed to get session output"}
                    </AlertDescription>
                  </Alert>
                </div>
              ) : (
                <pre className="font-mono text-sm text-green-400 whitespace-pre-wrap" data-testid="session-output">
                  {data?.output || "No output available"}
                </pre>
              )}
            </ScrollArea>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="auto-scroll"
              checked={shouldAutoScroll}
              onChange={(e) => setShouldAutoScroll(e.target.checked)}
              className="rounded"
            />
            <Label htmlFor="auto-scroll" className="text-sm">
              Auto-scroll to bottom
            </Label>
          </div>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={isRefreshing || (isLoading && !data) || autoRefresh}
              data-testid="button-refresh-output"
            >
              {isRefreshing ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Refresh
            </Button>
            <Button onClick={() => onOpenChange(false)} data-testid="button-close-output">
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}