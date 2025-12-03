import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import {
  Clock,
  Zap,
  AlertTriangle,
  CheckCircle,
  ChevronRight,
  Gift,
  Crown,
  X
} from "lucide-react";

interface TrialStatus {
  isOnTrial: boolean;
  daysRemaining: number;
  hasExpired: boolean;
  canExtend: boolean;
  trialEndDate?: string;
}

export default function TrialBanner() {
  const [dismissed, setDismissed] = useState(false);
  const [showExtendDialog, setShowExtendDialog] = useState(false);
  const [, navigate] = useLocation();
  const { toast } = useToast();

  // Fetch trial status
  const { data: trialStatus, isLoading } = useQuery<TrialStatus>({
    queryKey: ["/api/workspace/trial-status"],
    refetchInterval: 60000, // Refresh every minute
  });

  // Extend trial mutation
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
      setShowExtendDialog(false);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to extend trial",
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    },
  });

  // Don't show banner if not on trial, loading, or dismissed
  if (isLoading || !trialStatus?.isOnTrial || dismissed) {
    return null;
  }

  const { daysRemaining, hasExpired, canExtend } = trialStatus;

  // Determine banner color based on days remaining
  const getBannerColor = () => {
    if (hasExpired) return "destructive";
    if (daysRemaining <= 3) return "destructive";
    if (daysRemaining <= 7) return "warning";
    return "default";
  };

  const getBannerIcon = () => {
    if (hasExpired) return <AlertTriangle className="h-5 w-5" />;
    if (daysRemaining <= 3) return <AlertTriangle className="h-5 w-5" />;
    if (daysRemaining <= 7) return <Clock className="h-5 w-5" />;
    return <Zap className="h-5 w-5" />;
  };

  const getBannerMessage = () => {
    if (hasExpired) {
      return "Your trial has expired. Upgrade now to continue using premium features.";
    }
    if (daysRemaining === 0) {
      return "Your trial expires today! Upgrade now to keep all premium features.";
    }
    if (daysRemaining === 1) {
      return "Your trial expires tomorrow! Don't lose access to premium features.";
    }
    return `Your trial expires in ${daysRemaining} days. Upgrade to Pro for unlimited access.`;
  };

  const bannerVariant = getBannerColor();

  return (
    <>
      <Alert
        className={cn(
          "mb-4 border-l-4",
          bannerVariant === "destructive" && "border-l-destructive bg-destructive/10",
          bannerVariant === "warning" && "border-l-warning bg-warning/10",
          bannerVariant === "default" && "border-l-primary bg-primary/10"
        )}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "mt-0.5",
                bannerVariant === "destructive" && "text-destructive",
                bannerVariant === "warning" && "text-warning",
                bannerVariant === "default" && "text-primary"
              )}
            >
              {getBannerIcon()}
            </div>
            <div className="flex-1">
              <AlertDescription className="text-sm font-medium mb-2">
                {getBannerMessage()}
              </AlertDescription>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => navigate("/billing")}
                  variant={hasExpired ? "default" : "outline"}
                  data-testid="button-upgrade-from-trial"
                >
                  <Crown className="h-4 w-4 mr-1" />
                  Upgrade to Pro
                </Button>
                {canExtend && !hasExpired && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowExtendDialog(true)}
                    data-testid="button-extend-trial"
                  >
                    <Gift className="h-4 w-4 mr-1" />
                    Extend Trial (Once)
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate("/billing")}
                  data-testid="button-compare-plans"
                >
                  Compare Plans
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
              {daysRemaining <= 3 && !hasExpired && (
                <div className="mt-3 p-3 bg-background rounded-md border">
                  <p className="text-xs font-medium mb-1">You'll lose access to:</p>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>• Unlimited commands per day</li>
                    <li>• AI Command Assistant</li>
                    <li>• Automation Tasks</li>
                    <li>• Session Recording</li>
                    <li>• Log Aggregation</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 rounded-full"
            onClick={() => setDismissed(true)}
            data-testid="button-dismiss-trial-banner"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </Alert>

      <Dialog open={showExtendDialog} onOpenChange={setShowExtendDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-primary" />
              Extend Your Trial
            </DialogTitle>
            <DialogDescription>
              Get an extra 7 days to explore all premium features. This is a one-time extension.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="rounded-lg bg-muted p-4">
              <h4 className="font-medium text-sm mb-2">What you'll continue to enjoy:</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-primary" />
                  <span>Up to 5 servers</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-primary" />
                  <span>Unlimited commands</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-primary" />
                  <span>AI-powered assistance</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-primary" />
                  <span>All premium features</span>
                </li>
              </ul>
            </div>
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-sm">
                This is your only trial extension. After these 7 days, you'll need to upgrade to continue using premium features.
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowExtendDialog(false)}
              data-testid="button-cancel-extend"
            >
              Cancel
            </Button>
            <Button
              onClick={() => extendTrialMutation.mutate()}
              disabled={extendTrialMutation.isPending}
              data-testid="button-confirm-extend"
            >
              {extendTrialMutation.isPending ? "Extending..." : "Extend Trial"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}