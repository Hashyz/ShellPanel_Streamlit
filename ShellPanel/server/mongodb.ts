import { MongoClient, Db, Collection, ObjectId } from 'mongodb';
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
  ServerMetric,
  InsertServerMetric,
  ServerAlert,
  InsertServerAlert,
  Recording,
  InsertRecording,
  RecordingEvent,
  InsertRecordingEvent,
  LogStream,
  InsertLogStream,
  LogEntry,
  InsertLogEntry,
  LogFilter,
  InsertLogFilter,
  User,
  InsertUser,
  Workspace,
  InsertWorkspace,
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

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI must be set");
}

const client = new MongoClient(process.env.MONGODB_URI);
let db: Db;

export async function connectMongoDB() {
  try {
    await client.connect();
    db = client.db("ssh_automation");
    console.log("✓ Connected to MongoDB");
  } catch (error) {
    console.error("✗ MongoDB connection failed:", error);
    throw error;
  }
}

export function getDB(): Db {
  if (!db) {
    throw new Error("Database not initialized. Call connectMongoDB first");
  }
  return db;
}

// User and Workspace interfaces
export interface MongoUser extends Omit<User, 'id' | 'createdAt' | 'updatedAt' | 'lastLogin' | 'subscriptionPlan'> {
  _id: ObjectId;
  subscriptionPlan: {
    name: string;
    maxServers: number;
    maxUsers: number;
    features: string[];
  } | null;
  lastLogin: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoWorkspace extends Omit<Workspace, 'id' | 'createdAt' | 'updatedAt' | 'subscriptionPlan' | 'members' | 'settings' | 'usage' | 'trialEndDate'> {
  _id: ObjectId;
  subscriptionPlan: {
    name: string;
    maxServers: number;
    maxUsers: number;
    features: string[];
    billingCycle?: 'monthly' | 'yearly' | null;
    nextBillingDate?: Date | null;
  } | null;
  members: Array<{
    userId: string;
    role: 'owner' | 'admin' | 'member';
    addedAt: Date;
  }>;
  settings: {
    allowedDomains: string[];
    ssoEnabled: boolean;
    mfaRequired: boolean;
  } | null;
  usage: {
    serverCount: number;
    commandCount: number;
    commandCountToday: number;
    userCount: number;
    lastCommandCountReset?: Date | null;
    storageUsedBytes: number;
    bandwidthUsedBytes: number;
    automationTaskCount: number;
    recordingCount: number;
    logStreamCount: number;
  };
  trialEndDate: Date | null;
  trialExtended: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// All collections now include workspaceId for multi-tenancy
export interface MongoServer extends Omit<Server, 'id' | 'createdAt' | 'lastActive'> {
  _id: ObjectId;
  workspaceId: string;
  createdAt: Date;
  lastActive: Date | null;
}

export interface MongoCommandHistory extends Omit<CommandHistory, 'id' | 'executedAt'> {
  _id: ObjectId;
  workspaceId: string;
  executedAt: Date;
}

export interface MongoScreenSession extends Omit<ScreenSession, 'id' | 'createdAt'> {
  _id: ObjectId;
  workspaceId: string;
  createdAt: Date;
}

export interface MongoAutomationTask extends Omit<AutomationTask, 'id' | 'createdAt' | 'updatedAt'> {
  _id: ObjectId;
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoTaskExecution extends Omit<TaskExecution, 'id' | 'createdAt' | 'startedAt' | 'completedAt'> {
  _id: ObjectId;
  workspaceId: string;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
}

export interface MongoCommandSnippet {
  _id: ObjectId;
  workspaceId: string;
  name: string;
  description: string | null;
  command: string;
  category: string | null;
  tags: string[];
  serverId: string | null;
  isGlobal: boolean;
  usageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoServerMetric extends Omit<ServerMetric, 'id' | 'timestamp'> {
  _id: ObjectId;
  workspaceId: string;
  timestamp: Date;
}

export interface MongoServerAlert extends Omit<ServerAlert, 'id' | 'timestamp' | 'acknowledgedAt'> {
  _id: ObjectId;
  workspaceId: string;
  timestamp: Date;
  acknowledgedAt: Date | null;
}

export interface MongoRecording extends Omit<Recording, 'id' | 'startTime' | 'endTime' | 'createdAt'> {
  _id: ObjectId;
  workspaceId: string;
  startTime: Date;
  endTime: Date | null;
  createdAt: Date;
}

export interface MongoRecordingEvent extends Omit<RecordingEvent, 'id'> {
  _id: ObjectId;
  workspaceId: string;
}

export interface MongoLogStream extends Omit<LogStream, 'id' | 'createdAt' | 'lastRead'> {
  _id: ObjectId;
  workspaceId: string;
  createdAt: Date;
  lastRead: Date | null;
}

export interface MongoLogEntry extends Omit<LogEntry, 'id' | 'timestamp'> {
  _id: ObjectId;
  workspaceId: string;
  timestamp: Date;
}

export interface MongoLogFilter extends Omit<LogFilter, 'id' | 'createdAt' | 'updatedAt'> {
  _id: ObjectId;
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoCommandPattern {
  _id: ObjectId;
  workspaceId: string;
  serverId: string;
  pattern: string;
  frequency: number;
  category: string;
  lastUsed: Date;
  success: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoCommandSequence {
  _id: ObjectId;
  workspaceId: string;
  serverId: string;
  sequence: string[];
  frequency: number;
  name: string | null;
  description: string | null;
  category: string;
  averageExecutionTime: number | null;
  lastUsed: Date;
  createdAt: Date;
}

export interface MongoCommandUsage {
  _id: ObjectId;
  workspaceId: string;
  serverId: string;
  command: string;
  baseCommand: string;
  flags: string[];
  arguments: string[];
  directory: string | null;
  exitCode: number | null;
  executionTime: number | null;
  errorOutput: string | null;
  timestamp: Date;
  sessionId: string | null;
}

export interface MongoAiSuggestionFeedback {
  _id: ObjectId;
  workspaceId: string;
  serverId: string;
  suggestion: string;
  accepted: boolean;
  actualCommand: string | null;
  context: {
    previousCommands: string[];
    currentDirectory: string | null;
    errorContext: string | null;
  };
  rating: number | null;
  timestamp: Date;
}

export interface MongoUserPreferences {
  _id: ObjectId;
  userId?: string;
  workspaceId: string;
  serverId?: string | null;
  preferredCommands: Array<{
    task: string;
    command: string;
    frequency: number;
    successRate: number;
    lastUsed?: Date;
  }>;
  nlTranslations: Array<{
    naturalLanguage: string;
    command: string;
    successCount: number;
    failureCount: number;
    lastUsed?: Date;
  }>;
  commandShortcuts: Array<{
    alias: string;
    command: string;
    description?: string;
  }>;
  suggestionFeedback: {
    acceptedCount: number;
    rejectedCount: number;
    ignoredCount: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export function getUsersCollection(): Collection<MongoUser> {
  return getDB().collection<MongoUser>('users');
}

export function getWorkspacesCollection(): Collection<MongoWorkspace> {
  return getDB().collection<MongoWorkspace>('workspaces');
}

export function getServersCollection(): Collection<MongoServer> {
  return getDB().collection<MongoServer>('servers');
}

export function getCommandHistoryCollection(): Collection<MongoCommandHistory> {
  return getDB().collection<MongoCommandHistory>('command_history');
}

export function getScreenSessionsCollection(): Collection<MongoScreenSession> {
  return getDB().collection<MongoScreenSession>('screen_sessions');
}

export function getAutomationTasksCollection(): Collection<MongoAutomationTask> {
  return getDB().collection<MongoAutomationTask>('automation_tasks');
}

export function getTaskExecutionsCollection(): Collection<MongoTaskExecution> {
  return getDB().collection<MongoTaskExecution>('task_executions');
}

export function getCommandSnippetsCollection(): Collection<MongoCommandSnippet> {
  return getDB().collection<MongoCommandSnippet>('command_snippets');
}

export function getServerMetricsCollection(): Collection<MongoServerMetric> {
  return getDB().collection<MongoServerMetric>('server_metrics');
}

export function getServerAlertsCollection(): Collection<MongoServerAlert> {
  return getDB().collection<MongoServerAlert>('server_alerts');
}

export function getRecordingsCollection(): Collection<MongoRecording> {
  return getDB().collection<MongoRecording>('recordings');
}

export function getRecordingEventsCollection(): Collection<MongoRecordingEvent> {
  return getDB().collection<MongoRecordingEvent>('recording_events');
}

export function getLogStreamsCollection(): Collection<MongoLogStream> {
  return getDB().collection<MongoLogStream>('log_streams');
}

export function getLogEntriesCollection(): Collection<MongoLogEntry> {
  return getDB().collection<MongoLogEntry>('log_entries');
}

export function getLogFiltersCollection(): Collection<MongoLogFilter> {
  return getDB().collection<MongoLogFilter>('log_filters');
}

export function getCommandPatternsCollection(): Collection<MongoCommandPattern> {
  return getDB().collection<MongoCommandPattern>('command_patterns');
}

export function getCommandSequencesCollection(): Collection<MongoCommandSequence> {
  return getDB().collection<MongoCommandSequence>('command_sequences');
}

export function getCommandUsageCollection(): Collection<MongoCommandUsage> {
  return getDB().collection<MongoCommandUsage>('command_usage');
}

export function getAiSuggestionFeedbackCollection(): Collection<MongoAiSuggestionFeedback> {
  return getDB().collection<MongoAiSuggestionFeedback>('ai_suggestion_feedback');
}

export function getUserPreferencesCollection(): Collection<MongoUserPreferences> {
  return getDB().collection<MongoUserPreferences>('user_preferences');
}

export function toMongoServer(server: InsertServer, workspaceId: string): Omit<MongoServer, '_id'> {
  return {
    workspaceId,
    name: server.name,
    host: server.host,
    port: server.port ?? 22,
    username: server.username,
    password: server.password,
    status: "disconnected",
    lastActive: null,
    createdAt: new Date(),
  };
}

export function fromMongoServer(doc: MongoServer): Server {
  return {
    id: doc._id.toString(),
    name: doc.name,
    host: doc.host,
    port: doc.port,
    username: doc.username,
    password: doc.password,
    status: doc.status,
    lastActive: doc.lastActive,
    createdAt: doc.createdAt,
  };
}

export function toMongoCommand(command: InsertCommand, workspaceId: string): Omit<MongoCommandHistory, '_id'> {
  return {
    workspaceId,
    serverId: command.serverId,
    command: command.command,
    output: command.output ?? null,
    success: command.success ?? true,
    executedAt: new Date(),
  };
}

export function fromMongoCommand(doc: MongoCommandHistory): CommandHistory {
  return {
    id: doc._id.toString(),
    serverId: doc.serverId,
    command: doc.command,
    output: doc.output,
    success: doc.success,
    executedAt: doc.executedAt,
  };
}

export function toMongoScreenSession(session: InsertScreenSession, workspaceId: string): Omit<MongoScreenSession, '_id'> {
  return {
    workspaceId,
    serverId: session.serverId,
    name: session.name,
    pid: session.pid,
    status: session.status ?? "detached",
    command: session.command ?? null,
    createdAt: new Date(),
  };
}

export function fromMongoScreenSession(doc: MongoScreenSession): ScreenSession {
  return {
    id: doc._id.toString(),
    serverId: doc.serverId,
    name: doc.name,
    pid: doc.pid,
    status: doc.status,
    command: doc.command,
    createdAt: doc.createdAt,
  };
}

export function toMongoAutomationTask(task: InsertAutomationTask, workspaceId: string): Omit<MongoAutomationTask, '_id'> {
  return {
    workspaceId,
    name: task.name,
    type: task.type,
    description: task.description ?? null,
    commands: task.commands,
    serverIds: task.serverIds,
    schedule: task.schedule ?? null,
    enabled: task.enabled ?? true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function fromMongoAutomationTask(doc: MongoAutomationTask): AutomationTask {
  return {
    id: doc._id.toString(),
    name: doc.name,
    type: doc.type,
    description: doc.description,
    commands: doc.commands,
    serverIds: doc.serverIds,
    schedule: doc.schedule,
    enabled: doc.enabled,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function toMongoTaskExecution(execution: InsertTaskExecution, workspaceId: string): Omit<MongoTaskExecution, '_id'> {
  return {
    workspaceId,
    taskId: execution.taskId,
    serverId: execution.serverId ?? null,
    status: execution.status ?? "pending",
    output: execution.output ?? null,
    error: execution.error ?? null,
    createdAt: new Date(),
    startedAt: null,
    completedAt: null,
  };
}

export function fromMongoTaskExecution(doc: MongoTaskExecution): TaskExecution {
  return {
    id: doc._id.toString(),
    taskId: doc.taskId,
    serverId: doc.serverId,
    status: doc.status,
    output: doc.output,
    error: doc.error,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    createdAt: doc.createdAt,
  };
}

export function toMongoCommandSnippet(snippet: import("@shared/schema").InsertCommandSnippet, workspaceId: string): Omit<MongoCommandSnippet, '_id'> {
  return {
    workspaceId,
    name: snippet.name,
    description: snippet.description ?? null,
    command: snippet.command,
    category: snippet.category ?? null,
    tags: snippet.tags ?? [],
    serverId: snippet.serverId ?? null,
    isGlobal: snippet.isGlobal ?? true,
    usageCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function fromMongoCommandSnippet(doc: MongoCommandSnippet): import("@shared/schema").CommandSnippet {
  return {
    id: doc._id.toString(),
    name: doc.name,
    description: doc.description,
    command: doc.command,
    category: doc.category,
    tags: doc.tags,
    serverId: doc.serverId,
    isGlobal: doc.isGlobal,
    usageCount: doc.usageCount,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function toMongoServerMetric(metric: InsertServerMetric, workspaceId: string): Omit<MongoServerMetric, '_id'> {
  return {
    workspaceId,
    serverId: metric.serverId,
    timestamp: new Date(),
    cpuUsage: metric.cpuUsage,
    memoryUsage: metric.memoryUsage,
    memoryTotal: metric.memoryTotal,
    memoryPercent: metric.memoryPercent,
    diskUsage: metric.diskUsage,
    networkStats: metric.networkStats ?? null,
    loadAverage: metric.loadAverage,
    uptime: metric.uptime,
    topProcesses: metric.topProcesses,
    hostname: metric.hostname,
    kernelVersion: metric.kernelVersion,
    osInfo: metric.osInfo,
  };
}

export function fromMongoServerMetric(doc: MongoServerMetric): ServerMetric {
  return {
    id: doc._id.toString(),
    serverId: doc.serverId,
    timestamp: doc.timestamp,
    cpuUsage: doc.cpuUsage,
    memoryUsage: doc.memoryUsage,
    memoryTotal: doc.memoryTotal,
    memoryPercent: doc.memoryPercent,
    diskUsage: doc.diskUsage,
    networkStats: doc.networkStats,
    loadAverage: doc.loadAverage,
    uptime: doc.uptime,
    topProcesses: doc.topProcesses,
    hostname: doc.hostname,
    kernelVersion: doc.kernelVersion,
    osInfo: doc.osInfo,
  };
}

export function toMongoServerAlert(alert: InsertServerAlert, workspaceId: string): Omit<MongoServerAlert, '_id'> {
  return {
    workspaceId,
    serverId: alert.serverId,
    timestamp: new Date(),
    metricType: alert.metricType,
    threshold: alert.threshold,
    value: alert.value,
    acknowledged: alert.acknowledged ?? false,
    acknowledgedAt: null,
    message: alert.message,
    severity: alert.severity,
  };
}

export function fromMongoServerAlert(doc: MongoServerAlert): ServerAlert {
  return {
    id: doc._id.toString(),
    serverId: doc.serverId,
    timestamp: doc.timestamp,
    metricType: doc.metricType,
    threshold: doc.threshold,
    value: doc.value,
    acknowledged: doc.acknowledged,
    acknowledgedAt: doc.acknowledgedAt,
    message: doc.message,
    severity: doc.severity,
  };
}

export function toMongoRecording(recording: InsertRecording, workspaceId: string): Omit<MongoRecording, '_id'> {
  return {
    workspaceId,
    serverId: recording.serverId,
    serverName: recording.serverName,
    startTime: recording.startTime,
    endTime: recording.endTime ?? null,
    duration: 0,
    title: recording.title ?? null,
    description: recording.description ?? null,
    createdAt: new Date(),
    status: recording.status ?? 'recording',
    fileSize: 0,
  };
}

export function fromMongoRecording(doc: MongoRecording): Recording {
  return {
    id: doc._id.toString(),
    serverId: doc.serverId,
    serverName: doc.serverName,
    startTime: doc.startTime,
    endTime: doc.endTime,
    duration: doc.duration,
    title: doc.title,
    description: doc.description,
    createdAt: doc.createdAt,
    status: doc.status,
    fileSize: doc.fileSize,
  };
}

export function toMongoRecordingEvent(event: InsertRecordingEvent, workspaceId: string): Omit<MongoRecordingEvent, '_id'> {
  return {
    workspaceId,
    recordingId: event.recordingId,
    timestamp: event.timestamp,
    type: event.type,
    data: event.data,
    metadata: event.metadata ?? undefined,
  };
}

export function fromMongoRecordingEvent(doc: MongoRecordingEvent): RecordingEvent {
  return {
    id: doc._id.toString(),
    recordingId: doc.recordingId,
    timestamp: doc.timestamp,
    type: doc.type,
    data: doc.data,
    metadata: doc.metadata,
  };
}

export function toMongoLogStream(stream: InsertLogStream, workspaceId: string): Omit<MongoLogStream, '_id'> {
  return {
    workspaceId,
    serverId: stream.serverId,
    serverName: stream.serverName,
    logPath: stream.logPath,
    status: stream.status ?? 'active',
    type: stream.type ?? 'custom',
    createdAt: new Date(),
    lastRead: null,
    tailProcess: null,
    errorCount: 0,
    totalLines: 0,
  };
}

export function fromMongoLogStream(doc: MongoLogStream): LogStream {
  return {
    id: doc._id.toString(),
    serverId: doc.serverId,
    serverName: doc.serverName,
    logPath: doc.logPath,
    status: doc.status,
    type: doc.type,
    createdAt: doc.createdAt,
    lastRead: doc.lastRead,
    tailProcess: doc.tailProcess,
    errorCount: doc.errorCount,
    totalLines: doc.totalLines,
  };
}

export function toMongoLogEntry(entry: InsertLogEntry, workspaceId: string): Omit<MongoLogEntry, '_id'> {
  return {
    workspaceId,
    streamId: entry.streamId,
    serverId: entry.serverId,
    serverName: entry.serverName,
    timestamp: entry.timestamp instanceof Date ? entry.timestamp : new Date(entry.timestamp),
    level: entry.level ?? 'info',
    message: entry.message,
    source: entry.source,
    metadata: entry.metadata,
    parsed: entry.parsed ?? false,
  };
}

export function fromMongoLogEntry(doc: MongoLogEntry): LogEntry {
  return {
    id: doc._id.toString(),
    streamId: doc.streamId,
    serverId: doc.serverId,
    serverName: doc.serverName,
    timestamp: doc.timestamp,
    level: doc.level,
    message: doc.message,
    source: doc.source,
    metadata: doc.metadata,
    parsed: doc.parsed,
  };
}

export function toMongoLogFilter(filter: InsertLogFilter, workspaceId: string): Omit<MongoLogFilter, '_id'> {
  return {
    workspaceId,
    name: filter.name,
    pattern: filter.pattern,
    servers: filter.servers ?? [],
    level: filter.level,
    timeRange: filter.timeRange,
    saved: filter.saved ?? false,
    createdAt: new Date(),
    updatedAt: new Date(),
    userId: filter.userId,
  };
}

export function fromMongoLogFilter(doc: MongoLogFilter): LogFilter {
  return {
    id: doc._id.toString(),
    name: doc.name,
    pattern: doc.pattern,
    servers: doc.servers,
    level: doc.level,
    timeRange: doc.timeRange,
    saved: doc.saved,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    userId: doc.userId,
  };
}

// Command intelligence conversion functions
export function toMongoCommandPattern(pattern: InsertCommandPattern, workspaceId: string): Omit<MongoCommandPattern, '_id'> {
  return {
    workspaceId,
    serverId: pattern.serverId,
    pattern: pattern.pattern,
    frequency: pattern.frequency,
    category: pattern.category,
    lastUsed: pattern.lastUsed,
    success: pattern.success,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function fromMongoCommandPattern(doc: MongoCommandPattern): CommandPattern {
  return {
    id: doc._id.toString(),
    serverId: doc.serverId,
    pattern: doc.pattern,
    frequency: doc.frequency,
    category: doc.category,
    lastUsed: doc.lastUsed,
    success: doc.success,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function toMongoCommandSequence(sequence: InsertCommandSequence, workspaceId: string): Omit<MongoCommandSequence, '_id'> {
  return {
    workspaceId,
    serverId: sequence.serverId,
    sequence: sequence.sequence,
    frequency: sequence.frequency,
    name: sequence.name ?? null,
    description: sequence.description ?? null,
    category: sequence.category,
    averageExecutionTime: sequence.averageExecutionTime ?? null,
    lastUsed: sequence.lastUsed,
    createdAt: new Date(),
  };
}

export function fromMongoCommandSequence(doc: MongoCommandSequence): CommandSequence {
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
    createdAt: doc.createdAt,
  };
}

export function toMongoCommandUsage(usage: InsertCommandUsage, workspaceId: string): Omit<MongoCommandUsage, '_id'> {
  return {
    workspaceId,
    serverId: usage.serverId,
    command: usage.command,
    baseCommand: usage.baseCommand,
    flags: usage.flags,
    arguments: usage.arguments,
    directory: usage.directory ?? null,
    exitCode: usage.exitCode ?? null,
    executionTime: usage.executionTime ?? null,
    errorOutput: usage.errorOutput ?? null,
    timestamp: usage.timestamp,
    sessionId: usage.sessionId ?? null,
  };
}

export function fromMongoCommandUsage(doc: MongoCommandUsage): CommandUsage {
  return {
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
    sessionId: doc.sessionId,
  };
}

export function toMongoAiSuggestionFeedback(feedback: InsertAiSuggestionFeedback, workspaceId: string): Omit<MongoAiSuggestionFeedback, '_id'> {
  return {
    workspaceId,
    serverId: feedback.serverId,
    suggestion: feedback.suggestion,
    accepted: feedback.accepted,
    actualCommand: feedback.actualCommand ?? null,
    context: feedback.context,
    rating: feedback.rating ?? null,
    timestamp: feedback.timestamp,
  };
}

export function fromMongoAiSuggestionFeedback(doc: MongoAiSuggestionFeedback): AiSuggestionFeedback {
  return {
    id: doc._id.toString(),
    serverId: doc.serverId,
    suggestion: doc.suggestion,
    accepted: doc.accepted,
    actualCommand: doc.actualCommand,
    context: doc.context,
    rating: doc.rating,
    timestamp: doc.timestamp,
  };
}

export function toMongoUserPreferences(preferences: InsertUserPreferences, workspaceId: string): Omit<MongoUserPreferences, '_id'> {
  return {
    userId: preferences.userId,
    workspaceId,
    serverId: preferences.serverId ?? null,
    preferredCommands: preferences.preferredCommands ?? [],
    nlTranslations: preferences.nlTranslations ?? [],
    commandShortcuts: preferences.commandShortcuts ?? [],
    suggestionFeedback: preferences.suggestionFeedback ?? {
      acceptedCount: 0,
      rejectedCount: 0,
      ignoredCount: 0,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function fromMongoUserPreferences(doc: MongoUserPreferences): UserPreferences {
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    serverId: doc.serverId,
    preferredCommands: doc.preferredCommands,
    nlTranslations: doc.nlTranslations,
    commandShortcuts: doc.commandShortcuts,
    suggestionFeedback: doc.suggestionFeedback,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
