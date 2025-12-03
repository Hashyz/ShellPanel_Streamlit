import { Client, ClientChannel } from "ssh2";
import type { 
  LogStream, 
  InsertLogStream, 
  UpdateLogStream,
  LogEntry,
  InsertLogEntry,
  Server
} from "@shared/schema";
import type { MongoStorage } from "./mongo-storage";
import { sshManager } from "./ssh-manager";
import { storage } from "./storage";
import { ObjectId } from 'mongodb';

interface ActiveStream {
  streamId: string;
  serverId: string;
  logPath: string;
  stream?: ClientChannel;
  buffer: InsertLogEntry[];
  bufferTimer?: NodeJS.Timeout;
  lastFlush: Date;
  isPaused: boolean;
}

export class LogAggregator {
  private activeStreams: Map<string, ActiveStream> = new Map();
  private storage: MongoStorage;
  private wsCallback?: (data: any) => void;
  private flushInterval: number = 2000; // Flush buffer every 2 seconds
  private maxBufferSize: number = 100; // Flush when buffer reaches 100 entries
  
  constructor(mongoStorage: MongoStorage) {
    this.storage = mongoStorage;
    
    // Cleanup interval for stale streams
    setInterval(() => this.cleanupStaleStreams(), 30000);
  }

  setWebSocketCallback(callback: (data: any) => void) {
    this.wsCallback = callback;
  }

  async startTailing(serverId: string, logPath: string, type: 'syslog' | 'application' | 'custom' = 'custom'): Promise<LogStream> {
    try {
      // Check if server is connected
      if (!sshManager.isConnected(serverId)) {
        throw new Error("Server is not connected");
      }

      // Get server info
      const server = await this.storage.getServer(serverId);
      if (!server) {
        throw new Error("Server not found");
      }

      // Check if stream already exists
      const existingStream = Array.from(this.activeStreams.values())
        .find(s => s.serverId === serverId && s.logPath === logPath);
      
      if (existingStream) {
        // Resume if paused
        if (existingStream.isPaused) {
          existingStream.isPaused = false;
          await this.storage.updateLogStream(existingStream.streamId, { status: 'active' });
        }
        
        const stream = await this.storage.getLogStream(existingStream.streamId);
        if (stream) return stream;
      }

      // Create new log stream in database
      const streamData: InsertLogStream = {
        serverId,
        serverName: server.name,
        logPath,
        type,
        status: 'active'
      };
      
      const logStream = await this.storage.createLogStream(streamData);
      
      // Start tailing the log file
      const activeStream: ActiveStream = {
        streamId: logStream.id,
        serverId,
        logPath,
        buffer: [],
        lastFlush: new Date(),
        isPaused: false
      };

      // Get SSH connection
      const conn = sshManager.getConnection(serverId);
      if (!conn) {
        throw new Error("SSH connection not found");
      }

      // Execute tail command with -n 0 to start from end of file
      const tailCmd = `tail -F -n 50 ${logPath} 2>&1`;
      
      conn.client.exec(tailCmd, (err: Error | undefined, stream: ClientChannel) => {
        if (err) {
          console.error(`Failed to start tailing ${logPath}:`, err);
          this.stopTailing(logStream.id);
          return;
        }

        activeStream.stream = stream;
        
        // Set encoding
        stream.setEncoding('utf8');
        
        // Handle incoming log data
        let buffer = '';
        stream.on('data', (chunk: string) => {
          if (activeStream.isPaused) return;
          
          buffer += chunk;
          const lines = buffer.split('\n');
          
          // Keep the last incomplete line in buffer
          buffer = lines.pop() || '';
          
          for (const line of lines) {
            if (line.trim()) {
              this.processLogLine(activeStream, line);
            }
          }
        });

        stream.on('close', () => {
          console.log(`Log stream closed for ${logPath}`);
          this.stopTailing(logStream.id);
        });

        stream.on('error', (err: Error) => {
          console.error(`Log stream error for ${logPath}:`, err);
          this.stopTailing(logStream.id);
        });
      });

      // Setup buffer flush timer
      activeStream.bufferTimer = setInterval(() => {
        this.flushBuffer(activeStream);
      }, this.flushInterval);

      this.activeStreams.set(logStream.id, activeStream);
      
      return logStream;
    } catch (error) {
      console.error(`Failed to start tailing:`, error);
      throw error;
    }
  }

