import type { Request, Response, NextFunction } from 'express';
import { getWorkspacesCollection, getServersCollection, getAutomationTasksCollection, getLogStreamsCollection, getRecordingsCollection } from './mongodb';
import { getPlanByName, isWithinLimit, canUseFeature, getRemainingLimit } from './plan-config';
import { ObjectId } from 'mongodb';

declare module 'express-serve-static-core' {
  interface Request {
    workspace?: any;
    planLimits?: any;
  }
}

// Middleware to fetch workspace data and attach to request
export async function loadWorkspace(req: Request, res: Response, next: NextFunction) {
  try {
    const workspaceId = req.user?.workspaceId;
    if (!workspaceId) {
      return res.status(401).json({ error: "Workspace not found" });
    }

    const workspace = await getWorkspacesCollection().findOne({ _id: new ObjectId(workspaceId) });
    if (!workspace) {
      return res.status(404).json({ error: "Workspace not found" });
    }

    req.workspace = workspace;
    const plan = getPlanByName(workspace.subscriptionStatus);
    req.planLimits = plan;
    
    next();
  } catch (error) {
    console.error('Error loading workspace:', error);
    res.status(500).json({ error: "Failed to load workspace data" });
  }
}

// Check if adding a new server would exceed limits
export async function checkServerLimit(req: Request, res: Response, next: NextFunction) {
  try {
    await loadWorkspace(req, res, () => {});
    if (!req.workspace || !req.planLimits) {
      return res.status(500).json({ error: "Failed to load workspace data" });
    }

    const currentServerCount = req.workspace.usage?.serverCount ?? 0;
    
    if (!isWithinLimit(req.workspace.subscriptionStatus, 'maxServers', currentServerCount)) {
      const remaining = getRemainingLimit(req.workspace.subscriptionStatus, 'maxServers', currentServerCount);
      return res.status(403).json({ 
        error: "Server limit reached",
        message: `Your ${req.workspace.subscriptionStatus} plan allows ${req.planLimits.limits.maxServers} servers. You currently have ${currentServerCount} servers.`,
        upgradeRequired: true,
        currentPlan: req.workspace.subscriptionStatus,
        limit: req.planLimits.limits.maxServers,
        current: currentServerCount,
        remaining: remaining
      });
    }

    next();
  } catch (error) {
    console.error('Error checking server limit:', error);
    res.status(500).json({ error: "Failed to check server limit" });
  }
}

// Check if executing a command would exceed daily limit
export async function checkCommandLimit(req: Request, res: Response, next: NextFunction) {
  try {
    await loadWorkspace(req, res, () => {});
    if (!req.workspace || !req.planLimits) {
      return res.status(500).json({ error: "Failed to load workspace data" });
    }

    const commandsToday = req.workspace.usage?.commandCountToday ?? 0;
    
    if (!isWithinLimit(req.workspace.subscriptionStatus, 'maxCommandsPerDay', commandsToday)) {
      const remaining = getRemainingLimit(req.workspace.subscriptionStatus, 'maxCommandsPerDay', commandsToday);
      return res.status(403).json({ 
        error: "Daily command limit reached",
        message: `Your ${req.workspace.subscriptionStatus} plan allows ${req.planLimits.limits.maxCommandsPerDay} commands per day. You have executed ${commandsToday} commands today.`,
        upgradeRequired: true,
        currentPlan: req.workspace.subscriptionStatus,
        limit: req.planLimits.limits.maxCommandsPerDay,
        current: commandsToday,
        remaining: remaining
      });
    }

    next();
  } catch (error) {
    console.error('Error checking command limit:', error);
    res.status(500).json({ error: "Failed to check command limit" });
  }
}

// Check if a feature is available on the current plan
export function checkFeature(feature: keyof ReturnType<typeof getPlanByName>['features']) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await loadWorkspace(req, res, () => {});
      if (!req.workspace || !req.planLimits) {
        return res.status(500).json({ error: "Failed to load workspace data" });
      }

      if (!canUseFeature(req.workspace.subscriptionStatus, feature)) {
        return res.status(403).json({ 
          error: "Feature not available",
          message: `${feature} is not available on your ${req.workspace.subscriptionStatus} plan. Please upgrade to access this feature.`,
          upgradeRequired: true,
          currentPlan: req.workspace.subscriptionStatus,
          feature: feature,
          availableIn: getPlansWithFeature(feature)
        });
      }

      next();
    } catch (error) {
      console.error('Error checking feature availability:', error);
      res.status(500).json({ error: "Failed to check feature availability" });
    }
  };
}

// Helper function to find which plans have a feature
function getPlansWithFeature(feature: string): string[] {
  const plans = ['free', 'pro', 'enterprise'];
  return plans.filter(plan => canUseFeature(plan, feature as any));
}

