import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { 
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Download,
  Maximize,
  Minimize,
  Terminal,
  Command,
  Clock,
  X
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Recording, RecordingEvent } from "@shared/schema";
import { format } from "date-fns";
import "@xterm/xterm/css/xterm.css";

interface SessionPlayerProps {
  recordingId: string;
  onClose?: () => void;
}

export default function SessionPlayer({ recordingId, onClose }: SessionPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentEventIndex, setCurrentEventIndex] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [terminalContent, setTerminalContent] = useState<string[]>([]);
  const [currentCommand, setCurrentCommand] = useState("");
  const { toast } = useToast();
  
  const terminalRef = useRef<HTMLDivElement>(null);
  const playbackIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fetch recording details
  const { data: recording, isLoading: recordingLoading } = useQuery<Recording>({
    queryKey: ["/api/recordings", recordingId],
    queryFn: async () => {
      const response = await fetch(`/api/recordings/${recordingId}`);
      if (!response.ok) throw new Error("Failed to fetch recording");
      return response.json();
    },
  });

  // Fetch recording events
  const { data: events = [], isLoading: eventsLoading } = useQuery<RecordingEvent[]>({
    queryKey: ["/api/recordings", recordingId, "events"],
    queryFn: async () => {
      const response = await fetch(`/api/recordings/${recordingId}/events`);
      if (!response.ok) throw new Error("Failed to fetch recording events");
      return response.json();
    },
  });

  // Sort events by timestamp
  const sortedEvents = [...events].sort((a, b) => a.timestamp - b.timestamp);

  // Calculate total duration
  const totalDuration = sortedEvents.length > 0 
    ? sortedEvents[sortedEvents.length - 1].timestamp 
    : 0;

  // Format time display
  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    const h = hours.toString().padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');

    return `${h}:${m}:${s}`;
  };

  // Process event to update terminal
  const processEvent = useCallback((event: RecordingEvent) => {
    if (event.type === 'command') {
      setCurrentCommand(event.data);
      setTerminalContent(prev => [...prev, `$ ${event.data}`]);
    } else if (event.type === 'output') {
      const outputLines = event.data.split('\n');
      setTerminalContent(prev => [...prev, ...outputLines]);
    } else if (event.type === 'clear') {
      setTerminalContent([]);
      setCurrentCommand("");
    }
  }, []);

  // Playback logic
  const startPlayback = useCallback(() => {
    if (currentEventIndex >= sortedEvents.length) {
      // Reset to beginning
      setCurrentEventIndex(0);
      setCurrentTime(0);
      setProgress(0);
      setTerminalContent([]);
      setCurrentCommand("");
    }

    setIsPlaying(true);

    playbackIntervalRef.current = setInterval(() => {
      setCurrentTime(prevTime => {
        const newTime = prevTime + (100 * playbackSpeed);
        
        // Find events that should be processed
        let newEventIndex = currentEventIndex;
        while (
          newEventIndex < sortedEvents.length && 
          sortedEvents[newEventIndex].timestamp <= newTime
        ) {
          processEvent(sortedEvents[newEventIndex]);
          newEventIndex++;
        }
        
        if (newEventIndex !== currentEventIndex) {
          setCurrentEventIndex(newEventIndex);
        }

        // Update progress
        if (totalDuration > 0) {
          setProgress((newTime / totalDuration) * 100);
        }

        // Stop playback if reached end
        if (newTime >= totalDuration || newEventIndex >= sortedEvents.length) {
          setIsPlaying(false);
          if (playbackIntervalRef.current) {
            clearInterval(playbackIntervalRef.current);
            playbackIntervalRef.current = null;
          }
          return totalDuration;
        }

        return newTime;
      });
    }, 100);
  }, [currentEventIndex, sortedEvents, playbackSpeed, totalDuration, processEvent]);

  // Pause playback
  const pausePlayback = useCallback(() => {
    setIsPlaying(false);
    if (playbackIntervalRef.current) {
      clearInterval(playbackIntervalRef.current);
      playbackIntervalRef.current = null;
    }
  }, []);

  // Toggle play/pause
  const togglePlayPause = () => {
    if (isPlaying) {
      pausePlayback();
    } else {
      startPlayback();
    }
  };

  // Seek to specific time
  const seekTo = (value: number) => {
    const newTime = (value / 100) * totalDuration;
    setCurrentTime(newTime);
    setProgress(value);

    // Reset terminal and replay up to the new time
    setTerminalContent([]);
    setCurrentCommand("");
    let newEventIndex = 0;

    for (let i = 0; i < sortedEvents.length; i++) {
      if (sortedEvents[i].timestamp <= newTime) {
        processEvent(sortedEvents[i]);
        newEventIndex = i + 1;
      } else {
        break;
      }
    }

    setCurrentEventIndex(newEventIndex);
  };

  // Jump to previous command
  const jumpToPreviousCommand = () => {
    if (currentEventIndex === 0) return;

    for (let i = currentEventIndex - 2; i >= 0; i--) {
      if (sortedEvents[i].type === 'command') {
        seekTo((sortedEvents[i].timestamp / totalDuration) * 100);
        break;
      }
    }
  };

  // Jump to next command
  const jumpToNextCommand = () => {
    for (let i = currentEventIndex; i < sortedEvents.length; i++) {
      if (sortedEvents[i].type === 'command') {
        seekTo((sortedEvents[i].timestamp / totalDuration) * 100);
        break;
      }
    }
  };

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!isFullscreen) {
      if (containerRef.current.requestFullscreen) {
        containerRef.current.requestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  // Handle fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (playbackIntervalRef.current) {
        clearInterval(playbackIntervalRef.current);
      }
    };
  }, []);

  // Export recording
  const handleExport = async (format: 'text' | 'json') => {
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

  const isLoading = recordingLoading || eventsLoading;

  if (isLoading) {
    return (
      <Dialog open={true}>
        <DialogContent className="max-w-6xl h-[80vh]">
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading recording...</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={true} onOpenChange={() => onClose?.()}>
      <DialogContent 
        className="max-w-6xl h-[80vh] p-0 flex flex-col"
        ref={containerRef}
      >
        <DialogHeader className="p-6 pb-0">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <Terminal className="h-5 w-5" />
                {recording?.title || "Recording Playback"}
              </DialogTitle>
              {recording?.description && (
                <p className="text-sm text-muted-foreground mt-1">
                  {recording.description}
                </p>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onClose?.()}
              data-testid="button-close-player"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        <CardContent className="flex-1 flex flex-col p-6 min-h-0">
          <div className="flex items-center gap-2 mb-4">
            <Badge variant="outline" className="gap-1">
              <Clock className="h-3 w-3" />
              {recording && format(new Date(recording.startTime), "MMM d, h:mm a")}
            </Badge>
            {currentCommand && (
              <Badge variant="secondary" className="gap-1">
                <Command className="h-3 w-3" />
                {currentCommand.substring(0, 50)}
                {currentCommand.length > 50 && "..."}
              </Badge>
            )}
          </div>

          {/* Terminal Display */}
          <div className="flex-1 min-h-0 mb-4 rounded-md overflow-hidden">
            <div 
              ref={terminalRef}
              className="h-full bg-gray-900 text-gray-100 p-4 font-mono text-sm overflow-auto"
              style={{ backgroundColor: '#1e1e1e' }}
              data-testid="player-terminal"
            >
              {terminalContent.map((line, index) => (
                <div 
                  key={index}
                  className={line.startsWith("$ ") ? "text-green-400 mt-2" : ""}
                >
                  <pre style={{ margin: 0 }}>{line}</pre>
                </div>
              ))}
              <div className="animate-pulse inline-block">▊</div>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="space-y-4">
            {/* Progress Bar */}
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium w-16 text-right">
                {formatTime(currentTime)}
              </span>
              <Slider
                value={[progress]}
                onValueChange={(value) => seekTo(value[0])}
                max={100}
                step={0.1}
                className="flex-1"
                data-testid="player-progress-slider"
              />
              <span className="text-sm font-medium w-16">
                {formatTime(totalDuration)}
              </span>
            </div>

            {/* Control Buttons */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={jumpToPreviousCommand}
                        disabled={currentEventIndex === 0}
                        data-testid="button-prev-command"
                      >
                        <SkipBack className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Previous Command</TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                <Button
                  variant="default"
                  size="icon"
                  onClick={togglePlayPause}
                  data-testid="button-play-pause"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </Button>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={jumpToNextCommand}
                        disabled={currentEventIndex >= sortedEvents.length}
                        data-testid="button-next-command"
                      >
                        <SkipForward className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Next Command</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              <div className="flex items-center gap-3">
                <Select
                  value={playbackSpeed.toString()}
                  onValueChange={(value) => setPlaybackSpeed(parseFloat(value))}
                >
                  <SelectTrigger className="w-24" data-testid="select-speed">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.5">0.5x</SelectItem>
                    <SelectItem value="1">1x</SelectItem>
                    <SelectItem value="1.5">1.5x</SelectItem>
                    <SelectItem value="2">2x</SelectItem>
                    <SelectItem value="3">3x</SelectItem>
                    <SelectItem value="4">4x</SelectItem>
                  </SelectContent>
                </Select>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => handleExport('text')}
                        data-testid="button-export-text"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Export as Text</TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={toggleFullscreen}
                        data-testid="button-fullscreen"
                      >
                        {isFullscreen ? (
                          <Minimize className="h-4 w-4" />
                        ) : (
                          <Maximize className="h-4 w-4" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>
          </div>
        </CardContent>
      </DialogContent>
    </Dialog>
  );
}