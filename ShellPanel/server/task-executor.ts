import { sshManager } from './ssh-manager';
import type { MongoStorage } from './mongo-storage';
import type { AutomationTask, TaskExecution } from '@shared/schema';
import { schedule, ScheduledTask } from 'node-cron';

export class TaskExecutor {
  private storage: MongoStorage;
  private executionQueue: string[] = [];
  private isProcessingQueue: boolean = false;
  private scheduledTasks: Map<string, ScheduledTask> = new Map();

  constructor(storage: MongoStorage) {
    this.storage = storage;
  }

  async executeTask(taskId: string): Promise<void> {
    this.executionQueue.push(taskId);
    if (!this.isProcessingQueue) {
      this.processQueue();
    }
  }

  private async processQueue(): Promise<void> {
    if (this.isProcessingQueue || this.executionQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    while (this.executionQueue.length > 0) {
      const taskId = this.executionQueue.shift()!;
      await this.executeTaskInternal(taskId);
    }

    this.isProcessingQueue = false;
  }

  private async executeTaskInternal(taskId: string): Promise<void> {
    const task = await this.storage.getAutomationTask(taskId);
    if (!task || !task.enabled) {
      return;
    }

    if (task.type === 'batch') {
      await this.executeBatchTask(task);
    } else if (task.type === 'template' || task.type === 'manual') {
      await this.executeSequentialTask(task);
    }
  }

  private async executeBatchTask(task: AutomationTask): Promise<void> {
    const executions = await Promise.all(
      task.serverIds.map(async (serverId) => {
        const execution = await this.storage.createTaskExecution({
          taskId: task.id,
          serverId,
          status: 'running',
        });

        try {
          await this.storage.updateTaskExecution(execution.id, {
            status: 'running',
            startedAt: new Date(),
          });

          const server = await this.storage.getServerWithPassword(serverId);
          if (!server) {
            throw new Error('Server not found');
          }

          if (!sshManager.isConnected(serverId)) {
            await sshManager.connect(server);
          }

          let combinedOutput = '';
          for (const command of task.commands) {
            const result = await sshManager.executeCommand(serverId, command);
            combinedOutput += `$ ${command}\n${result.output}\n\n`;
            
            if (!result.success) {
              throw new Error(`Command failed: ${command}`);
            }
          }

          await this.storage.updateTaskExecution(execution.id, {
            status: 'completed',
            output: combinedOutput,
            completedAt: new Date(),
          });

          return { success: true, serverId, output: combinedOutput };
        } catch (error: any) {
          await this.storage.updateTaskExecution(execution.id, {
            status: 'failed',
            error: error.message,
            completedAt: new Date(),
          });

          return { success: false, serverId, error: error.message };
        }
      })
    );

    console.log(`Batch task ${task.name} completed:`, {
      total: executions.length,
      successful: executions.filter(e => e.success).length,
      failed: executions.filter(e => !e.success).length,
    });
  }

  private async executeSequentialTask(task: AutomationTask): Promise<void> {
    for (const serverId of task.serverIds) {
      const execution = await this.storage.createTaskExecution({
        taskId: task.id,
        serverId,
        status: 'running',
      });

      try {
        await this.storage.updateTaskExecution(execution.id, {
          status: 'running',
          startedAt: new Date(),
        });

        const server = await this.storage.getServerWithPassword(serverId);
        if (!server) {
          throw new Error('Server not found');
        }

        if (!sshManager.isConnected(serverId)) {
          await sshManager.connect(server);
        }

        let combinedOutput = '';
        for (const command of task.commands) {
          const result = await sshManager.executeCommand(serverId, command);
          combinedOutput += `$ ${command}\n${result.output}\n\n`;

          await this.storage.createCommand({
            serverId,
            command,
            output: result.output,
            success: result.success,
          });

          if (!result.success) {
            throw new Error(`Command failed: ${command}`);
          }
        }

        await this.storage.updateTaskExecution(execution.id, {
          status: 'completed',
          output: combinedOutput,
          completedAt: new Date(),
        });
      } catch (error: any) {
        await this.storage.updateTaskExecution(execution.id, {
          status: 'failed',
          error: error.message,
          completedAt: new Date(),
        });
      }
    }
  }

  startScheduledTask(task: AutomationTask): void {
    if (!task.schedule || !task.enabled) {
      return;
    }

    this.stopScheduledTask(task.id);

    try {
      const scheduledTask = schedule(task.schedule, async () => {
        console.log(`Running scheduled task: ${task.name}`);
        await this.executeTask(task.id);
      });

      this.scheduledTasks.set(task.id, scheduledTask);
      console.log(`Scheduled task ${task.name} with cron: ${task.schedule}`);
    } catch (error) {
      console.error(`Failed to schedule task ${task.name}:`, error);
    }
  }

  stopScheduledTask(taskId: string): void {
    const scheduledTask = this.scheduledTasks.get(taskId);
    if (scheduledTask) {
      scheduledTask.stop();
      this.scheduledTasks.delete(taskId);
    }
  }

  async initializeScheduledTasks(): Promise<void> {
    const tasks = await this.storage.getAutomationTasks();
    for (const task of tasks) {
      if (task.type === 'scheduled' && task.enabled && task.schedule) {
        this.startScheduledTask(task);
      }
    }
    console.log(`Initialized ${this.scheduledTasks.size} scheduled tasks`);
  }

  stopAllScheduledTasks(): void {
    this.scheduledTasks.forEach((scheduledTask, taskId) => {
      scheduledTask.stop();
    });
    this.scheduledTasks.clear();
    console.log('Stopped all scheduled tasks');
  }

  getQueueLength(): number {
    return this.executionQueue.length;
  }

  isProcessing(): boolean {
    return this.isProcessingQueue;
  }
}
