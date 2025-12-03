import { ObjectId } from 'mongodb';
import type { IStorage } from './storage';
import type {
  Server,
  InsertServer,
  CommandHistory,
  InsertCommand,
  ScreenSession,
  InsertScreenSession,
  AutomationTask,
  InsertAutomationTask,
  TaskExecution,
  InsertTaskExecution,
  CommandSnippet,
  InsertCommandSnippet,
  UpdateCommandSnippet,
  ServerMetric,
  InsertServerMetric,
  ServerAlert,
  InsertServerAlert,
  UpdateServerAlert,
  Recording,
  InsertRecording,
  UpdateRecording,
  RecordingEvent,
  InsertRecordingEvent,
  LogStream,
  InsertLogStream,
  UpdateLogStream,
  LogEntry,
  InsertLogEntry,
  LogFilter,
  InsertLogFilter,
  UpdateLogFilter,
  LogSearchQuery,
  CommandPattern,
  InsertCommandPattern,
  CommandSequence,
  InsertCommandSequence,
  CommandUsage,
  InsertCommandUsage,
  AiSuggestionFeedback,
  InsertAiSuggestionFeedback,
  UserPreferences,
  InsertUserPreferences,
  UpdateUserPreferences,
} from "@shared/schema";
import {
  getServersCollection,
  getCommandHistoryCollection,
  getScreenSessionsCollection,
  getAutomationTasksCollection,
  getTaskExecutionsCollection,
  getCommandSnippetsCollection,
  getServerMetricsCollection,
  getServerAlertsCollection,
  getRecordingsCollection,
  getRecordingEventsCollection,
  getLogStreamsCollection,
  getLogEntriesCollection,
  getLogFiltersCollection,
  getCommandPatternsCollection,
  getCommandSequencesCollection,
  getCommandUsageCollection,
  getAiSuggestionFeedbackCollection,
  getUserPreferencesCollection,
  toMongoServer,
  fromMongoServer,
  toMongoCommand,
  fromMongoCommand,
  toMongoScreenSession,
  fromMongoScreenSession,
  toMongoAutomationTask,
  fromMongoAutomationTask,
  toMongoTaskExecution,
  fromMongoTaskExecution,
  toMongoCommandSnippet,
  fromMongoCommandSnippet,
  toMongoServerMetric,
  fromMongoServerMetric,
  toMongoServerAlert,
  fromMongoServerAlert,
  toMongoRecording,
  fromMongoRecording,
  toMongoRecordingEvent,
  fromMongoRecordingEvent,
  toMongoLogStream,
  fromMongoLogStream,
  toMongoLogEntry,
  fromMongoLogEntry,
  toMongoLogFilter,
  fromMongoLogFilter,
} from './mongodb';

export interface ICommandSnippetStorage {
  getCommandSnippets(serverId?: string): Promise<CommandSnippet[]>;
  getCommandSnippet(id: string): Promise<CommandSnippet | undefined>;
  createCommandSnippet(snippet: InsertCommandSnippet): Promise<CommandSnippet>;
  updateCommandSnippet(id: string, data: UpdateCommandSnippet): Promise<CommandSnippet | undefined>;
  deleteCommandSnippet(id: string): Promise<void>;
  incrementSnippetUsage(id: string): Promise<void>;
}

export interface IAutomationStorage {
  getAutomationTasks(): Promise<AutomationTask[]>;
  getAutomationTask(id: string): Promise<AutomationTask | undefined>;
  createAutomationTask(task: InsertAutomationTask): Promise<AutomationTask>;
  updateAutomationTask(id: string, data: Partial<InsertAutomationTask>): Promise<AutomationTask | undefined>;
  deleteAutomationTask(id: string): Promise<void>;
  
  getTaskExecutions(taskId?: string, serverId?: string): Promise<TaskExecution[]>;
  getTaskExecution(id: string): Promise<TaskExecution | undefined>;
  createTaskExecution(execution: InsertTaskExecution): Promise<TaskExecution>;
  updateTaskExecution(id: string, data: Partial<Omit<TaskExecution, 'id' | 'taskId' | 'createdAt'>>): Promise<TaskExecution | undefined>;
  deleteTaskExecution(id: string): Promise<void>;
}

export interface IMetricsStorage {
  // Metrics methods
  createMetric(metric: InsertServerMetric): Promise<ServerMetric>;
  createMetricsBulk(metrics: InsertServerMetric[]): Promise<ServerMetric[]>;
  getMetrics(serverId: string, startTime?: Date, endTime?: Date, limit?: number): Promise<ServerMetric[]>;
  getLatestMetric(serverId: string): Promise<ServerMetric | undefined>;
  getMetricsTrends(serverId: string, hours?: number): Promise<{
    time: string;
    cpu: number;
    memory: number;
    disk: number;
  }[]>;
  cleanOldMetrics(days?: number): Promise<void>;
  
  // Alerts methods
  createAlert(alert: InsertServerAlert): Promise<ServerAlert>;
  getAlerts(serverId?: string, acknowledged?: boolean): Promise<ServerAlert[]>;
  getAlert(id: string): Promise<ServerAlert | undefined>;
  acknowledgeAlert(id: string): Promise<ServerAlert | undefined>;
  deleteAlert(id: string): Promise<void>;
  getUnacknowledgedAlertCount(serverId?: string): Promise<number>;
}

export interface IRecordingStorage {
  // Recording methods
  createRecording(recording: InsertRecording): Promise<Recording>;
  getRecordings(serverId?: string): Promise<Recording[]>;
  getRecording(id: string): Promise<Recording | undefined>;
  updateRecording(id: string, data: UpdateRecording): Promise<Recording | undefined>;
  deleteRecording(id: string): Promise<void>;
  
