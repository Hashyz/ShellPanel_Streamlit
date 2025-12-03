import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  Check,
  X,
  Crown,
  Zap,
  Server,
  Terminal,
  Users,
  HardDrive,
  Activity,
  Film,
  FileText,
  Globe,
  Shield,
  Headphones,
  Infinity,
  CreditCard,
  ChevronRight,
  AlertTriangle,
  Clock,
  Gift
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import PlanUsageCard from "@/components/PlanUsageCard";

interface PlanFeature {
  name: string;
  free: boolean | string;
  pro: boolean | string;
  enterprise: boolean | string;
  icon?: React.ReactNode;
}

const PLAN_FEATURES: PlanFeature[] = [
  {
    name: "SSH Terminal Access",
    free: true,
    pro: true,
    enterprise: true,
    icon: <Terminal className="h-4 w-4" />
  },
  {
    name: "Server Monitoring",
    free: true,
    pro: true,
    enterprise: true,
    icon: <Activity className="h-4 w-4" />
  },
  {
    name: "File Manager",
    free: true,
    pro: true,
    enterprise: true,
    icon: <FileText className="h-4 w-4" />
  },
  {
    name: "Max Servers",
    free: "2",
    pro: "10",
    enterprise: "Unlimited",
    icon: <Server className="h-4 w-4" />
  },
  {
    name: "Commands per Day",
    free: "100",
    pro: "Unlimited",
    enterprise: "Unlimited",
    icon: <Terminal className="h-4 w-4" />
  },
  {
    name: "Team Members",
    free: "1",
    pro: "5",
    enterprise: "Unlimited",
    icon: <Users className="h-4 w-4" />
  },
  {
    name: "Automation Tasks",
    free: false,
    pro: "50",
    enterprise: "Unlimited",
    icon: <Zap className="h-4 w-4" />
  },
  {
    name: "AI Command Assistant",
    free: false,
    pro: true,
    enterprise: true,
    icon: <Zap className="h-4 w-4" />
  },
  {
    name: "Session Recording",
    free: false,
    pro: "100 hours/month",
    enterprise: "Unlimited",
    icon: <Film className="h-4 w-4" />
  },
  {
    name: "Log Aggregation",
    free: false,
    pro: "10 streams",
    enterprise: "Unlimited",
    icon: <FileText className="h-4 w-4" />
  },
  {
    name: "API Access",
    free: false,
    pro: false,
    enterprise: true,
    icon: <Globe className="h-4 w-4" />
  },
  {
    name: "White-label Options",
    free: false,
    pro: false,
    enterprise: true,
    icon: <Shield className="h-4 w-4" />
  },
  {
    name: "Priority Support",
    free: false,
    pro: false,
    enterprise: true,
    icon: <Headphones className="h-4 w-4" />
  },
  {
    name: "SSO Support",
    free: false,
    pro: false,
    enterprise: true,
    icon: <Shield className="h-4 w-4" />
  },
  {
    name: "Custom Integrations",
    free: false,
    pro: false,
    enterprise: true,
    icon: <Globe className="h-4 w-4" />
  }
];

interface PlanCardProps {
  name: string;
  displayName: string;
  price: string;
  period: string;
  description: string;
  features: typeof PLAN_FEATURES;
  popular?: boolean;
  current?: boolean;
  onSelect: () => void;
  buttonText?: string;
  buttonDisabled?: boolean;
}

