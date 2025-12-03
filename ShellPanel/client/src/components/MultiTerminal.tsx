import { useState, useEffect } from "react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import {
  SplitSquareHorizontal,
  SplitSquareVertical,
  X,
  Terminal,
  Send,
  Copy,
  Trash2,
  ServerIcon,
  Plus,
  Circle,
  Square,
  Bot,
  Sparkles,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import {
  terminalSessionManager,
  type TerminalSession,
} from "@/lib/terminal-session-manager";
import { TerminalOutput } from "@/components/TerminalPanel";
import type { Server } from "@shared/schema";

// AI Components
import CommandAssistant from "@/components/CommandAssistant";
import CommandSuggestions from "@/components/CommandSuggestions";
import NaturalLanguageBar from "@/components/NaturalLanguageBar";
import ErrorAnalyzer from "@/components/ErrorAnalyzer";
import CommandExplainer from "@/components/CommandExplainer";

interface MultiTerminalProps {
  servers: Server[];
  connectedServerId: string | null;
}

interface PanelNode {
  id: string;
  type: "terminal" | "group";
  sessionId?: string;
  direction?: "horizontal" | "vertical";
  children?: PanelNode[];
}

// Terminal pane component
function TerminalPane({
  session,
  servers,
  onClose,
  onSplit,
  onConnect,
}: {
  session: TerminalSession | null;
  servers: Server[];
  onClose: () => void;
  onSplit: (direction: "horizontal" | "vertical", serverId: string) => void;
  onConnect?: (serverId: string) => void;
}) {
  const [command, setCommand] = useState("");
  const [selectedServerId, setSelectedServerId] = useState<string>("");
  const [isRecording, setIsRecording] = useState(false);
  const [showAssistant, setShowAssistant] = useState(false);
  const [showNLBar, setShowNLBar] = useState(false);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [lastError, setLastError] = useState<string | undefined>(undefined);
  const [lastCommand, setLastCommand] = useState<string | undefined>(undefined);
  const { toast } = useToast();

  // Query recording status for this session
  const { data: recordingStatus } = useQuery<{ isRecording: boolean; recordingId?: string }>({
    queryKey: ["/api/recordings/session", session?.sessionId, "status"],
    enabled: !!session,
    refetchInterval: isRecording ? 1000 : false,
  });

  // Start recording mutation
  const startRecordingMutation = useMutation({
    mutationFn: async () => {
      if (!session) return;
      const response = await apiRequest("POST", "/api/recordings/start", {
        serverId: session.serverId,
        sessionId: session.sessionId,
        title: `Terminal recording - ${session.serverName}`,
      });
      return response;
    },
    onSuccess: () => {
      setIsRecording(true);
      queryClient.invalidateQueries({ queryKey: ["/api/recordings/session", session?.sessionId, "status"] });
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
      if (!session) return;
      const response = await apiRequest("POST", "/api/recordings/stop", {
        sessionId: session.sessionId,
      });
      return response;
    },
    onSuccess: () => {
      setIsRecording(false);
      queryClient.invalidateQueries({ queryKey: ["/api/recordings/session", session?.sessionId, "status"] });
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

  // Update recording status from query
  useEffect(() => {
    if (recordingStatus) {
      setIsRecording(recordingStatus.isRecording);
    }
  }, [recordingStatus]);

  // Track command history and detect errors
  useEffect(() => {
    if (session && session.outputs.length > 0) {
      const latestOutput = session.outputs[session.outputs.length - 1];
      
      // Update command history
      if (latestOutput.command && !commandHistory.includes(latestOutput.command)) {
        setCommandHistory(prev => [...prev.slice(-9), latestOutput.command]);
      }
      
      // Detect errors in output
      if (!latestOutput.success || latestOutput.output.toLowerCase().includes("error")) {
        setLastError(latestOutput.output);
        setLastCommand(latestOutput.command);
      }
    }
  }, [session?.outputs]);

  const connectedServers = servers.filter(s => s.status === "connected");

  const handleExecute = async (cmd?: string) => {
    const commandToExecute = cmd || command;
    if (session && commandToExecute.trim()) {
      const startTime = Date.now();
      const previousCmd = commandHistory[commandHistory.length - 1];
      
      try {
        await terminalSessionManager.executeCommand(session.sessionId, commandToExecute);
        setLastCommand(commandToExecute);
        setCommandHistory(prev => [...prev, commandToExecute]);
        
        // Track successful command execution for AI learning
        apiRequest("POST", "/api/ai/track", {
          serverId: session.serverId,
          command: commandToExecute,
          success: true,
          executionTime: Date.now() - startTime,
          sessionId: session.sessionId,
          previousCommand: previousCmd,
        }).catch(err => console.error("Failed to track command:", err));
        
        setCommand("");
      } catch (error: any) {
        // Track failed command execution
        apiRequest("POST", "/api/ai/track", {
          serverId: session.serverId,
          command: commandToExecute,
          success: false,
          executionTime: Date.now() - startTime,
          sessionId: session.sessionId,
          previousCommand: previousCmd,
          errorOutput: error.message,
        }).catch(err => console.error("Failed to track command:", err));
        
        setLastError(error.message);
      }
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      duration: 2000,
    });
  };

  const handleSplit = (direction: "horizontal" | "vertical") => {
    if (!selectedServerId) {
      toast({
        title: "Please select a server first",
        variant: "destructive",
      });
      return;
    }
    onSplit(direction, selectedServerId);
  };

  const handleClear = () => {
    if (session) {
      terminalSessionManager.clearOutputs(session.sessionId);
    }
  };

  if (!session) {
    // Empty pane - show server selection
    return (
      <Card className="flex flex-col h-full" data-testid="terminal-pane-empty">
        <div className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">New Terminal</span>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            data-testid="button-close-pane"
          >
            <X className="w-3 h-3" />
          </Button>
        </div>
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center space-y-4">
            <ServerIcon className="w-12 h-12 text-muted-foreground mx-auto" />
            <p className="text-sm text-muted-foreground">
              Select a server to connect
            </p>
            <Select value={selectedServerId} onValueChange={setSelectedServerId}>
              <SelectTrigger className="w-64" data-testid="select-server">
                <SelectValue placeholder="Choose a server" />
              </SelectTrigger>
              <SelectContent>
                {connectedServers.map((server) => (
                  <SelectItem key={server.id} value={server.id}>
                    {server.name} ({server.host})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedServerId && (
              <Button
                onClick={() => onConnect ? onConnect(selectedServerId) : onSplit("horizontal", selectedServerId)}
                variant="default"
                data-testid="button-connect"
              >
                <ServerIcon className="w-4 h-4 mr-2" />
                Connect
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col h-full" data-testid={`terminal-pane-${session.sessionId}`}>
      <div className="flex items-center justify-between p-3 border-b">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium font-mono">
            {session.serverName}
          </span>
          {session.isConnected ? (
            <Badge variant="default" className="text-xs">
              Connected
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-xs">
              Disconnected
            </Badge>
          )}
          {isRecording && (
            <Badge variant="destructive" className="text-xs animate-pulse">
              <Circle className="h-2 w-2 mr-1 fill-current" />
              REC
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant={showNLBar ? "default" : "ghost"}
                  onClick={() => setShowNLBar(!showNLBar)}
                  data-testid="button-natural-language"
                >
                  <Sparkles className="w-3 h-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Natural Language</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant={showAssistant ? "default" : "ghost"}
                  onClick={() => setShowAssistant(!showAssistant)}
                  data-testid="button-assistant"
                >
                  <Bot className="w-3 h-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>AI Assistant</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant={isRecording ? "destructive" : "ghost"}
                  onClick={() => isRecording ? stopRecordingMutation.mutate() : startRecordingMutation.mutate()}
                  disabled={!session.isConnected || startRecordingMutation.isPending || stopRecordingMutation.isPending}
                  data-testid={`button-record-${session.sessionId}`}
                >
                  {isRecording ? (
                    <Square className="w-3 h-3" />
                  ) : (
                    <Circle className="w-3 h-3 fill-red-500 text-red-500" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isRecording ? "Stop Recording" : "Start Recording"}</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleClear}
                  data-testid={`button-clear-${session.sessionId}`}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Clear Terminal</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onSplit("horizontal", session.serverId)}
                  data-testid={`button-split-h-${session.sessionId}`}
                >
                  <SplitSquareHorizontal className="w-3 h-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Split Horizontal</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onSplit("vertical", session.serverId)}
                  data-testid={`button-split-v-${session.sessionId}`}
                >
                  <SplitSquareVertical className="w-3 h-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Split Vertical</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            data-testid={`button-close-${session.sessionId}`}
          >
            <X className="w-3 h-3" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 p-4 bg-[#0d1117] font-mono text-sm">
        {session.outputs.length === 0 ? (
          <p className="text-muted-foreground text-xs" data-testid="text-no-output">
            No output yet. Execute a command to get started.
          </p>
        ) : (
          <div className="space-y-4" data-testid="container-outputs">
            {session.outputs.map((output) => (
              <div key={output.id} data-testid={`output-${output.id}`}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-chart-2">$ {output.command}</span>
                    <CommandExplainer 
                      command={output.command}
                      showTrigger={true}
                      onRelatedCommand={(cmd) => handleExecute(cmd)}
                    />
                  </div>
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
                  className={`whitespace-pre-wrap break-words text-xs leading-relaxed ${
                    output.success ? "text-chart-1" : "text-destructive"
                  }`}
                  data-testid={`text-output-${output.id}`}
                >
                  {output.output}
                </pre>
                {!output.success && (
                  <ErrorAnalyzer
                    output={output.output}
                    command={output.command}
                    serverId={session.serverId}
                    onApplyFix={handleExecute}
                    autoDetect={true}
                  />
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {output.timestamp.toLocaleTimeString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {showNLBar && (
        <div className="border-t">
          <NaturalLanguageBar
            onExecute={handleExecute}
            serverId={session.serverId}
            previousCommands={commandHistory}
            className="border-0 rounded-none"
            expanded={false}
          />
        </div>
      )}

      <div className="p-3 border-t">
        <div className="flex gap-2">
          <div className="flex-1">
            <CommandSuggestions
              value={command}
              onChange={setCommand}
              onSelect={handleExecute}
              serverId={session.serverId}
              previousCommands={commandHistory}
              placeholder="Enter command..."
              disabled={!session.isConnected}
              className="font-mono text-sm"
            />
          </div>
          <Button 
            onClick={() => handleExecute()} 
            disabled={!session.isConnected}
            data-testid={`button-execute-${session.sessionId}`}
          >
            <Send className="w-4 h-4 mr-1" />
            Execute
          </Button>
        </div>
      </div>

      {showAssistant && (
        <CommandAssistant
          serverId={session.serverId}
          isOpen={showAssistant}
          onClose={() => setShowAssistant(false)}
          onExecute={handleExecute}
          previousCommands={commandHistory}
          lastError={lastError}
          lastCommand={lastCommand}
        />
      )}
    </Card>
  );
}

export default function MultiTerminal({ servers, connectedServerId }: MultiTerminalProps) {
  const [panels, setPanels] = useState<PanelNode>({
    id: "root",
    type: "terminal",
    sessionId: undefined,
  });
  const [sessions, setSessions] = useState<Map<string, TerminalSession>>(new Map());
  const { toast } = useToast();

  // Subscribe to session updates
  useEffect(() => {
    const unsubscribe = terminalSessionManager.onSessionUpdate((sessionId, session) => {
      setSessions((prev) => {
        const newSessions = new Map(prev);
        newSessions.set(sessionId, session);
        return newSessions;
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      terminalSessionManager.closeAllSessions();
    };
  }, []);

  const createNewSession = async (serverId: string): Promise<string | null> => {
    const server = servers.find((s) => s.id === serverId);
    if (!server) {
      toast({
        title: "Server not found",
        variant: "destructive",
      });
      return null;
    }

    if (server.status !== "connected") {
      toast({
        title: "Server is not connected",
        description: "Please connect to the server first",
        variant: "destructive",
      });
      return null;
    }

    if (!terminalSessionManager.canCreateMoreSessions()) {
      toast({
        title: "Maximum sessions reached",
        description: "You can have up to 4 terminal sessions",
        variant: "destructive",
      });
      return null;
    }

    try {
      const sessionId = await terminalSessionManager.createSession(serverId, server.name);
      return sessionId;
    } catch (error) {
      toast({
        title: "Failed to create session",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
      return null;
    }
  };

  const splitPanel = async (
    node: PanelNode,
    direction: "horizontal" | "vertical",
    serverId: string
  ): Promise<PanelNode> => {
    if (node.type === "terminal") {
      // Create new session for the new pane
      const newSessionId = await createNewSession(serverId);
      if (!newSessionId) {
        return node;
      }

      // Convert terminal to group with two terminals
      return {
        id: node.id,
        type: "group",
        direction,
        children: [
          {
            id: `${node.id}-1`,
            type: "terminal",
            sessionId: node.sessionId,
          },
          {
            id: `${node.id}-2`,
            type: "terminal",
            sessionId: newSessionId,
          },
        ],
      };
    }
    return node;
  };

  const closePanel = (node: PanelNode, targetId: string): PanelNode | null => {
    if (node.type === "terminal") {
      if (node.id === targetId) {
        // Close this terminal's session
        if (node.sessionId) {
          terminalSessionManager.closeSession(node.sessionId);
        }
        return null;
      }
      return node;
    }

    if (node.type === "group" && node.children) {
      const updatedChildren = node.children
        .map((child) => closePanel(child, targetId))
        .filter((child) => child !== null) as PanelNode[];

      if (updatedChildren.length === 0) {
        return null;
      }
      if (updatedChildren.length === 1) {
        // Flatten the group if only one child remains
        return updatedChildren[0];
      }
      return { ...node, children: updatedChildren };
    }

    return node;
  };

  const handleSplit = async (
    panelId: string,
    direction: "horizontal" | "vertical",
    serverId: string
  ) => {
    const updateNode = async (node: PanelNode): Promise<PanelNode> => {
      if (node.id === panelId) {
        return await splitPanel(node, direction, serverId);
      }
      if (node.type === "group" && node.children) {
        const updatedChildren = await Promise.all(
          node.children.map((child) => updateNode(child))
        );
        return { ...node, children: updatedChildren };
      }
      return node;
    };

    const updatedPanels = await updateNode(panels);
    setPanels(updatedPanels);
  };

  const handleClose = (panelId: string) => {
    const updatedPanels = closePanel(panels, panelId);
    if (!updatedPanels) {
      // If all panels are closed, create a new empty panel
      setPanels({
        id: "root",
        type: "terminal",
        sessionId: undefined,
      });
    } else {
      setPanels(updatedPanels);
    }
  };

  const handleConnect = async (panelId: string, serverId: string) => {
    // Create a new session for the selected server
    const sessionId = await createNewSession(serverId);
    if (!sessionId) {
      return; // Failed to create session
    }

    // Update the panel to connect it to the new session
    const updateNode = (node: PanelNode): PanelNode => {
      if (node.type === "terminal" && node.id === panelId) {
        // Found the panel, update its sessionId
        return { ...node, sessionId };
      }
      if (node.type === "group" && node.children) {
        // Recursively search children
        return {
          ...node,
          children: node.children.map(child => updateNode(child))
        };
      }
      return node;
    };

    const updatedPanels = updateNode(panels);
    setPanels(updatedPanels);
  };

  const renderPanel = (node: PanelNode): JSX.Element => {
    if (node.type === "terminal") {
      const session = node.sessionId ? sessions.get(node.sessionId) : null;
      return (
        <TerminalPane
          key={node.id}
          session={session || null}
          servers={servers}
          onClose={() => handleClose(node.id)}
          onSplit={(direction, serverId) => handleSplit(node.id, direction, serverId)}
          onConnect={(serverId) => handleConnect(node.id, serverId)}
        />
      );
    }

    if (node.type === "group" && node.children && node.children.length > 0) {
      return (
        <ResizablePanelGroup
          direction={node.direction || "horizontal"}
          className="h-full"
          data-testid={`panel-group-${node.id}`}
        >
          {node.children.map((child, index) => (
            <ResizablePanel
              key={child.id}
              defaultSize={100 / node.children!.length}
              minSize={20}
            >
              {index > 0 && <ResizableHandle withHandle />}
              {renderPanel(child)}
            </ResizablePanel>
          ))}
        </ResizablePanelGroup>
      );
    }

    return <div>Invalid panel structure</div>;
  };

  // Handle initial connection when connectedServerId is set
  useEffect(() => {
    if (connectedServerId && panels.type === "terminal" && !panels.sessionId) {
      createNewSession(connectedServerId).then((sessionId) => {
        if (sessionId) {
          setPanels({ ...panels, sessionId });
        }
      });
    }
  }, [connectedServerId]);

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-2 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">
            Multi-Terminal ({terminalSessionManager.getSessionCount()}/4 sessions)
          </span>
        </div>
        <div className="flex items-center gap-2">
          {terminalSessionManager.canCreateMoreSessions() && servers.some(s => s.status === "connected") && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const firstConnected = servers.find(s => s.status === "connected");
                if (firstConnected) {
                  handleSplit("root", "horizontal", firstConnected.id);
                }
              }}
              data-testid="button-add-terminal"
            >
              <Plus className="w-3 h-3 mr-1" />
              Add Terminal
            </Button>
          )}
        </div>
      </div>
      <div className="flex-1 p-2">
        {renderPanel(panels)}
      </div>
    </div>
  );
}