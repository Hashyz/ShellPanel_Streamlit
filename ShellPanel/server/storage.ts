import { db } from "./db";
import { 
  servers, 
  commandHistory, 
  screenSessions,
  type InsertServer,
  type Server,
  type InsertCommand,
  type CommandHistory,
  type InsertScreenSession,
  type ScreenSession
} from "@shared/schema";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  // Server operations
  getServers(workspaceId: string): Promise<Server[]>;
  getServer(id: string, workspaceId: string): Promise<Server | undefined>;
  getServerWithPassword(id: string, workspaceId: string): Promise<Server | undefined>;
  createServer(server: InsertServer, workspaceId: string): Promise<Server>;
  updateServer(id: string, data: Partial<InsertServer>, workspaceId: string): Promise<Server | undefined>;
  updateServerStatus(id: string, status: string, workspaceId: string, lastActive?: Date): Promise<void>;
  resetAllServerStatuses(workspaceId: string): Promise<void>;
  deleteServer(id: string, workspaceId: string): Promise<void>;

  // Command history operations
  getCommandHistory(serverId: string, workspaceId: string, limit?: number): Promise<CommandHistory[]>;
  createCommand(command: InsertCommand, workspaceId: string): Promise<CommandHistory>;
  clearCommandHistory(serverId: string, workspaceId: string): Promise<void>;

  // Screen session operations
  getScreenSessions(serverId: string, workspaceId: string): Promise<ScreenSession[]>;
  getScreenSession(id: string, workspaceId: string): Promise<ScreenSession | undefined>;
  createScreenSession(session: InsertScreenSession, workspaceId: string): Promise<ScreenSession>;
  updateScreenSession(id: string, data: Partial<InsertScreenSession>, workspaceId: string): Promise<ScreenSession | undefined>;
  deleteScreenSession(id: string, workspaceId: string): Promise<void>;
}

export class DbStorage implements IStorage {
  async getServers(): Promise<Server[]> {
    const allServers = await db.select().from(servers);
    return allServers.map(server => ({
      ...server,
      password: "", // Redact password from responses
    }));
  }

  async getServer(id: string): Promise<Server | undefined> {
    const result = await db.select().from(servers).where(eq(servers.id, id));
    if (!result[0]) return undefined;
    return {
      ...result[0],
      password: "", // Redact password from responses
    };
  }

  async getServerWithPassword(id: string): Promise<Server | undefined> {
    const result = await db.select().from(servers).where(eq(servers.id, id));
    return result[0];
  }

  async createServer(server: InsertServer): Promise<Server> {
    const result = await db.insert(servers).values(server).returning();
    return {
      ...result[0],
      password: "", // Redact password from response
    };
  }

  async updateServer(id: string, data: Partial<InsertServer>): Promise<Server | undefined> {
    const result = await db.update(servers)
      .set(data)
      .where(eq(servers.id, id))
      .returning();
    if (!result[0]) return undefined;
    return {
      ...result[0],
      password: "", // Redact password from response
    };
  }

  async updateServerStatus(id: string, status: string, lastActive?: Date): Promise<void> {
    await db.update(servers)
      .set({ status, lastActive: lastActive || new Date() })
      .where(eq(servers.id, id));
  }

  async resetAllServerStatuses(): Promise<void> {
    await db.update(servers).set({ status: "disconnected" });
  }

  async deleteServer(id: string): Promise<void> {
    await db.delete(servers).where(eq(servers.id, id));
  }

  async getCommandHistory(serverId: string, limit: number = 50): Promise<CommandHistory[]> {
    return await db.select()
      .from(commandHistory)
      .where(eq(commandHistory.serverId, serverId))
      .orderBy(desc(commandHistory.executedAt))
      .limit(limit);
  }

  async createCommand(command: InsertCommand): Promise<CommandHistory> {
    const result = await db.insert(commandHistory).values(command).returning();
    return result[0];
  }

  async clearCommandHistory(serverId: string): Promise<void> {
    await db.delete(commandHistory).where(eq(commandHistory.serverId, serverId));
  }

  async getScreenSessions(serverId: string): Promise<ScreenSession[]> {
    return await db.select()
      .from(screenSessions)
      .where(eq(screenSessions.serverId, serverId));
  }

  async getScreenSession(id: string): Promise<ScreenSession | undefined> {
    const result = await db.select().from(screenSessions).where(eq(screenSessions.id, id));
    return result[0];
  }

  async createScreenSession(session: InsertScreenSession): Promise<ScreenSession> {
    const result = await db.insert(screenSessions).values(session).returning();
    return result[0];
  }

  async updateScreenSession(id: string, data: Partial<InsertScreenSession>): Promise<ScreenSession | undefined> {
    const result = await db.update(screenSessions)
      .set(data)
      .where(eq(screenSessions.id, id))
      .returning();
    return result[0];
  }

  async deleteScreenSession(id: string): Promise<void> {
    await db.delete(screenSessions).where(eq(screenSessions.id, id));
  }
}

import { MongoStorage } from "./mongo-storage";

export const storage = new MongoStorage();
