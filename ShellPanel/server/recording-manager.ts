import { ObjectId } from 'mongodb';
import type { 
  Recording, 
  InsertRecording, 
  UpdateRecording,
  RecordingEvent,
  InsertRecordingEvent 
} from "@shared/schema";
import type { MongoStorage } from './mongo-storage';

export interface ActiveRecording {
  recordingId: string;
  serverId: string;
  sessionId: string;
  startTime: Date;
  eventBuffer: InsertRecordingEvent[];
  bufferTimer?: NodeJS.Timeout;
}

export class RecordingManager {
  private activeRecordings: Map<string, ActiveRecording> = new Map(); // key is sessionId
  private storage: MongoStorage;
  private bufferFlushInterval = 1000; // Flush event buffer every 1 second
  private maxBufferSize = 100; // Max events before forcing flush

  constructor(storage: MongoStorage) {
    this.storage = storage;
  }

  async startRecording(
    serverId: string, 
    serverName: string,
    sessionId: string,
    title?: string,
    description?: string
  ): Promise<Recording> {
    // Check if already recording for this session
    if (this.activeRecordings.has(sessionId)) {
      throw new Error(`Recording already active for session ${sessionId}`);
    }

    // Create new recording in database
    const recording = await this.storage.createRecording({
      serverId,
      serverName,
      startTime: new Date(),
      endTime: null,
      title: title || null,
      description: description || null,
      status: 'recording',
    });

    // Initialize active recording state
    const activeRecording: ActiveRecording = {
      recordingId: recording.id,
      serverId,
      sessionId,
      startTime: recording.startTime,
      eventBuffer: [],
      bufferTimer: setInterval(() => {
        this.flushEventBuffer(sessionId);
      }, this.bufferFlushInterval),
    };

    this.activeRecordings.set(sessionId, activeRecording);
    
    // Record initial connect event
    this.recordEvent(sessionId, {
      type: 'connect',
      data: `Connected to ${serverName}`,
      metadata: { sessionId },
    });

    return recording;
  }

  async stopRecording(sessionId: string): Promise<Recording | undefined> {
    const activeRecording = this.activeRecordings.get(sessionId);
    if (!activeRecording) {
      return undefined;
    }

    // Record disconnect event
    this.recordEvent(sessionId, {
      type: 'disconnect',
      data: 'Session ended',
      metadata: { sessionId },
    });

    // Flush remaining events
    await this.flushEventBuffer(sessionId);

    // Clear the buffer timer
    if (activeRecording.bufferTimer) {
      clearInterval(activeRecording.bufferTimer);
    }

    // Calculate duration
    const endTime = new Date();
    const duration = endTime.getTime() - activeRecording.startTime.getTime();

    // Calculate approximate file size (sum of all event data sizes)
    const fileSize = await this.storage.getRecordingFileSize(activeRecording.recordingId);

    // Update recording status
    const updatedRecording = await this.storage.updateRecording(activeRecording.recordingId, {
      endTime,
      duration,
      status: 'completed',
      fileSize,
    });

    // Clean up active recording
    this.activeRecordings.delete(sessionId);

    return updatedRecording;
  }

  recordEvent(sessionId: string, event: Omit<InsertRecordingEvent, 'recordingId' | 'timestamp'>): void {
    const activeRecording = this.activeRecordings.get(sessionId);
    if (!activeRecording) {
      // Not recording for this session
      return;
    }

    // Calculate relative timestamp
    const timestamp = Date.now() - activeRecording.startTime.getTime();

    // Add event to buffer
    const recordingEvent: InsertRecordingEvent = {
      recordingId: activeRecording.recordingId,
      timestamp,
      ...event,
    };

    activeRecording.eventBuffer.push(recordingEvent);

    // Flush if buffer is too large
    if (activeRecording.eventBuffer.length >= this.maxBufferSize) {
      this.flushEventBuffer(sessionId);
    }
  }

  recordCommand(sessionId: string, command: string): void {
    this.recordEvent(sessionId, {
      type: 'command',
      data: command,
      metadata: { sessionId },
    });
  }

  recordOutput(sessionId: string, output: string, success?: boolean): void {
    this.recordEvent(sessionId, {
      type: 'output',
      data: output,
      metadata: { success, sessionId },
    });
  }

  recordError(sessionId: string, error: string): void {
    this.recordEvent(sessionId, {
      type: 'error',
      data: error,
      metadata: { success: false, error, sessionId },
    });
  }

  recordClear(sessionId: string): void {
    this.recordEvent(sessionId, {
      type: 'clear',
      data: '',
      metadata: { sessionId },
    });
  }

