import type { PlanLimits } from "@shared/schema";

export const PRICING_PLANS: Omit<PlanLimits, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    planName: 'trial',
    displayName: 'Trial',
    price: 0,
    billingPeriod: 'monthly',
    limits: {
      maxServers: 2,
      maxCommandsPerDay: 100,
      maxUsers: 1,
      maxAutomationTasks: 2,
      maxStorageBytes: 1073741824, // 1GB
      maxRecordingHours: 0,
      maxLogStreams: 0,
      maxBandwidthBytesPerMonth: 5368709120, // 5GB
      maxApiRequestsPerDay: 0,
    },
    features: {
      terminal: true,
      monitoring: true,
      fileManager: true,
      automation: false,
      aiAssistant: false,
      sessionRecording: false,
      logAggregation: false,
      apiAccess: false,
      whiteLabel: false,
      prioritySupport: false,
      customIntegrations: false,
      ssoSupport: false,
      advancedSecurity: false,
      multipleWorkspaces: false,
    },
    description: '7-day trial with basic features',
    popular: false,
  },
  {
    planName: 'free',
    displayName: 'Free',
    price: 0,
    billingPeriod: 'monthly',
    limits: {
      maxServers: 2,
      maxCommandsPerDay: 100,
      maxUsers: 1,
      maxAutomationTasks: 0,
      maxStorageBytes: 536870912, // 500MB
      maxRecordingHours: 0,
      maxLogStreams: 0,
      maxBandwidthBytesPerMonth: 5368709120, // 5GB
      maxApiRequestsPerDay: 0,
    },
    features: {
      terminal: true,
      monitoring: true,
      fileManager: true,
      automation: false,
      aiAssistant: false,
      sessionRecording: false,
      logAggregation: false,
      apiAccess: false,
      whiteLabel: false,
      prioritySupport: false,
      customIntegrations: false,
      ssoSupport: false,
      advancedSecurity: false,
      multipleWorkspaces: false,
    },
    description: 'Perfect for personal use and small projects',
    popular: false,
  },
  {
    planName: 'pro',
    displayName: 'Pro',
    price: 2900, // $29.00
    billingPeriod: 'monthly',
    limits: {
      maxServers: 10,
      maxCommandsPerDay: -1, // unlimited
      maxUsers: 5,
      maxAutomationTasks: 50,
      maxStorageBytes: 10737418240, // 10GB
      maxRecordingHours: 100,
      maxLogStreams: 10,
      maxBandwidthBytesPerMonth: 107374182400, // 100GB
      maxApiRequestsPerDay: 10000,
    },
    features: {
      terminal: true,
      monitoring: true,
      fileManager: true,
      automation: true,
      aiAssistant: true,
      sessionRecording: true,
      logAggregation: true,
      apiAccess: false,
      whiteLabel: false,
      prioritySupport: false,
      customIntegrations: false,
      ssoSupport: false,
      advancedSecurity: true,
      multipleWorkspaces: false,
    },
    description: 'Great for teams and growing businesses',
    popular: true,
  },
  {
    planName: 'enterprise',
    displayName: 'Enterprise',
    price: 9900, // $99.00
    billingPeriod: 'monthly',
    limits: {
      maxServers: -1, // unlimited
      maxCommandsPerDay: -1, // unlimited
      maxUsers: -1, // unlimited
      maxAutomationTasks: -1, // unlimited
      maxStorageBytes: -1, // unlimited
      maxRecordingHours: -1, // unlimited
      maxLogStreams: -1, // unlimited
      maxBandwidthBytesPerMonth: -1, // unlimited
      maxApiRequestsPerDay: -1, // unlimited
    },
    features: {
      terminal: true,
      monitoring: true,
      fileManager: true,
      automation: true,
      aiAssistant: true,
      sessionRecording: true,
      logAggregation: true,
      apiAccess: true,
      whiteLabel: true,
      prioritySupport: true,
      customIntegrations: true,
      ssoSupport: true,
      advancedSecurity: true,
      multipleWorkspaces: true,
    },
    description: 'Unlimited everything for large teams',
    popular: false,
  },
];

export function getPlanByName(planName: string): typeof PRICING_PLANS[0] | undefined {
  return PRICING_PLANS.find(plan => plan.planName === planName);
}

export function formatBytes(bytes: number): string {
  if (bytes === -1) return 'Unlimited';
  if (bytes === 0) return '0 B';
  
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
}

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function canUseFeature(planName: string, feature: keyof typeof PRICING_PLANS[0]['features']): boolean {
  const plan = getPlanByName(planName);
  if (!plan) return false;
  return plan.features[feature];
}

export function isWithinLimit(planName: string, limitType: keyof typeof PRICING_PLANS[0]['limits'], currentUsage: number): boolean {
  const plan = getPlanByName(planName);
  if (!plan) return false;
  
  const limit = plan.limits[limitType];
  if (limit === -1) return true; // unlimited
  if (limit === 0) return false; // not available
  
  return currentUsage < limit;
}

export function getRemainingLimit(planName: string, limitType: keyof typeof PRICING_PLANS[0]['limits'], currentUsage: number): number {
  const plan = getPlanByName(planName);
  if (!plan) return 0;
  
  const limit = plan.limits[limitType];
  if (limit === -1) return -1; // unlimited
  if (limit === 0) return 0; // not available
  
  return Math.max(0, limit - currentUsage);
}