import { useState, useEffect, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  AlertTriangle,
  X,
  Lightbulb,
  Copy,
  Play,
  CheckCircle,
  Info,
  FileWarning,
  Terminal,
  Bug,
  Wrench,
  BookOpen,
} from "lucide-react";

interface ErrorAnalyzerProps {
  output: string;
  command?: string;
  serverId?: string;
  onApplyFix: (command: string) => void;
  autoDetect?: boolean;
  className?: string;
}

interface ErrorFix {
  command: string;
  explanation: string;
  confidence?: number;
  riskLevel?: "low" | "medium" | "high";
}

interface ErrorAnalysis {
  type: string;
  description: string;
  severity: "low" | "medium" | "high" | "critical";
  fixes: ErrorFix[];
  documentation?: string;
  commonCauses?: string[];
}

interface FixHistory {
  id: string;
  error: string;
  appliedFix: string;
  success: boolean;
  timestamp: Date;
}

export default function ErrorAnalyzer({
  output,
  command,
  serverId,
  onApplyFix,
  autoDetect = true,
  className,
}: ErrorAnalyzerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [errorAnalysis, setErrorAnalysis] = useState<ErrorAnalysis | null>(null);
  const [fixHistory, setFixHistory] = useState<FixHistory[]>([]);
  const [selectedFix, setSelectedFix] = useState<ErrorFix | null>(null);
  const { toast } = useToast();

  // Load fix history from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("error-fix-history");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setFixHistory(
          parsed.map((f: any) => ({
            ...f,
            timestamp: new Date(f.timestamp),
          }))
        );
      } catch {}
    }
  }, []);

  // Save fix history to localStorage
  const saveFix = (error: string, fix: string, success: boolean) => {
    const newFix: FixHistory = {
      id: Date.now().toString(),
      error,
      appliedFix: fix,
      success,
      timestamp: new Date(),
    };
    const updated = [newFix, ...fixHistory].slice(0, 50); // Keep last 50 fixes
    setFixHistory(updated);
    localStorage.setItem("error-fix-history", JSON.stringify(updated));
  };

  // Error detection patterns
  const detectError = useCallback((text: string): boolean => {
    if (!text || !autoDetect) return false;

    const errorPatterns = [
      /error:/i,
      /failed/i,
      /permission denied/i,
      /command not found/i,
      /no such file or directory/i,
      /cannot access/i,
      /invalid/i,
      /unable to/i,
      /exception/i,
      /fatal:/i,
      /warning:/i,
      /segmentation fault/i,
      /core dumped/i,
      /connection refused/i,
      /timeout/i,
      /syntax error/i,
    ];

    return errorPatterns.some((pattern) => pattern.test(text));
  }, [autoDetect]);

  // Analyze error mutation
  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/ai/analyze-error", {
        errorText: output,
        command,
        serverId,
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.errorAnalysis) {
        setErrorAnalysis(data.errorAnalysis);
        setIsOpen(true);
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to analyze error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Track fix usage
  const trackFixMutation = useMutation({
    mutationFn: async (data: { command: string; success: boolean }) => {
      if (!serverId) return;
      
      const response = await apiRequest("POST", "/api/ai/track", {
        serverId,
        command: data.command,
        success: data.success,
      });
      return response.json();
    },
  });

  // Auto-detect errors in output
  useEffect(() => {
    if (output && detectError(output) && !analyzeMutation.isPending) {
      analyzeMutation.mutate();
    }
  }, [output]);

  const handleApplyFix = (fix: ErrorFix) => {
    setSelectedFix(fix);
    onApplyFix(fix.command);
    saveFix(output, fix.command, true);
    trackFixMutation.mutate({ command: fix.command, success: true });
    
    toast({
      title: "Fix applied",
      description: "The suggested fix has been executed",
      duration: 2000,
    });
    
    setIsOpen(false);
  };

  const handleCopyFix = (fix: ErrorFix) => {
    navigator.clipboard.writeText(fix.command);
    toast({
      title: "Fix copied",
      description: "Command copied to clipboard",
      duration: 2000,
    });
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <AlertTriangle className="w-4 h-4 text-destructive" />;
      case "high":
        return <Bug className="w-4 h-4 text-chart-3" />;
      case "medium":
        return <FileWarning className="w-4 h-4 text-chart-2" />;
      default:
        return <Info className="w-4 h-4 text-chart-1" />;
    }
  };

  const getRiskBadgeVariant = (risk?: string) => {
    switch (risk) {
      case "high":
        return "destructive";
      case "medium":
        return "secondary";
      default:
        return "default";
    }
  };

  return (
    <>
      {/* Error indicator for manual trigger */}
      {!autoDetect && detectError(output) && (
        <Button
          size="sm"
          variant="destructive"
          onClick={() => analyzeMutation.mutate()}
          className={className}
          data-testid="button-analyze-error"
        >
          <AlertTriangle className="w-3 h-3 mr-1" />
          Analyze Error
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh]" data-testid="error-analyzer-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Error Detected
            </DialogTitle>
            <DialogDescription>
              AI has detected and analyzed an error in your terminal output
            </DialogDescription>
          </DialogHeader>

          {errorAnalysis && (
            <Tabs defaultValue="analysis" className="mt-4">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="analysis">Analysis</TabsTrigger>
                <TabsTrigger value="fixes">Suggested Fixes</TabsTrigger>
                <TabsTrigger value="history">Fix History</TabsTrigger>
              </TabsList>

              <TabsContent value="analysis" className="mt-4 space-y-4">
                <Alert>
                  <div className="flex items-start gap-2">
                    {getSeverityIcon(errorAnalysis.severity)}
                    <div className="flex-1">
                      <AlertTitle className="mb-2">{errorAnalysis.type}</AlertTitle>
                      <AlertDescription>{errorAnalysis.description}</AlertDescription>
                    </div>
                    <Badge variant={
                      errorAnalysis.severity === "critical" ? "destructive" :
                      errorAnalysis.severity === "high" ? "secondary" :
                      "outline"
                    }>
                      {errorAnalysis.severity}
                    </Badge>
                  </div>
                </Alert>

                {errorAnalysis.commonCauses && errorAnalysis.commonCauses.length > 0 && (
                  <Card>
                    <CardContent className="pt-4">
                      <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                        <Lightbulb className="w-4 h-4 text-chart-2" />
                        Common Causes
                      </h4>
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                        {errorAnalysis.commonCauses.map((cause, idx) => (
                          <li key={idx}>{cause}</li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}

                {command && (
                  <Card>
                    <CardContent className="pt-4">
                      <h4 className="text-sm font-semibold mb-2">Failed Command</h4>
                      <code className="text-sm bg-secondary px-3 py-2 rounded block font-mono">
                        {command}
                      </code>
                    </CardContent>
                  </Card>
                )}

                {errorAnalysis.documentation && (
                  <Card>
                    <CardContent className="pt-4">
                      <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                        <BookOpen className="w-4 h-4" />
                        Documentation
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        {errorAnalysis.documentation}
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="fixes" className="mt-4">
                <ScrollArea className="h-[400px] pr-4">
                  {errorAnalysis.fixes.length > 0 ? (
                    <div className="space-y-3">
                      {errorAnalysis.fixes.map((fix, idx) => (
                        <Card key={idx} className="p-4">
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1">
                                <code className="text-sm bg-secondary px-3 py-2 rounded block font-mono mb-2">
                                  {fix.command}
                                </code>
                                <p className="text-sm text-muted-foreground">
                                  {fix.explanation}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {fix.confidence && (
                                  <Badge variant="outline" className="text-xs">
                                    {Math.round(fix.confidence * 100)}% confidence
                                  </Badge>
                                )}
                                {fix.riskLevel && (
                                  <Badge variant={getRiskBadgeVariant(fix.riskLevel)} className="text-xs">
                                    {fix.riskLevel} risk
                                  </Badge>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleCopyFix(fix)}
                                  data-testid={`button-copy-fix-${idx}`}
                                >
                                  <Copy className="w-3 h-3 mr-1" />
                                  Copy
                                </Button>
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => handleApplyFix(fix)}
                                  data-testid={`button-apply-fix-${idx}`}
                                >
                                  <Wrench className="w-3 h-3 mr-1" />
                                  Apply Fix
                                </Button>
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Alert>
                      <Terminal className="h-4 w-4" />
                      <AlertDescription>
                        No automatic fixes available. Please check the error analysis for manual troubleshooting steps.
                      </AlertDescription>
                    </Alert>
                  )}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="history" className="mt-4">
                <ScrollArea className="h-[400px] pr-4">
                  {fixHistory.length > 0 ? (
                    <div className="space-y-2">
                      {fixHistory.map((fix) => (
                        <Card key={fix.id} className="p-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1 space-y-1">
                              <div className="flex items-center gap-2">
                                {fix.success ? (
                                  <CheckCircle className="w-4 h-4 text-chart-1" />
                                ) : (
                                  <X className="w-4 h-4 text-destructive" />
                                )}
                                <code className="text-xs font-mono bg-secondary px-2 py-0.5 rounded">
                                  {fix.appliedFix}
                                </code>
                              </div>
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {fix.error}
                              </p>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {new Date(fix.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        No fix history yet. Applied fixes will appear here for future reference.
                      </AlertDescription>
                    </Alert>
                  )}
                </ScrollArea>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}