  private async flushEventBuffer(sessionId: string): Promise<void> {
    const activeRecording = this.activeRecordings.get(sessionId);
    if (!activeRecording || activeRecording.eventBuffer.length === 0) {
      return;
    }

    // Copy events to flush
    const eventsToFlush = [...activeRecording.eventBuffer];
    activeRecording.eventBuffer = [];

    // Store events in database (batch insert)
    try {
      await this.storage.createRecordingEventsBulk(eventsToFlush);
    } catch (error) {
      console.error(`Failed to flush recording events for session ${sessionId}:`, error);
      // Re-add events to buffer on failure
      activeRecording.eventBuffer.unshift(...eventsToFlush);
    }
  }

  async flushAllBuffers(): Promise<void> {
    const flushPromises = Array.from(this.activeRecordings.keys()).map(sessionId =>
      this.flushEventBuffer(sessionId)
    );
    await Promise.all(flushPromises);
  }

  isRecording(sessionId: string): boolean {
    return this.activeRecordings.has(sessionId);
  }

  getActiveRecording(sessionId: string): ActiveRecording | undefined {
    return this.activeRecordings.get(sessionId);
  }

  async getAllRecordings(serverId?: string): Promise<Recording[]> {
    return this.storage.getRecordings(serverId);
  }

  async getRecording(recordingId: string): Promise<Recording | undefined> {
    return this.storage.getRecording(recordingId);
  }

  async getRecordingEvents(recordingId: string): Promise<RecordingEvent[]> {
    return this.storage.getRecordingEvents(recordingId);
  }

  async deleteRecording(recordingId: string): Promise<void> {
    // Stop recording if it's active
    const activeSession = Array.from(this.activeRecordings.entries())
      .find(([, recording]) => recording.recordingId === recordingId);
    
    if (activeSession) {
      await this.stopRecording(activeSession[0]);
    }

    // Delete from database
    await this.storage.deleteRecording(recordingId);
  }

  async cleanupOrphanedRecordings(): Promise<void> {
    // Find all recordings with status 'recording' but not in active recordings
    const allRecordings = await this.storage.getRecordings();
    const activeRecordingIds = new Set(
      Array.from(this.activeRecordings.values()).map(r => r.recordingId)
    );

    for (const recording of allRecordings) {
      if (recording.status === 'recording' && !activeRecordingIds.has(recording.id)) {
        // Mark as failed since it was not properly stopped
        await this.storage.updateRecording(recording.id, {
          status: 'failed',
          endTime: new Date(),
        });
      }
    }
  }

  // Cleanup on server shutdown
  async shutdown(): Promise<void> {
    // Stop all active recordings
    const stopPromises = Array.from(this.activeRecordings.keys()).map(sessionId =>
      this.stopRecording(sessionId)
    );
    await Promise.all(stopPromises);
  }

  // Export recording to different formats
  async exportRecording(
    recordingId: string, 
    format: 'text' | 'json'
  ): Promise<string> {
    const recording = await this.getRecording(recordingId);
    if (!recording) {
      throw new Error('Recording not found');
    }

    const events = await this.getRecordingEvents(recordingId);

    if (format === 'json') {
      return JSON.stringify({ recording, events }, null, 2);
    }

    // Text format
    let output = '';
    output += `=== Recording: ${recording.title || 'Untitled'} ===\n`;
    output += `Server: ${recording.serverName}\n`;
    output += `Start Time: ${recording.startTime}\n`;
    output += `End Time: ${recording.endTime || 'In Progress'}\n`;
    output += `Duration: ${this.formatDuration(recording.duration)}\n`;
    output += `\n=== Session Log ===\n\n`;

    for (const event of events) {
      const timestamp = this.formatTimestamp(event.timestamp);
      
      switch (event.type) {
        case 'command':
          output += `[${timestamp}] $ ${event.data}\n`;
          break;
        case 'output':
          output += `[${timestamp}] ${event.data}\n`;
          break;
        case 'error':
          output += `[${timestamp}] ERROR: ${event.data}\n`;
          break;
        case 'connect':
          output += `[${timestamp}] === ${event.data} ===\n`;
          break;
        case 'disconnect':
          output += `[${timestamp}] === ${event.data} ===\n`;
          break;
        case 'clear':
          output += `[${timestamp}] === Screen Cleared ===\n`;
          break;
      }
    }

    return output;
  }

  private formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    }
    if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
  }

  private formatTimestamp(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    const h = hours.toString().padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');

    return `${h}:${m}:${s}`;
  }
}

// Export singleton instance
export let recordingManager: RecordingManager;

export function initializeRecordingManager(storage: MongoStorage): RecordingManager {
  recordingManager = new RecordingManager(storage);
  return recordingManager;
}