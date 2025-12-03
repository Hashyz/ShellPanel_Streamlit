import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import { 
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Circle, 
  Square, 
  Play,
  Download,
  Trash2, 
  Search,
  MoreVertical,
  Film,
  Clock,
  HardDrive,
  Server
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Recording } from "@shared/schema";
import { format } from "date-fns";

interface SessionRecorderProps {
  serverId: string;
  sessionId: string;
  serverName: string;
  onPlayRecording?: (recordingId: string) => void;
}

export default function SessionRecorder({ 
  serverId, 
  sessionId, 
  serverName,
  onPlayRecording 
}: SessionRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStartTime, setRecordingStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState("00:00:00");
  const [showStartDialog, setShowStartDialog] = useState(false);
  const [recordingTitle, setRecordingTitle] = useState("");
  const [recordingDescription, setRecordingDescription] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();

  // Check recording status on mount
  const { data: recordingStatus } = useQuery({
    queryKey: ["/api/recordings/session", sessionId, "status"],
    refetchInterval: isRecording ? 1000 : false,
  });

  // Get all recordings for this server
  const { data: recordings = [], isLoading: recordingsLoading } = useQuery<Recording[]>({
    queryKey: ["/api/recordings", { serverId }],
    queryFn: async () => {
      const response = await fetch(`/api/recordings?serverId=${serverId}`);
      if (!response.ok) throw new Error("Failed to fetch recordings");
      return response.json();
    },
  });

  // Start recording mutation
  const startRecordingMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("/api/recordings/start", {
        method: "POST",
        body: JSON.stringify({
          serverId,
          sessionId,
          title: recordingTitle || undefined,
          description: recordingDescription || undefined,
        }),
      });
      return response;
    },
    onSuccess: () => {
      setIsRecording(true);
      setRecordingStartTime(new Date());
      setShowStartDialog(false);
      setRecordingTitle("");
      setRecordingDescription("");
      queryClient.invalidateQueries({ queryKey: ["/api/recordings/session", sessionId, "status"] });
      toast({ title: "Recording started" });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Failed to start recording", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  // Stop recording mutation
  const stopRecordingMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("/api/recordings/stop", {
        method: "POST",
        body: JSON.stringify({ sessionId }),
      });
      return response;
    },
    onSuccess: () => {
      setIsRecording(false);
      setRecordingStartTime(null);
      setElapsedTime("00:00:00");
      queryClient.invalidateQueries({ queryKey: ["/api/recordings", { serverId }] });
      queryClient.invalidateQueries({ queryKey: ["/api/recordings/session", sessionId, "status"] });
      toast({ title: "Recording saved" });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Failed to stop recording", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  // Delete recording mutation
  const deleteRecordingMutation = useMutation({
    mutationFn: async (recordingId: string) => {
      const response = await apiRequest(`/api/recordings/${recordingId}`, {
        method: "DELETE",
      });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recordings", { serverId }] });
      toast({ title: "Recording deleted" });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Failed to delete recording", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  // Update recording status from query
  useEffect(() => {
    if (recordingStatus) {
      setIsRecording(recordingStatus.isRecording);
      if (recordingStatus.isRecording && recordingStatus.startTime) {
        setRecordingStartTime(new Date(recordingStatus.startTime));
      }
    }
  }, [recordingStatus]);

  // Update elapsed time timer
  useEffect(() => {
    if (!isRecording || !recordingStartTime) return;

    const interval = setInterval(() => {
      const elapsed = Date.now() - recordingStartTime.getTime();
      const hours = Math.floor(elapsed / 3600000);
      const minutes = Math.floor((elapsed % 3600000) / 60000);
      const seconds = Math.floor((elapsed % 60000) / 1000);
      
      setElapsedTime(
        `${hours.toString().padStart(2, '0')}:${minutes
          .toString()
          .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [isRecording, recordingStartTime]);

  const handleStartRecording = () => {
    setShowStartDialog(true);
  };

  const handleConfirmStart = () => {
    startRecordingMutation.mutate();
  };

  const handleStopRecording = () => {
    stopRecordingMutation.mutate();
  };

  const handleExportRecording = async (recordingId: string, format: 'text' | 'json') => {
    try {
      const response = await fetch(`/api/recordings/${recordingId}/export?format=${format}`);
      if (!response.ok) throw new Error("Failed to export recording");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = response.headers.get('content-disposition')?.split('filename=')[1]?.replace(/"/g, '') || `recording_${recordingId}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({ title: `Recording exported as ${format.toUpperCase()}` });
    } catch (error) {
      toast({ 
        title: "Failed to export recording", 
        variant: "destructive" 
      });
    }
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const filteredRecordings = recordings.filter(recording =>
    searchQuery === "" ||
    recording.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    recording.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    recording.serverName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Film className="h-5 w-5" />
              Session Recording
            </CardTitle>
            <CardDescription>Record and replay terminal sessions</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {isRecording ? (
              <>
                <Badge variant="destructive" className="animate-pulse">
                  <Circle className="h-2 w-2 mr-1 fill-current" />
                  REC {elapsedTime}
                </Badge>
                <Button
                  onClick={handleStopRecording}
                  size="sm"
                  variant="destructive"
                  disabled={stopRecordingMutation.isPending}
                  data-testid="button-stop-recording"
                >
                  <Square className="h-4 w-4 mr-1" />
                  Stop
                </Button>
              </>
            ) : (
              <Button
                onClick={handleStartRecording}
                size="sm"
                variant="default"
                disabled={startRecordingMutation.isPending}
                data-testid="button-start-recording"
              >
                <Circle className="h-4 w-4 mr-1 text-red-500 fill-red-500" />
                Record
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col gap-4 min-h-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search recordings..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
              data-testid="input-search-recordings"
            />
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="space-y-2">
            {recordingsLoading ? (
              <div className="text-center py-8 text-muted-foreground">
                Loading recordings...
              </div>
            ) : filteredRecordings.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {searchQuery ? "No recordings found matching your search" : "No recordings yet"}
              </div>
            ) : (
              filteredRecordings.map((recording) => (
                <Card key={recording.id} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium truncate">
                          {recording.title || `Recording ${format(new Date(recording.startTime), "MMM d, h:mm a")}`}
                        </h4>
                        <Badge
                          variant={
                            recording.status === "completed"
                              ? "default"
                              : recording.status === "recording"
                              ? "destructive"
                              : "secondary"
                          }
                          className="text-xs"
                        >
                          {recording.status}
                        </Badge>
                      </div>
                      {recording.description && (
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
                          {recording.description}
                        </p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Server className="h-3 w-3" />
                          {recording.serverName}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDuration(recording.duration)}
                        </span>
                        <span className="flex items-center gap-1">
                          <HardDrive className="h-3 w-3" />
                          {formatFileSize(recording.fileSize)}
                        </span>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          data-testid={`button-recording-menu-${recording.id}`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => onPlayRecording?.(recording.id)}
                          disabled={recording.status !== "completed"}
                        >
                          <Play className="h-4 w-4 mr-2" />
                          Play
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleExportRecording(recording.id, 'text')}
                          disabled={recording.status !== "completed"}
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Export as Text
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleExportRecording(recording.id, 'json')}
                          disabled={recording.status !== "completed"}
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Export as JSON
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => deleteRecordingMutation.mutate(recording.id)}
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </Card>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>

      <Dialog open={showStartDialog} onOpenChange={setShowStartDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start Recording</DialogTitle>
            <DialogDescription>
              Optionally provide a title and description for this recording session.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title">Title (optional)</Label>
              <Input
                id="title"
                placeholder="e.g., Server maintenance, Database backup"
                value={recordingTitle}
                onChange={(e) => setRecordingTitle(e.target.value)}
                data-testid="input-recording-title"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Input
                id="description"
                placeholder="e.g., Monthly maintenance tasks"
                value={recordingDescription}
                onChange={(e) => setRecordingDescription(e.target.value)}
                data-testid="input-recording-description"
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowStartDialog(false)}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleConfirmStart}
              disabled={startRecordingMutation.isPending}
              data-testid="button-confirm-start-recording"
            >
              Start Recording
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}