  // Recording event methods
  createRecordingEvent(event: InsertRecordingEvent): Promise<RecordingEvent>;
  createRecordingEventsBulk(events: InsertRecordingEvent[]): Promise<RecordingEvent[]>;
  getRecordingEvents(recordingId: string): Promise<RecordingEvent[]>;
  deleteRecordingEvents(recordingId: string): Promise<void>;
  getRecordingFileSize(recordingId: string): Promise<number>;
}

export interface ILogStorage {
  // Log stream methods
  createLogStream(stream: InsertLogStream): Promise<LogStream>;
  getLogStreams(serverId?: string, status?: 'active' | 'paused' | 'stopped'): Promise<LogStream[]>;
  getLogStream(id: string): Promise<LogStream | undefined>;
  updateLogStream(id: string, data: UpdateLogStream): Promise<LogStream | undefined>;
  deleteLogStream(id: string): Promise<void>;
  
  // Log entry methods
  createLogEntry(entry: InsertLogEntry): Promise<LogEntry>;
  createLogEntriesBulk(entries: InsertLogEntry[]): Promise<LogEntry[]>;
  getLogEntries(query: LogSearchQuery): Promise<{ entries: LogEntry[], total: number }>;
  deleteLogEntries(streamId: string): Promise<void>;
  cleanOldLogEntries(days?: number): Promise<void>;
  
  // Log filter methods
  createLogFilter(filter: InsertLogFilter): Promise<LogFilter>;
  getLogFilters(saved?: boolean): Promise<LogFilter[]>;
  getLogFilter(id: string): Promise<LogFilter | undefined>;
  updateLogFilter(id: string, data: UpdateLogFilter): Promise<LogFilter | undefined>;
  deleteLogFilter(id: string): Promise<void>;
  
  // Analytics methods
  getLogStats(serverId?: string, hours?: number): Promise<{
    errorCount: number;
    warnCount: number;
    infoCount: number;
    topErrors: { message: string; count: number }[];
    errorRate: { time: Date; count: number }[];
  }>;
}

export interface ICommandIntelligenceStorage {
  // Command usage tracking
  trackCommandUsage(usage: InsertCommandUsage): Promise<CommandUsage>;
  getCommandUsage(serverId: string, limit?: number): Promise<CommandUsage[]>;
  
  // Command patterns
  getCommandPattern(serverId: string, pattern: string): Promise<CommandPattern | undefined>;
  createCommandPattern(pattern: InsertCommandPattern): Promise<CommandPattern>;
  updateCommandPattern(id: string, data: Partial<CommandPattern>): Promise<CommandPattern | undefined>;
  getRecentCommandPatterns(serverId: string, limit: number): Promise<CommandPattern[]>;
  
  // Command sequences
  getCommandSequence(serverId: string, sequence: string[]): Promise<CommandSequence | undefined>;
  createCommandSequence(sequence: InsertCommandSequence): Promise<CommandSequence>;
  updateCommandSequence(id: string, data: Partial<CommandSequence>): Promise<CommandSequence | undefined>;
  
  // AI suggestion feedback
  trackSuggestionFeedback(feedback: InsertAiSuggestionFeedback): Promise<AiSuggestionFeedback>;
  getSuggestionFeedback(serverId: string, limit?: number): Promise<AiSuggestionFeedback[]>;
  
  // User preferences
  getUserPreferences(serverId: string): Promise<UserPreferences | undefined>;
  createUserPreferences(preferences: InsertUserPreferences): Promise<UserPreferences>;
  updateUserPreferences(id: string, preferences: UpdateUserPreferences): Promise<UserPreferences | undefined>;
  updateUserSuggestionPreferences(serverId: string, action: 'accepted' | 'rejected' | 'ignored'): Promise<void>;
}

export class MongoStorage implements IStorage, IAutomationStorage, ICommandSnippetStorage, IMetricsStorage, IRecordingStorage, ILogStorage, ICommandIntelligenceStorage {
  async getServers(workspaceId: string): Promise<Server[]> {
    const servers = await getServersCollection().find({ workspaceId }).toArray();
    return servers.map(server => ({
      ...fromMongoServer(server),
      password: "",
    }));
  }

  async getServer(id: string, workspaceId: string): Promise<Server | undefined> {
    const server = await getServersCollection().findOne({ _id: new ObjectId(id), workspaceId });
    if (!server) return undefined;
    return {
      ...fromMongoServer(server),
      password: "",
    };
  }

  async getServerWithPassword(id: string, workspaceId: string): Promise<Server | undefined> {
    const server = await getServersCollection().findOne({ _id: new ObjectId(id), workspaceId });
    if (!server) return undefined;
    return fromMongoServer(server);
  }

  async createServer(serverData: InsertServer, workspaceId: string): Promise<Server> {
    const mongoServer = toMongoServer(serverData, workspaceId);
    const result = await getServersCollection().insertOne(mongoServer as any);
    const server = await getServersCollection().findOne({ _id: result.insertedId });
    if (!server) throw new Error("Failed to create server");
    return {
      ...fromMongoServer(server),
      password: "",
    };
  }

  async updateServer(id: string, data: Partial<InsertServer>, workspaceId: string): Promise<Server | undefined> {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.host !== undefined) updateData.host = data.host;
    if (data.port !== undefined) updateData.port = data.port;
    if (data.username !== undefined) updateData.username = data.username;
    // Only update password if it's provided and not empty
    if (data.password !== undefined && data.password !== "") {
      updateData.password = data.password;
    }
    
    updateData.updatedAt = new Date();
    
    const result = await getServersCollection().findOneAndUpdate(
      { _id: new ObjectId(id), workspaceId },
      { $set: updateData },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    return {
      ...fromMongoServer(result),
      password: "",
    };
  }

  async updateServerStatus(id: string, status: string, workspaceId: string, lastActive?: Date): Promise<void> {
    await getServersCollection().updateOne(
      { _id: new ObjectId(id), workspaceId },
      { $set: { status, lastActive: lastActive || new Date() } }
    );
  }

