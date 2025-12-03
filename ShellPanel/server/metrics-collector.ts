import { sshManager } from './ssh-manager';
import type { MongoStorage } from './mongo-storage';
import type { 
  InsertServerMetric, 
  InsertServerAlert, 
  DiskUsage, 
  NetworkStats,
  ProcessInfo 
} from '@shared/schema';
import { WebSocketServer, WebSocket } from 'ws';

interface MetricsCollectorOptions {
  storage: MongoStorage;
  wss?: WebSocketServer;
  intervalMs?: number;
}

export class MetricsCollector {
  private storage: MongoStorage;
  private wss?: WebSocketServer;
  private collectors: Map<string, NodeJS.Timer> = new Map();
  private intervalMs: number;
  private systemInfoCache: Map<string, { data: any; timestamp: number }> = new Map();
  private static readonly SYSTEM_INFO_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  private static readonly ALERT_THRESHOLDS = {
    cpu: { warning: 70, critical: 80 },
    memory: { warning: 80, critical: 90 },
    disk: { warning: 80, critical: 90 }
  };

  constructor(options: MetricsCollectorOptions) {
    this.storage = options.storage;
    this.wss = options.wss;
    this.intervalMs = options.intervalMs || 30000; // Default 30 seconds
  }

  async startCollection(serverId: string): Promise<void> {
    // Stop existing collector if any
    this.stopCollection(serverId);

    // Run initial collection immediately
    await this.collectMetrics(serverId);

    // Set up periodic collection
    const timer = setInterval(async () => {
      try {
        await this.collectMetrics(serverId);
      } catch (error) {
        console.error(`Failed to collect metrics for server ${serverId}:`, error);
      }
    }, this.intervalMs);

    this.collectors.set(serverId, timer);
    console.log(`Started metrics collection for server ${serverId}`);
  }

  stopCollection(serverId: string): void {
    const timer = this.collectors.get(serverId);
    if (timer) {
      clearInterval(timer);
      this.collectors.delete(serverId);
      console.log(`Stopped metrics collection for server ${serverId}`);
    }
  }

  stopAllCollections(): void {
    for (const [serverId] of this.collectors) {
      this.stopCollection(serverId);
    }
  }

  private async collectMetrics(serverId: string): Promise<void> {
    // Check if server is connected
    if (!sshManager.isConnected(serverId)) {
      this.stopCollection(serverId);
      return;
    }

    try {
      let cpu, memory, disk, network, load, uptime, processes, systemInfo;
      
      try {
        // Optimized: Try to collect all metrics in a single SSH command for performance
        const metricsData = await this.collectAllMetricsOptimized(serverId);
        
        // Get system info (cached)
        systemInfo = await this.collectSystemInfo(serverId);
        
        // Parse the combined output
        cpu = metricsData.cpu;
        memory = metricsData.memory;
        disk = metricsData.disk;
        network = metricsData.network;
        load = metricsData.loadAverage;
        uptime = metricsData.uptime;
        processes = metricsData.processes;
      } catch (optimizedError) {
        // Fallback to individual collection methods if the optimized approach fails
        console.warn(`Optimized metrics collection failed, falling back to individual methods: ${optimizedError}`);
        
        [cpu, memory, disk, network, load, uptime, processes, systemInfo] = await Promise.all([
          this.collectCPU(serverId),
          this.collectMemory(serverId),
          this.collectDisk(serverId),
          this.collectNetwork(serverId),
          this.collectLoadAverage(serverId),
          this.collectUptime(serverId),
          this.collectTopProcesses(serverId),
          this.collectSystemInfo(serverId)
        ]);
      }

      // Create metric object
      const metric: InsertServerMetric = {
        serverId,
        cpuUsage: cpu,
        memoryUsage: memory.used,
        memoryTotal: memory.total,
        memoryPercent: memory.percent,
        diskUsage: disk,
        networkStats: network,
        loadAverage: load,
        uptime,
        topProcesses: processes,
        hostname: systemInfo.hostname,
        kernelVersion: systemInfo.kernel,
        osInfo: systemInfo.os
      };

      // Store metric in database
      const savedMetric = await this.storage.createMetric(metric);

      // Check thresholds and create alerts
      await this.checkThresholds(serverId, metric);

      // Broadcast to WebSocket clients
      this.broadcastMetrics(serverId, savedMetric);

      // Clean old metrics periodically (once per hour)
      if (Math.random() < 0.001) { // ~1/1000 chance per collection
        await this.storage.cleanOldMetrics(7);
      }

    } catch (error) {
      console.error(`Error collecting metrics for server ${serverId}:`, error);
      throw error;
    }
  }

