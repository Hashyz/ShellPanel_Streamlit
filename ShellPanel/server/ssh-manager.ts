import { Client, ClientChannel, SFTPWrapper } from "ssh2";
import type { Server, FileInfo, FileTransfer } from "@shared/schema";
import { storage } from "./storage";
import * as fs from "fs";
import * as path from "path";

export interface SSHConnection {
  client: Client;
  serverId: string;
  connected: boolean;
  lastError?: string;
}

class SSHManager {
  private connections: Map<string, SSHConnection> = new Map();
  private healthCheckInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Start health check interval
    this.healthCheckInterval = setInterval(() => {
      this.checkAllConnections();
    }, 30000); // Check every 30 seconds
  }

  async connect(server: Server): Promise<SSHConnection> {
    return new Promise((resolve, reject) => {
      const client = new Client();
      const conn: SSHConnection = {
        client,
        serverId: server.id,
        connected: false,
      };

      client.on("ready", () => {
        console.log(`SSH connection established for server ${server.id}`);
        conn.connected = true;
        conn.lastError = undefined; // Clear any previous errors
        this.connections.set(server.id, conn);
        resolve(conn);
      });

      client.on("error", (err: Error) => {
        console.error(`SSH connection error for server ${server.id}:`, err.message);
        // Store error reason for user feedback
        conn.lastError = err.message;
        reject(err);
      });

      client.on("close", () => {
        console.log(`SSH connection closed for server ${server.id}. Last error: ${conn.lastError || 'Unknown'}`);
        conn.connected = false;
        this.connections.delete(server.id);
      });

      client.connect({
        host: server.host,
        port: server.port,
        username: server.username,
        password: server.password,
        readyTimeout: 30000, // Increase from 10s to 30s for slower servers
        keepaliveInterval: 10000, // Send keepalive every 10 seconds
        keepaliveCountMax: 3, // Allow 3 missed keepalives before disconnect
      });
    });
  }

  getConnection(serverId: string): SSHConnection | undefined {
    return this.connections.get(serverId);
  }

  isConnected(serverId: string): boolean {
    const conn = this.connections.get(serverId);
    return conn ? conn.connected : false;
  }

  async checkConnection(serverId: string): Promise<boolean> {
    const conn = this.connections.get(serverId);
    if (!conn || !conn.connected) {
      return false;
    }
    
    try {
      // Use direct exec on the SSH client, not executeCommand
      return new Promise((resolve) => {
        conn.client.exec('echo "ping"', (err, stream) => {
          if (err) {
            // Connection is dead
            conn.connected = false;
            this.connections.delete(serverId);
            resolve(false);
          } else {
            // Connection is alive - just close the stream
            stream.end();
            resolve(true);
          }
        });
      });
    } catch (error) {
      // Connection is dead, clean it up
      conn.connected = false;
      this.connections.delete(serverId);
      return false;
    }
  }

  async ensureConnected(server: Server): Promise<SSHConnection> {
    const existing = this.connections.get(server.id);
    // Only check if it looks connected - don't verify with checkConnection
    // to avoid recursion
    if (existing && existing.connected) {
      return existing;
    }
    
    // Need to reconnect
    console.log(`Reconnecting to server ${server.id}...`);
    try {
      return await this.connect(server);
    } catch (error: any) {
      throw new Error(`Failed to reconnect: ${error.message}`);
    }
  }

  async checkAllConnections(): Promise<void> {
    const entries = Array.from(this.connections.entries());
    for (const [serverId, conn] of entries) {
      if (conn.connected) {
        const isAlive = await this.checkConnection(serverId);
        if (!isAlive) {
          console.log(`Connection to server ${serverId} lost, marking as disconnected`);
          // Update database status
          await storage.updateServerStatus(serverId, "disconnected");
        }
      }
    }
  }

  disconnect(serverId: string): void {
    const conn = this.connections.get(serverId);
    if (conn) {
      conn.client.end();
      this.connections.delete(serverId);
    }
  }

  async executeCommand(
    serverId: string,
    command: string
  ): Promise<{ output: string; success: boolean }> {
    // First try to get existing connection
    let conn = this.connections.get(serverId);
    
    if (!conn || !conn.connected) {
      // Try to reconnect using stored server info
      const server = await storage.getServerWithPassword(serverId);
      if (server) {
        conn = await this.ensureConnected(server);
      } else {
        throw new Error("Server not found");
      }
    }

    return new Promise((resolve, reject) => {
      conn!.client.exec(command, (err: Error | undefined, stream: any) => {
        if (err) {
          reject(err);
          return;
        }

        let output = "";
        let errorOutput = "";

        // Important: Set encoding to properly handle output
        stream.setEncoding('utf8');
        if (stream.stderr) {
          stream.stderr.setEncoding('utf8');
        }

        stream.on("close", (code: number) => {
          // Add debug logging
          console.log(`Command "${command}" executed with code ${code}, output length: ${output.length}`);
          
          resolve({
            output: output || errorOutput || "", // Ensure we always return a string
            success: code === 0,
          });
        });

        stream.on("data", (data: string) => {
          output += data;
        });

        if (stream.stderr) {
          stream.stderr.on("data", (data: string) => {
            errorOutput += data;
          });
        }
      });
    });
  }

  async listScreenSessions(serverId: string): Promise<Array<{
    name: string;
    pid: number;
    status: string;
  }>> {
    const result = await this.executeCommand(serverId, "screen -ls || true");
    const sessions: Array<{ name: string; pid: number; status: string }> = [];

    // Debug logging to see actual output
    console.log("Screen -ls output:", result.output);

    if (result.output.includes("No Sockets found")) {
      return sessions;
    }

    const lines = result.output.split("\n");
    for (const line of lines) {
      // Updated regex to match screen output format:
      // Examples: 
      //   1234.session-name    (Detached)
      //   5678.test    (Attached)
      //   6371.pts-0.localhost    (11/02/2025 03:44:41 AM)    (Attached)
      const match = line.match(/^\s*(\d+)\.(\S+)\s+(?:\([^)]+\)\s+)?\(([^)]+)\)/);
      if (match) {
        sessions.push({
          pid: parseInt(match[1]),
          name: match[2],
          status: match[3].toLowerCase(),
        });
      }
    }

    return sessions;
  }

  async createScreenSession(
    serverId: string,
    sessionName: string,
    command?: string
  ): Promise<void> {
    const cmd = command
      ? `screen -dmS ${sessionName} bash -c "${command}"`
      : `screen -dmS ${sessionName}`;
    await this.executeCommand(serverId, cmd);
  }

  async attachToScreen(serverId: string, sessionName: string): Promise<ClientChannel> {
    const conn = this.getConnection(serverId);
    if (!conn || !conn.connected) {
      throw new Error("Server not connected");
    }

    return new Promise((resolve, reject) => {
      conn.client.shell({ term: "xterm-256color" }, (err: Error | undefined, stream: any) => {
        if (err) {
          reject(err);
          return;
        }

        stream.write(`screen -r ${sessionName}\n`);
        resolve(stream);
      });
    });
  }

  async killScreenSession(serverId: string, sessionName: string): Promise<void> {
    await this.executeCommand(serverId, `screen -S ${sessionName} -X quit`);
  }

  async getScreenSessionOutput(serverId: string, sessionName: string): Promise<string> {
    const conn = this.getConnection(serverId);
    if (!conn || !conn.connected) {
      throw new Error("Server not connected");
    }

    // Try to get the last 500 lines from the screen session's log
    // Using hardcopy -h to include scrollback buffer
    const timestamp = Date.now();
    const logFile = `/tmp/screen_${sessionName}_${timestamp}.log`;
    
    // First create a hardcopy with scrollback history
    const hardcopyResult = await this.executeCommand(
      serverId,
      `screen -S ${sessionName} -X hardcopy -h ${logFile}`
    );
    
    // Then read the content
    const result = await this.executeCommand(
      serverId,
      `tail -n 500 ${logFile} 2>/dev/null || echo "No output available"; rm -f ${logFile}`
    );

    return result.output || "No output available";
  }

  async executeInScreenSession(serverId: string, sessionName: string, command: string): Promise<{ success: boolean; message: string }> {
    const conn = this.getConnection(serverId);
    if (!conn || !conn.connected) {
      throw new Error("Server not connected");
    }

    try {
      // Send command to the screen session
      // Using stuff command to send keystrokes to the session
      const stuffCommand = `screen -S ${sessionName} -X stuff "${command}^M"`;
      const result = await this.executeCommand(serverId, stuffCommand);
      
      // Give it a moment to execute
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Try to capture recent output
      await this.executeCommand(
        serverId,
        `screen -S ${sessionName} -X hardcopy /tmp/screen_${sessionName}.log`
      );
      
      return {
        success: result.success,
        message: result.success ? "Command sent to session" : "Failed to send command"
      };
    } catch (error) {
      console.error("Error executing in screen session:", error);
      return {
        success: false,
        message: error instanceof Error ? error.message : "Failed to execute command in session"
      };
    }
  }

  // SFTP File Operations
  private async getSFTPConnection(serverId: string): Promise<SFTPWrapper> {
    let conn = this.connections.get(serverId);
    
    if (!conn || !conn.connected) {
      const server = await storage.getServerWithPassword(serverId);
      if (server) {
        conn = await this.ensureConnected(server);
      } else {
        throw new Error("Server not found");
      }
    }

    return new Promise((resolve, reject) => {
      conn!.client.sftp((err, sftp) => {
        if (err) {
          reject(err);
        } else {
          resolve(sftp);
        }
      });
    });
  }

  async listFiles(serverId: string, dirPath: string = "/"): Promise<FileInfo[]> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      sftp.readdir(dirPath, (err, list) => {
        if (err) {
          reject(err);
          return;
        }

        const files: FileInfo[] = list.map(item => ({
          name: item.filename,
          path: path.posix.join(dirPath, item.filename),
          size: item.attrs.size || 0,
          permissions: item.attrs.mode ? item.attrs.mode.toString(8) : "000",
          isDirectory: item.attrs.isDirectory(),
          modifiedAt: new Date((item.attrs.mtime || 0) * 1000),
          owner: item.attrs.uid?.toString(),
          group: item.attrs.gid?.toString(),
          type: item.attrs.isDirectory() ? 'directory' : 
                item.attrs.isSymbolicLink() ? 'symlink' :
                item.attrs.isFile() ? 'file' : 'unknown'
        }));

        sftp.end();
        resolve(files);
      });
    });
  }

  async downloadFile(serverId: string, remotePath: string, localPath: string): Promise<void> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      sftp.fastGet(remotePath, localPath, {
        step: (total_transferred, chunk, total) => {
          // Could emit progress event here via WebSocket
          const percent = Math.round((total_transferred / total) * 100);
          console.log(`Download progress: ${percent}%`);
        }
      }, (err) => {
        sftp.end();
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  async uploadFile(serverId: string, localPath: string, remotePath: string): Promise<void> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      sftp.fastPut(localPath, remotePath, {
        step: (total_transferred, chunk, total) => {
          // Could emit progress event here via WebSocket
          const percent = Math.round((total_transferred / total) * 100);
          console.log(`Upload progress: ${percent}%`);
        }
      }, (err) => {
        sftp.end();
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  async deleteFile(serverId: string, filePath: string): Promise<void> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      // First check if it's a directory
      sftp.stat(filePath, (err, stats) => {
        if (err) {
          sftp.end();
          reject(err);
          return;
        }

        if (stats.isDirectory()) {
          // For directories, use rmdir
          sftp.rmdir(filePath, (err) => {
            sftp.end();
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          });
        } else {
          // For files, use unlink
          sftp.unlink(filePath, (err) => {
            sftp.end();
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          });
        }
      });
    });
  }

  async renameFile(serverId: string, oldPath: string, newPath: string): Promise<void> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      sftp.rename(oldPath, newPath, (err) => {
        sftp.end();
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  async createDirectory(serverId: string, dirPath: string): Promise<void> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      sftp.mkdir(dirPath, (err) => {
        sftp.end();
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  async createFile(serverId: string, filePath: string): Promise<void> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      // Create an empty file by opening it for writing and immediately closing it
      const stream = sftp.createWriteStream(filePath);
      
      stream.on('error', (err: Error) => {
        sftp.end();
        reject(err);
      });
      
      stream.on('close', () => {
        sftp.end();
        resolve();
      });
      
      // Write nothing and close the stream to create an empty file
      stream.end();
    });
  }

  async readFile(serverId: string, filePath: string): Promise<string> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const stream = sftp.createReadStream(filePath);
      
      stream.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });
      
      stream.on('end', () => {
        sftp.end();
        resolve(Buffer.concat(chunks).toString('utf8'));
      });
      
      stream.on('error', (err: Error) => {
        sftp.end();
        reject(err);
      });
    });
  }

  async writeFile(serverId: string, filePath: string, content: string): Promise<void> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      const stream = sftp.createWriteStream(filePath);
      
      stream.on('close', () => {
        sftp.end();
        resolve();
      });
      
      stream.on('error', (err: Error) => {
        sftp.end();
        reject(err);
      });
      
      stream.end(content, 'utf8');
    });
  }

  async getFileStats(serverId: string, filePath: string): Promise<FileInfo> {
    const sftp = await this.getSFTPConnection(serverId);
    
    return new Promise((resolve, reject) => {
      sftp.stat(filePath, (err, stats) => {
        if (err) {
          sftp.end();
          reject(err);
          return;
        }

        const fileInfo: FileInfo = {
          name: path.basename(filePath),
          path: filePath,
          size: stats.size || 0,
          permissions: stats.mode ? stats.mode.toString(8) : "000",
          isDirectory: stats.isDirectory(),
          modifiedAt: new Date((stats.mtime || 0) * 1000),
          owner: stats.uid?.toString(),
          group: stats.gid?.toString(),
          type: stats.isDirectory() ? 'directory' : 
                stats.isSymbolicLink() ? 'symlink' :
                stats.isFile() ? 'file' : 'unknown'
        };

        sftp.end();
        resolve(fileInfo);
      });
    });
  }

  disconnectAll(): void {
    const serverIds = Array.from(this.connections.keys());
    for (const serverId of serverIds) {
      this.disconnect(serverId);
    }
  }
}

export const sshManager = new SSHManager();
