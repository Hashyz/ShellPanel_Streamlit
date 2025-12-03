import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Server,
  Terminal,
  Users,
  HardDrive,
  Activity,
  Zap,
  Crown,
  AlertTriangle,
  CheckCircle2,
  Infinity,
  Clock,
  Calendar
} from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";

interface UsageData {
  plan: string;
  usage: {
    serverCount: number;
    commandCount: number;
    commandCountToday: number;
    userCount: number;
    lastCommandCountReset: string | null;
    storageUsedBytes: number;
    bandwidthUsedBytes: number;
    automationTaskCount: number;
    recordingCount: number;
    logStreamCount: number;
  };
  limits: {
    maxServers: number;
    maxCommandsPerDay: number;
    maxUsers: number;
    maxAutomationTasks: number;
    maxStorageBytes: number;
    maxRecordingHours: number;
    maxLogStreams: number;
    maxBandwidthBytesPerMonth: number;
    maxApiRequestsPerDay: number;
  };
  features: Record<string, boolean>;
  percentages: {
    servers: number;
    commands: number;
    users: number;
    automation: number;
  };
}

function formatBytes(bytes: number): string {
  if (bytes === -1) return 'Unlimited';
  if (bytes === 0) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
}

function formatNumber(num: number): string {
  if (num === -1) return '∞';
  return num.toLocaleString();
}

function getPlanBadgeVariant(plan: string): "default" | "secondary" | "outline" | "destructive" {
  switch (plan) {
    case 'trial':
      return 'secondary';
    case 'free':
      return 'outline';
    case 'pro':
      return 'default';
    case 'enterprise':
      return 'default';
    default:
      return 'outline';
  }
}

function getPlanIcon(plan: string) {
  switch (plan) {
    case 'enterprise':
      return <Crown className="h-4 w-4" />;
    case 'pro':
      return <Zap className="h-4 w-4" />;
    default:
      return null;
  }
}

interface TrialStatus {
  isOnTrial: boolean;
  daysRemaining: number;
  hasExpired: boolean;
  canExtend: boolean;
  trialEndDate?: string;
}

