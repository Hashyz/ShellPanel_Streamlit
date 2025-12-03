import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Area,
  AreaChart,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  CheckCircle,
  Cpu,
  HardDrive,
  MemoryStick,
  Network,
  Server,
  AlertCircle,
  Clock,
  Info,
} from "lucide-react";
import { api } from "@/lib/api";
import type { ServerMetric, ServerAlert, ProcessInfo } from "@shared/schema";

interface ServerMonitoringProps {
  serverId: string;
  serverName: string;
  isConnected: boolean;
}

export default function ServerMonitoring({ serverId, serverName, isConnected }: ServerMonitoringProps) {
  const [wsMetrics, setWsMetrics] = useState<ServerMetric | null>(null);
  const [wsAlerts, setWsAlerts] = useState<ServerAlert[]>([]);

  // Fetch latest metrics
  const { data: latestMetric, isLoading: metricsLoading } = useQuery<ServerMetric>({
    queryKey: ["/api/servers", serverId, "metrics/latest"],
    queryFn: () => api.request(`/api/servers/${serverId}/metrics/latest`),
    enabled: isConnected,
    refetchInterval: 5000, // Poll every 5 seconds
  });

  // Fetch metrics trends for charts (last 24 hours)
  const { data: metricsTrends = [] } = useQuery<{
    time: string;
    cpu: number;
    memory: number;
    disk: number;
  }[]>({
    queryKey: ["/api/servers", serverId, "metrics/trends"],
    queryFn: () => api.request(`/api/servers/${serverId}/metrics/trends`),
    enabled: isConnected,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch active alerts
  const { data: alerts = [] } = useQuery<ServerAlert[]>({
    queryKey: ["/api/servers", serverId, "alerts"],
    queryFn: () => api.request(`/api/servers/${serverId}/alerts?acknowledged=false`),
    enabled: isConnected,
    refetchInterval: 10000, // Check for alerts every 10 seconds
  });

  // Acknowledge alert mutation
  const acknowledgeAlertMutation = useMutation({
    mutationFn: (alertId: string) => 
      api.request(`/api/alerts/${alertId}/acknowledge`, {
        method: 'PATCH',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers", serverId, "alerts"] });
    },
  });

  // Setup WebSocket listener for real-time updates
  useEffect(() => {
    if (!isConnected) return;

    const ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`);
    
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'init', serverId }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'metrics_update' && data.serverId === serverId) {
        setWsMetrics(data.metric);
        queryClient.setQueryData(["/api/servers", serverId, "metrics/latest"], data.metric);
      } else if (data.type === 'alert' && data.serverId === serverId) {
        setWsAlerts(prev => [data.alert, ...prev]);
        queryClient.invalidateQueries({ queryKey: ["/api/servers", serverId, "alerts"] });
      }
    };

    return () => {
      ws.close();
    };
  }, [serverId, isConnected]);

  const currentMetric = wsMetrics || latestMetric;
  const activeAlerts = [...wsAlerts, ...(alerts || [])].filter(
    (alert, index, self) => index === self.findIndex(a => a.id === alert.id)
  );

  if (!isConnected) {
    return (
      <div className="flex items-center justify-center h-64">
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center gap-4">
              <Server className="h-12 w-12 text-muted-foreground" />
              <p className="text-lg text-muted-foreground">Server not connected</p>
              <p className="text-sm text-muted-foreground">Connect to the server to view monitoring data</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (metricsLoading && !currentMetric) {
    return (
      <div className="flex items-center justify-center h-64">
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center gap-4">
              <Activity className="h-12 w-12 animate-pulse" />
              <p className="text-lg">Loading metrics...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const getStatusColor = (value: number, type: 'cpu' | 'memory' | 'disk') => {
    const thresholds = {
      cpu: { warning: 70, critical: 80 },
      memory: { warning: 80, critical: 90 },
      disk: { warning: 80, critical: 90 },
    };
    
    const threshold = thresholds[type];
    if (value >= threshold.critical) return 'text-red-500';
    if (value >= threshold.warning) return 'text-yellow-500';
    return 'text-green-500';
  };

  const getProgressVariant = (value: number, type: 'cpu' | 'memory' | 'disk'): string => {
    const thresholds = {
      cpu: { warning: 70, critical: 80 },
      memory: { warning: 80, critical: 90 },
      disk: { warning: 80, critical: 90 },
    };
    
    const threshold = thresholds[type];
    if (value >= threshold.critical) return 'bg-red-500';
    if (value >= threshold.warning) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    
    return parts.join(' ') || '0m';
  };

  const formatBytes = (bytes: number) => {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  return (
    <div className="space-y-6">
      {/* Active Alerts */}
      {activeAlerts.length > 0 && (
        <Alert variant="destructive" data-testid="alert-banner">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <div>
                <strong>{activeAlerts.length} Active Alert{activeAlerts.length > 1 ? 's' : ''}</strong>
                {activeAlerts.slice(0, 2).map((alert) => (
                  <div key={alert.id} className="mt-1">
                    <Badge variant={alert.severity === 'critical' ? 'destructive' : 'default'}>
                      {alert.metricType.toUpperCase()}
                    </Badge>
                    <span className="ml-2 text-sm">{alert.message}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-2"
                      onClick={() => acknowledgeAlertMutation.mutate(alert.id)}
                      data-testid={`button-acknowledge-${alert.id}`}
                    >
                      Acknowledge
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* System Information */}
      {currentMetric && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-5 w-5" />
              System Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Hostname</p>
                <p className="font-medium" data-testid="text-hostname">
                  {currentMetric.hostname || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">OS</p>
                <p className="font-medium" data-testid="text-os">
                  {currentMetric.osInfo || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Kernel</p>
                <p className="font-medium" data-testid="text-kernel">
                  {currentMetric.kernelVersion || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Uptime</p>
                <p className="font-medium" data-testid="text-uptime">
                  <Clock className="h-4 w-4 inline mr-1" />
                  {formatUptime(currentMetric.uptime)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Real-time Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CPU Usage */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Cpu className="h-4 w-4" />
              CPU Usage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span
                  className={`text-2xl font-bold ${
                    currentMetric ? getStatusColor(currentMetric.cpuUsage, 'cpu') : ''
                  }`}
                  data-testid="text-cpu-usage"
                >
                  {currentMetric ? `${currentMetric.cpuUsage.toFixed(1)}%` : '-'}
                </span>
                {currentMetric && currentMetric.loadAverage && (
                  <span className="text-xs text-muted-foreground">
                    Load: {currentMetric.loadAverage[0].toFixed(2)}
                  </span>
                )}
              </div>
              {currentMetric && (
                <Progress
                  value={currentMetric.cpuUsage}
                  className="h-2"
                  style={{
                    '--progress-background': currentMetric
                      ? getProgressVariant(currentMetric.cpuUsage, 'cpu')
                      : undefined,
                  } as any}
                />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Memory Usage */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <MemoryStick className="h-4 w-4" />
              Memory Usage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span
                  className={`text-2xl font-bold ${
                    currentMetric ? getStatusColor(currentMetric.memoryPercent, 'memory') : ''
                  }`}
                  data-testid="text-memory-usage"
                >
                  {currentMetric ? `${currentMetric.memoryPercent.toFixed(1)}%` : '-'}
                </span>
                {currentMetric && (
                  <span className="text-xs text-muted-foreground">
                    {formatBytes(currentMetric.memoryUsage)} / {formatBytes(currentMetric.memoryTotal)}
                  </span>
                )}
              </div>
              {currentMetric && (
                <Progress
                  value={currentMetric.memoryPercent}
                  className="h-2"
                  style={{
                    '--progress-background': currentMetric
                      ? getProgressVariant(currentMetric.memoryPercent, 'memory')
                      : undefined,
                  } as any}
                />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Disk Usage */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <HardDrive className="h-4 w-4" />
              Disk Usage (/)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {currentMetric && currentMetric.diskUsage.length > 0 ? (
                <>
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-2xl font-bold ${getStatusColor(
                        currentMetric.diskUsage[0].usePercent,
                        'disk'
                      )}`}
                      data-testid="text-disk-usage"
                    >
                      {currentMetric.diskUsage[0].usePercent}%
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {currentMetric.diskUsage[0].used}M / {currentMetric.diskUsage[0].size}M
                    </span>
                  </div>
                  <Progress
                    value={currentMetric.diskUsage[0].usePercent}
                    className="h-2"
                    style={{
                      '--progress-background': getProgressVariant(
                        currentMetric.diskUsage[0].usePercent,
                        'disk'
                      ),
                    } as any}
                  />
                </>
              ) : (
                <span className="text-2xl font-bold">-</span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Network */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Network className="h-4 w-4" />
              Network
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {currentMetric && currentMetric.networkStats ? (
                <div className="text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Interface:</span>
                    <span className="font-medium">{currentMetric.networkStats.interface}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">RX:</span>
                    <span className="font-medium">{formatBytes(currentMetric.networkStats.rxBytes)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">TX:</span>
                    <span className="font-medium">{formatBytes(currentMetric.networkStats.txBytes)}</span>
                  </div>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">No data</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Historical Trends Chart */}
      {metricsTrends.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Performance Trends (24 Hours)</CardTitle>
            <CardDescription>CPU, Memory, and Disk usage over time</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={metricsTrends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => {
                    const date = new Date(value);
                    return date.getHours() + ':00';
                  }}
                />
                <YAxis tick={{ fontSize: 12 }} domain={[0, 100]} />
                <Tooltip
                  labelFormatter={(value) => `Time: ${value}`}
                  formatter={(value: number) => `${value.toFixed(1)}%`}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="cpu"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.3}
                  name="CPU"
                />
                <Area
                  type="monotone"
                  dataKey="memory"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.3}
                  name="Memory"
                />
                <Area
                  type="monotone"
                  dataKey="disk"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.3}
                  name="Disk"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Top Processes */}
      {currentMetric && currentMetric.topProcesses && currentMetric.topProcesses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Top Processes by CPU</CardTitle>
            <CardDescription>Most resource-intensive processes</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PID</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>CPU %</TableHead>
                    <TableHead>MEM %</TableHead>
                    <TableHead>Command</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {currentMetric.topProcesses.map((process: ProcessInfo) => (
                    <TableRow key={process.pid} data-testid={`row-process-${process.pid}`}>
                      <TableCell className="font-mono">{process.pid}</TableCell>
                      <TableCell>{process.user}</TableCell>
                      <TableCell>
                        <span className={getStatusColor(process.cpu, 'cpu')}>
                          {process.cpu.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={getStatusColor(process.mem, 'memory')}>
                          {process.mem.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs max-w-[300px] truncate">
                        {process.command}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}