  async resetAllServerStatuses(workspaceId: string): Promise<void> {
    await getServersCollection().updateMany(
      { workspaceId },
      { $set: { status: "disconnected" } }
    );
  }

  async deleteServer(id: string, workspaceId: string): Promise<void> {
    await getServersCollection().deleteOne({ _id: new ObjectId(id), workspaceId });
  }

  async getCommandHistory(serverId: string, workspaceId: string, limit: number = 50): Promise<CommandHistory[]> {
    const commands = await getCommandHistoryCollection()
      .find({ serverId, workspaceId })
      .sort({ executedAt: -1 })
      .limit(limit)
      .toArray();
    return commands.map(fromMongoCommand);
  }

  async createCommand(commandData: InsertCommand, workspaceId: string): Promise<CommandHistory> {
    const mongoCommand = toMongoCommand(commandData, workspaceId);
    const result = await getCommandHistoryCollection().insertOne(mongoCommand as any);
    const command = await getCommandHistoryCollection().findOne({ _id: result.insertedId });
    if (!command) throw new Error("Failed to create command");
    return fromMongoCommand(command);
  }

  async clearCommandHistory(serverId: string, workspaceId: string): Promise<void> {
    await getCommandHistoryCollection().deleteMany({ serverId, workspaceId });
  }

  async getScreenSessions(serverId: string, workspaceId: string): Promise<ScreenSession[]> {
    const sessions = await getScreenSessionsCollection().find({ serverId, workspaceId }).toArray();
    return sessions.map(fromMongoScreenSession);
  }

  async getScreenSession(id: string, workspaceId: string): Promise<ScreenSession | undefined> {
    const session = await getScreenSessionsCollection().findOne({ _id: new ObjectId(id), workspaceId });
    if (!session) return undefined;
    return fromMongoScreenSession(session);
  }

  async createScreenSession(sessionData: InsertScreenSession, workspaceId: string): Promise<ScreenSession> {
    const mongoSession = toMongoScreenSession(sessionData, workspaceId);
    const result = await getScreenSessionsCollection().insertOne(mongoSession as any);
    const session = await getScreenSessionsCollection().findOne({ _id: result.insertedId });
    if (!session) throw new Error("Failed to create screen session");
    return fromMongoScreenSession(session);
  }

