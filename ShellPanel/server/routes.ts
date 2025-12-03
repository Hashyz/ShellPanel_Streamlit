import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { sshManager } from "./ssh-manager";
import { 
  insertServerSchema, 
  insertCommandSchema, 
  insertAutomationTaskSchema,
  insertCommandSnippetSchema,
  updateCommandSnippetSchema,
  insertRecordingSchema,
  updateRecordingSchema,
  insertLogFilterSchema,
  updateLogFilterSchema,
  logSearchQuerySchema,
} from "@shared/schema";
import { TaskExecutor } from "./task-executor";
import type { MongoStorage } from "./mongo-storage";
import { initializeMetricsCollector, getMetricsCollector } from "./metrics-collector";
import { initializeRecordingManager, recordingManager } from "./recording-manager";
import { LogAggregator } from "./log-aggregator";
import multer from "multer";
import * as fs from "fs";
import * as path from "path";
import { CommandIntelligenceEngine } from "./command-intelligence";
import { commandDB, CommandCategory } from "./command-db";
import passport from "./auth";
import { createUser, ensureAuthenticated, ensureWorkspaceAccess, checkTrialStatus, extendTrial } from "./auth";
import { z } from "zod";
import { 
  checkServerLimit, 
  checkCommandLimit, 
  checkFeature, 
  checkAutomationLimit,
  checkLogStreamLimit,
  incrementUsageCounter, 
  decrementUsageCounter,
  getWorkspaceUsage,
  loadWorkspace
} from "./subscription-middleware";

const taskExecutor = new TaskExecutor(storage as MongoStorage);
let metricsCollector: ReturnType<typeof initializeMetricsCollector>;
let recordingManagerInstance: ReturnType<typeof initializeRecordingManager>;
let logAggregator: LogAggregator;
const intelligenceEngine = new CommandIntelligenceEngine(storage as MongoStorage);

// Configure multer for file uploads
const upload = multer({ 
  dest: '/tmp/uploads/',
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB max file size
  }
});

