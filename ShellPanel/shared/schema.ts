import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const servers = pgTable("servers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  host: text("host").notNull(),
  port: integer("port").notNull().default(22),
  username: text("username").notNull(),
  password: text("password").notNull(),
  status: text("status").notNull().default("disconnected"),
  lastActive: timestamp("last_active"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const commandHistory = pgTable("command_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  serverId: varchar("server_id").notNull().references(() => servers.id, { onDelete: "cascade" }),
  command: text("command").notNull(),
  output: text("output"),
  success: boolean("success").notNull().default(true),
  executedAt: timestamp("executed_at").notNull().defaultNow(),
});

export const screenSessions = pgTable("screen_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  serverId: varchar("server_id").notNull().references(() => servers.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  pid: integer("pid").notNull(),
  status: text("status").notNull().default("detached"),
  command: text("command"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const automationTasks = pgTable("automation_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull(),
  description: text("description"),
  commands: text("commands").array().notNull(),
  serverIds: text("server_ids").array().notNull(),
  schedule: text("schedule"),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const taskExecutions = pgTable("task_executions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id").notNull().references(() => automationTasks.id, { onDelete: "cascade" }),
  serverId: varchar("server_id").references(() => servers.id, { onDelete: "set null" }),
  status: text("status").notNull().default("pending"),
  output: text("output"),
  error: text("error"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertServerSchema = createInsertSchema(servers).omit({
  id: true,
  status: true,
  lastActive: true,
  createdAt: true,
});

export const insertCommandSchema = createInsertSchema(commandHistory).omit({
  id: true,
  executedAt: true,
});

export const insertScreenSessionSchema = createInsertSchema(screenSessions).omit({
  id: true,
  createdAt: true,
});

export const insertAutomationTaskSchema = createInsertSchema(automationTasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTaskExecutionSchema = createInsertSchema(taskExecutions).omit({
  id: true,
  createdAt: true,
});

export type InsertServer = z.infer<typeof insertServerSchema>;
export type Server = typeof servers.$inferSelect;

export type InsertCommand = z.infer<typeof insertCommandSchema>;
export type CommandHistory = typeof commandHistory.$inferSelect;

export type InsertScreenSession = z.infer<typeof insertScreenSessionSchema>;
export type ScreenSession = typeof screenSessions.$inferSelect;

export type InsertAutomationTask = z.infer<typeof insertAutomationTaskSchema>;
export type AutomationTask = typeof automationTasks.$inferSelect;

export type InsertTaskExecution = z.infer<typeof insertTaskExecutionSchema>;
export type TaskExecution = typeof taskExecutions.$inferSelect;

// Command snippets schemas (for MongoDB)
export const commandSnippetSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Name is required"),
  description: z.string().nullable().optional(),
  command: z.string().min(1, "Command is required"),
  category: z.string().nullable().optional(),
  tags: z.array(z.string()).default([]),
  serverId: z.string().nullable().optional(),
  isGlobal: z.boolean().default(true),
  usageCount: z.number().int().min(0).default(0),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const insertCommandSnippetSchema = commandSnippetSchema.omit({
  id: true,
  usageCount: true,
  createdAt: true,
  updatedAt: true,
});

export const updateCommandSnippetSchema = insertCommandSnippetSchema.partial();

export type CommandSnippet = z.infer<typeof commandSnippetSchema>;
export type InsertCommandSnippet = z.infer<typeof insertCommandSnippetSchema>;
export type UpdateCommandSnippet = z.infer<typeof updateCommandSnippetSchema>;

// User and authentication schemas (for MongoDB)
export const userSchema = z.object({
  id: z.string(),
  email: z.string().email("Invalid email address"),
  password: z.string(), // This will be hashed
  name: z.string().min(1, "Name is required"),
  workspaceId: z.string(),
  role: z.enum(['owner', 'admin', 'member']).default('member'),
  subscriptionStatus: z.enum(['trial', 'free', 'pro', 'enterprise']).default('trial'),
  subscriptionPlan: z.object({
    name: z.string(),
    maxServers: z.number().default(5),
    maxUsers: z.number().default(1),
    features: z.array(z.string()).default([]),
  }).nullable().optional(),
  lastLogin: z.date().nullable().optional(),
  emailVerified: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const insertUserSchema = userSchema.omit({
  id: true,
  workspaceId: true,
  role: true,
  subscriptionStatus: true,
  subscriptionPlan: true,
  lastLogin: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
});

export const updateUserSchema = insertUserSchema.partial();

export type User = z.infer<typeof userSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;

// Workspace schemas (for MongoDB)
export const workspaceSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Workspace name is required"),
  ownerId: z.string(),
  description: z.string().nullable().optional(),
  subscriptionStatus: z.enum(['trial', 'free', 'pro', 'enterprise']).default('trial'),
  subscriptionPlan: z.object({
    name: z.string(),
    maxServers: z.number().default(5),
    maxUsers: z.number().default(1),
    features: z.array(z.string()).default([]),
    billingCycle: z.enum(['monthly', 'yearly']).nullable().optional(),
    nextBillingDate: z.date().nullable().optional(),
  }).nullable().optional(),
  trialEndDate: z.date().nullable().optional(), // When the trial expires
  trialExtended: z.boolean().default(false), // Whether the user has used their one-time extension
  members: z.array(z.object({
    userId: z.string(),
    role: z.enum(['owner', 'admin', 'member']),
    addedAt: z.date(),
  })).default([]),
  settings: z.object({
    allowedDomains: z.array(z.string()).default([]),
    ssoEnabled: z.boolean().default(false),
    mfaRequired: z.boolean().default(false),
  }).nullable().optional(),
  usage: z.object({
    serverCount: z.number().min(0).default(0),
    commandCount: z.number().min(0).default(0),
    commandCountToday: z.number().min(0).default(0),
    userCount: z.number().min(0).default(1),
    lastCommandCountReset: z.date().nullable().optional(),
    storageUsedBytes: z.number().min(0).default(0),
    bandwidthUsedBytes: z.number().min(0).default(0),
    automationTaskCount: z.number().min(0).default(0),
    recordingCount: z.number().min(0).default(0),
    logStreamCount: z.number().min(0).default(0),
  }).default({}),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const insertWorkspaceSchema = workspaceSchema.omit({
  id: true,
  members: true,
  createdAt: true,
  updatedAt: true,
});

export const updateWorkspaceSchema = insertWorkspaceSchema.partial();

export type Workspace = z.infer<typeof workspaceSchema>;
export type InsertWorkspace = z.infer<typeof insertWorkspaceSchema>;
export type UpdateWorkspace = z.infer<typeof updateWorkspaceSchema>;

// Server metrics schemas (for MongoDB)
export const diskUsageSchema = z.object({
  filesystem: z.string(),
  size: z.number(), // in MB
  used: z.number(), // in MB
  available: z.number(), // in MB
  usePercent: z.number(),
  mountpoint: z.string(),
});

export const networkStatsSchema = z.object({
  interface: z.string(),
  rxBytes: z.number(),
  rxPackets: z.number(),
  txBytes: z.number(),
  txPackets: z.number(),
  rxErrors: z.number(),
  txErrors: z.number(),
});

export const processInfoSchema = z.object({
  user: z.string(),
  pid: z.number(),
  cpu: z.number(),
  mem: z.number(),
  command: z.string(),
});

export const serverMetricSchema = z.object({
  id: z.string(),
  serverId: z.string(),
  timestamp: z.date(),
  cpuUsage: z.number().min(0).max(100),
  memoryUsage: z.number(), // in bytes
  memoryTotal: z.number(), // in bytes
  memoryPercent: z.number().min(0).max(100),
  diskUsage: z.array(diskUsageSchema),
  networkStats: networkStatsSchema.nullable().optional(),
  loadAverage: z.array(z.number()).length(3), // 1min, 5min, 15min
  uptime: z.number(), // in seconds
  topProcesses: z.array(processInfoSchema).optional(),
  hostname: z.string().optional(),
  kernelVersion: z.string().optional(),
  osInfo: z.string().optional(),
});

export const insertServerMetricSchema = serverMetricSchema.omit({
  id: true,
  timestamp: true,
});

export const serverAlertSchema = z.object({
  id: z.string(),
  serverId: z.string(),
  metricType: z.enum(['cpu', 'memory', 'disk', 'network']),
  threshold: z.number(),
  value: z.number(),
  timestamp: z.date(),
  acknowledged: z.boolean().default(false),
  acknowledgedAt: z.date().nullable().optional(),
  message: z.string(),
  severity: z.enum(['warning', 'critical']),
});

export const insertServerAlertSchema = serverAlertSchema.omit({
  id: true,
  timestamp: true,
  acknowledgedAt: true,
});

export const updateServerAlertSchema = z.object({
  acknowledged: z.boolean(),
  acknowledgedAt: z.date().optional(),
});

export type ServerMetric = z.infer<typeof serverMetricSchema>;
export type InsertServerMetric = z.infer<typeof insertServerMetricSchema>;
export type DiskUsage = z.infer<typeof diskUsageSchema>;
export type NetworkStats = z.infer<typeof networkStatsSchema>;
export type ProcessInfo = z.infer<typeof processInfoSchema>;

export type ServerAlert = z.infer<typeof serverAlertSchema>;
export type InsertServerAlert = z.infer<typeof insertServerAlertSchema>;
export type UpdateServerAlert = z.infer<typeof updateServerAlertSchema>;

// File management schemas
export const fileInfoSchema = z.object({
  name: z.string(),
  path: z.string(),
  size: z.number(),
  permissions: z.string(),
  isDirectory: z.boolean(),
  modifiedAt: z.date(),
  owner: z.string().optional(),
  group: z.string().optional(),
  type: z.string().optional(),
});

export const fileOperationSchema = z.object({
  type: z.enum(['upload', 'download', 'delete', 'rename', 'create', 'edit']),
  path: z.string(),
  newPath: z.string().optional(),
  content: z.string().optional(),
  timestamp: z.date(),
});

export const fileTransferSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  sourcePath: z.string(),
  destinationPath: z.string(),
  size: z.number(),
  transferred: z.number(),
  status: z.enum(['pending', 'in_progress', 'completed', 'failed', 'cancelled']),
  speed: z.number().optional(), // bytes per second
  eta: z.number().optional(), // seconds remaining
  error: z.string().optional(),
  startTime: z.date(),
  endTime: z.date().optional(),
});

export type FileInfo = z.infer<typeof fileInfoSchema>;
export type FileOperation = z.infer<typeof fileOperationSchema>;
export type FileTransfer = z.infer<typeof fileTransferSchema>;

// Session recording schemas (for MongoDB)
export const recordingSchema = z.object({
  id: z.string(),
  serverId: z.string(),
  serverName: z.string(),
  startTime: z.date(),
  endTime: z.date().nullable().optional(),
  duration: z.number().min(0).default(0), // in milliseconds
  title: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  createdAt: z.date(),
  status: z.enum(['recording', 'completed', 'failed']).default('recording'),
  fileSize: z.number().min(0).default(0), // in bytes
});

export const insertRecordingSchema = recordingSchema.omit({
  id: true,
  createdAt: true,
  duration: true,
  fileSize: true,
});

export const updateRecordingSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  endTime: z.date().optional(),
  duration: z.number().optional(),
  status: z.enum(['recording', 'completed', 'failed']).optional(),
  fileSize: z.number().optional(),
});

export const recordingEventSchema = z.object({
  id: z.string(),
  recordingId: z.string(),
  timestamp: z.number().min(0), // relative to recording start in milliseconds
  type: z.enum(['command', 'output', 'clear', 'connect', 'disconnect', 'error']),
  data: z.string(), // the actual content
  metadata: z.object({
    success: z.boolean().optional(),
    exitCode: z.number().optional(),
    sessionId: z.string().optional(),
    error: z.string().optional(),
  }).optional(),
});

export const insertRecordingEventSchema = recordingEventSchema.omit({
  id: true,
});

export type Recording = z.infer<typeof recordingSchema>;
export type InsertRecording = z.infer<typeof insertRecordingSchema>;
export type UpdateRecording = z.infer<typeof updateRecordingSchema>;
export type RecordingEvent = z.infer<typeof recordingEventSchema>;
export type InsertRecordingEvent = z.infer<typeof insertRecordingEventSchema>;

// Log aggregation schemas (for MongoDB)
export const logStreamSchema = z.object({
  id: z.string(),
  serverId: z.string(),
  serverName: z.string(),
  logPath: z.string(),
  status: z.enum(['active', 'paused', 'stopped']).default('active'),
  type: z.enum(['syslog', 'application', 'custom']).default('custom'),
  createdAt: z.date(),
  lastRead: z.date().nullable().optional(),
  tailProcess: z.string().nullable().optional(), // For tracking the tail process
  errorCount: z.number().default(0),
  totalLines: z.number().default(0),
});

export const insertLogStreamSchema = logStreamSchema.omit({
  id: true,
  createdAt: true,
  lastRead: true,
  errorCount: true,
  totalLines: true,
});

export const updateLogStreamSchema = z.object({
  status: z.enum(['active', 'paused', 'stopped']).optional(),
  lastRead: z.date().optional(),
  errorCount: z.number().optional(),
  totalLines: z.number().optional(),
  tailProcess: z.string().nullable().optional(),
});

export const logEntrySchema = z.object({
  id: z.string(),
  streamId: z.string(),
  serverId: z.string(),
  serverName: z.string().optional(),
  timestamp: z.date(),
  level: z.enum(['debug', 'info', 'warn', 'error', 'fatal']).default('info'),
  message: z.string(),
  source: z.string(), // file path
  metadata: z.object({
    pid: z.number().optional(),
    service: z.string().optional(),
    user: z.string().optional(),
    host: z.string().optional(),
    raw: z.string().optional(), // Original unparsed log line
  }).optional(),
  parsed: z.boolean().default(false), // Whether the log was successfully parsed
});

export const insertLogEntrySchema = logEntrySchema.omit({
  id: true,
});

export const logFilterSchema = z.object({
  id: z.string(),
  name: z.string(),
  pattern: z.string(), // regex pattern
  servers: z.array(z.string()).default([]), // empty means all servers
  level: z.array(z.enum(['debug', 'info', 'warn', 'error', 'fatal'])).optional(),
  timeRange: z.object({
    start: z.date().optional(),
    end: z.date().optional(),
    preset: z.enum(['1h', '6h', '24h', '7d', '30d', 'custom']).optional(),
  }).optional(),
  saved: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
  userId: z.string().optional(), // For multi-user scenarios
});

export const insertLogFilterSchema = logFilterSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateLogFilterSchema = insertLogFilterSchema.partial();

export const logSearchQuerySchema = z.object({
  query: z.string().optional(),
  servers: z.array(z.string()).optional(),
  levels: z.array(z.enum(['debug', 'info', 'warn', 'error', 'fatal'])).optional(),
  startTime: z.string().or(z.date()).optional(), // ISO string or Date
  endTime: z.string().or(z.date()).optional(),
  limit: z.number().min(1).max(1000).default(100),
  offset: z.number().min(0).default(0),
  sortBy: z.enum(['timestamp', 'level', 'server']).default('timestamp'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  regex: z.boolean().default(false), // Use regex search
});

export type LogStream = z.infer<typeof logStreamSchema>;
export type InsertLogStream = z.infer<typeof insertLogStreamSchema>;
export type UpdateLogStream = z.infer<typeof updateLogStreamSchema>;

export type LogEntry = z.infer<typeof logEntrySchema>;
export type InsertLogEntry = z.infer<typeof insertLogEntrySchema>;

export type LogFilter = z.infer<typeof logFilterSchema>;
export type InsertLogFilter = z.infer<typeof insertLogFilterSchema>;
export type UpdateLogFilter = z.infer<typeof updateLogFilterSchema>;

export type LogSearchQuery = z.infer<typeof logSearchQuerySchema>;

// Command Intelligence Schemas (for MongoDB)
export const commandPatternSchema = z.object({
  id: z.string(),
  serverId: z.string(),
  pattern: z.string(), // The command pattern
  frequency: z.number().int().min(0).default(0),
  category: z.string(),
  lastUsed: z.date(),
  success: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const insertCommandPatternSchema = commandPatternSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const commandSequenceSchema = z.object({
  id: z.string(),
  serverId: z.string(),
  sequence: z.array(z.string()), // Array of commands in sequence
  frequency: z.number().int().min(0).default(1),
  name: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  category: z.string(),
  averageExecutionTime: z.number().nullable().optional(), // in seconds
  lastUsed: z.date(),
  createdAt: z.date(),
});

export const insertCommandSequenceSchema = commandSequenceSchema.omit({
  id: true,
  createdAt: true,
});

export const commandUsageSchema = z.object({
  id: z.string(),
  serverId: z.string(),
  command: z.string(),
  baseCommand: z.string(),
  flags: z.array(z.string()).default([]),
  arguments: z.array(z.string()).default([]),
  directory: z.string().nullable().optional(),
  exitCode: z.number().nullable().optional(),
  executionTime: z.number().nullable().optional(), // in milliseconds
  errorOutput: z.string().nullable().optional(),
  timestamp: z.date(),
  sessionId: z.string().nullable().optional(),
});

export const insertCommandUsageSchema = commandUsageSchema.omit({
  id: true,
  timestamp: true,
});

export const aiSuggestionFeedbackSchema = z.object({
  id: z.string(),
  serverId: z.string(),
  suggestion: z.string(),
  accepted: z.boolean(),
  actualCommand: z.string().nullable().optional(),
  context: z.object({
    previousCommands: z.array(z.string()),
    currentDirectory: z.string().nullable().optional(),
    errorContext: z.string().nullable().optional(),
  }),
  rating: z.number().min(1).max(5).nullable().optional(),
  timestamp: z.date(),
});

export const insertAiSuggestionFeedbackSchema = aiSuggestionFeedbackSchema.omit({
  id: true,
  timestamp: true,
});

export type CommandPattern = z.infer<typeof commandPatternSchema>;
export type InsertCommandPattern = z.infer<typeof insertCommandPatternSchema>;

export type CommandSequence = z.infer<typeof commandSequenceSchema>;
export type InsertCommandSequence = z.infer<typeof insertCommandSequenceSchema>;

export type CommandUsage = z.infer<typeof commandUsageSchema>;
export type InsertCommandUsage = z.infer<typeof insertCommandUsageSchema>;

export type AiSuggestionFeedback = z.infer<typeof aiSuggestionFeedbackSchema>;
export type InsertAiSuggestionFeedback = z.infer<typeof insertAiSuggestionFeedbackSchema>;

// User preferences schema (for MongoDB)
export const userPreferencesSchema = z.object({
  id: z.string(),
  userId: z.string().optional(), // For future multi-user support
  serverId: z.string().nullable().optional(), // Server-specific preferences
  preferredCommands: z.array(z.object({
    task: z.string(),
    command: z.string(),
    frequency: z.number().int().min(0).default(0),
    successRate: z.number().min(0).max(1).default(1),
    lastUsed: z.date().optional(),
  })).default([]),
  nlTranslations: z.array(z.object({
    naturalLanguage: z.string(),
    command: z.string(),
    successCount: z.number().int().min(0).default(0),
    failureCount: z.number().int().min(0).default(0),
    lastUsed: z.date().optional(),
  })).default([]),
  commandShortcuts: z.array(z.object({
    alias: z.string(),
    command: z.string(),
    description: z.string().optional(),
  })).default([]),
  suggestionFeedback: z.object({
    acceptedCount: z.number().int().min(0).default(0),
    rejectedCount: z.number().int().min(0).default(0),
    ignoredCount: z.number().int().min(0).default(0),
  }).default({}),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const insertUserPreferencesSchema = userPreferencesSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateUserPreferencesSchema = insertUserPreferencesSchema.partial();

export type UserPreferences = z.infer<typeof userPreferencesSchema>;
export type InsertUserPreferences = z.infer<typeof insertUserPreferencesSchema>;
export type UpdateUserPreferences = z.infer<typeof updateUserPreferencesSchema>;

// Plan limits configuration schema
export const planLimitsSchema = z.object({
  id: z.string(),
  planName: z.enum(['trial', 'free', 'pro', 'enterprise']),
  displayName: z.string(),
  price: z.number().min(0), // in cents
  billingPeriod: z.enum(['monthly', 'yearly']).default('monthly'),
  limits: z.object({
    maxServers: z.number().min(-1).default(2), // -1 means unlimited
    maxCommandsPerDay: z.number().min(-1).default(100), // -1 means unlimited
    maxUsers: z.number().min(-1).default(1), // -1 means unlimited
    maxAutomationTasks: z.number().min(-1).default(0),
    maxStorageBytes: z.number().min(-1).default(1073741824), // 1GB default, -1 means unlimited
    maxRecordingHours: z.number().min(-1).default(0), // in hours per month
    maxLogStreams: z.number().min(-1).default(0),
    maxBandwidthBytesPerMonth: z.number().min(-1).default(10737418240), // 10GB default
    maxApiRequestsPerDay: z.number().min(-1).default(0), // 0 means API not available
  }),
  features: z.object({
    terminal: z.boolean().default(true),
    monitoring: z.boolean().default(true),
    fileManager: z.boolean().default(true),
    automation: z.boolean().default(false),
    aiAssistant: z.boolean().default(false),
    sessionRecording: z.boolean().default(false),
    logAggregation: z.boolean().default(false),
    apiAccess: z.boolean().default(false),
    whiteLabel: z.boolean().default(false),
    prioritySupport: z.boolean().default(false),
    customIntegrations: z.boolean().default(false),
    ssoSupport: z.boolean().default(false),
    advancedSecurity: z.boolean().default(false),
    multipleWorkspaces: z.boolean().default(false),
  }),
  description: z.string().optional(),
  popular: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const insertPlanLimitsSchema = planLimitsSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type PlanLimits = z.infer<typeof planLimitsSchema>;
export type InsertPlanLimits = z.infer<typeof insertPlanLimitsSchema>;