  private async collectAllMetricsOptimized(serverId: string): Promise<any> {
    // Combined command that collects all metrics in a single SSH execution
    // Each metric output is separated by a delimiter for easy parsing
    const delimiter = '---METRIC-DELIMITER---';
    
    const combinedCommand = [
      // CPU usage from /proc/stat
      `echo "${delimiter}CPU" && grep 'cpu ' /proc/stat | awk '{usage=($2+$4)*100/($2+$4+$5)} END {print usage}'`,
      // Memory usage
      `echo "${delimiter}MEMORY" && free -b | grep Mem`,
      // Disk usage
      `echo "${delimiter}DISK" && df -BM`,
      // Network stats
      `echo "${delimiter}NETWORK" && cat /proc/net/dev | grep -E "eth0|ens|enp|wlan0" | head -1`,
      // Load average
      `echo "${delimiter}LOAD" && cat /proc/loadavg`,
      // Uptime
      `echo "${delimiter}UPTIME" && cat /proc/uptime`,
      // Top processes
      `echo "${delimiter}PROCESSES" && ps aux --sort=-%cpu | head -6`,
    ].join(' && ');

    const result = await sshManager.executeCommand(serverId, combinedCommand);
    
    // Parse the combined output
    const sections = result.output.split(delimiter);
    const metrics: any = {};

    for (const section of sections) {
      const lines = section.trim().split('\n');
      if (lines.length === 0) continue;
      
      const sectionName = lines[0];
      const sectionData = lines.slice(1).join('\n');
      
      switch (sectionName) {
        case 'CPU':
          metrics.cpu = parseFloat(sectionData.trim()) || 0;
          break;
          
        case 'MEMORY':
          const memParts = sectionData.trim().split(/\s+/);
          const total = parseInt(memParts[1]) || 0;
          const used = parseInt(memParts[2]) || 0;
          metrics.memory = {
            used,
            total,
            percent: total > 0 ? (used / total) * 100 : 0
          };
          break;
          
        case 'DISK':
          const diskLines = sectionData.trim().split('\n').slice(1); // Skip header
          const diskUsage: DiskUsage[] = [];
          for (const line of diskLines) {
            const parts = line.trim().split(/\s+/);
            if (parts.length >= 6) {
              diskUsage.push({
                filesystem: parts[0],
                size: parseInt(parts[1]) || 0,
                used: parseInt(parts[2]) || 0,
                available: parseInt(parts[3]) || 0,
                usePercent: parseInt(parts[4]) || 0,
                mountpoint: parts[5]
              });
            }
          }
          metrics.disk = diskUsage;
          break;
          
        case 'NETWORK':
          if (sectionData.trim()) {
            const netParts = sectionData.trim().split(/\s+/);
            const interfaceName = netParts[0].replace(':', '');
            metrics.network = {
              interface: interfaceName,
              rxBytes: parseInt(netParts[1]) || 0,
              rxPackets: parseInt(netParts[2]) || 0,
              rxErrors: parseInt(netParts[3]) || 0,
              txBytes: parseInt(netParts[9]) || 0,
              txPackets: parseInt(netParts[10]) || 0,
              txErrors: parseInt(netParts[11]) || 0
            };
          } else {
            metrics.network = null;
          }
          break;
          
        case 'LOAD':
          const loadParts = sectionData.trim().split(/\s+/);
          metrics.loadAverage = [
            parseFloat(loadParts[0]) || 0,
            parseFloat(loadParts[1]) || 0,
            parseFloat(loadParts[2]) || 0
          ];
          break;
          
        case 'UPTIME':
          const uptimeParts = sectionData.trim().split(/\s+/);
          metrics.uptime = parseFloat(uptimeParts[0]) || 0;
          break;
          
        case 'PROCESSES':
          const processLines = sectionData.trim().split('\n').slice(1); // Skip header
          const processes: ProcessInfo[] = [];
          for (const line of processLines.slice(0, 5)) { // Top 5 processes
            const parts = line.trim().split(/\s+/);
            if (parts.length >= 11) {
              processes.push({
                user: parts[0],
                pid: parseInt(parts[1]) || 0,
                cpu: parseFloat(parts[2]) || 0,
                mem: parseFloat(parts[3]) || 0,
                command: parts.slice(10).join(' ')
              });
            }
          }
          metrics.processes = processes;
          break;
      }
    }

    return metrics;
  }