// Define auth schemas
const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(1, "Name is required"),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Authentication routes (no authentication required)
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const data = signupSchema.parse(req.body);
      const { user, workspace } = await createUser(data.email, data.password, data.name);
      
      // Log the user in after signup
      req.login(user as any, (err) => {
        if (err) {
          return res.status(500).json({ error: "Failed to log in after signup" });
        }
        res.json({ user, workspace });
      });
    } catch (error: any) {
      if (error.message === 'User with this email already exists') {
        res.status(400).json({ error: error.message });
      } else if (error.issues) {
        res.status(400).json({ error: "Validation failed", issues: error.issues });
      } else {
        res.status(500).json({ error: "Failed to create account" });
      }
    }
  });

  app.post("/api/auth/login", 
    passport.authenticate('local'),
    (req, res) => {
      res.json({ 
        user: req.user,
        message: "Login successful" 
      });
    }
  );

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ error: "Failed to logout" });
      }
      req.session.destroy((err) => {
        if (err) {
          return res.status(500).json({ error: "Failed to destroy session" });
        }
        res.clearCookie('connect.sid');
        res.json({ message: "Logout successful" });
      });
    });
  });

  app.get("/api/auth/me", ensureAuthenticated, (req, res) => {
    res.json({ user: req.user });
  });

  // Workspace usage and subscription information
  app.get("/api/workspace/usage", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const usage = await getWorkspaceUsage(workspaceId);
      res.json(usage);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch workspace usage" });
    }
  });

  // Trial management endpoints
  app.get("/api/workspace/trial-status", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const trialStatus = await checkTrialStatus(workspaceId);
      res.json(trialStatus);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trial status" });
    }
  });

  app.post("/api/workspace/extend-trial", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const result = await extendTrial(workspaceId);
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to extend trial" });
    }
  });

  // Server management routes (protected with authentication)
  app.get("/api/servers", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const servers = await storage.getServers(workspaceId);
      res.json(servers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch servers" });
    }
  });

  app.get("/api/servers/:id", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const server = await storage.getServer(req.params.id, workspaceId);
      if (!server) {
        return res.status(404).json({ error: "Server not found" });
      }
      res.json(server);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch server" });
    }
  });

  app.post("/api/servers", ensureAuthenticated, ensureWorkspaceAccess, checkServerLimit, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const data = insertServerSchema.parse(req.body);
      const server = await storage.createServer(data, workspaceId);
      
      // Increment server counter
      await incrementUsageCounter(workspaceId, 'serverCount');
      
      res.json(server);
    } catch (error) {
      res.status(400).json({ error: "Invalid server data" });
    }
  });

  app.patch("/api/servers/:id", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const server = await storage.updateServer(req.params.id, req.body, workspaceId);
      if (!server) {
        return res.status(404).json({ error: "Server not found" });
      }
      res.json(server);
    } catch (error) {
      res.status(500).json({ error: "Failed to update server" });
    }
  });

  app.delete("/api/servers/:id", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      sshManager.disconnect(req.params.id);
      await storage.deleteServer(req.params.id, workspaceId);
      
      // Decrement server counter
      await decrementUsageCounter(workspaceId, 'serverCount');
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete server" });
    }
  });

  // SSH connection routes
  app.post("/api/servers/:id/connect", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const server = await storage.getServerWithPassword(req.params.id, workspaceId);
      if (!server) {
        return res.status(404).json({ error: "Server not found" });
      }

      await sshManager.connect(server);
      await storage.updateServerStatus(server.id, "connected", workspaceId);
      
      // Start metrics collection for connected server
      if (metricsCollector) {
        await metricsCollector.startCollection(server.id);
      }
      
      res.json({ success: true });
    } catch (error: any) {
      const workspaceId = req.user?.workspaceId;
      if (workspaceId) {
        await storage.updateServerStatus(req.params.id, "disconnected", workspaceId);
      }
      res.status(500).json({ error: error.message || "Connection failed" });
    }
  });

  app.post("/api/servers/:id/disconnect", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      // Stop metrics collection before disconnecting
      if (metricsCollector) {
        metricsCollector.stopCollection(req.params.id);
      }
      
      sshManager.disconnect(req.params.id);
      await storage.updateServerStatus(req.params.id, "disconnected", workspaceId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to disconnect" });
    }
  });

  // Command execution routes
  app.post("/api/servers/:id/execute", ensureAuthenticated, ensureWorkspaceAccess, checkCommandLimit, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const { command } = req.body;
      if (!command) {
        return res.status(400).json({ error: "Command is required" });
      }

      const result = await sshManager.executeCommand(req.params.id, command);
      
      const commandRecord = await storage.createCommand({
        serverId: req.params.id,
        command,
        output: result.output,
        success: result.success,
      }, workspaceId);

      // Increment command counters
      await incrementUsageCounter(workspaceId, 'commandCount');
      await incrementUsageCounter(workspaceId, 'commandCountToday');

      res.json({
        ...result,
        id: commandRecord.id,
        timestamp: commandRecord.executedAt,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Command execution failed" });
    }
  });

  // Command history routes
  app.get("/api/servers/:id/history", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const history = await storage.getCommandHistory(req.params.id, workspaceId, limit);
      res.json(history);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch command history" });
    }
  });

  app.delete("/api/servers/:id/history", ensureAuthenticated, ensureWorkspaceAccess, async (req, res) => {
    try {
      const workspaceId = req.user?.workspaceId;
      if (!workspaceId) {
        return res.status(401).json({ error: "Workspace not found" });
      }
      await storage.clearCommandHistory(req.params.id, workspaceId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to clear history" });
    }
  });

  // Screen session routes
  app.get("/api/servers/:id/sessions", async (req, res) => {
    try {
      // Check if server is connected before attempting operations
      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform this operation." 
        });
      }

      const remoteSessions = await sshManager.listScreenSessions(req.params.id);
      const dbSessions = await storage.getScreenSessions(req.params.id);

      const sessionMap = new Map(dbSessions.map(s => [s.name, s]));
      const remoteSessionNames = new Set(remoteSessions.map(s => s.name));
      
      for (const remote of remoteSessions) {
        const existing = sessionMap.get(remote.name);
        if (existing) {
          await storage.updateScreenSession(existing.id, {
            status: remote.status,
            pid: remote.pid,
          });
        } else {
          await storage.createScreenSession({
            serverId: req.params.id,
            name: remote.name,
            pid: remote.pid,
            status: remote.status,
          });
        }
      }

      for (const dbSession of dbSessions) {
        if (!remoteSessionNames.has(dbSession.name)) {
          await storage.deleteScreenSession(dbSession.id);
        }
      }

      const updatedSessions = await storage.getScreenSessions(req.params.id);
      res.json(updatedSessions);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch sessions" });
    }
  });

  app.post("/api/servers/:id/sessions", async (req, res) => {
    try {
      const { name, command } = req.body;
      if (!name) {
        return res.status(400).json({ error: "Session name is required" });
      }

      // Check if server is connected before attempting operations
      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform this operation." 
        });
      }

      await sshManager.createScreenSession(req.params.id, name, command);
      
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const remoteSessions = await sshManager.listScreenSessions(req.params.id);
      const newSession = remoteSessions.find(s => s.name === name);

      if (newSession) {
        const session = await storage.createScreenSession({
          serverId: req.params.id,
          name: newSession.name,
          pid: newSession.pid,
          status: newSession.status,
          command,
        });
        res.json(session);
      } else {
        throw new Error("Failed to create session");
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to create session" });
    }
  });

  app.delete("/api/sessions/:id", async (req, res) => {
    try {
      const session = await storage.getScreenSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Check if server is connected before attempting operations
      if (!sshManager.isConnected(session.serverId)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform this operation." 
        });
      }

      await sshManager.killScreenSession(session.serverId, session.name);
      await storage.deleteScreenSession(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to kill session" });
    }
  });

  // Get screen session output
  app.get("/api/sessions/:id/output", async (req, res) => {
    try {
      const session = await storage.getScreenSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Check if server is connected before attempting operations
      if (!sshManager.isConnected(session.serverId)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform this operation." 
        });
      }

      const output = await sshManager.getScreenSessionOutput(session.serverId, session.name);
      res.json({ output });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get session output" });
    }
  });

  // Execute command in screen session
  app.post("/api/sessions/:id/execute", async (req, res) => {
    const { command } = req.body;
    
    if (!command) {
      return res.status(400).json({ error: "Command is required" });
    }
    
    try {
      const session = await storage.getScreenSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Check if server is connected before attempting operations
      if (!sshManager.isConnected(session.serverId)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform this operation." 
        });
      }

      const result = await sshManager.executeInScreenSession(session.serverId, session.name, command);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to execute command in session" });
    }
  });

  // Automation task routes
  app.get("/api/tasks", async (req, res) => {
    try {
      const tasks = await (storage as MongoStorage).getAutomationTasks();
      res.json(tasks);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  app.get("/api/tasks/:id", async (req, res) => {
    try {
      const task = await (storage as MongoStorage).getAutomationTask(req.params.id);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch task" });
    }
  });

  app.post("/api/tasks", async (req, res) => {
    try {
      const data = insertAutomationTaskSchema.parse(req.body);
      const task = await (storage as MongoStorage).createAutomationTask(data);
      
      if (task.type === 'scheduled' && task.schedule && task.enabled) {
        taskExecutor.startScheduledTask(task);
      }
      
      res.json(task);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Invalid task data" });
    }
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    try {
      const task = await (storage as MongoStorage).updateAutomationTask(req.params.id, req.body);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      
      if (task.type === 'scheduled') {
        if (task.enabled && task.schedule) {
          taskExecutor.startScheduledTask(task);
        } else {
          taskExecutor.stopScheduledTask(task.id);
        }
      }
      
      res.json(task);
    } catch (error) {
      res.status(500).json({ error: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    try {
      taskExecutor.stopScheduledTask(req.params.id);
      await (storage as MongoStorage).deleteAutomationTask(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete task" });
    }
  });

  app.post("/api/tasks/:id/execute", async (req, res) => {
    try {
      await taskExecutor.executeTask(req.params.id);
      res.json({ success: true, message: "Task queued for execution" });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to execute task" });
    }
  });

  app.get("/api/executions", async (req, res) => {
    try {
      const { taskId, serverId } = req.query;
      const executions = await (storage as MongoStorage).getTaskExecutions(
        taskId as string | undefined,
        serverId as string | undefined
      );
      res.json(executions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch executions" });
    }
  });

  app.get("/api/queue/status", async (req, res) => {
    try {
      res.json({
        queueLength: taskExecutor.getQueueLength(),
        isProcessing: taskExecutor.isProcessing(),
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get queue status" });
    }
  });

  // Command snippets routes
  app.get("/api/snippets", async (req, res) => {
    try {
      const serverId = req.query.serverId as string | undefined;
      const snippets = await (storage as MongoStorage).getCommandSnippets(serverId);
      res.json(snippets);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch snippets" });
    }
  });

  app.get("/api/snippets/:id", async (req, res) => {
    try {
      const snippet = await (storage as MongoStorage).getCommandSnippet(req.params.id);
      if (!snippet) {
        return res.status(404).json({ error: "Snippet not found" });
      }
      res.json(snippet);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch snippet" });
    }
  });

  app.post("/api/snippets", async (req, res) => {
    try {
      const data = insertCommandSnippetSchema.parse(req.body);
      const snippet = await (storage as MongoStorage).createCommandSnippet(data);
      res.json(snippet);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: "Invalid snippet data", details: error.errors });
      } else {
        res.status(400).json({ error: error.message || "Invalid snippet data" });
      }
    }
  });

  app.patch("/api/snippets/:id", async (req, res) => {
    try {
      const data = updateCommandSnippetSchema.parse(req.body);
      const snippet = await (storage as MongoStorage).updateCommandSnippet(req.params.id, data);
      if (!snippet) {
        return res.status(404).json({ error: "Snippet not found" });
      }
      res.json(snippet);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: "Invalid snippet data", details: error.errors });
      } else {
        res.status(500).json({ error: "Failed to update snippet" });
      }
    }
  });

  app.delete("/api/snippets/:id", async (req, res) => {
    try {
      await (storage as MongoStorage).deleteCommandSnippet(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete snippet" });
    }
  });

  app.post("/api/snippets/:id/use", async (req, res) => {
    try {
      await (storage as MongoStorage).incrementSnippetUsage(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to increment usage" });
    }
  });

  // Metrics routes
  app.get("/api/servers/:id/metrics", async (req, res) => {
    try {
      const { start, end, limit } = req.query;
      const startTime = start ? new Date(start as string) : undefined;
      const endTime = end ? new Date(end as string) : undefined;
      const limitNum = limit ? parseInt(limit as string) : 100;

      const metrics = await (storage as MongoStorage).getMetrics(
        req.params.id,
        startTime,
        endTime,
        limitNum
      );
      res.json(metrics);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch metrics" });
    }
  });

  app.get("/api/servers/:id/metrics/latest", async (req, res) => {
    try {
      const metric = await (storage as MongoStorage).getLatestMetric(req.params.id);
      if (!metric) {
        return res.status(404).json({ error: "No metrics found for this server" });
      }
      res.json(metric);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch latest metrics" });
    }
  });

  app.get("/api/servers/:id/metrics/trends", async (req, res) => {
    try {
      const hours = req.query.hours ? parseInt(req.query.hours as string) : 24;
      const trends = await (storage as MongoStorage).getMetricsTrends(req.params.id, hours);
      res.json(trends);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch metrics trends" });
    }
  });

  // Alerts routes
  app.get("/api/alerts", async (req, res) => {
    try {
      const { serverId, acknowledged } = req.query;
      const ack = acknowledged === 'true' ? true : acknowledged === 'false' ? false : undefined;
      
      const alerts = await (storage as MongoStorage).getAlerts(
        serverId as string | undefined,
        ack
      );
      res.json(alerts);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch alerts" });
    }
  });

  app.get("/api/servers/:id/alerts", async (req, res) => {
    try {
      const { acknowledged } = req.query;
      const ack = acknowledged === 'true' ? true : acknowledged === 'false' ? false : undefined;
      
      const alerts = await (storage as MongoStorage).getAlerts(req.params.id, ack);
      res.json(alerts);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch server alerts" });
    }
  });

  app.get("/api/alerts/count", async (req, res) => {
    try {
      const serverId = req.query.serverId as string | undefined;
      const count = await (storage as MongoStorage).getUnacknowledgedAlertCount(serverId);
      res.json({ count });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch alert count" });
    }
  });

  app.patch("/api/alerts/:id/acknowledge", async (req, res) => {
    try {
      const alert = await (storage as MongoStorage).acknowledgeAlert(req.params.id);
      if (!alert) {
        return res.status(404).json({ error: "Alert not found" });
      }
      res.json(alert);
    } catch (error) {
      res.status(500).json({ error: "Failed to acknowledge alert" });
    }
  });

  app.delete("/api/alerts/:id", async (req, res) => {
    try {
      await (storage as MongoStorage).deleteAlert(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete alert" });
    }
  });

  // File Manager routes
  app.get("/api/servers/:id/files", async (req, res) => {
    try {
      const { path = "/" } = req.query;
      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      const files = await sshManager.listFiles(req.params.id, path as string);
      res.json(files);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to list files" });
    }
  });

  app.get("/api/servers/:id/files/download", async (req, res) => {
    try {
      const { path: filePath } = req.query;
      if (!filePath) {
        return res.status(400).json({ error: "File path is required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      // Create a temporary file path
      const tempPath = `/tmp/download_${Date.now()}_${path.basename(filePath as string)}`;
      
      await sshManager.downloadFile(req.params.id, filePath as string, tempPath);
      
      // Send the file and then clean up
      res.download(tempPath, path.basename(filePath as string), (err) => {
        // Clean up temp file after sending
        fs.unlinkSync(tempPath);
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to download file" });
    }
  });

  // File upload endpoint with multer
  app.post("/api/servers/:id/files/upload", upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { path: destinationPath } = req.body;
      if (!destinationPath) {
        // Clean up uploaded file
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: "Destination path is required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        // Clean up uploaded file
        fs.unlinkSync(req.file.path);
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      // Upload the file to the remote server
      const remotePath = path.posix.join(destinationPath, req.file.originalname);
      await sshManager.uploadFile(req.params.id, req.file.path, remotePath);
      
      // Clean up the temporary file
      fs.unlinkSync(req.file.path);
      
      res.json({ 
        success: true,
        path: remotePath,
        fileName: req.file.originalname,
        size: req.file.size
      });
    } catch (error: any) {
      // Clean up uploaded file if exists
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ error: error.message || "Failed to upload file" });
    }
  });

  app.delete("/api/servers/:id/files", async (req, res) => {
    try {
      const { path: filePath } = req.query;
      if (!filePath) {
        return res.status(400).json({ error: "File path is required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      await sshManager.deleteFile(req.params.id, filePath as string);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete file" });
    }
  });

  app.patch("/api/servers/:id/files/rename", async (req, res) => {
    try {
      const { oldPath, newPath } = req.body;
      if (!oldPath || !newPath) {
        return res.status(400).json({ error: "Both oldPath and newPath are required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      await sshManager.renameFile(req.params.id, oldPath, newPath);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to rename file" });
    }
  });

  app.post("/api/servers/:id/files/directory", async (req, res) => {
    try {
      const { path: dirPath } = req.body;
      if (!dirPath) {
        return res.status(400).json({ error: "Directory path is required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      await sshManager.createDirectory(req.params.id, dirPath);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to create directory" });
    }
  });

  // Create new file endpoint
  app.post("/api/servers/:id/files/file", async (req, res) => {
    try {
      const { path: filePath } = req.body;
      if (!filePath) {
        return res.status(400).json({ error: "File path is required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      await sshManager.createFile(req.params.id, filePath);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to create file" });
    }
  });

  app.get("/api/servers/:id/files/content", async (req, res) => {
    try {
      const { path: filePath } = req.query;
      if (!filePath) {
        return res.status(400).json({ error: "File path is required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      const content = await sshManager.readFile(req.params.id, filePath as string);
      res.json({ content, path: filePath });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to read file" });
    }
  });

  app.put("/api/servers/:id/files/content", async (req, res) => {
    try {
      const { path: filePath, content } = req.body;
      if (!filePath) {
        return res.status(400).json({ error: "File path is required" });
      }
      if (content === undefined) {
        return res.status(400).json({ error: "Content is required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      await sshManager.writeFile(req.params.id, filePath, content);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to write file" });
    }
  });

  app.get("/api/servers/:id/files/stats", async (req, res) => {
    try {
      const { path: filePath } = req.query;
      if (!filePath) {
        return res.status(400).json({ error: "File path is required" });
      }

      if (!sshManager.isConnected(req.params.id)) {
        return res.status(503).json({ 
          error: "Server is not connected. Please reconnect to the server to perform file operations." 
        });
      }

      const stats = await sshManager.getFileStats(req.params.id, filePath as string);
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get file stats" });
    }
  });

  // Recording API routes
  app.get("/api/recordings", async (req, res) => {
    try {
      const serverId = req.query.serverId as string | undefined;
      const recordings = await recordingManagerInstance.getAllRecordings(serverId);
      res.json(recordings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recordings" });
    }
  });

  app.get("/api/recordings/:id", async (req, res) => {
    try {
      const recording = await recordingManagerInstance.getRecording(req.params.id);
      if (!recording) {
        return res.status(404).json({ error: "Recording not found" });
      }
      res.json(recording);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recording" });
    }
  });

  app.get("/api/recordings/:id/events", async (req, res) => {
    try {
      const events = await recordingManagerInstance.getRecordingEvents(req.params.id);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recording events" });
    }
  });

  app.post("/api/recordings/start", async (req, res) => {
    try {
      const { serverId, sessionId, title, description } = req.body;
      
      if (!serverId || !sessionId) {
        return res.status(400).json({ error: "serverId and sessionId are required" });
      }

      const server = await storage.getServer(serverId);
      if (!server) {
        return res.status(404).json({ error: "Server not found" });
      }

      const recording = await recordingManagerInstance.startRecording(
        serverId,
        server.name,
        sessionId,
        title,
        description
      );

      res.json(recording);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to start recording" });
    }
  });

  app.post("/api/recordings/stop", async (req, res) => {
    try {
      const { sessionId } = req.body;
      
      if (!sessionId) {
        return res.status(400).json({ error: "sessionId is required" });
      }

      const recording = await recordingManagerInstance.stopRecording(sessionId);
      if (!recording) {
        return res.status(404).json({ error: "No active recording found for this session" });
      }

      res.json(recording);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to stop recording" });
    }
  });

  app.get("/api/recordings/:id/export", async (req, res) => {
    try {
      const format = (req.query.format as string) || 'text';
      
      if (format !== 'text' && format !== 'json') {
        return res.status(400).json({ error: "Invalid format. Use 'text' or 'json'" });
      }

      const content = await recordingManagerInstance.exportRecording(req.params.id, format as 'text' | 'json');
      
      const recording = await recordingManagerInstance.getRecording(req.params.id);
      const fileName = `recording_${recording?.title || req.params.id}_${Date.now()}.${format === 'json' ? 'json' : 'txt'}`;
      
      res.setHeader('Content-Type', format === 'json' ? 'application/json' : 'text/plain');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(content);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to export recording" });
    }
  });

  app.delete("/api/recordings/:id", async (req, res) => {
    try {
      await recordingManagerInstance.deleteRecording(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete recording" });
    }
  });

  app.get("/api/recordings/session/:sessionId/status", async (req, res) => {
    try {
      const isRecording = recordingManagerInstance.isRecording(req.params.sessionId);
      const activeRecording = recordingManagerInstance.getActiveRecording(req.params.sessionId);
      
      res.json({
        isRecording,
        recordingId: activeRecording?.recordingId,
        startTime: activeRecording?.startTime,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recording status" });
    }
  });

  // Log aggregation routes
  app.get("/api/logs/streams", async (req, res) => {
    try {
      const serverId = req.query.serverId as string | undefined;
      const status = req.query.status as 'active' | 'paused' | 'stopped' | undefined;
      const streams = await (storage as MongoStorage).getLogStreams(serverId, status);
      res.json(streams);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch log streams" });
    }
  });

  app.post("/api/logs/streams", async (req, res) => {
    try {
      const { serverId, logPath, type } = req.body;
      
      if (!serverId || !logPath) {
        return res.status(400).json({ error: "serverId and logPath are required" });
      }

      if (!logAggregator) {
        return res.status(503).json({ error: "Log aggregator not initialized" });
      }

      const stream = await logAggregator.startTailing(serverId, logPath, type);
      res.json(stream);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to start log stream" });
    }
  });

  app.patch("/api/logs/streams/:id", async (req, res) => {
    try {
      const { action } = req.body;
      
      if (!logAggregator) {
        return res.status(503).json({ error: "Log aggregator not initialized" });
      }

      if (action === 'pause') {
        await logAggregator.pauseStream(req.params.id);
      } else if (action === 'resume') {
        await logAggregator.resumeStream(req.params.id);
      } else {
        return res.status(400).json({ error: "Invalid action. Use 'pause' or 'resume'" });
      }

      const stream = await (storage as MongoStorage).getLogStream(req.params.id);
      res.json(stream);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update log stream" });
    }
  });

  app.delete("/api/logs/streams/:id", async (req, res) => {
    try {
      if (!logAggregator) {
        return res.status(503).json({ error: "Log aggregator not initialized" });
      }

      await logAggregator.stopTailing(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to stop log stream" });
    }
  });

  app.get("/api/logs/entries", async (req, res) => {
    try {
      const query = logSearchQuerySchema.parse(req.query);
      const result = await (storage as MongoStorage).getLogEntries(query);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Invalid query parameters" });
    }
  });

  app.post("/api/logs/search", async (req, res) => {
    try {
      const query = logSearchQuerySchema.parse(req.body);
      const result = await (storage as MongoStorage).getLogEntries(query);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Invalid search parameters" });
    }
  });

  app.get("/api/logs/stats", async (req, res) => {
    try {
      const serverId = req.query.serverId as string | undefined;
      const hours = req.query.hours ? parseInt(req.query.hours as string) : 24;
      const stats = await (storage as MongoStorage).getLogStats(serverId, hours);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch log statistics" });
    }
  });

  app.post("/api/logs/filters", async (req, res) => {
    try {
      const data = insertLogFilterSchema.parse(req.body);
      const filter = await (storage as MongoStorage).createLogFilter(data);
      res.json(filter);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Invalid filter data" });
    }
  });

  app.get("/api/logs/filters", async (req, res) => {
    try {
      const saved = req.query.saved === 'true' ? true : req.query.saved === 'false' ? false : undefined;
      const filters = await (storage as MongoStorage).getLogFilters(saved);
      res.json(filters);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch log filters" });
    }
  });

  app.get("/api/logs/filters/:id", async (req, res) => {
    try {
      const filter = await (storage as MongoStorage).getLogFilter(req.params.id);
      if (!filter) {
        return res.status(404).json({ error: "Filter not found" });
      }
      res.json(filter);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch log filter" });
    }
  });

  app.patch("/api/logs/filters/:id", async (req, res) => {
    try {
      const data = updateLogFilterSchema.parse(req.body);
      const filter = await (storage as MongoStorage).updateLogFilter(req.params.id, data);
      if (!filter) {
        return res.status(404).json({ error: "Filter not found" });
      }
      res.json(filter);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Invalid update data" });
    }
  });

  app.delete("/api/logs/filters/:id", async (req, res) => {
    try {
      await (storage as MongoStorage).deleteLogFilter(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete filter" });
    }
  });

  app.get("/api/logs/export", async (req, res) => {
    try {
      const query = logSearchQuerySchema.parse(req.query);
      const format = (req.query.format as string) || 'json';
      
      if (format !== 'json' && format !== 'csv') {
        return res.status(400).json({ error: "Invalid format. Use 'json' or 'csv'" });
      }

      const result = await (storage as MongoStorage).getLogEntries(query);
      
      if (format === 'csv') {
        // Convert to CSV format
        const csvHeader = 'Timestamp,Server,Level,Source,Message\n';
        const csvData = result.entries.map(entry => 
          `"${entry.timestamp}","${entry.serverId}","${entry.level}","${entry.source}","${entry.message.replace(/"/g, '""')}"`
        ).join('\n');
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="logs_export_${Date.now()}.csv"`);
        res.send(csvHeader + csvData);
      } else {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="logs_export_${Date.now()}.json"`);
        res.json(result);
      }
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Failed to export logs" });
    }
  });

  // Command Intelligence API Routes
  
  // Get command suggestions based on context
  app.post("/api/ai/suggest", async (req, res) => {
    try {
      const { serverId, previousCommands = [], currentDirectory, lastError } = req.body;
      
      if (!serverId) {
        return res.status(400).json({ error: "serverId is required" });
      }

      const context = {
        serverId,
        previousCommands,
        currentDirectory,
        lastError,
        sessionType: 'interactive' as const
      };

      const suggestions = await intelligenceEngine.getSuggestions(context);
      res.json({ suggestions });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get suggestions" });
    }
  });

  // Translate natural language to bash command
  app.post("/api/ai/translate", async (req, res) => {
    try {
      const { text, serverId, previousCommands = [] } = req.body;
      
      if (!text) {
        return res.status(400).json({ error: "text is required" });
      }

      const context = serverId ? {
        serverId,
        previousCommands,
        sessionType: 'interactive' as const
      } : undefined;

      const suggestions = intelligenceEngine.translateNaturalLanguage(text, context);
      
      res.json({ 
        suggestions,
        original: text 
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to translate" });
    }
  });

  // Explain what a command does
  app.post("/api/ai/explain", async (req, res) => {
    try {
      const { command } = req.body;
      
      if (!command) {
        return res.status(400).json({ error: "command is required" });
      }

      const analysis = intelligenceEngine.explainCommand(command);
      const baseCommandInfo = commandDB.getCommand(analysis.baseCommand);
      const relatedCommands = commandDB.getRelatedCommands(analysis.baseCommand);

      res.json({
        analysis,
        commandInfo: baseCommandInfo,
        relatedCommands,
        command
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to explain command" });
    }
  });

  // Analyze error output and suggest fixes
  app.post("/api/ai/analyze-error", async (req, res) => {
    try {
      const { errorText, command, serverId } = req.body;
      
      if (!errorText) {
        return res.status(400).json({ error: "errorText is required" });
      }

      const errorAnalysis = intelligenceEngine.analyzeError(errorText);
      
      // Also provide command-specific insights if command is provided
      let commandAnalysis;
      if (command) {
        commandAnalysis = intelligenceEngine.explainCommand(command);
      }

      // Track the error for learning if serverId is provided
      if (serverId && command) {
        await intelligenceEngine.trackCommandUsage(serverId, command, false);
      }

      res.json({
        errorAnalysis,
        commandAnalysis,
        errorText,
        command
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to analyze error" });
    }
  });

  // Autocomplete partial commands
  app.get("/api/ai/complete", async (req, res) => {
    try {
      const { partial, serverId, previousCommands } = req.query;
      
      if (!partial) {
        return res.status(400).json({ error: "partial command is required" });
      }

      const context = serverId ? {
        serverId: serverId as string,
        previousCommands: previousCommands ? 
          (Array.isArray(previousCommands) ? previousCommands : [previousCommands]) as string[] : [],
        sessionType: 'interactive' as const
      } : undefined;

      const suggestions = await intelligenceEngine.autocomplete(partial as string, context);
      
      // Map server-side CommandSuggestion to frontend format
      const completions = suggestions.map(s => ({
        command: s.command,
        explanation: s.description,  // Map description to explanation
        confidence: s.confidence,
        category: s.category,
        tags: [],  // We can add tags later if needed
        riskLevel: s.isDestructive ? 'high' as const : 'low' as const
      }));
      
      res.json({ 
        completions,
        partial 
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to autocomplete" });
    }
  });

  // Get available command workflows
  app.get("/api/ai/workflows", async (req, res) => {
    try {
      const { category, tags } = req.query;
      
      const categoryFilter = category ? category as CommandCategory : undefined;
      const tagsFilter = tags ? 
        (Array.isArray(tags) ? tags : [tags]) as string[] : undefined;

      const workflows = intelligenceEngine.getWorkflows(categoryFilter, tagsFilter);
      
      res.json({ 
        workflows,
        categories: Object.values(CommandCategory)
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get workflows" });
    }
  });

  // Search commands in the database
  app.get("/api/ai/search", async (req, res) => {
    try {
      const { query, category } = req.query;
      
      if (!query) {
        return res.status(400).json({ error: "query is required" });
      }

      const results = commandDB.searchCommands(query as string);
      
      // Filter by category if provided
      const filtered = category ? 
        results.filter(cmd => cmd.category === category) : results;

      res.json({ 
        results: filtered,
        query,
        category 
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to search commands" });
    }
  });

  // Get command by name
  app.get("/api/ai/command/:name", async (req, res) => {
    try {
      const commandInfo = commandDB.getCommand(req.params.name);
      
      if (!commandInfo) {
        return res.status(404).json({ error: "Command not found" });
      }

      const relatedCommands = commandDB.getRelatedCommands(req.params.name);

      res.json({
        command: commandInfo,
        relatedCommands
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get command info" });
    }
  });

  // Get commands by category
  app.get("/api/ai/category/:category", async (req, res) => {
    try {
      const category = req.params.category as CommandCategory;
      const commands = commandDB.getCommandsByCategory(category);
      
      res.json({
        category,
        commands,
        count: commands.length
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get commands by category" });
    }
  });

  // Track command usage (for learning)
  app.post("/api/ai/track", async (req, res) => {
    try {
      const { 
        serverId, 
        command, 
        success, 
        executionTime,
        exitCode,
        directory,
        sessionId,
        errorOutput,
        previousCommand 
      } = req.body;
      
      if (!serverId || !command || success === undefined) {
        return res.status(400).json({ error: "serverId, command, and success are required" });
      }

      // Track command usage with full context
      await intelligenceEngine.trackCommandUsage(serverId, command, success, {
        executionTime,
        exitCode,
        directory,
        sessionId,
        errorOutput,
        previousCommand
      });
      
      res.json({ 
        tracked: true,
        serverId,
        command,
        success,
        message: "Command usage tracked with learning context"
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to track command usage" });
    }
  });

  // Track suggestion feedback
  app.post("/api/ai/feedback", async (req, res) => {
    try {
      const { 
        serverId, 
        suggestion, 
        accepted,
        previousCommands = [],
        currentDirectory,
        errorContext,
        actualCommand,
        rating
      } = req.body;
      
      if (!serverId || !suggestion || accepted === undefined) {
        return res.status(400).json({ error: "serverId, suggestion, and accepted are required" });
      }

      await intelligenceEngine.trackSuggestionFeedback(serverId, suggestion, accepted, {
        previousCommands,
        currentDirectory,
        errorContext,
        actualCommand,
        rating
      });
      
      res.json({
        success: true,
        message: "Suggestion feedback tracked"
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to track suggestion feedback" });
    }
  });

  // Get personalized suggestions based on user history
  app.post("/api/ai/personalized-suggest", async (req, res) => {
    try {
      const { serverId, previousCommands = [], currentDirectory, lastError } = req.body;
      
      if (!serverId) {
        return res.status(400).json({ error: "serverId is required" });
      }

      const context = {
        serverId,
        previousCommands,
        currentDirectory,
        lastError
      };

      const suggestions = await intelligenceEngine.getPersonalizedSuggestions(serverId, context);
      
      res.json({ 
        suggestions,
        isPersonalized: true
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get personalized suggestions" });
    }
  });

  // Learn from historical data endpoint
  app.post("/api/ai/learn-from-history", async (req, res) => {
    try {
      const { serverId } = req.body;
      
      if (!serverId) {
        return res.status(400).json({ error: "serverId is required" });
      }

      await intelligenceEngine.learnFromHistoricalData(serverId);
      
      res.json({
        success: true,
        message: "Learning from historical data completed",
        serverId
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to learn from historical data" });
    }
  });

  // Reset all server connection statuses on startup
  // This ensures the UI accurately reflects that no servers are connected after a restart
  await storage.resetAllServerStatuses();
  
  // Learn from existing command history for all servers on startup
  try {
    const servers = await storage.getServers();
    for (const server of servers) {
      if (server.id) {
        await intelligenceEngine.learnFromHistoricalData(server.id);
      }
    }
    console.log("Completed learning from historical data for all servers");
  } catch (error) {
    console.error("Failed to learn from historical data on startup:", error);
  }
  
  // Initialize scheduled tasks
  await taskExecutor.initializeScheduledTasks();
  
  // Initialize recording manager
  recordingManagerInstance = initializeRecordingManager(storage as MongoStorage);
  
  // Clean up any orphaned recordings from previous sessions
  await recordingManagerInstance.cleanupOrphanedRecordings();
  
  // Initialize log aggregator
  logAggregator = new LogAggregator(storage as MongoStorage);

  const httpServer = createServer(app);

  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  
  // Initialize metrics collector with WebSocket server
  metricsCollector = initializeMetricsCollector(storage as MongoStorage, wss);
  
  // Set up log aggregator WebSocket callback for real-time streaming
  logAggregator.setWebSocketCallback((data) => {
    // Broadcast log updates to all connected clients
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
      }
    });
  });

  wss.on("connection", (ws: WebSocket) => {
    // Track multiple sessions per WebSocket connection
    // Map: sessionId -> serverId
    const sessions = new Map<string, string>();

    ws.on("message", async (message: string) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === "init") {
          // Handle session initialization
          const { serverId, sessionId } = data;
          
          if (!sessionId || !serverId) {
            throw new Error("Both sessionId and serverId are required for multi-terminal");
          }
          
          // Store the mapping of sessionId to serverId
          sessions.set(sessionId, serverId);
          console.log(`Initialized session ${sessionId} for server ${serverId}`);
          
          // Send acknowledgment
          ws.send(JSON.stringify({
            type: "init",
            sessionId,
            serverId,
            success: true,
            message: "Session initialized"
          }));
          
        } else if (data.type === "execute") {
          // Handle command execution with proper session routing
          const { sessionId, command } = data;
          
          if (!sessionId) {
            throw new Error("sessionId is required for execute command");
          }
          
          const serverId = sessions.get(sessionId);
          if (!serverId) {
            throw new Error(`Session ${sessionId} not initialized. Please send init message first.`);
          }
          
          // Record the command if recording is active
          if (recordingManagerInstance.isRecording(sessionId)) {
            recordingManagerInstance.recordCommand(sessionId, command);
          }
          
          // Execute command on the correct server
          const result = await sshManager.executeCommand(serverId, command);
          
          // Store command in history
          await storage.createCommand({
            serverId,
            command,
            output: result.output,
            success: result.success,
          });

          // Record the output if recording is active
          if (recordingManagerInstance.isRecording(sessionId)) {
            recordingManagerInstance.recordOutput(sessionId, result.output, result.success);
          }

          // Send response with sessionId for proper routing
          ws.send(JSON.stringify({
            type: "output",
            sessionId,
            command,
            output: result.output,
            success: result.success,
            timestamp: new Date(),
          }));
          
        } else if (data.type === "close") {
          // Handle session closure
          const { sessionId } = data;
          
          if (sessionId && sessions.has(sessionId)) {
            const serverId = sessions.get(sessionId);
            sessions.delete(sessionId);
            console.log(`Closed session ${sessionId} for server ${serverId}`);
            
            // Send acknowledgment
            ws.send(JSON.stringify({
              type: "close",
              sessionId,
              success: true,
              message: "Session closed"
            }));
          }
        }
      } catch (error: any) {
        // Extract sessionId from data if possible for error routing
        let sessionId: string | undefined;
        try {
          const data = JSON.parse(message.toString());
          sessionId = data.sessionId;
        } catch {}
        
        ws.send(JSON.stringify({
          type: "error",
          sessionId,
          error: error.message || "Command failed",
        }));
      }
    });

    ws.on("close", () => {
      // Clean up all sessions for this WebSocket connection
      if (sessions.size > 0) {
        console.log(`WebSocket closed with ${sessions.size} active sessions`);
        sessions.clear();
      }
      // Note: We don't disconnect SSH connections here as they may be used by other WebSocket sessions
    });
  });

  return httpServer;
}
