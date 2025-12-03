import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Play, Pause, Trash2, AlertCircle, AlertTriangle, Info, Bug, Terminal } from 'lucide-react';
import type { LogStream, LogEntry, Server } from '@shared/schema';

const commonLogPaths = [
  { path: '/var/log/syslog', label: 'System Log', type: 'syslog' },
  { path: '/var/log/auth.log', label: 'Auth Log', type: 'syslog' },
  { path: '/var/log/nginx/access.log', label: 'Nginx Access', type: 'application' },
  { path: '/var/log/nginx/error.log', label: 'Nginx Error', type: 'application' },
  { path: '/var/log/apache2/access.log', label: 'Apache Access', type: 'application' },
  { path: '/var/log/apache2/error.log', label: 'Apache Error', type: 'application' },
  { path: '/var/log/mysql/error.log', label: 'MySQL Error', type: 'application' },
  { path: '/var/log/postgresql/postgresql-*.log', label: 'PostgreSQL', type: 'application' }
];

export default function LogViewer() {
  const { toast } = useToast();
  const [selectedServer, setSelectedServer] = useState<string>('');
  const [logPath, setLogPath] = useState<string>('');
  const [customPath, setCustomPath] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);
  const [levelFilter, setLevelFilter] = useState({
    info: true,
    warn: true,
    error: true,
    debug: true,
    fatal: true
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Fetch servers
  const { data: servers } = useQuery<Server[]>({
    queryKey: ['/api/servers']
  });

  // Fetch active streams
  const { data: streams } = useQuery<LogStream[]>({
    queryKey: ['/api/logs/streams'],
    refetchInterval: 5000 // Refresh every 5 seconds
  });

  // Start log stream mutation
  const startStreamMutation = useMutation({
    mutationFn: (data: { serverId: string; logPath: string; type?: string }) =>
      apiRequest('POST', '/api/logs/streams', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/logs/streams'] });
      setIsStreaming(true);
      toast({
        title: 'Success',
        description: 'Log stream started successfully'
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to start log stream',
        variant: 'destructive'
      });
    }
  });

  // Stop log stream mutation
  const stopStreamMutation = useMutation({
    mutationFn: (streamId: string) =>
      apiRequest('DELETE', `/api/logs/streams/${streamId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/logs/streams'] });
      setIsStreaming(false);
      setLogEntries([]);
      toast({
        title: 'Success',
        description: 'Log stream stopped'
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to stop log stream',
        variant: 'destructive'
      });
    }
  });

  // Pause/resume stream mutation
  const pauseStreamMutation = useMutation({
    mutationFn: ({ streamId, action }: { streamId: string; action: 'pause' | 'resume' }) =>
      apiRequest('PATCH', `/api/logs/streams/${streamId}`, { action }),
    onSuccess: (_, { action }) => {
      setIsPaused(action === 'pause');
      toast({
        title: 'Success',
        description: `Log stream ${action === 'pause' ? 'paused' : 'resumed'}`
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update stream',
        variant: 'destructive'
      });
    }
  });

  // WebSocket connection for real-time logs
  useEffect(() => {
    if (!isStreaming) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => {
      console.log('WebSocket connected for log streaming');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'log_entry') {
          const entry = data.entry as LogEntry;
          
          // Check if this entry is for the selected server
          if (entry.serverId === selectedServer && !isPaused) {
            setLogEntries(prev => [...prev.slice(-500), entry]); // Keep last 500 entries
          }
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
    };

    wsRef.current = ws;

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isStreaming, selectedServer, isPaused]);

  // Auto-scroll to bottom when new entries arrive
  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logEntries, autoScroll]);

  const handleStartStream = () => {
    const finalPath = logPath === 'custom' ? customPath : logPath;
    
    if (!selectedServer || !finalPath) {
      toast({
        title: 'Error',
        description: 'Please select a server and log path',
        variant: 'destructive'
      });
      return;
    }

    const pathInfo = commonLogPaths.find(p => p.path === finalPath);
    const logType = pathInfo?.type || 'custom';

    startStreamMutation.mutate({
      serverId: selectedServer,
      logPath: finalPath,
      type: logType
    });
  };

  const handleStopStream = () => {
    const activeStream = streams?.find(s => 
      s.serverId === selectedServer && s.status === 'active'
    );
    
    if (activeStream) {
      stopStreamMutation.mutate(activeStream.id);
    }
  };

  const handleTogglePause = () => {
    const activeStream = streams?.find(s => 
      s.serverId === selectedServer && s.status === 'active'
    );
    
    if (activeStream) {
      pauseStreamMutation.mutate({
        streamId: activeStream.id,
        action: isPaused ? 'resume' : 'pause'
      });
    }
  };

  const handleClearLogs = () => {
    setLogEntries([]);
  };

  const getLevelIcon = (level: string) => {
    switch (level) {
      case 'error':
      case 'fatal':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'warn':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'info':
        return <Info className="w-4 h-4 text-blue-500" />;
      case 'debug':
        return <Bug className="w-4 h-4 text-gray-500" />;
      default:
        return <Terminal className="w-4 h-4 text-gray-400" />;
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'error':
      case 'fatal':
        return 'text-red-500';
      case 'warn':
        return 'text-yellow-500';
      case 'info':
        return 'text-blue-500';
      case 'debug':
        return 'text-gray-500';
      default:
        return 'text-gray-400';
    }
  };

  const filteredEntries = logEntries.filter(entry => {
    const level = entry.level || 'info';
    return levelFilter[level as keyof typeof levelFilter];
  });

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-col gap-4 p-4 border-b">
        <div className="flex gap-4">
          <Select 
            value={selectedServer} 
            onValueChange={setSelectedServer}
            disabled={isStreaming}
          >
            <SelectTrigger className="w-[250px]" data-testid="select-server">
              <SelectValue placeholder="Select a server" />
            </SelectTrigger>
            <SelectContent>
              {servers?.map(server => (
                <SelectItem key={server.id} value={server.id}>
                  {server.name} ({server.host})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select 
            value={logPath} 
            onValueChange={setLogPath}
            disabled={isStreaming}
          >
            <SelectTrigger className="w-[250px]" data-testid="select-log-path">
              <SelectValue placeholder="Select log path" />
            </SelectTrigger>
            <SelectContent>
              {commonLogPaths.map(path => (
                <SelectItem key={path.path} value={path.path}>
                  {path.label}
                </SelectItem>
              ))}
              <SelectItem value="custom">Custom path...</SelectItem>
            </SelectContent>
          </Select>

          {logPath === 'custom' && (
            <Input
              placeholder="Enter custom log path"
              value={customPath}
              onChange={(e) => setCustomPath(e.target.value)}
              disabled={isStreaming}
              className="w-[300px]"
              data-testid="input-custom-path"
            />
          )}

          <div className="flex gap-2 ml-auto">
            {!isStreaming ? (
              <Button 
                onClick={handleStartStream}
                disabled={!selectedServer || (!logPath && !customPath)}
                data-testid="button-start-stream"
              >
                <Play className="w-4 h-4 mr-2" />
                Start Stream
              </Button>
            ) : (
              <>
                <Button
                  onClick={handleTogglePause}
                  variant="outline"
                  data-testid="button-pause-resume"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4 mr-2" />
                      Pause
                    </>
                  )}
                </Button>
                <Button
                  onClick={handleStopStream}
                  variant="destructive"
                  data-testid="button-stop-stream"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Stop
                </Button>
              </>
            )}
            <Button
              onClick={handleClearLogs}
              variant="outline"
              disabled={logEntries.length === 0}
              data-testid="button-clear"
            >
              Clear
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <Label>Filter by level:</Label>
          <div className="flex items-center gap-4">
            {Object.entries(levelFilter).map(([level, enabled]) => (
              <div key={level} className="flex items-center gap-2">
                <Checkbox
                  id={`filter-${level}`}
                  checked={enabled}
                  onCheckedChange={(checked) => 
                    setLevelFilter(prev => ({ ...prev, [level]: checked as boolean }))
                  }
                  data-testid={`checkbox-filter-${level}`}
                />
                <Label 
                  htmlFor={`filter-${level}`}
                  className={`cursor-pointer ${getLevelColor(level)}`}
                >
                  {level.toUpperCase()}
                </Label>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Checkbox
              id="auto-scroll"
              checked={autoScroll}
              onCheckedChange={(checked) => setAutoScroll(checked as boolean)}
              data-testid="checkbox-auto-scroll"
            />
            <Label htmlFor="auto-scroll" className="cursor-pointer">
              Auto-scroll
            </Label>
          </div>
        </div>

        {isStreaming && (
          <div className="flex items-center gap-2">
            <Badge variant={isPaused ? "secondary" : "default"}>
              {isPaused ? 'Paused' : 'Streaming'}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {filteredEntries.length} entries shown
            </span>
          </div>
        )}
      </div>

      <ScrollArea className="flex-1 p-4 font-mono text-sm">
        <div ref={scrollRef} className="space-y-1">
          {filteredEntries.map((entry, index) => (
            <div 
              key={`${entry.id}-${index}`}
              className="flex items-start gap-2 hover:bg-muted/50 p-1 rounded"
              data-testid={`log-entry-${index}`}
            >
              {getLevelIcon(entry.level || 'info')}
              <span className="text-muted-foreground min-w-[180px]">
                {new Date(entry.timestamp).toLocaleTimeString()}
              </span>
              <span className={`flex-1 break-all ${getLevelColor(entry.level || 'info')}`}>
                {entry.message}
              </span>
            </div>
          ))}
          {filteredEntries.length === 0 && isStreaming && !isPaused && (
            <div className="text-center text-muted-foreground py-8">
              Waiting for log entries...
            </div>
          )}
          {filteredEntries.length === 0 && !isStreaming && (
            <div className="text-center text-muted-foreground py-8">
              Start a log stream to view logs in real-time
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}