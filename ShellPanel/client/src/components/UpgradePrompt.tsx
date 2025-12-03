import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Check, Crown, Zap, Lock } from "lucide-react";
import { useLocation } from "wouter";
import { FeatureKey, FEATURE_INFO, PlanType } from "@/lib/feature-gates";
import { cn } from "@/lib/utils";

interface UpgradePromptProps {
  isOpen: boolean;
  onClose: () => void;
  feature?: FeatureKey;
  suggestedPlan?: PlanType;
  currentPlan?: PlanType;
  customMessage?: string;
}

const PLAN_DETAILS = {
  free: {
    name: "Free",
    price: "$0",
    icon: null,
    color: "secondary",
    features: [
      "2 servers maximum",
      "100 commands per day",
      "1 team member",
      "Basic features"
    ]
  },
  trial: {
    name: "Trial",
    price: "14 days",
    icon: <Zap className="h-4 w-4" />,
    color: "default",
    features: [
      "All PRO features",
      "14 days free",
      "No credit card required",
      "Automatic conversion to FREE after trial"
    ]
  },
  pro: {
    name: "PRO",
    price: "$29/mo",
    icon: <Zap className="h-4 w-4" />,
    color: "default",
    features: [
      "10 servers maximum",
      "Unlimited commands",
      "5 team members",
      "Automation tasks",
      "AI assistant",
      "Session recording",
      "Log aggregation"
    ]
  },
  enterprise: {
    name: "Enterprise",
    price: "$99/mo",
    icon: <Crown className="h-4 w-4" />,
    color: "default",
    features: [
      "Unlimited servers",
      "Unlimited commands",
      "Unlimited team members",
      "All PRO features",
      "API access",
      "White-label options",
      "Priority support",
      "SSO support",
      "Custom integrations"
    ]
  }
};

export default function UpgradePrompt({
  isOpen,
  onClose,
  feature,
  suggestedPlan = 'pro',
  currentPlan = 'free',
  customMessage
}: UpgradePromptProps) {
  const [, navigate] = useLocation();
  
  const featureInfo = feature ? FEATURE_INFO[feature] : null;
  const planInfo = PLAN_DETAILS[suggestedPlan];
  const currentPlanInfo = PLAN_DETAILS[currentPlan];

  const handleUpgrade = () => {
    navigate("/billing");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-2">
            <Lock className="h-5 w-5 text-muted-foreground" />
            <DialogTitle className="text-xl">Feature Locked</DialogTitle>
          </div>
          <DialogDescription>
            {customMessage || (
              <>
                {featureInfo ? (
                  <>
                    <strong>{featureInfo.name}</strong> is available in{" "}
                    <Badge variant="default" className="mx-1">
                      {planInfo.icon}
                      {planInfo.name}
                    </Badge>
                    and higher plans.
                  </>
                ) : (
                  "This feature requires an upgraded plan."
                )}
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {featureInfo && (
            <div className="rounded-lg bg-muted p-3">
              <h4 className="font-medium mb-1">{featureInfo.name}</h4>
              <p className="text-sm text-muted-foreground">
                {featureInfo.description}
              </p>
            </div>
          )}

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Current plan:</span>
                <Badge variant="secondary">
                  {currentPlanInfo.icon}
                  {currentPlanInfo.name}
                </Badge>
              </div>
              <span className="text-sm font-medium">{currentPlanInfo.price}</span>
            </div>

            <div className="rounded-lg border p-4 bg-primary/5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Badge variant={planInfo.color as any} className="text-base py-1">
                    {planInfo.icon}
                    {planInfo.name}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    RECOMMENDED
                  </Badge>
                </div>
                <span className="text-lg font-bold">{planInfo.price}</span>
              </div>
              
              <ul className="space-y-1.5">
                {planInfo.features.slice(0, 5).map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            data-testid="button-upgrade-cancel"
          >
            Not now
          </Button>
          <Button
            onClick={handleUpgrade}
            className="gap-2"
            data-testid="button-upgrade-now"
          >
            {suggestedPlan === 'trial' ? 'Start Free Trial' : 'Upgrade Now'}
            {planInfo.icon}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}