  private processLogLine(activeStream: ActiveStream, line: string) {
    const logEntry = this.parseLogLine(activeStream, line);
    
    // Add to buffer
    activeStream.buffer.push(logEntry);
    
    // Send via WebSocket immediately for real-time display
    if (this.wsCallback) {
      this.wsCallback({
        type: 'log:entry',
        data: {
          ...logEntry,
          id: new ObjectId().toString(),
          streamId: activeStream.streamId
        }
      });
    }
    
    // Flush if buffer is full
    if (activeStream.buffer.length >= this.maxBufferSize) {
      this.flushBuffer(activeStream);
    }
  }

  private parseLogLine(activeStream: ActiveStream, line: string): InsertLogEntry {
    // Parse common log formats
    let timestamp = new Date();
    let level: 'debug' | 'info' | 'warn' | 'error' | 'fatal' = 'info';
    let message = line;
    let metadata: any = { raw: line };

    // Try to parse syslog format
    // Example: Nov  3 12:34:56 hostname service[1234]: message
    const syslogMatch = line.match(/^(\w+\s+\d+\s+[\d:]+)\s+(\S+)\s+(\S+?)(?:\[(\d+)\])?: (.*)$/);
    if (syslogMatch) {
      const [, dateStr, host, service, pid, msg] = syslogMatch;
      // Parse date (year is missing in syslog, use current year)
      const currentYear = new Date().getFullYear();
      timestamp = new Date(`${dateStr} ${currentYear}`);
      message = msg;
      metadata.host = host;
      metadata.service = service;
      if (pid) metadata.pid = parseInt(pid);
      metadata.parsed = true;
    }

    // Try to parse common application log format
    // Example: [2025-11-03 12:34:56] ERROR: message
    const appLogMatch = line.match(/^\[([\d-]+\s+[\d:]+)\]\s*(\w+):?\s*(.*)$/);
    if (appLogMatch && !syslogMatch) {
      const [, dateStr, levelStr, msg] = appLogMatch;
      timestamp = new Date(dateStr);
      message = msg;
      metadata.parsed = true;
      
      // Parse log level
      const levelUpper = levelStr.toUpperCase();
      if (levelUpper.includes('ERROR')) level = 'error';
      else if (levelUpper.includes('WARN')) level = 'warn';
      else if (levelUpper.includes('DEBUG')) level = 'debug';
      else if (levelUpper.includes('FATAL') || levelUpper.includes('CRIT')) level = 'fatal';
    }

    // Detect log level from message content if not already set
    if (!metadata.parsed) {
      const msgLower = message.toLowerCase();
      if (msgLower.includes('error') || msgLower.includes('fail')) level = 'error';
      else if (msgLower.includes('warn')) level = 'warn';
      else if (msgLower.includes('debug')) level = 'debug';
      else if (msgLower.includes('fatal') || msgLower.includes('critical')) level = 'fatal';
    }

    return {
      streamId: activeStream.streamId,
      serverId: activeStream.serverId,
      timestamp,
      level,
      message,
      source: activeStream.logPath,
      metadata,
      parsed: metadata.parsed || false
    };
  }