// Check automation task limit
export async function checkAutomationLimit(req: Request, res: Response, next: NextFunction) {
  try {
    await loadWorkspace(req, res, () => {});
    if (!req.workspace || !req.planLimits) {
      return res.status(500).json({ error: "Failed to load workspace data" });
    }

    const currentTasks = req.workspace.usage?.automationTaskCount ?? 0;
    
    if (!isWithinLimit(req.workspace.subscriptionStatus, 'maxAutomationTasks', currentTasks)) {
      return res.status(403).json({ 
        error: "Automation task limit reached",
        message: `Your ${req.workspace.subscriptionStatus} plan allows ${req.planLimits.limits.maxAutomationTasks} automation tasks. You currently have ${currentTasks} tasks.`,
        upgradeRequired: true,
        currentPlan: req.workspace.subscriptionStatus,
        limit: req.planLimits.limits.maxAutomationTasks,
        current: currentTasks
      });
    }

    next();
  } catch (error) {
    console.error('Error checking automation limit:', error);
    res.status(500).json({ error: "Failed to check automation limit" });
  }
}

// Check log stream limit
export async function checkLogStreamLimit(req: Request, res: Response, next: NextFunction) {
  try {
    await loadWorkspace(req, res, () => {});
    if (!req.workspace || !req.planLimits) {
      return res.status(500).json({ error: "Failed to load workspace data" });
    }

    const currentStreams = req.workspace.usage?.logStreamCount ?? 0;
    
    if (!isWithinLimit(req.workspace.subscriptionStatus, 'maxLogStreams', currentStreams)) {
      return res.status(403).json({ 
        error: "Log stream limit reached",
        message: `Your ${req.workspace.subscriptionStatus} plan allows ${req.planLimits.limits.maxLogStreams} log streams. You currently have ${currentStreams} streams.`,
        upgradeRequired: true,
        currentPlan: req.workspace.subscriptionStatus,
        limit: req.planLimits.limits.maxLogStreams,
        current: currentStreams
      });
    }

    next();
  } catch (error) {
    console.error('Error checking log stream limit:', error);
    res.status(500).json({ error: "Failed to check log stream limit" });
  }
}

// Update usage counters
export async function incrementUsageCounter(workspaceId: string, counterType: 'serverCount' | 'commandCount' | 'commandCountToday' | 'userCount' | 'automationTaskCount' | 'recordingCount' | 'logStreamCount', increment: number = 1) {
  try {
    const updateObj: any = {};
    updateObj[`usage.${counterType}`] = increment;

    await getWorkspacesCollection().updateOne(
      { _id: new ObjectId(workspaceId) },
      { $inc: updateObj }
    );
  } catch (error) {
    console.error(`Error incrementing ${counterType}:`, error);
  }
}

export async function decrementUsageCounter(workspaceId: string, counterType: 'serverCount' | 'userCount' | 'automationTaskCount' | 'recordingCount' | 'logStreamCount', decrement: number = 1) {
  try {
    const updateObj: any = {};
    updateObj[`usage.${counterType}`] = -decrement;

    await getWorkspacesCollection().updateOne(
      { _id: new ObjectId(workspaceId) },
      { $inc: updateObj }
    );
  } catch (error) {
    console.error(`Error decrementing ${counterType}:`, error);
  }
}

// Reset daily counters (to be called by cron job)
export async function resetDailyCounters() {
  try {
    const result = await getWorkspacesCollection().updateMany(
      {},
      {
        $set: {
          'usage.commandCountToday': 0,
          'usage.lastCommandCountReset': new Date()
        }
      }
    );
    console.log(`Reset daily counters for ${result.modifiedCount} workspaces`);
  } catch (error) {
    console.error('Error resetting daily counters:', error);
  }
}

// Calculate storage usage for a workspace
export async function calculateStorageUsage(workspaceId: string): Promise<number> {
  // This would calculate actual storage usage from recordings, files, etc.
  // For now, return a placeholder
  return 0;
}

// Get workspace usage summary
export async function getWorkspaceUsage(workspaceId: string) {
  try {
    const workspace = await getWorkspacesCollection().findOne({ _id: new ObjectId(workspaceId) });
    if (!workspace) {
      throw new Error('Workspace not found');
    }

    const plan = getPlanByName(workspace.subscriptionStatus);
    
    return {
      plan: workspace.subscriptionStatus,
      usage: workspace.usage,
      limits: plan?.limits,
      features: plan?.features,
      percentages: {
        servers: plan?.limits.maxServers === -1 ? 0 : ((workspace.usage?.serverCount ?? 0) / (plan?.limits.maxServers ?? 1)) * 100,
        commands: plan?.limits.maxCommandsPerDay === -1 ? 0 : ((workspace.usage?.commandCountToday ?? 0) / (plan?.limits.maxCommandsPerDay ?? 1)) * 100,
        users: plan?.limits.maxUsers === -1 ? 0 : ((workspace.usage?.userCount ?? 0) / (plan?.limits.maxUsers ?? 1)) * 100,
        automation: plan?.limits.maxAutomationTasks === -1 ? 0 : ((workspace.usage?.automationTaskCount ?? 0) / (plan?.limits.maxAutomationTasks ?? 1)) * 100,
      }
    };
  } catch (error) {
    console.error('Error getting workspace usage:', error);
    throw error;
  }
}