function PlanCard({
  name,
  displayName,
  price,
  period,
  description,
  features,
  popular,
  current,
  onSelect,
  buttonText = "Select Plan",
  buttonDisabled = false
}: PlanCardProps) {
  const planKey = name.toLowerCase() as 'free' | 'pro' | 'enterprise';
  
  return (
    <Card className={cn(
      "relative",
      popular && "border-primary shadow-lg",
      current && "bg-muted/50"
    )}>
      {popular && (
        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
          <Badge className="px-3 py-1">Most Popular</Badge>
        </div>
      )}
      {current && (
        <div className="absolute -top-3 right-4">
          <Badge variant="secondary" className="px-3 py-1">Current Plan</Badge>
        </div>
      )}
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between mb-2">
          <CardTitle className="text-2xl">{displayName}</CardTitle>
          {name === 'enterprise' && <Crown className="h-5 w-5 text-primary" />}
          {name === 'pro' && <Zap className="h-5 w-5 text-primary" />}
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold">{price}</span>
          {period && <span className="text-muted-foreground">/{period}</span>}
        </div>
        <CardDescription className="mt-2">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {features.map((feature, idx) => {
            const value = feature[planKey];
            const isAvailable = value !== false;
            
            return (
              <li key={idx} className="flex items-start gap-2">
                {isAvailable ? (
                  <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                ) : (
                  <X className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1">
                  <div className={cn(
                    "text-sm",
                    !isAvailable && "text-muted-foreground line-through"
                  )}>
                    {feature.name}
                  </div>
                  {typeof value === 'string' && (
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {value}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
      <CardFooter>
        <Button
          className="w-full"
          variant={current ? "outline" : popular ? "default" : "secondary"}
          disabled={buttonDisabled || current}
          onClick={onSelect}
          data-testid={`button-select-${name}`}
        >
          {current ? "Current Plan" : buttonText}
          {!current && <ChevronRight className="ml-2 h-4 w-4" />}
        </Button>
      </CardFooter>
    </Card>
  );
}

export default function Billing() {
  const [selectedTab, setSelectedTab] = useState("overview");
  const { toast } = useToast();
  
  const { data: usageData } = useQuery({
    queryKey: ['/api/workspace/usage'],
    refetchInterval: 30000,
  });

  const currentPlan = usageData?.plan || 'free';
  
  const { data: trialStatus } = useQuery({
    queryKey: ['/api/workspace/trial-status'],
    refetchInterval: 60000,
    enabled: currentPlan === 'trial',
  });

  const extendTrialMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/workspace/extend-trial", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to extend trial");
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Trial Extended!",
        description: "Your trial has been extended by 7 days.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/workspace/trial-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/workspace/usage"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to extend trial",
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    },
  });

  const handleSelectPlan = (plan: string) => {
    toast({
      title: "Upgrade to " + plan.toUpperCase(),
      description: "Stripe integration will be implemented to handle payments.",
    });
  };

  const handleManagePayment = () => {
    toast({
      title: "Manage Payment Method",
      description: "Stripe customer portal will open for payment management.",
    });
  };

  const handleCancelSubscription = () => {
    toast({
      title: "Cancel Subscription",
      description: "Are you sure you want to cancel your subscription?",
      // In production, this would show a confirmation dialog
    });
  };

  return (
    <div className="container max-w-7xl mx-auto p-6 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Billing & Subscription</h1>
        <p className="text-muted-foreground">
          Manage your subscription plan and billing information
        </p>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="plans">Plans</TabsTrigger>
          <TabsTrigger value="billing">Billing History</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <PlanUsageCard />
            
            <Card>
              <CardHeader>
                <CardTitle>Billing Information</CardTitle>
                <CardDescription>
                  Manage your payment method and billing details
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Payment Method</p>
                    <p className="text-sm text-muted-foreground">
                      {currentPlan === 'free' ? 'No payment method' : '•••• •••• •••• 4242'}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleManagePayment}>
                    <CreditCard className="mr-2 h-4 w-4" />
                    {currentPlan === 'free' ? 'Add' : 'Update'}
                  </Button>
                </div>
                
                {currentPlan !== 'free' && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium">Next Billing Date</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">Amount</p>
                        <p className="text-sm text-muted-foreground">
                          {currentPlan === 'pro' ? '$29.00' : '$99.00'}
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
              {currentPlan !== 'free' && (
                <CardFooter>
                  <Button
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={handleCancelSubscription}
                  >
                    Cancel Subscription
                  </Button>
                </CardFooter>
              )}
            </Card>
          </div>

          {currentPlan === 'trial' && trialStatus && (
            <Card className={cn(
              "border-l-4",
              trialStatus.hasExpired && "border-l-destructive",
              trialStatus.daysRemaining <= 3 && !trialStatus.hasExpired && "border-l-warning",
              trialStatus.daysRemaining > 3 && "border-l-primary"
            )}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className={cn(
                    "h-5 w-5",
                    trialStatus.hasExpired && "text-destructive",
                    trialStatus.daysRemaining <= 3 && !trialStatus.hasExpired && "text-warning",
                    trialStatus.daysRemaining > 3 && "text-primary"
                  )} />
                  {trialStatus.hasExpired 
                    ? "Trial Expired" 
                    : trialStatus.daysRemaining === 0 
                      ? "Trial Ends Today" 
                      : `Trial - ${trialStatus.daysRemaining} Days Remaining`}
                </CardTitle>
                <CardDescription>
                  {trialStatus.hasExpired 
                    ? "Upgrade now to regain access to premium features"
                    : "Experience all Pro features during your trial period"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Currently Enjoying:</p>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-primary" />
                        <span>Up to 5 servers</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-primary" />
                        <span>Unlimited commands</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-primary" />
                        <span>AI Command Assistant</span>
                      </li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">
                      {trialStatus.hasExpired ? "Lost Features:" : "After Trial Ends:"}
                    </p>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li className="flex items-center gap-2">
                        <X className="h-3 w-3 text-muted-foreground" />
                        <span>Limited to 2 servers</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <X className="h-3 w-3 text-muted-foreground" />
                        <span>100 commands per day</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <X className="h-3 w-3 text-muted-foreground" />
                        <span>No AI assistance</span>
                      </li>
                    </ul>
                  </div>
                </div>
                {!trialStatus.hasExpired && trialStatus.daysRemaining <= 7 && (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      Your trial is ending soon. Upgrade now to lock in your current rate and keep all features.
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
              <CardFooter className="flex gap-2">
                <Button 
                  onClick={() => handleSelectPlan('pro')}
                  className="flex-1"
                >
                  <Crown className="mr-2 h-4 w-4" />
                  Upgrade to Pro
                </Button>
                {trialStatus.canExtend && !trialStatus.hasExpired && (
                  <Button 
                    variant="outline"
                    onClick={() => extendTrialMutation.mutate()}
                    disabled={extendTrialMutation.isPending}
                  >
                    <Gift className="mr-2 h-4 w-4" />
                    Extend Trial (Once)
                  </Button>
                )}
              </CardFooter>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="plans" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-3">
            <PlanCard
              name="free"
              displayName="Free"
              price="$0"
              period="forever"
              description="Perfect for personal use and small projects"
              features={PLAN_FEATURES}
              current={currentPlan === 'free'}
              onSelect={() => handleSelectPlan('free')}
              buttonText="Downgrade"
            />
            
            <PlanCard
              name="pro"
              displayName="Pro"
              price="$29"
              period="month"
              description="Great for teams and growing businesses"
              features={PLAN_FEATURES}
              popular
              current={currentPlan === 'pro'}
              onSelect={() => handleSelectPlan('pro')}
              buttonText={currentPlan === 'free' ? 'Upgrade' : 'Select'}
            />
            
            <PlanCard
              name="enterprise"
              displayName="Enterprise"
              price="$99"
              period="month"
              description="Unlimited everything for large teams"
              features={PLAN_FEATURES}
              current={currentPlan === 'enterprise'}
              onSelect={() => handleSelectPlan('enterprise')}
              buttonText="Upgrade"
            />
          </div>
        </TabsContent>

        <TabsContent value="billing" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Billing History</CardTitle>
              <CardDescription>
                View and download your past invoices
              </CardDescription>
            </CardHeader>
            <CardContent>
              {currentPlan === 'free' ? (
                <div className="text-center py-8 text-muted-foreground">
                  No billing history available for free plan
                </div>
              ) : (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => {
                    const date = new Date(Date.now() - i * 30 * 24 * 60 * 60 * 1000);
                    return (
                      <div key={i} className="flex items-center justify-between p-3 rounded-lg border">
                        <div className="space-y-1">
                          <p className="text-sm font-medium">
                            Invoice #{date.getFullYear()}{(date.getMonth() + 1).toString().padStart(2, '0')}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {date.toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-4">
                          <Badge variant="secondary">Paid</Badge>
                          <Button variant="ghost" size="sm">
                            Download
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}