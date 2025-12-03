import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import ServerCard from "@/components/ServerCard";
import ScreenSessionCard from "@/components/ScreenSessionCard";
import CommandHistoryItem from "@/components/CommandHistoryItem";
import AddServerDialog, { ServerFormData } from "@/components/AddServerDialog";
import EditServerDialog from "@/components/EditServerDialog";
import ThemeToggle from "@/components/ThemeToggle";
import UserMenu from "@/components/UserMenu";
import PlanUsageCard from "@/components/PlanUsageCard";
import UpgradePrompt from "@/components/UpgradePrompt";
import TrialBanner from "@/components/TrialBanner";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { isFeatureAvailable, getSuggestedUpgradePlan, type FeatureKey, type PlanType } from "@/lib/feature-gates";
import { Plus, Search, Terminal, Server as ServerIcon, History, Monitor, Zap, Code, Activity, AlertTriangle, FolderOpen, Lock } from "lucide-react";
import type { Server, CommandHistory, ScreenSession } from "@shared/schema";
import AutomationPanel from "@/components/AutomationPanel";
import SessionOutputDialog from "@/components/SessionOutputDialog";
import SessionExecuteDialog from "@/components/SessionExecuteDialog";
import CommandSnippets from "@/components/CommandSnippets";
import ServerMonitoring from "@/components/ServerMonitoring";
import FileManager from "@/components/FileManager";
import FileEditor from "@/components/FileEditor";
import MultiTerminal from "@/components/MultiTerminal";
import SessionRecorder from "@/components/SessionRecorder";
import SessionPlayer from "@/components/SessionPlayer";
import { Film, FileText } from "lucide-react";
import LogViewer from "@/components/LogViewer";
import LogSearch from "@/components/LogSearch";
import LogAnalytics from "@/components/LogAnalytics";