  async updateScreenSession(id: string, data: Partial<InsertScreenSession>, workspaceId: string): Promise<ScreenSession | undefined> {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.pid !== undefined) updateData.pid = data.pid;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.command !== undefined) updateData.command = data.command;
    
    const result = await getScreenSessionsCollection().findOneAndUpdate(
      { _id: new ObjectId(id), workspaceId },
      { $set: updateData },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    return fromMongoScreenSession(result);
  }

  async deleteScreenSession(id: string, workspaceId: string): Promise<void> {
    await getScreenSessionsCollection().deleteOne({ _id: new ObjectId(id), workspaceId });
  }

  async getAutomationTasks(workspaceId: string): Promise<AutomationTask[]> {
    const tasks = await getAutomationTasksCollection().find({ workspaceId }).toArray();
    return tasks.map(fromMongoAutomationTask);
  }

  async getAutomationTask(id: string, workspaceId: string): Promise<AutomationTask | undefined> {
    const task = await getAutomationTasksCollection().findOne({ _id: new ObjectId(id), workspaceId });
    if (!task) return undefined;
    return fromMongoAutomationTask(task);
  }

  async createAutomationTask(taskData: InsertAutomationTask, workspaceId: string): Promise<AutomationTask> {
    const mongoTask = toMongoAutomationTask(taskData, workspaceId);
    const result = await getAutomationTasksCollection().insertOne(mongoTask as any);
    const task = await getAutomationTasksCollection().findOne({ _id: result.insertedId });
    if (!task) throw new Error("Failed to create automation task");
    return fromMongoAutomationTask(task);
  }

  async updateAutomationTask(id: string, data: Partial<InsertAutomationTask>): Promise<AutomationTask | undefined> {
    const updateData: any = { ...data, updatedAt: new Date() };
    
    const result = await getAutomationTasksCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    return fromMongoAutomationTask(result);
  }

  async deleteAutomationTask(id: string): Promise<void> {
    await getAutomationTasksCollection().deleteOne({ _id: new ObjectId(id) });
  }

  async getTaskExecutions(taskId?: string, serverId?: string): Promise<TaskExecution[]> {
    const query: any = {};
    if (taskId) query.taskId = taskId;
    if (serverId) query.serverId = serverId;
    
    const executions = await getTaskExecutionsCollection()
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();
    return executions.map(fromMongoTaskExecution);
  }

  async getTaskExecution(id: string): Promise<TaskExecution | undefined> {
    const execution = await getTaskExecutionsCollection().findOne({ _id: new ObjectId(id) });
    if (!execution) return undefined;
    return fromMongoTaskExecution(execution);
  }

  async createTaskExecution(executionData: InsertTaskExecution): Promise<TaskExecution> {
    const mongoExecution = toMongoTaskExecution(executionData);
    const result = await getTaskExecutionsCollection().insertOne(mongoExecution as any);
    const execution = await getTaskExecutionsCollection().findOne({ _id: result.insertedId });
    if (!execution) throw new Error("Failed to create task execution");
    return fromMongoTaskExecution(execution);
  }

  async updateTaskExecution(id: string, data: Partial<Omit<TaskExecution, 'id' | 'taskId' | 'createdAt'>>): Promise<TaskExecution | undefined> {
    const result = await getTaskExecutionsCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: data },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    return fromMongoTaskExecution(result);
  }

  async deleteTaskExecution(id: string): Promise<void> {
    await getTaskExecutionsCollection().deleteOne({ _id: new ObjectId(id) });
  }

  // Command snippet methods
  async getCommandSnippets(serverId?: string): Promise<CommandSnippet[]> {
    const query: any = serverId 
      ? { $or: [{ isGlobal: true }, { serverId }] }
      : { isGlobal: true };
    
    const snippets = await getCommandSnippetsCollection()
      .find(query)
      .sort({ usageCount: -1, name: 1 })
      .toArray();
    return snippets.map(fromMongoCommandSnippet);
  }

  async getCommandSnippet(id: string): Promise<CommandSnippet | undefined> {
    const snippet = await getCommandSnippetsCollection().findOne({ _id: new ObjectId(id) });
    if (!snippet) return undefined;
    return fromMongoCommandSnippet(snippet);
  }

  async createCommandSnippet(snippetData: InsertCommandSnippet): Promise<CommandSnippet> {
    const mongoSnippet = toMongoCommandSnippet(snippetData);
    const result = await getCommandSnippetsCollection().insertOne(mongoSnippet as any);
    const snippet = await getCommandSnippetsCollection().findOne({ _id: result.insertedId });
    if (!snippet) throw new Error("Failed to create command snippet");
    return fromMongoCommandSnippet(snippet);
  }

  async updateCommandSnippet(id: string, data: UpdateCommandSnippet): Promise<CommandSnippet | undefined> {
    const updateData = { ...data, updatedAt: new Date() };
    const result = await getCommandSnippetsCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    return fromMongoCommandSnippet(result);
  }

  async deleteCommandSnippet(id: string): Promise<void> {
    await getCommandSnippetsCollection().deleteOne({ _id: new ObjectId(id) });
  }

  async incrementSnippetUsage(id: string): Promise<void> {
    await getCommandSnippetsCollection().updateOne(
      { _id: new ObjectId(id) },
      { 
        $inc: { usageCount: 1 },
        $set: { updatedAt: new Date() }
      }
    );
  }

  // Metrics methods
  async createMetric(metric: InsertServerMetric): Promise<ServerMetric> {
    const mongoMetric = toMongoServerMetric(metric);
    const result = await getServerMetricsCollection().insertOne(mongoMetric as any);
    const createdMetric = await getServerMetricsCollection().findOne({ _id: result.insertedId });
    if (!createdMetric) throw new Error("Failed to create metric");
    return fromMongoServerMetric(createdMetric);
  }

  async createMetricsBulk(metrics: InsertServerMetric[]): Promise<ServerMetric[]> {
    if (metrics.length === 0) return [];
    
    const mongoMetrics = metrics.map(m => toMongoServerMetric(m));
    const result = await getServerMetricsCollection().insertMany(mongoMetrics as any);
    
    const ids = Object.values(result.insertedIds);
    const createdMetrics = await getServerMetricsCollection()
      .find({ _id: { $in: ids } })
      .toArray();
    
    return createdMetrics.map(fromMongoServerMetric);
  }

  async getMetrics(
    serverId: string, 
    startTime?: Date, 
    endTime?: Date,
    limit: number = 100
  ): Promise<ServerMetric[]> {
    const query: any = { serverId };
    
    if (startTime || endTime) {
      query.timestamp = {};
      if (startTime) query.timestamp.$gte = startTime;
      if (endTime) query.timestamp.$lte = endTime;
    }
    
    const metrics = await getServerMetricsCollection()
      .find(query)
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    
    return metrics.map(fromMongoServerMetric);
  }

  async getLatestMetric(serverId: string): Promise<ServerMetric | undefined> {
    const metric = await getServerMetricsCollection()
      .findOne({ serverId }, { sort: { timestamp: -1 } });
    
    if (!metric) return undefined;
    return fromMongoServerMetric(metric);
  }

  async getMetricsTrends(serverId: string, hours: number = 24): Promise<{
    time: string;
    cpu: number;
    memory: number;
    disk: number;
  }[]> {
    const startTime = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    const pipeline = [
      { $match: { serverId, timestamp: { $gte: startTime } } },
      { 
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d %H:00",
              date: "$timestamp"
            }
          },
          cpu: { $avg: "$cpuUsage" },
          memory: { $avg: "$memoryPercent" },
          disk: { $avg: { $arrayElemAt: ["$diskUsage.usePercent", 0] } }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          time: "$_id",
          cpu: { $round: ["$cpu", 1] },
          memory: { $round: ["$memory", 1] },
          disk: { $round: ["$disk", 1] }
        }
      }
    ];
    
    const trends = await getServerMetricsCollection().aggregate(pipeline).toArray();
    return trends as any;
  }

  async cleanOldMetrics(days: number = 7): Promise<void> {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    await getServerMetricsCollection().deleteMany({
      timestamp: { $lt: cutoffDate }
    });
  }

  // Alert methods
  async createAlert(alert: InsertServerAlert): Promise<ServerAlert> {
    const mongoAlert = toMongoServerAlert(alert);
    const result = await getServerAlertsCollection().insertOne(mongoAlert as any);
    const createdAlert = await getServerAlertsCollection().findOne({ _id: result.insertedId });
    if (!createdAlert) throw new Error("Failed to create alert");
    return fromMongoServerAlert(createdAlert);
  }

  async getAlerts(serverId?: string, acknowledged?: boolean): Promise<ServerAlert[]> {
    const query: any = {};
    if (serverId) query.serverId = serverId;
    if (acknowledged !== undefined) query.acknowledged = acknowledged;
    
    const alerts = await getServerAlertsCollection()
      .find(query)
      .sort({ timestamp: -1 })
      .toArray();
    
    return alerts.map(fromMongoServerAlert);
  }

  async getAlert(id: string): Promise<ServerAlert | undefined> {
    const alert = await getServerAlertsCollection().findOne({ _id: new ObjectId(id) });
    if (!alert) return undefined;
    return fromMongoServerAlert(alert);
  }

  async acknowledgeAlert(id: string): Promise<ServerAlert | undefined> {
    const result = await getServerAlertsCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { 
        $set: { 
          acknowledged: true,
          acknowledgedAt: new Date()
        }
      },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    return fromMongoServerAlert(result);
  }

  async deleteAlert(id: string): Promise<void> {
    await getServerAlertsCollection().deleteOne({ _id: new ObjectId(id) });
  }

  async getUnacknowledgedAlertCount(serverId?: string): Promise<number> {
    const query: any = { acknowledged: false };
    if (serverId) query.serverId = serverId;
    
    return await getServerAlertsCollection().countDocuments(query);
  }

  // Recording methods
  async createRecording(recording: InsertRecording): Promise<Recording> {
    const mongoRecording = toMongoRecording(recording);
    const result = await getRecordingsCollection().insertOne(mongoRecording as any);
    const createdRecording = await getRecordingsCollection().findOne({ _id: result.insertedId });
    if (!createdRecording) throw new Error("Failed to create recording");
    return fromMongoRecording(createdRecording);
  }

  async getRecordings(serverId?: string): Promise<Recording[]> {
    const query = serverId ? { serverId } : {};
    const recordings = await getRecordingsCollection()
      .find(query)
      .sort({ startTime: -1 })
      .toArray();
    return recordings.map(fromMongoRecording);
  }

  async getRecording(id: string): Promise<Recording | undefined> {
    const recording = await getRecordingsCollection().findOne({ _id: new ObjectId(id) });
    if (!recording) return undefined;
    return fromMongoRecording(recording);
  }

  async updateRecording(id: string, data: UpdateRecording): Promise<Recording | undefined> {
    const updateData: any = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.endTime !== undefined) updateData.endTime = data.endTime;
    if (data.duration !== undefined) updateData.duration = data.duration;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.fileSize !== undefined) updateData.fileSize = data.fileSize;

    const result = await getRecordingsCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );

    if (!result) return undefined;
    return fromMongoRecording(result);
  }

  async deleteRecording(id: string): Promise<void> {
    // Delete all associated events first
    await this.deleteRecordingEvents(id);
    // Then delete the recording itself
    await getRecordingsCollection().deleteOne({ _id: new ObjectId(id) });
  }

  // Recording event methods
  async createRecordingEvent(event: InsertRecordingEvent): Promise<RecordingEvent> {
    const mongoEvent = toMongoRecordingEvent(event);
    const result = await getRecordingEventsCollection().insertOne(mongoEvent as any);
    const createdEvent = await getRecordingEventsCollection().findOne({ _id: result.insertedId });
    if (!createdEvent) throw new Error("Failed to create recording event");
    return fromMongoRecordingEvent(createdEvent);
  }

  async createRecordingEventsBulk(events: InsertRecordingEvent[]): Promise<RecordingEvent[]> {
    if (events.length === 0) return [];
    
    const mongoEvents = events.map(toMongoRecordingEvent);
    const result = await getRecordingEventsCollection().insertMany(mongoEvents as any[]);
    
    const insertedIds = Object.values(result.insertedIds);
    const createdEvents = await getRecordingEventsCollection()
      .find({ _id: { $in: insertedIds } })
      .toArray();
    
    return createdEvents.map(fromMongoRecordingEvent);
  }

  async getRecordingEvents(recordingId: string): Promise<RecordingEvent[]> {
    const events = await getRecordingEventsCollection()
      .find({ recordingId })
      .sort({ timestamp: 1 }) // Sort by timestamp ascending for chronological order
      .toArray();
    return events.map(fromMongoRecordingEvent);
  }

  async deleteRecordingEvents(recordingId: string): Promise<void> {
    await getRecordingEventsCollection().deleteMany({ recordingId });
  }

  async getRecordingFileSize(recordingId: string): Promise<number> {
    // Calculate the approximate file size by summing the size of all event data
    const pipeline = [
      { $match: { recordingId } },
      { $project: { dataLength: { $strLenBytes: "$data" } } },
      { $group: { _id: null, totalSize: { $sum: "$dataLength" } } }
    ];
    
    const result = await getRecordingEventsCollection().aggregate(pipeline).toArray();
    return result.length > 0 ? result[0].totalSize : 0;
  }

  // Log stream methods
  async createLogStream(stream: InsertLogStream): Promise<LogStream> {
    const mongoStream = toMongoLogStream(stream);
    const result = await getLogStreamsCollection().insertOne(mongoStream as any);
    const createdStream = await getLogStreamsCollection().findOne({ _id: result.insertedId });
    if (!createdStream) throw new Error("Failed to create log stream");
    return fromMongoLogStream(createdStream);
  }

  async getLogStreams(serverId?: string, status?: 'active' | 'paused' | 'stopped'): Promise<LogStream[]> {
    const filter: any = {};
    if (serverId) filter.serverId = serverId;
    if (status) filter.status = status;
    
    const streams = await getLogStreamsCollection().find(filter).toArray();
    return streams.map(fromMongoLogStream);
  }

  async getLogStream(id: string): Promise<LogStream | undefined> {
    const stream = await getLogStreamsCollection().findOne({ _id: new ObjectId(id) });
    if (!stream) return undefined;
    return fromMongoLogStream(stream);
  }

  async updateLogStream(id: string, data: UpdateLogStream): Promise<LogStream | undefined> {
    const updateData: any = {};
    if (data.status !== undefined) updateData.status = data.status;
    if (data.lastRead !== undefined) updateData.lastRead = data.lastRead;
    if (data.errorCount !== undefined) updateData.errorCount = data.errorCount;
    if (data.totalLines !== undefined) updateData.totalLines = data.totalLines;
    if (data.tailProcess !== undefined) updateData.tailProcess = data.tailProcess;

    const result = await getLogStreamsCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );

    if (!result) return undefined;
    return fromMongoLogStream(result);
  }

  async deleteLogStream(id: string): Promise<void> {
    // Delete all associated log entries first
    await this.deleteLogEntries(id);
    // Then delete the stream itself
    await getLogStreamsCollection().deleteOne({ _id: new ObjectId(id) });
  }

  // Log entry methods
  async createLogEntry(entry: InsertLogEntry): Promise<LogEntry> {
    const mongoEntry = toMongoLogEntry(entry);
    const result = await getLogEntriesCollection().insertOne(mongoEntry as any);
    const createdEntry = await getLogEntriesCollection().findOne({ _id: result.insertedId });
    if (!createdEntry) throw new Error("Failed to create log entry");
    return fromMongoLogEntry(createdEntry);
  }

  async createLogEntriesBulk(entries: InsertLogEntry[]): Promise<LogEntry[]> {
    if (entries.length === 0) return [];
    
    const mongoEntries = entries.map(toMongoLogEntry);
    const result = await getLogEntriesCollection().insertMany(mongoEntries as any[]);
    
    const insertedIds = Object.values(result.insertedIds);
    const createdEntries = await getLogEntriesCollection()
      .find({ _id: { $in: insertedIds } })
      .toArray();
    
    return createdEntries.map(fromMongoLogEntry);
  }

  async getLogEntries(query: LogSearchQuery): Promise<{ entries: LogEntry[], total: number }> {
    const filter: any = {};
    
    // Build filter based on query
    if (query.servers && query.servers.length > 0) {
      filter.serverId = { $in: query.servers };
    }
    
    if (query.levels && query.levels.length > 0) {
      filter.level = { $in: query.levels };
    }
    
    if (query.startTime || query.endTime) {
      filter.timestamp = {};
      if (query.startTime) {
        filter.timestamp.$gte = query.startTime instanceof Date 
          ? query.startTime 
          : new Date(query.startTime);
      }
      if (query.endTime) {
        filter.timestamp.$lte = query.endTime instanceof Date 
          ? query.endTime 
          : new Date(query.endTime);
      }
    }
    
    if (query.query) {
      if (query.regex) {
        filter.message = { $regex: query.query, $options: 'i' };
      } else {
        filter.message = { $regex: query.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      }
    }
    
    // Get total count
    const total = await getLogEntriesCollection().countDocuments(filter);
    
    // Build sort
    const sort: any = {};
    sort[query.sortBy || 'timestamp'] = query.sortOrder === 'asc' ? 1 : -1;
    
    // Execute query with pagination
    const entries = await getLogEntriesCollection()
      .find(filter)
      .sort(sort)
      .skip(query.offset || 0)
      .limit(query.limit || 100)
      .toArray();
    
    return {
      entries: entries.map(fromMongoLogEntry),
      total
    };
  }

  async deleteLogEntries(streamId: string): Promise<void> {
    await getLogEntriesCollection().deleteMany({ streamId });
  }

  async cleanOldLogEntries(days: number = 30): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    await getLogEntriesCollection().deleteMany({
      timestamp: { $lt: cutoffDate }
    });
  }

  // Log filter methods
  async createLogFilter(filter: InsertLogFilter): Promise<LogFilter> {
    const mongoFilter = toMongoLogFilter(filter);
    const result = await getLogFiltersCollection().insertOne(mongoFilter as any);
    const createdFilter = await getLogFiltersCollection().findOne({ _id: result.insertedId });
    if (!createdFilter) throw new Error("Failed to create log filter");
    return fromMongoLogFilter(createdFilter);
  }

  async getLogFilters(saved?: boolean): Promise<LogFilter[]> {
    const filter: any = {};
    if (saved !== undefined) filter.saved = saved;
    
    const filters = await getLogFiltersCollection()
      .find(filter)
      .sort({ updatedAt: -1 })
      .toArray();
    return filters.map(fromMongoLogFilter);
  }

  async getLogFilter(id: string): Promise<LogFilter | undefined> {
    const filter = await getLogFiltersCollection().findOne({ _id: new ObjectId(id) });
    if (!filter) return undefined;
    return fromMongoLogFilter(filter);
  }

  async updateLogFilter(id: string, data: UpdateLogFilter): Promise<LogFilter | undefined> {
    const updateData: any = { updatedAt: new Date() };
    if (data.name !== undefined) updateData.name = data.name;
    if (data.pattern !== undefined) updateData.pattern = data.pattern;
    if (data.servers !== undefined) updateData.servers = data.servers;
    if (data.level !== undefined) updateData.level = data.level;
    if (data.timeRange !== undefined) updateData.timeRange = data.timeRange;
    if (data.saved !== undefined) updateData.saved = data.saved;
    if (data.userId !== undefined) updateData.userId = data.userId;

    const result = await getLogFiltersCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );

    if (!result) return undefined;
    return fromMongoLogFilter(result);
  }

  async deleteLogFilter(id: string): Promise<void> {
    await getLogFiltersCollection().deleteOne({ _id: new ObjectId(id) });
  }

  // Analytics methods
  async getLogStats(serverId?: string, hours: number = 24): Promise<{
    errorCount: number;
    warnCount: number;
    infoCount: number;
    topErrors: { message: string; count: number }[];
    errorRate: { time: Date; count: number }[];
  }> {
    const cutoffDate = new Date();
    cutoffDate.setHours(cutoffDate.getHours() - hours);
    
    const filter: any = { timestamp: { $gte: cutoffDate } };
    if (serverId) filter.serverId = serverId;
    
    // Count by level
    const levelCounts = await getLogEntriesCollection().aggregate([
      { $match: filter },
      { $group: { _id: "$level", count: { $sum: 1 } } }
    ]).toArray();
    
    const counts = {
      errorCount: 0,
      warnCount: 0,
      infoCount: 0
    };
    
    levelCounts.forEach(item => {
      if (item._id === 'error' || item._id === 'fatal') counts.errorCount += item.count;
      else if (item._id === 'warn') counts.warnCount = item.count;
      else if (item._id === 'info') counts.infoCount = item.count;
    });
    
    // Top error messages
    const topErrors = await getLogEntriesCollection().aggregate([
      { $match: { ...filter, level: { $in: ['error', 'fatal'] } } },
      { $group: { _id: "$message", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]).toArray();
    
    // Error rate over time (hourly buckets)
    const errorRate = await getLogEntriesCollection().aggregate([
      { $match: { ...filter, level: { $in: ['error', 'fatal'] } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%dT%H:00:00",
              date: "$timestamp"
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]).toArray();
    
    return {
      ...counts,
      topErrors: topErrors.map(e => ({ message: e._id, count: e.count })),
      errorRate: errorRate.map(e => ({ time: new Date(e._id), count: e.count }))
    };
  }

  // Command Intelligence Storage Methods
  
  async trackCommandUsage(usage: InsertCommandUsage): Promise<CommandUsage> {
    const doc = {
      serverId: usage.serverId,
      command: usage.command,
      baseCommand: usage.baseCommand,
      flags: usage.flags || [],
      arguments: usage.arguments || [],
      directory: usage.directory || null,
      exitCode: usage.exitCode ?? null,
      executionTime: usage.executionTime ?? null,
      errorOutput: usage.errorOutput || null,
      sessionId: usage.sessionId || null,
      timestamp: new Date()
    };
    
    const result = await getCommandUsageCollection().insertOne(doc as any);
    const created = await getCommandUsageCollection().findOne({ _id: result.insertedId });
    if (!created) throw new Error("Failed to create command usage");
    
    return {
      id: created._id.toString(),
      serverId: created.serverId,
      command: created.command,
      baseCommand: created.baseCommand,
      flags: created.flags,
      arguments: created.arguments,
      directory: created.directory,
      exitCode: created.exitCode,
      executionTime: created.executionTime,
      errorOutput: created.errorOutput,
      timestamp: created.timestamp,
      sessionId: created.sessionId
    };
  }

  async getCommandUsage(serverId: string, limit: number = 100): Promise<CommandUsage[]> {
    const docs = await getCommandUsageCollection()
      .find({ serverId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    
    return docs.map(doc => ({
      id: doc._id.toString(),
      serverId: doc.serverId,
      command: doc.command,
      baseCommand: doc.baseCommand,
      flags: doc.flags,
      arguments: doc.arguments,
      directory: doc.directory,
      exitCode: doc.exitCode,
      executionTime: doc.executionTime,
      errorOutput: doc.errorOutput,
      timestamp: doc.timestamp,
      sessionId: doc.sessionId
    }));
  }

  async getCommandPattern(serverId: string, pattern: string): Promise<CommandPattern | undefined> {
    const doc = await getCommandPatternsCollection().findOne({ serverId, pattern });
    if (!doc) return undefined;
    
    return {
      id: doc._id.toString(),
      serverId: doc.serverId,
      pattern: doc.pattern,
      frequency: doc.frequency,
      category: doc.category,
      lastUsed: doc.lastUsed,
      success: doc.success,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    };
  }

  async createCommandPattern(pattern: InsertCommandPattern): Promise<CommandPattern> {
    const doc = {
      serverId: pattern.serverId,
      pattern: pattern.pattern,
      frequency: pattern.frequency || 0,
      category: pattern.category,
      lastUsed: pattern.lastUsed,
      success: pattern.success,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    const result = await getCommandPatternsCollection().insertOne(doc as any);
    const created = await getCommandPatternsCollection().findOne({ _id: result.insertedId });
    if (!created) throw new Error("Failed to create command pattern");
    
    return {
      id: created._id.toString(),
      serverId: created.serverId,
      pattern: created.pattern,
      frequency: created.frequency,
      category: created.category,
      lastUsed: created.lastUsed,
      success: created.success,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt
    };
  }

  async updateCommandPattern(id: string, data: Partial<CommandPattern>): Promise<CommandPattern | undefined> {
    const updateData: any = { ...data, updatedAt: new Date() };
    delete updateData.id;
    
    const result = await getCommandPatternsCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    
    return {
      id: result._id.toString(),
      serverId: result.serverId,
      pattern: result.pattern,
      frequency: result.frequency,
      category: result.category,
      lastUsed: result.lastUsed,
      success: result.success,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt
    };
  }

  async getRecentCommandPatterns(serverId: string, limit: number): Promise<CommandPattern[]> {
    const docs = await getCommandPatternsCollection()
      .find({ serverId })
      .sort({ lastUsed: -1 })
      .limit(limit)
      .toArray();
    
    return docs.map(doc => ({
      id: doc._id.toString(),
      serverId: doc.serverId,
      pattern: doc.pattern,
      frequency: doc.frequency,
      category: doc.category,
      lastUsed: doc.lastUsed,
      success: doc.success,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    }));
  }

  async getCommandSequence(serverId: string, sequence: string[]): Promise<CommandSequence | undefined> {
    const doc = await getCommandSequencesCollection().findOne({ 
      serverId, 
      sequence: { $eq: sequence } 
    });
    if (!doc) return undefined;
    
    return {
      id: doc._id.toString(),
      serverId: doc.serverId,
      sequence: doc.sequence,
      frequency: doc.frequency,
      name: doc.name,
      description: doc.description,
      category: doc.category,
      averageExecutionTime: doc.averageExecutionTime,
      lastUsed: doc.lastUsed,
      createdAt: doc.createdAt
    };
  }

  async createCommandSequence(sequence: InsertCommandSequence): Promise<CommandSequence> {
    const doc = {
      serverId: sequence.serverId,
      sequence: sequence.sequence,
      frequency: sequence.frequency || 1,
      name: sequence.name || null,
      description: sequence.description || null,
      category: sequence.category,
      averageExecutionTime: sequence.averageExecutionTime || null,
      lastUsed: sequence.lastUsed,
      createdAt: new Date()
    };
    
    const result = await getCommandSequencesCollection().insertOne(doc as any);
    const created = await getCommandSequencesCollection().findOne({ _id: result.insertedId });
    if (!created) throw new Error("Failed to create command sequence");
    
    return {
      id: created._id.toString(),
      serverId: created.serverId,
      sequence: created.sequence,
      frequency: created.frequency,
      name: created.name,
      description: created.description,
      category: created.category,
      averageExecutionTime: created.averageExecutionTime,
      lastUsed: created.lastUsed,
      createdAt: created.createdAt
    };
  }

  async updateCommandSequence(id: string, data: Partial<CommandSequence>): Promise<CommandSequence | undefined> {
    const updateData: any = { ...data };
    delete updateData.id;
    
    const result = await getCommandSequencesCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    
    return {
      id: result._id.toString(),
      serverId: result.serverId,
      sequence: result.sequence,
      frequency: result.frequency,
      name: result.name,
      description: result.description,
      category: result.category,
      averageExecutionTime: result.averageExecutionTime,
      lastUsed: result.lastUsed,
      createdAt: result.createdAt
    };
  }

  async trackSuggestionFeedback(feedback: InsertAiSuggestionFeedback): Promise<AiSuggestionFeedback> {
    const doc = {
      serverId: feedback.serverId,
      suggestion: feedback.suggestion,
      accepted: feedback.accepted,
      actualCommand: feedback.actualCommand || null,
      context: feedback.context,
      rating: feedback.rating || null,
      timestamp: new Date()
    };
    
    const result = await getAiSuggestionFeedbackCollection().insertOne(doc as any);
    const created = await getAiSuggestionFeedbackCollection().findOne({ _id: result.insertedId });
    if (!created) throw new Error("Failed to create suggestion feedback");
    
    return {
      id: created._id.toString(),
      serverId: created.serverId,
      suggestion: created.suggestion,
      accepted: created.accepted,
      actualCommand: created.actualCommand,
      context: created.context,
      rating: created.rating,
      timestamp: created.timestamp
    };
  }

  async getSuggestionFeedback(serverId: string, limit: number = 100): Promise<AiSuggestionFeedback[]> {
    const docs = await getAiSuggestionFeedbackCollection()
      .find({ serverId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    
    return docs.map(doc => ({
      id: doc._id.toString(),
      serverId: doc.serverId,
      suggestion: doc.suggestion,
      accepted: doc.accepted,
      actualCommand: doc.actualCommand,
      context: doc.context,
      rating: doc.rating,
      timestamp: doc.timestamp
    }));
  }

  async getUserPreferences(serverId: string): Promise<UserPreferences | undefined> {
    const doc = await getUserPreferencesCollection().findOne({ serverId });
    if (!doc) return undefined;
    
    return {
      id: doc._id.toString(),
      userId: doc.userId,
      serverId: doc.serverId,
      preferredCommands: doc.preferredCommands,
      nlTranslations: doc.nlTranslations,
      commandShortcuts: doc.commandShortcuts,
      suggestionFeedback: doc.suggestionFeedback,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    };
  }

  async createUserPreferences(preferences: InsertUserPreferences): Promise<UserPreferences> {
    const doc = {
      userId: preferences.userId,
      serverId: preferences.serverId || null,
      preferredCommands: preferences.preferredCommands || [],
      nlTranslations: preferences.nlTranslations || [],
      commandShortcuts: preferences.commandShortcuts || [],
      suggestionFeedback: preferences.suggestionFeedback || {
        acceptedCount: 0,
        rejectedCount: 0,
        ignoredCount: 0
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    const result = await getUserPreferencesCollection().insertOne(doc as any);
    const created = await getUserPreferencesCollection().findOne({ _id: result.insertedId });
    if (!created) throw new Error("Failed to create user preferences");
    
    return {
      id: created._id.toString(),
      userId: created.userId,
      serverId: created.serverId,
      preferredCommands: created.preferredCommands,
      nlTranslations: created.nlTranslations,
      commandShortcuts: created.commandShortcuts,
      suggestionFeedback: created.suggestionFeedback,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt
    };
  }

  async updateUserPreferences(id: string, preferences: UpdateUserPreferences): Promise<UserPreferences | undefined> {
    const updateData: any = { ...preferences, updatedAt: new Date() };
    delete updateData.id;
    
    const result = await getUserPreferencesCollection().findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );
    
    if (!result) return undefined;
    
    return {
      id: result._id.toString(),
      userId: result.userId,
      serverId: result.serverId,
      preferredCommands: result.preferredCommands,
      nlTranslations: result.nlTranslations,
      commandShortcuts: result.commandShortcuts,
      suggestionFeedback: result.suggestionFeedback,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt
    };
  }

  async updateUserSuggestionPreferences(serverId: string, action: 'accepted' | 'rejected' | 'ignored'): Promise<void> {
    const update: any = {};
    
    if (action === 'accepted') {
      update['$inc'] = { 'suggestionFeedback.acceptedCount': 1 };
    } else if (action === 'rejected') {
      update['$inc'] = { 'suggestionFeedback.rejectedCount': 1 };
    } else if (action === 'ignored') {
      update['$inc'] = { 'suggestionFeedback.ignoredCount': 1 };
    }
    
    update['$set'] = { updatedAt: new Date() };
    
    await getUserPreferencesCollection().updateOne(
      { serverId },
      update,
      { upsert: true }
    );
  }
}