  private async flushBuffer(activeStream: ActiveStream) {
    if (activeStream.buffer.length === 0) return;
    
    try {
      const entries = [...activeStream.buffer];
      activeStream.buffer = [];
      
      // Batch insert to MongoDB
      await this.storage.createLogEntriesBulk(entries);
      
      // Update stream stats
      const errorCount = entries.filter(e => e.level === 'error' || e.level === 'fatal').length;
      const stream = await this.storage.getLogStream(activeStream.streamId);
      if (stream) {
        await this.storage.updateLogStream(activeStream.streamId, {
          lastRead: new Date(),
          errorCount: stream.errorCount + errorCount,
          totalLines: stream.totalLines + entries.length
        });
      }
      
      activeStream.lastFlush = new Date();
    } catch (error) {
      console.error('Failed to flush log buffer:', error);
      // Re-add entries to buffer to retry later
      activeStream.buffer.unshift(...activeStream.buffer);
    }
  }

  async stopTailing(streamId: string): Promise<void> {
    const activeStream = this.activeStreams.get(streamId);
    if (!activeStream) return;

    // Flush remaining buffer
    await this.flushBuffer(activeStream);

    // Clean up timer
    if (activeStream.bufferTimer) {
      clearInterval(activeStream.bufferTimer);
    }

    // Close SSH stream
    if (activeStream.stream) {
      activeStream.stream.end();
      activeStream.stream.destroy();
    }

    // Update database
    await this.storage.updateLogStream(streamId, { status: 'stopped' });

    // Remove from active streams
    this.activeStreams.delete(streamId);

    // Notify clients
    if (this.wsCallback) {
      this.wsCallback({
        type: 'log:stream:stopped',
        data: { streamId }
      });
    }
  }

  async pauseStream(streamId: string): Promise<void> {
    const activeStream = this.activeStreams.get(streamId);
    if (activeStream && !activeStream.isPaused) {
      activeStream.isPaused = true;
      await this.storage.updateLogStream(streamId, { status: 'paused' });
      
      if (this.wsCallback) {
        this.wsCallback({
          type: 'log:stream:paused',
          data: { streamId }
        });
      }
    }
  }

  async resumeStream(streamId: string): Promise<void> {
    const activeStream = this.activeStreams.get(streamId);
    if (activeStream && activeStream.isPaused) {
      activeStream.isPaused = false;
      await this.storage.updateLogStream(streamId, { status: 'active' });
      
      if (this.wsCallback) {
        this.wsCallback({
          type: 'log:stream:resumed',
          data: { streamId }
        });
      }
    }
  }

  async getActiveStreams(): Promise<LogStream[]> {
    const streamIds = Array.from(this.activeStreams.keys());
    const streams: LogStream[] = [];
    
    for (const id of streamIds) {
      const stream = await this.storage.getLogStream(id);
      if (stream) {
        streams.push(stream);
      }
    }
    
    return streams;
  }

  async stopAllStreamsForServer(serverId: string): Promise<void> {
    const streamsToStop = Array.from(this.activeStreams.entries())
      .filter(([, stream]) => stream.serverId === serverId)
      .map(([id]) => id);
    
    for (const streamId of streamsToStop) {
      await this.stopTailing(streamId);
    }
  }

  private async cleanupStaleStreams() {
    const now = new Date();
    
    for (const [streamId, activeStream] of this.activeStreams.entries()) {
      // Check if server is still connected
      if (!sshManager.isConnected(activeStream.serverId)) {
        console.log(`Cleaning up stream ${streamId} - server disconnected`);
        await this.stopTailing(streamId);
        continue;
      }
      
      // Check if stream is stale (no data for 5 minutes)
      const timeSinceFlush = now.getTime() - activeStream.lastFlush.getTime();
      if (timeSinceFlush > 5 * 60 * 1000 && activeStream.buffer.length === 0) {
        console.log(`Cleaning up stale stream ${streamId}`);
        await this.stopTailing(streamId);
      }
    }
  }

  async getLogStats(serverId?: string, hours: number = 24): Promise<any> {
    return await this.storage.getLogStats(serverId, hours);
  }
}