export default function Dashboard() {
  const [addServerOpen, setAddServerOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<Server | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("terminal");
  const [viewOutputSession, setViewOutputSession] = useState<{ id: string; name: string } | null>(null);
  const [executeInSession, setExecuteInSession] = useState<{ id: string; name: string } | null>(null);
  const [editingFile, setEditingFile] = useState<string | null>(null);
  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [playingRecordingId, setPlayingRecordingId] = useState<string | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<{ feature: FeatureKey; plan: PlanType } | null>(null);
  const { toast } = useToast();

  // Get current workspace usage and plan
  const { data: usageData } = useQuery({
    queryKey: ['/api/workspace/usage'],
    refetchInterval: 30000,
  });
  
  const currentPlan = (usageData?.plan || 'free') as PlanType;

  const { data: servers = [], isLoading: serversLoading } = useQuery<Server[]>({
    queryKey: ["/api/servers"],
    queryFn: api.servers.getAll,
  });

  // Fix connection state synchronization on startup
  // Reset any "connected" status that isn't actually connected
  useEffect(() => {
    if (servers.length > 0 && !activeServerId) {
      // On initial load, all servers should be disconnected unless
      // we have an active connection maintained by the SSH manager
      servers.forEach((server) => {
        if (server.status === "connected") {
          // The server shows as connected but we don't have an active connection
          // This means the UI is out of sync with the actual state
          queryClient.setQueryData(["/api/servers"], (oldData: Server[] | undefined) => {
            if (!oldData) return oldData;
            return oldData.map((s) =>
              s.id === server.id ? { ...s, status: "disconnected" } : s
            );
          });
        }
      });
    }
  }, [servers.length]); // Only run when servers are initially loaded

  const { data: commandHistory = [] } = useQuery<CommandHistory[]>({
    queryKey: ["/api/servers", activeServerId, "history"],
    queryFn: () => activeServerId ? api.history.get(activeServerId) : Promise.resolve([]),
    enabled: !!activeServerId,
  });

  const { data: screenSessions = [], error: sessionsError } = useQuery<ScreenSession[]>({
    queryKey: ["/api/servers", activeServerId, "sessions"],
    queryFn: async () => {
      if (!activeServerId) return [];
      try {
        return await api.sessions.list(activeServerId);
      } catch (err: any) {
        // Handle 503 errors gracefully - don't show toast for expected disconnection errors
        if (err.status === 503) {
          // Return empty array for disconnected servers
          return [];
        }
        throw err;
      }
    },
    enabled: !!activeServerId,
    refetchInterval: 5000,
    retry: (failureCount, err: any) => {
      // Don't retry 503 errors
      if (err?.status === 503) return false;
      return failureCount < 3;
    },
  });

  // Check if we have a connection error
  const isServerDisconnected = sessionsError && (sessionsError as any).status === 503;

  const createServerMutation = useMutation({
    mutationFn: api.servers.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers"] });
      setAddServerOpen(false);
      toast({ title: "Server added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add server", variant: "destructive" });
    },
  });

  const deleteServerMutation = useMutation({
    mutationFn: api.servers.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers"] });
      toast({ title: "Server deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete server", variant: "destructive" });
    },
  });

  const connectMutation = useMutation({
    mutationFn: api.servers.connect,
    onSuccess: async (_, serverId) => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers"] });
      setActiveServerId(serverId);
      toast({ title: "Connected to server" });
    },
    onError: (error: Error) => {
      toast({ title: "Connection failed", description: error.message, variant: "destructive" });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: api.servers.disconnect,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers"] });
      setActiveServerId(null);
      toast({ title: "Disconnected from server" });
    },
    onError: (error: Error) => {
      toast({ title: "Disconnect failed", description: error.message, variant: "destructive" });
    },
  });

  const updateServerMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ServerFormData> }) =>
      api.servers.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers"] });
      setEditingServer(null);
      toast({ title: "Server updated successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update server", description: error.message, variant: "destructive" });
    },
  });

  // Removed executeMutation - now using WebSocket for real-time command execution

  const killSessionMutation = useMutation({
    mutationFn: api.sessions.kill,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers", activeServerId, "sessions"] });
      toast({ title: "Session terminated" });
    },
    onError: () => {
      toast({ title: "Failed to kill session", variant: "destructive" });
    },
  });

  const createSessionMutation = useMutation({
    mutationFn: ({ serverId, name, command }: { serverId: string; name: string; command?: string }) =>
      api.sessions.create(serverId, name, command),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers", activeServerId, "sessions"] });
      toast({ title: "Screen session created" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create session", description: error.message, variant: "destructive" });
    },
  });

  const handleAddServer = (data: ServerFormData) => {
    createServerMutation.mutate(data);
  };

  const handleConnectServer = async (id: string) => {
    const server = servers.find((s) => s.id === id);
    if (!server) return;

    if (server.status === "connected") {
      // Server is already connected via SSH
      setActiveServerId(id);
      return;
    }

    connectMutation.mutate(id);
  };

  const handleDisconnectServer = (id: string) => {
    disconnectMutation.mutate(id);
  };

  const handleOpenTerminal = async (id: string) => {
    const server = servers.find((s) => s.id === id);
    if (server && server.status === "connected") {
      setActiveServerId(id);
      setActiveTab("terminal");
    }
  };

  const handleEditServer = (id: string) => {
    const server = servers.find((s) => s.id === id);
    if (server) {
      setEditingServer(server);
    }
  };

  const handleUpdateServer = (data: { name: string; username: string; password?: string }) => {
    if (!editingServer) return;
    
    const updateData: Partial<ServerFormData> = {
      name: data.name,
      username: data.username,
    };
    
    if (data.password) {
      updateData.password = data.password;
    }
    
    updateServerMutation.mutate({ id: editingServer.id, data: updateData });
  };


  const handleViewSessionOutput = (sessionId: string) => {
    const session = screenSessions.find(s => s.id === sessionId);
    if (session) {
      setViewOutputSession({ id: sessionId, name: session.name });
    }
  };

  const handleExecuteInSession = (sessionId: string) => {
    const session = screenSessions.find(s => s.id === sessionId);
    if (session) {
      setExecuteInSession({ id: sessionId, name: session.name });
    }
  };

  const filteredServers = servers.filter(
    (server) =>
      server.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      server.host.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const connectedServer = servers.find((s) => s.id === activeServerId);

  const formatUptime = (createdAt: Date): string => {
    const now = new Date();
    const created = new Date(createdAt);
    const diff = now.getTime() - created.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  };

  // Map tab values to feature keys
  const tabFeatureMap: Record<string, FeatureKey> = {
    terminal: 'terminal',
    sessions: 'sessions',
    monitoring: 'monitoring',
    history: 'history',
    files: 'fileManager',
    snippets: 'snippets',
    automation: 'automation',
    recordings: 'sessionRecording',
    logs: 'logAggregation'
  };

  // Handle tab change with feature checking
  const handleTabChange = (value: string) => {
    const feature = tabFeatureMap[value];
    
    if (!feature || isFeatureAvailable(feature, currentPlan)) {
      setActiveTab(value);
    } else {
      // Show upgrade prompt for locked features
      const suggestedPlan = getSuggestedUpgradePlan(feature, currentPlan);
      if (suggestedPlan) {
        setUpgradePrompt({ feature, plan: suggestedPlan });
      }
    }
  };

  return (
    <div className="flex h-screen bg-background">
      <div className="w-80 border-r flex flex-col">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Terminal className="w-5 h-5 text-primary" />
              <h1 className="font-mono font-semibold text-lg" data-testid="text-app-title">
                SSH Panel
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <UserMenu />
              <ThemeToggle />
            </div>
          </div>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search servers..."
              className="pl-9 font-mono"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="input-search-servers"
            />
          </div>
          <Button
            className="w-full"
            onClick={() => {
              // Check if user has reached server limit
              const serverLimit = currentPlan === 'free' ? 2 : currentPlan === 'pro' ? 10 : null;
              
              if (serverLimit && usageData?.serverCount >= serverLimit) {
                // Show upgrade prompt when at server limit
                const suggestedPlan = currentPlan === 'free' ? 'pro' : 'enterprise';
                setUpgradePrompt({ 
                  feature: 'terminal' as FeatureKey, 
                  plan: suggestedPlan as PlanType 
                });
                toast({
                  title: "Server Limit Reached",
                  description: `You've reached the maximum of ${serverLimit} servers for your ${currentPlan.toUpperCase()} plan.`,
                  variant: "destructive"
                });
              } else {
                setAddServerOpen(true);
              }
            }}
            data-testid="button-add-server"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Server
          </Button>
        </div>

        <ScrollArea className="flex-1 p-4">
          {serversLoading ? (
            <p className="text-sm text-muted-foreground">Loading servers...</p>
          ) : filteredServers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No servers found</p>
          ) : (
            <div className="space-y-3">
              {filteredServers.map((server) => (
                <ServerCard
                  key={server.id}
                  id={server.id}
                  name={server.name}
                  host={server.host}
                  port={server.port}
                  username={server.username}
                  status={server.status as "connected" | "disconnected" | "connecting"}
                  lastActive={server.lastActive ? new Date(server.lastActive).toLocaleString() : undefined}
                  onConnect={handleConnectServer}
                  onDisconnect={handleDisconnectServer}
                  onOpen={handleOpenTerminal}
                  onEdit={handleEditServer}
                  onDelete={(id) => deleteServerMutation.mutate(id)}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      <div className="flex-1 flex flex-col">
        <div className="border-b p-3">
          <TrialBanner />
          <div className="flex items-center justify-between mb-3">
            <PlanUsageCard compact />
          </div>
          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList data-testid="tabs-main">
              <TabsTrigger value="terminal" data-testid="tab-terminal">
                <Terminal className="w-4 h-4 mr-2" />
                Terminal
                {!isFeatureAvailable('terminal', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
              <TabsTrigger value="sessions" data-testid="tab-sessions">
                <Monitor className="w-4 h-4 mr-2" />
                Screen Sessions
                {!isFeatureAvailable('sessions', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
              <TabsTrigger value="monitoring" data-testid="tab-monitoring">
                <Activity className="w-4 h-4 mr-2" />
                Monitoring
                {!isFeatureAvailable('monitoring', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
              <TabsTrigger value="history" data-testid="tab-history">
                <History className="w-4 h-4 mr-2" />
                History
                {!isFeatureAvailable('history', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
              <TabsTrigger value="files" data-testid="tab-files">
                <FolderOpen className="w-4 h-4 mr-2" />
                Files
                {!isFeatureAvailable('fileManager', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
              <TabsTrigger value="snippets" data-testid="tab-snippets">
                <Code className="w-4 h-4 mr-2" />
                Snippets
                {!isFeatureAvailable('snippets', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
              <TabsTrigger value="automation" data-testid="tab-automation">
                <Zap className="w-4 h-4 mr-2" />
                Automation
                {!isFeatureAvailable('automation', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
              <TabsTrigger value="recordings" data-testid="tab-recordings">
                <Film className="w-4 h-4 mr-2" />
                Recordings
                {!isFeatureAvailable('sessionRecording', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
              <TabsTrigger value="logs" data-testid="tab-logs">
                <FileText className="w-4 h-4 mr-2" />
                Logs
                {!isFeatureAvailable('logAggregation', currentPlan) && <Lock className="w-3 h-3 ml-1" />}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex-1 overflow-hidden">
          <Tabs value={activeTab} className="h-full">
            <TabsContent value="terminal" className="h-full m-0">
              <MultiTerminal 
                servers={servers}
                connectedServerId={activeServerId}
              />
            </TabsContent>

            <TabsContent value="sessions" className="h-full m-0 p-4">
              <Card className="h-full">
                <div className="p-4 border-b flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <h2 className="font-mono font-medium flex items-center gap-2">
                      <Monitor className="w-4 h-4" />
                      Active Screen Sessions
                    </h2>
                    {connectedServer && (
                      <Badge variant={connectedServer.status === "connected" ? "default" : "destructive"}>
                        {connectedServer.status === "connected" ? "Connected" : "Disconnected"}
                      </Badge>
                    )}
                  </div>
                  {connectedServer && connectedServer.status === "connected" ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        const sessionName = prompt("Enter session name:");
                        if (sessionName) {
                          createSessionMutation.mutate({ 
                            serverId: connectedServer.id, 
                            name: sessionName 
                          });
                        }
                      }}
                      data-testid="button-create-session"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      New Session
                    </Button>
                  ) : connectedServer ? (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span>
                            <Button
                              size="sm"
                              disabled
                              data-testid="button-create-session-disabled"
                            >
                              <Plus className="w-3 h-3 mr-1" />
                              New Session
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Connect to server to create sessions</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ) : null}
                </div>
                <ScrollArea className="h-[calc(100%-60px)] p-4">
                  {!connectedServer ? (
                    <p className="text-sm text-muted-foreground">Connect to a server to view sessions</p>
                  ) : connectedServer.status !== "connected" ? (
                    <Alert className="max-w-md mx-auto">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        Server is not connected. Please reconnect to view and manage screen sessions.
                      </AlertDescription>
                    </Alert>
                  ) : screenSessions.length === 0 ? (
                    <div className="text-center py-8">
                      <Monitor className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">No active screen sessions</p>
                      <p className="text-xs text-muted-foreground mt-1">Create a new session to get started</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {screenSessions.map((session) => (
                        <ScreenSessionCard
                          key={session.id}
                          id={session.id}
                          name={session.name}
                          pid={session.pid}
                          status={session.status as "attached" | "detached" | "running"}
                          uptime={formatUptime(session.createdAt)}
                          command={session.command || undefined}
                          isDisconnected={connectedServer?.status !== "connected"}
                          onViewOutput={(id) => handleViewSessionOutput(id)}
                          onExecute={(id) => handleExecuteInSession(id)}
                          onKill={(id) => killSessionMutation.mutate(id)}
                        />
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </Card>
            </TabsContent>

            <TabsContent value="monitoring" className="h-full m-0 p-4">
              <ServerMonitoring
                serverId={activeServerId || ''}
                serverName={connectedServer?.name || ''}
                isConnected={!!connectedServer && connectedServer.status === 'connected'}
              />
            </TabsContent>

            <TabsContent value="history" className="h-full m-0 p-4">
              <Card className="h-full">
                <div className="p-4 border-b">
                  <h2 className="font-mono font-medium flex items-center gap-2">
                    <History className="w-4 h-4" />
                    Command History
                  </h2>
                </div>
                <ScrollArea className="h-[calc(100%-60px)]">
                  {commandHistory.length === 0 ? (
                    <p className="text-sm text-muted-foreground p-4">No command history</p>
                  ) : (
                    commandHistory.map((item) => (
                      <CommandHistoryItem
                        key={item.id}
                        id={item.id}
                        command={item.command}
                        timestamp={new Date(item.executedAt)}
                        success={item.success}
                        output={item.output || undefined}
                        onExecute={() => {
                          // Command execution is now handled through MultiTerminal
                          toast({ 
                            title: "Use the terminal tab", 
                            description: "Commands are now executed through the multi-terminal interface"
                          });
                          setActiveTab("terminal");
                        }}
                      />
                    ))
                  )}
                </ScrollArea>
              </Card>
            </TabsContent>

            <TabsContent value="files" className="h-full m-0 p-4">
              {editingFile && connectedServer ? (
                <FileEditor
                  serverId={connectedServer.id}
                  filePath={editingFile}
                  onClose={() => setEditingFile(null)}
                />
              ) : (
                connectedServer && connectedServer.status === "connected" ? (
                  <FileManager
                    serverId={connectedServer.id}
                    onFileEdit={(path) => setEditingFile(path)}
                  />
                ) : (
                  <Card className="h-full flex items-center justify-center">
                    <div className="text-center p-8">
                      <FolderOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                      <h3 className="font-medium mb-2">Connect to a Server</h3>
                      <p className="text-sm text-muted-foreground">
                        Connect to a server to browse and manage files
                      </p>
                    </div>
                  </Card>
                )
              )}
            </TabsContent>

            <TabsContent value="snippets" className="h-full m-0 p-4">
              <CommandSnippets
                serverId={activeServerId || undefined}
                onInsertCommand={(command) => {
                  if (activeServerId) {
                    toast({ 
                      title: "Command copied", 
                      description: "Paste this command in any terminal session"
                    });
                    navigator.clipboard.writeText(command);
                    setActiveTab("terminal");
                  } else {
                    toast({ 
                      title: "No active connection", 
                      description: "Connect to a server first",
                      variant: "destructive" 
                    });
                  }
                }}
              />
            </TabsContent>

            <TabsContent value="automation" className="h-full m-0 p-4">
              <AutomationPanel
                servers={servers.map(s => ({ id: s.id, name: s.name }))}
              />
            </TabsContent>

            <TabsContent value="recordings" className="h-full m-0 p-4">
              {connectedServer && connectedServer.status === "connected" ? (
                <SessionRecorder
                  serverId={connectedServer.id}
                  sessionId={currentSessionId || `session-${connectedServer.id}-${Date.now()}`}
                  serverName={connectedServer.name}
                  onPlayRecording={(recordingId) => setPlayingRecordingId(recordingId)}
                />
              ) : (
                <Card className="h-full flex items-center justify-center">
                  <div className="text-center p-8">
                    <Film className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="font-medium mb-2">Connect to a Server</h3>
                    <p className="text-sm text-muted-foreground">
                      Connect to a server to manage and view recordings
                    </p>
                  </div>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="logs" className="h-full m-0">
              {connectedServer && connectedServer.status === "connected" ? (
                <Tabs defaultValue="viewer" className="h-full flex flex-col">
                  <div className="border-b px-4 py-2">
                    <TabsList>
                      <TabsTrigger value="viewer" data-testid="tab-logs-viewer">
                        <Terminal className="w-4 h-4 mr-2" />
                        Real-time Viewer
                      </TabsTrigger>
                      <TabsTrigger value="search" data-testid="tab-logs-search">
                        <Search className="w-4 h-4 mr-2" />
                        Search
                      </TabsTrigger>
                      <TabsTrigger value="analytics" data-testid="tab-logs-analytics">
                        <Activity className="w-4 h-4 mr-2" />
                        Analytics
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  
                  <TabsContent value="viewer" className="flex-1 m-0">
                    <LogViewer />
                  </TabsContent>
                  
                  <TabsContent value="search" className="flex-1 m-0">
                    <LogSearch />
                  </TabsContent>
                  
                  <TabsContent value="analytics" className="flex-1 m-0 overflow-auto">
                    <LogAnalytics />
                  </TabsContent>
                </Tabs>
              ) : (
                <Card className="h-full flex items-center justify-center">
                  <div className="text-center p-8">
                    <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="font-medium mb-2">Connect to a Server</h3>
                    <p className="text-sm text-muted-foreground">
                      Connect to a server to view and analyze logs
                    </p>
                  </div>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {playingRecordingId && (
        <SessionPlayer
          recordingId={playingRecordingId}
          onClose={() => setPlayingRecordingId(null)}
        />
      )}

      <AddServerDialog
        open={addServerOpen}
        onOpenChange={setAddServerOpen}
        onSave={handleAddServer}
        isLoading={createServerMutation.isPending}
      />

      <EditServerDialog
        open={!!editingServer}
        onOpenChange={(open) => !open && setEditingServer(null)}
        server={editingServer}
        onSave={handleUpdateServer}
        isLoading={updateServerMutation.isPending}
      />

      <SessionOutputDialog
        open={!!viewOutputSession}
        onOpenChange={(open) => !open && setViewOutputSession(null)}
        sessionId={viewOutputSession?.id || null}
        sessionName={viewOutputSession?.name}
      />

      <SessionExecuteDialog
        open={!!executeInSession}
        onOpenChange={(open) => !open && setExecuteInSession(null)}
        sessionId={executeInSession?.id || null}
        sessionName={executeInSession?.name}
      />

      <UpgradePrompt
        isOpen={!!upgradePrompt}
        onClose={() => setUpgradePrompt(null)}
        feature={upgradePrompt?.feature}
        suggestedPlan={upgradePrompt?.plan}
        currentPlan={currentPlan}
      />
    </div>
  );
}