  private async collectCPU(serverId: string): Promise<number> {
    // Faster CPU collection using /proc/stat instead of top
    const command = `grep 'cpu ' /proc/stat | awk '{usage=($2+$4)*100/($2+$4+$5)} END {print usage}'`;
    const result = await sshManager.executeCommand(serverId, command);
    return parseFloat(result.output.trim()) || 0;
  }

  private async collectMemory(serverId: string): Promise<{ used: number; total: number; percent: number }> {
    const command = 'free -b | grep Mem';
    const result = await sshManager.executeCommand(serverId, command);
    
    const parts = result.output.trim().split(/\s+/);
    const total = parseInt(parts[1]) || 0;
    const used = parseInt(parts[2]) || 0;
    const percent = total > 0 ? (used / total) * 100 : 0;

    return { used, total, percent };
  }

  private async collectDisk(serverId: string): Promise<DiskUsage[]> {
    const command = 'df -BM';
    const result = await sshManager.executeCommand(serverId, command);
    
    const lines = result.output.trim().split('\n').slice(1); // Skip header
    const diskUsage: DiskUsage[] = [];

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 6) {
        const size = parseInt(parts[1]) || 0;
        const used = parseInt(parts[2]) || 0;
        const available = parseInt(parts[3]) || 0;
        const usePercent = parseInt(parts[4]) || 0;

        diskUsage.push({
          filesystem: parts[0],
          size,
          used,
          available,
          usePercent,
          mountpoint: parts[5]
        });
      }
    }

    return diskUsage;
  }

  private async collectNetwork(serverId: string): Promise<NetworkStats | null> {
    const command = 'cat /proc/net/dev | grep -E "eth0|ens|enp|wlan0" | head -1';
    const result = await sshManager.executeCommand(serverId, command);
    
    if (!result.output.trim()) {
      return null;
    }

    const parts = result.output.trim().split(/\s+/);
    const interfaceName = parts[0].replace(':', '');
    
    return {
      interface: interfaceName,
      rxBytes: parseInt(parts[1]) || 0,
      rxPackets: parseInt(parts[2]) || 0,
      rxErrors: parseInt(parts[3]) || 0,
      txBytes: parseInt(parts[9]) || 0,
      txPackets: parseInt(parts[10]) || 0,
      txErrors: parseInt(parts[11]) || 0
    };
  }

  private async collectLoadAverage(serverId: string): Promise<number[]> {
    const command = 'cat /proc/loadavg';
    const result = await sshManager.executeCommand(serverId, command);
    
    const parts = result.output.trim().split(/\s+/);
    return [
      parseFloat(parts[0]) || 0,
      parseFloat(parts[1]) || 0,
      parseFloat(parts[2]) || 0
    ];
  }

  private async collectUptime(serverId: string): Promise<number> {
    const command = 'cat /proc/uptime';
    const result = await sshManager.executeCommand(serverId, command);
    
    const parts = result.output.trim().split(/\s+/);
    return parseFloat(parts[0]) || 0;
  }

  private async collectTopProcesses(serverId: string): Promise<ProcessInfo[]> {
    const command = 'ps aux --sort=-%cpu | head -6';
    const result = await sshManager.executeCommand(serverId, command);
    
    const lines = result.output.trim().split('\n').slice(1); // Skip header
    const processes: ProcessInfo[] = [];

    for (const line of lines.slice(0, 5)) { // Top 5 processes
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 11) {
        processes.push({
          user: parts[0],
          pid: parseInt(parts[1]) || 0,
          cpu: parseFloat(parts[2]) || 0,
          mem: parseFloat(parts[3]) || 0,
          command: parts.slice(10).join(' ')
        });
      }
    }

    return processes;
  }

  private async collectSystemInfo(serverId: string): Promise<{ hostname: string; kernel: string; os: string }> {
    // Check cache first
    const cached = this.systemInfoCache.get(serverId);
    const now = Date.now();
    
    if (cached && (now - cached.timestamp) < MetricsCollector.SYSTEM_INFO_CACHE_TTL) {
      return cached.data;
    }

    // Fetch fresh system info
    const hostnameCmd = 'hostname';
    const kernelCmd = 'uname -r';
    const osCmd = 'cat /etc/os-release | grep PRETTY_NAME | cut -d= -f2 | tr -d \'"\'';

    const [hostname, kernel, os] = await Promise.all([
      sshManager.executeCommand(serverId, hostnameCmd),
      sshManager.executeCommand(serverId, kernelCmd),
      sshManager.executeCommand(serverId, osCmd)
    ]);

    const systemInfo = {
      hostname: hostname.output.trim() || 'unknown',
      kernel: kernel.output.trim() || 'unknown',
      os: os.output.trim() || 'unknown'
    };

    // Update cache
    this.systemInfoCache.set(serverId, {
      data: systemInfo,
      timestamp: now
    });

    return systemInfo;
  }

  private async checkThresholds(serverId: string, metric: InsertServerMetric): Promise<void> {
    const alerts: InsertServerAlert[] = [];

    // Check CPU threshold
    if (metric.cpuUsage > MetricsCollector.ALERT_THRESHOLDS.cpu.critical) {
      alerts.push({
        serverId,
        metricType: 'cpu',
        threshold: MetricsCollector.ALERT_THRESHOLDS.cpu.critical,
        value: metric.cpuUsage,
        message: `CPU usage is critically high: ${metric.cpuUsage.toFixed(1)}%`,
        severity: 'critical',
        acknowledged: false
      });
    } else if (metric.cpuUsage > MetricsCollector.ALERT_THRESHOLDS.cpu.warning) {
      alerts.push({
        serverId,
        metricType: 'cpu',
        threshold: MetricsCollector.ALERT_THRESHOLDS.cpu.warning,
        value: metric.cpuUsage,
        message: `CPU usage is high: ${metric.cpuUsage.toFixed(1)}%`,
        severity: 'warning',
        acknowledged: false
      });
    }

    // Check Memory threshold
    if (metric.memoryPercent > MetricsCollector.ALERT_THRESHOLDS.memory.critical) {
      alerts.push({
        serverId,
        metricType: 'memory',
        threshold: MetricsCollector.ALERT_THRESHOLDS.memory.critical,
        value: metric.memoryPercent,
        message: `Memory usage is critically high: ${metric.memoryPercent.toFixed(1)}%`,
        severity: 'critical',
        acknowledged: false
      });
    } else if (metric.memoryPercent > MetricsCollector.ALERT_THRESHOLDS.memory.warning) {
      alerts.push({
        serverId,
        metricType: 'memory',
        threshold: MetricsCollector.ALERT_THRESHOLDS.memory.warning,
        value: metric.memoryPercent,
        message: `Memory usage is high: ${metric.memoryPercent.toFixed(1)}%`,
        severity: 'warning',
        acknowledged: false
      });
    }

    // Check Disk thresholds
    for (const disk of metric.diskUsage) {
      if (disk.mountpoint === '/') { // Only check root partition
        if (disk.usePercent > MetricsCollector.ALERT_THRESHOLDS.disk.critical) {
          alerts.push({
            serverId,
            metricType: 'disk',
            threshold: MetricsCollector.ALERT_THRESHOLDS.disk.critical,
            value: disk.usePercent,
            message: `Disk usage on / is critically high: ${disk.usePercent}%`,
            severity: 'critical',
            acknowledged: false
          });
        } else if (disk.usePercent > MetricsCollector.ALERT_THRESHOLDS.disk.warning) {
          alerts.push({
            serverId,
            metricType: 'disk',
            threshold: MetricsCollector.ALERT_THRESHOLDS.disk.warning,
            value: disk.usePercent,
            message: `Disk usage on / is high: ${disk.usePercent}%`,
            severity: 'warning',
            acknowledged: false
          });
        }
      }
    }

    // Create alerts in database
    for (const alert of alerts) {
      const savedAlert = await this.storage.createAlert(alert);
      this.broadcastAlert(serverId, savedAlert);
    }
  }

  private broadcastMetrics(serverId: string, metric: any): void {
    if (!this.wss) return;

    const message = JSON.stringify({
      type: 'metrics_update',
      serverId,
      metric
    });

    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  private broadcastAlert(serverId: string, alert: any): void {
    if (!this.wss) return;

    const message = JSON.stringify({
      type: 'alert',
      serverId,
      alert
    });

    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }
}

// Export singleton instance
let metricsCollectorInstance: MetricsCollector | null = null;

export function initializeMetricsCollector(storage: MongoStorage, wss?: WebSocketServer): MetricsCollector {
  if (!metricsCollectorInstance) {
    metricsCollectorInstance = new MetricsCollector({ storage, wss });
  }
  return metricsCollectorInstance;
}

export function getMetricsCollector(): MetricsCollector | null {
  return metricsCollectorInstance;
}