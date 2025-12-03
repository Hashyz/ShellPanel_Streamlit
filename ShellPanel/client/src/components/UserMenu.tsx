import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { User, LogOut, Settings, CreditCard, Users, ChevronDown, Clock } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function UserMenu() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: authData } = useQuery({
    queryKey: ["/api/auth/me"],
    staleTime: 5 * 60 * 1000,
  });

  const { data: trialStatus } = useQuery({
    queryKey: ["/api/workspace/trial-status"],
    refetchInterval: 60000,
    enabled: authData?.user?.subscriptionStatus === "trial",
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("/api/auth/logout", {
        method: "POST",
      });
    },
    onSuccess: () => {
      queryClient.clear();
      navigate("/");
      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to logout. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  if (!authData?.user) {
    return null;
  }

  const user = authData.user;
  const initials = user.name
    ?.split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase() || "U";

  const getSubscriptionBadge = () => {
    switch (user.subscriptionStatus) {
      case "trial":
        if (trialStatus) {
          const badgeVariant = trialStatus.hasExpired ? "destructive" : 
                              trialStatus.daysRemaining <= 3 ? "outline" : "secondary";
          const badgeText = trialStatus.hasExpired ? "Trial Expired" : 
                           trialStatus.daysRemaining === 0 ? "Trial Ends Today" :
                           `Trial - ${trialStatus.daysRemaining}d left`;
          return (
            <Badge 
              variant={badgeVariant} 
              className={cn(
                "ml-2",
                trialStatus.daysRemaining <= 3 && !trialStatus.hasExpired && "border-warning text-warning"
              )}
            >
              <Clock className="h-3 w-3 mr-1" />
              {badgeText}
            </Badge>
          );
        }
        return <Badge variant="secondary" className="ml-2">Trial</Badge>;
      case "pro":
        return <Badge className="ml-2">Pro</Badge>;
      case "enterprise":
        return <Badge className="ml-2 bg-gradient-to-r from-purple-500 to-blue-500">Enterprise</Badge>;
      default:
        return <Badge variant="outline" className="ml-2">Free</Badge>;
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          className="flex items-center gap-2 px-2"
          data-testid="button-user-menu"
        >
          <Avatar className="h-8 w-8">
            <AvatarImage src={undefined} />
            <AvatarFallback className="bg-primary/10 text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex items-center">
            <span className="text-sm font-medium">{user.name}</span>
            {getSubscriptionBadge()}
          </div>
          <ChevronDown className="h-4 w-4 ml-1 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="end">
        <DropdownMenuLabel>
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        <DropdownMenuItem
          className="cursor-pointer"
          data-testid="menu-item-account"
          onSelect={(e) => {
            e.preventDefault();
            setOpen(false);
            // Navigate to account settings when implemented
          }}
        >
          <User className="mr-2 h-4 w-4" />
          Account Settings
        </DropdownMenuItem>

        <DropdownMenuItem
          className="cursor-pointer"
          data-testid="menu-item-workspace"
          onSelect={(e) => {
            e.preventDefault();
            setOpen(false);
            // Navigate to workspace settings when implemented
          }}
        >
          <Users className="mr-2 h-4 w-4" />
          Workspace Settings
        </DropdownMenuItem>

        <DropdownMenuItem
          className="cursor-pointer"
          data-testid="menu-item-billing"
          onSelect={(e) => {
            e.preventDefault();
            setOpen(false);
            navigate("/billing");
          }}
        >
          <CreditCard className="mr-2 h-4 w-4" />
          Billing & Subscription
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="cursor-pointer text-red-600 dark:text-red-400"
          data-testid="menu-item-logout"
          onSelect={(e) => {
            e.preventDefault();
            handleLogout();
          }}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}