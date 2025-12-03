import { useEffect, useRef, useState, useCallback } from 'react';
import { TerminalWebSocket, type TerminalMessage } from '@/lib/websocket';
import { TerminalOutput } from '@/components/TerminalPanel';

export function useTerminalWebSocket() {
  const wsRef = useRef<TerminalWebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [outputs, setOutputs] = useState<TerminalOutput[]>([]);
  const [activeServerId, setActiveServerId] = useState<string | null>(null);

  // Connect to WebSocket for a specific server
  const connect = useCallback(async (serverId: string) => {
    // Disconnect from previous server if any
    if (wsRef.current) {
      wsRef.current.disconnect();
      wsRef.current = null;
    }

    // Clear previous outputs when switching servers
    setOutputs([]);
    setActiveServerId(serverId);

    try {
      const ws = new TerminalWebSocket();
      await ws.connect(serverId);
      
      // Set up message handler
      const unsubscribe = ws.onMessage((message: TerminalMessage) => {
        if (message.type === 'output' && message.command && message.output !== undefined) {
          const newOutput: TerminalOutput = {
            id: Date.now().toString(),
            command: message.command,
            output: message.output || '',
            timestamp: message.timestamp ? new Date(message.timestamp) : new Date(),
            success: message.success !== undefined ? message.success : true,
          };
          
          setOutputs(prev => {
            // Replace temporary output with actual output
            const existingIndex = prev.findIndex(
              o => o.command === message.command && o.output === ''
            );
            
            if (existingIndex >= 0) {
              const updated = [...prev];
              updated[existingIndex] = newOutput;
              return updated;
            }
            
            return [...prev, newOutput];
          });
        } else if (message.type === 'error') {
          console.error('WebSocket error:', message.error);
          const errorOutput: TerminalOutput = {
            id: Date.now().toString(),
            command: '',
            output: `Error: ${message.error}`,
            timestamp: new Date(),
            success: false,
          };
          setOutputs(prev => [...prev, errorOutput]);
        }
      });

      wsRef.current = ws;
      setIsConnected(true);
      
      return () => {
        unsubscribe();
      };
    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
      setIsConnected(false);
      throw error;
    }
  }, []);

  // Disconnect WebSocket
  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.disconnect();
      wsRef.current = null;
      setIsConnected(false);
      setActiveServerId(null);
      setOutputs([]);
    }
  }, []);

  // Execute command through WebSocket
  const executeCommand = useCallback((command: string) => {
    if (!wsRef.current || !command.trim()) {
      return;
    }

    // Add temporary output immediately for user feedback
    const tempOutput: TerminalOutput = {
      id: `temp-${Date.now()}`,
      command,
      output: '',
      timestamp: new Date(),
      success: true,
    };
    setOutputs(prev => [...prev, tempOutput]);

    // Send command through WebSocket
    wsRef.current.send({
      type: 'execute',
      command: command.trim(),
    });
  }, []);

  // Clear terminal outputs
  const clearOutputs = useCallback(() => {
    setOutputs([]);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.disconnect();
      }
    };
  }, []);

  return {
    isConnected,
    activeServerId,
    outputs,
    connect,
    disconnect,
    executeCommand,
    clearOutputs,
  };
}