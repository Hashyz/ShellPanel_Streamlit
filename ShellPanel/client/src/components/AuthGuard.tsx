import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const [, navigate] = useLocation();
  const [isChecking, setIsChecking] = useState(true);

  const { data: authData, isLoading, error } = useQuery({
    queryKey: ["/api/auth/me"],
    retry: false,
    staleTime: 5 * 60 * 1000, // Consider data stale after 5 minutes
  });

  useEffect(() => {
    if (!isLoading) {
      setIsChecking(false);
      if (error || !authData?.user) {
        // Not authenticated, redirect to landing page
        navigate("/");
      }
    }
  }, [isLoading, error, authData, navigate]);

  if (isChecking || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground">Checking authentication...</p>
        </div>
      </div>
    );
  }

  if (error || !authData?.user) {
    // Will redirect in useEffect, but return null to avoid flash
    return null;
  }

  return <>{children}</>;
}