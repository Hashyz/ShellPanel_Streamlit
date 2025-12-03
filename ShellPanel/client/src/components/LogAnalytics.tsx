import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertCircle, AlertTriangle, Info, TrendingUp, TrendingDown, Activity, Bell, BellOff, Settings } from 'lucide-react';
import { format } from 'date-fns';
import type { Server } from '@shared/schema';

interface LogStats {
  errorCount: number;
  warnCount: number;
  infoCount: number;
  topErrors: { message: string; count: number }[];
  errorRate: { time: Date; count: number }[];
}

interface AlertConfig {
  id: string;
  name: string;
  threshold: number;
  timeWindow: number; // in minutes
  level: 'error' | 'warn';
  enabled: boolean;
  servers: string[];
  lastTriggered?: Date;
}

const COLORS = {
  error: '#ef4444',
  warn: '#f59e0b',
  info: '#3b82f6',
  debug: '#6b7280'
};

export default function LogAnalytics() {
  const { toast } = useToast();
  const [selectedServer, setSelectedServer] = useState<string>('all');
  const [timeRange, setTimeRange] = useState<string>('24');
  const [showAlertDialog, setShowAlertDialog] = useState(false);
  const [editingAlert, setEditingAlert] = useState<AlertConfig | null>(null);
  const [alerts, setAlerts] = useState<AlertConfig[]>([
    {
      id: '1',
      name: 'High Error Rate',
      threshold: 10,
      timeWindow: 5,
      level: 'error',
      enabled: true,
      servers: []
    },
    {
      id: '2',
      name: 'Critical Warning Spike',
      threshold: 20,
      timeWindow: 10,
      level: 'warn',
      enabled: false,
      servers: []
    }
  ]);

  // Fetch servers
  const { data: servers } = useQuery<Server[]>({
    queryKey: ['/api/servers']
  });

  // Fetch log statistics
  const { data: stats, isLoading: statsLoading } = useQuery<LogStats>({
    queryKey: ['/api/logs/stats', { serverId: selectedServer === 'all' ? undefined : selectedServer, hours: parseInt(timeRange) }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedServer !== 'all') {
        params.append('serverId', selectedServer);
      }
      params.append('hours', timeRange);
      
      return fetch(`/api/logs/stats?${params.toString()}`).then(res => res.json());
    },
    refetchInterval: 60000 // Refresh every minute
  });

  // Check alerts
  useQuery({
    queryKey: ['/api/logs/check-alerts', alerts],
    queryFn: async () => {
      if (!stats) return null;

      alerts.forEach(alert => {
        if (!alert.enabled) return;

        // Calculate errors/warnings per minute
        const rate = alert.level === 'error' 
          ? stats.errorCount / (parseInt(timeRange) * 60)
          : stats.warnCount / (parseInt(timeRange) * 60);

        const threshold = alert.threshold / alert.timeWindow;

        if (rate > threshold) {
          // Check if we should trigger the alert (not triggered in last hour)
          const lastTriggered = alert.lastTriggered;
          const now = new Date();
          
          if (!lastTriggered || (now.getTime() - new Date(lastTriggered).getTime()) > 3600000) {
            toast({
              title: `Alert: ${alert.name}`,
              description: `${alert.level === 'error' ? 'Error' : 'Warning'} rate exceeded threshold (${rate.toFixed(2)}/min > ${threshold.toFixed(2)}/min)`,
              variant: 'destructive'
            });

            // Update last triggered time
            setAlerts(prev => prev.map(a => 
              a.id === alert.id 
                ? { ...a, lastTriggered: now } 
                : a
            ));
          }
        }
      });

      return null;
    },
    enabled: !!stats && alerts.some(a => a.enabled),
    refetchInterval: 60000 // Check every minute
  });

  const saveAlert = () => {
    if (!editingAlert) return;

    if (editingAlert.id === 'new') {
      // Add new alert
      setAlerts([...alerts, {
        ...editingAlert,
        id: Date.now().toString()
      }]);
    } else {
      // Update existing alert
      setAlerts(alerts.map(a => 
        a.id === editingAlert.id ? editingAlert : a
      ));
    }

    setEditingAlert(null);
    setShowAlertDialog(false);

    toast({
      title: 'Success',
      description: 'Alert configuration saved'
    });
  };

  const deleteAlert = (id: string) => {
    setAlerts(alerts.filter(a => a.id !== id));
    toast({
      title: 'Success',
      description: 'Alert deleted'
    });
  };

  const toggleAlert = (id: string) => {
    setAlerts(alerts.map(a => 
      a.id === id ? { ...a, enabled: !a.enabled } : a
    ));
  };

  // Prepare data for charts
  const levelDistribution = [
    { name: 'Errors', value: stats?.errorCount || 0, color: COLORS.error },
    { name: 'Warnings', value: stats?.warnCount || 0, color: COLORS.warn },
    { name: 'Info', value: stats?.infoCount || 0, color: COLORS.info }
  ];

  const errorRateData = stats?.errorRate?.map(item => ({
    time: format(new Date(item.time), 'HH:mm'),
    count: item.count
  })) || [];

  const totalLogs = (stats?.errorCount || 0) + (stats?.warnCount || 0) + (stats?.infoCount || 0);
  const errorPercentage = totalLogs > 0 ? ((stats?.errorCount || 0) / totalLogs * 100).toFixed(1) : '0';
  const avgErrorsPerHour = (stats?.errorCount || 0) / parseInt(timeRange);

  return (
    <div className="p-6 space-y-6">
      {/* Header Controls */}
      <div className="flex justify-between items-center">
        <div className="flex gap-4">
          <Select value={selectedServer} onValueChange={setSelectedServer}>
            <SelectTrigger className="w-[200px]" data-testid="select-server">
              <SelectValue placeholder="Select server" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Servers</SelectItem>
              {servers?.map(server => (
                <SelectItem key={server.id} value={server.id}>
                  {server.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-[150px]" data-testid="select-time-range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Last Hour</SelectItem>
              <SelectItem value="6">Last 6 Hours</SelectItem>
              <SelectItem value="24">Last 24 Hours</SelectItem>
              <SelectItem value="168">Last 7 Days</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button
          onClick={() => {
            setEditingAlert({
              id: 'new',
              name: '',
              threshold: 10,
              timeWindow: 5,
              level: 'error',
              enabled: true,
              servers: []
            });
            setShowAlertDialog(true);
          }}
          data-testid="button-add-alert"
        >
          <Bell className="w-4 h-4 mr-2" />
          Configure Alerts
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Errors</CardTitle>
            <AlertCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.errorCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              {avgErrorsPerHour.toFixed(1)} per hour
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Warnings</CardTitle>
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.warnCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              {((stats?.warnCount || 0) / parseInt(timeRange)).toFixed(1)} per hour
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Error Rate</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{errorPercentage}%</div>
            <p className="text-xs text-muted-foreground">
              of total logs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <Bell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{alerts.filter(a => a.enabled).length}</div>
            <p className="text-xs text-muted-foreground">
              {alerts.length} total configured
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-6">
        {/* Error Rate Over Time */}
        <Card>
          <CardHeader>
            <CardTitle>Error Rate Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={errorRateData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="count" 
                  stroke={COLORS.error} 
                  name="Errors"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Log Level Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Log Level Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={levelDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {levelDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top Errors */}
      <Card>
        <CardHeader>
          <CardTitle>Top Error Messages</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[300px]">
            <div className="space-y-4">
              {stats?.topErrors?.map((error, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex-1 mr-4">
                    <div className="text-sm font-medium truncate" title={error.message}>
                      {error.message}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {error.count} occurrences
                    </div>
                  </div>
                  <ResponsiveContainer width={100} height={30}>
                    <BarChart data={[{ count: error.count }]}>
                      <Bar dataKey="count" fill={COLORS.error} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ))}
              {(!stats?.topErrors || stats.topErrors.length === 0) && (
                <div className="text-center text-muted-foreground py-4">
                  No error messages found in the selected time range
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Configured Alerts */}
      <Card>
        <CardHeader>
          <CardTitle>Alert Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {alerts.map(alert => (
              <div key={alert.id} className="flex items-center justify-between p-4 border rounded">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{alert.name}</span>
                    <Badge variant={alert.enabled ? 'default' : 'secondary'}>
                      {alert.enabled ? 'Active' : 'Inactive'}
                    </Badge>
                    <Badge variant={alert.level === 'error' ? 'destructive' : 'outline'}>
                      {alert.level.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">
                    Trigger when {alert.level} rate exceeds {alert.threshold} per {alert.timeWindow} minutes
                  </div>
                  {alert.lastTriggered && (
                    <div className="text-xs text-muted-foreground mt-1">
                      Last triggered: {format(new Date(alert.lastTriggered), 'PPp')}
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleAlert(alert.id)}
                    data-testid={`button-toggle-alert-${alert.id}`}
                  >
                    {alert.enabled ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingAlert(alert);
                      setShowAlertDialog(true);
                    }}
                    data-testid={`button-edit-alert-${alert.id}`}
                  >
                    <Settings className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
            {alerts.length === 0 && (
              <div className="text-center text-muted-foreground py-4">
                No alerts configured. Click "Configure Alerts" to add one.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Alert Configuration Dialog */}
      <Dialog open={showAlertDialog} onOpenChange={setShowAlertDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingAlert?.id === 'new' ? 'Add New Alert' : 'Edit Alert'}
            </DialogTitle>
          </DialogHeader>
          {editingAlert && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="alert-name">Alert Name</Label>
                <Input
                  id="alert-name"
                  value={editingAlert.name}
                  onChange={(e) => setEditingAlert({ ...editingAlert, name: e.target.value })}
                  placeholder="e.g., High Error Rate"
                  data-testid="input-alert-name"
                />
              </div>

              <div>
                <Label htmlFor="alert-level">Log Level</Label>
                <Select 
                  value={editingAlert.level} 
                  onValueChange={(value) => setEditingAlert({ ...editingAlert, level: value as 'error' | 'warn' })}
                >
                  <SelectTrigger id="alert-level" data-testid="select-alert-level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="error">Error</SelectItem>
                    <SelectItem value="warn">Warning</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="alert-threshold">Threshold (count)</Label>
                  <Input
                    id="alert-threshold"
                    type="number"
                    value={editingAlert.threshold}
                    onChange={(e) => setEditingAlert({ ...editingAlert, threshold: parseInt(e.target.value) || 0 })}
                    min="1"
                    data-testid="input-alert-threshold"
                  />
                </div>
                <div>
                  <Label htmlFor="alert-window">Time Window (minutes)</Label>
                  <Input
                    id="alert-window"
                    type="number"
                    value={editingAlert.timeWindow}
                    onChange={(e) => setEditingAlert({ ...editingAlert, timeWindow: parseInt(e.target.value) || 1 })}
                    min="1"
                    data-testid="input-alert-window"
                  />
                </div>
              </div>

              <div className="text-sm text-muted-foreground">
                Alert will trigger when {editingAlert.level} rate exceeds {editingAlert.threshold} occurrences 
                within {editingAlert.timeWindow} minute{editingAlert.timeWindow !== 1 ? 's' : ''}.
              </div>
            </div>
          )}
          <DialogFooter>
            {editingAlert?.id !== 'new' && (
              <Button
                variant="destructive"
                onClick={() => {
                  if (editingAlert) {
                    deleteAlert(editingAlert.id);
                    setShowAlertDialog(false);
                    setEditingAlert(null);
                  }
                }}
                data-testid="button-delete-alert"
              >
                Delete
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowAlertDialog(false)}>
              Cancel
            </Button>
            <Button onClick={saveAlert} disabled={!editingAlert || !editingAlert.name} data-testid="button-save-alert">
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}