export default function PlanUsageCard({ compact = false }: { compact?: boolean }) {
  const [, navigate] = useLocation();
  const { data: usageData, isLoading, error } = useQuery<UsageData>({
    queryKey: ['/api/workspace/usage'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: trialStatus } = useQuery<TrialStatus>({
    queryKey: ['/api/workspace/trial-status'],
    refetchInterval: 60000, // Refresh every minute
    enabled: usageData?.plan === 'trial',
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Plan & Usage</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="h-4 bg-muted rounded animate-pulse" />
            <div className="h-4 bg-muted rounded animate-pulse" />
            <div className="h-4 bg-muted rounded animate-pulse" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !usageData) {
    return null;
  }

  const isNearLimit = (current: number, max: number): boolean => {
    if (max === -1) return false;
    return current >= max * 0.8;
  };

  const isAtLimit = (current: number, max: number): boolean => {
    if (max === -1) return false;
    return current >= max;
  };

  const UsageItem = ({ 
    label, 
    current, 
    max, 
    icon, 
    percentage,
    unit = ""
  }: { 
    label: string; 
    current: number; 
    max: number; 
    icon: React.ReactNode;
    percentage?: number;
    unit?: string;
  }) => {
    const atLimit = isAtLimit(current, max);
    const nearLimit = isNearLimit(current, max);
    const unlimited = max === -1;
    const calcPercentage = percentage ?? (unlimited ? 0 : (current / max) * 100);

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            {icon}
            <span className="text-muted-foreground">{label}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className={cn(
              "font-medium",
              atLimit && "text-destructive",
              nearLimit && !atLimit && "text-warning"
            )}>
              {formatNumber(current)}
            </span>
            {!unlimited && (
              <>
                <span className="text-muted-foreground">/</span>
                <span className="text-muted-foreground">{formatNumber(max)}{unit}</span>
              </>
            )}
            {unlimited && <Infinity className="h-3 w-3 text-muted-foreground" />}
          </div>
        </div>
        {!unlimited && (
          <Progress 
            value={calcPercentage} 
            className={cn(
              "h-2",
              atLimit && "bg-destructive/20",
              nearLimit && !atLimit && "bg-warning/20"
            )}
          />
        )}
      </div>
    );
  };

  if (compact) {
    return (
      <div className="flex items-center gap-4">
        <Badge 
          variant={getPlanBadgeVariant(usageData.plan)}
          className="flex items-center gap-1"
        >
          {getPlanIcon(usageData.plan)}
          {usageData.plan.toUpperCase()}
        </Badge>
        {usageData.plan === 'trial' && trialStatus && (
          <div className="flex items-center gap-1">
            <Clock className={cn(
              "h-3 w-3",
              trialStatus.hasExpired && "text-destructive",
              trialStatus.daysRemaining <= 3 && !trialStatus.hasExpired && "text-warning",
              trialStatus.daysRemaining > 3 && "text-muted-foreground"
            )} />
            <span className={cn(
              "text-sm",
              trialStatus.hasExpired && "text-destructive font-medium",
              trialStatus.daysRemaining <= 3 && !trialStatus.hasExpired && "text-warning font-medium"
            )}>
              {trialStatus.hasExpired 
                ? "Trial Expired" 
                : `${trialStatus.daysRemaining} days left`
              }
            </span>
          </div>
        )}
        <div className="flex items-center gap-3 text-sm">
          <div className="flex items-center gap-1">
            <Server className="h-3 w-3 text-muted-foreground" />
            <span>{usageData.usage.serverCount}/{formatNumber(usageData.limits.maxServers)}</span>
          </div>
          <div className="flex items-center gap-1">
            <Terminal className="h-3 w-3 text-muted-foreground" />
            <span>{usageData.usage.commandCountToday}/{formatNumber(usageData.limits.maxCommandsPerDay)}</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/billing')}
            data-testid="button-view-plan"
          >
            View Plan
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            Plan & Usage
            <Badge 
              variant={getPlanBadgeVariant(usageData.plan)}
              className="flex items-center gap-1"
            >
              {getPlanIcon(usageData.plan)}
              {usageData.plan.toUpperCase()}
            </Badge>
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/billing')}
            data-testid="button-manage-plan"
          >
            Manage Plan
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <UsageItem
            label="Servers"
            current={usageData.usage.serverCount}
            max={usageData.limits.maxServers}
            icon={<Server className="h-4 w-4" />}
            percentage={usageData.percentages.servers}
          />
          <UsageItem
            label="Commands Today"
            current={usageData.usage.commandCountToday}
            max={usageData.limits.maxCommandsPerDay}
            icon={<Terminal className="h-4 w-4" />}
            percentage={usageData.percentages.commands}
          />
          <UsageItem
            label="Team Members"
            current={usageData.usage.userCount}
            max={usageData.limits.maxUsers}
            icon={<Users className="h-4 w-4" />}
            percentage={usageData.percentages.users}
          />
          <UsageItem
            label="Automation Tasks"
            current={usageData.usage.automationTaskCount}
            max={usageData.limits.maxAutomationTasks}
            icon={<Zap className="h-4 w-4" />}
            percentage={usageData.percentages.automation}
          />
        </div>

        {/* Show warnings if near limits */}
        {(isNearLimit(usageData.usage.serverCount, usageData.limits.maxServers) ||
          isNearLimit(usageData.usage.commandCountToday, usageData.limits.maxCommandsPerDay)) && (
          <Alert className="mt-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              You're approaching your plan limits. Consider upgrading to continue growing.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
      {usageData.plan !== 'enterprise' && (
        <CardFooter>
          <Button 
            className="w-full" 
            onClick={() => navigate('/billing')}
            data-testid="button-upgrade-plan"
          >
            Upgrade Plan
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}