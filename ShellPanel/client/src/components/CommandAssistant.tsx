import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  Bot,
  ChevronDown,
  ChevronUp,
  X,
  Wand2,
  BookOpen,
  AlertTriangle,
  MessageSquare,
  Copy,
  Play,
  Lightbulb,
  Terminal,
} from "lucide-react";
import type { CommandContext, CommandSuggestion } from "./types/ai-types";

interface CommandAssistantProps {
  serverId?: string;
  isOpen: boolean;
  onClose: () => void;
  onExecute: (command: string) => void;
  previousCommands?: string[];
  currentDirectory?: string;
  lastError?: string;
  lastCommand?: string;
}

export default function CommandAssistant({
  serverId,
  isOpen,
  onClose,
  onExecute,
  previousCommands = [],
  currentDirectory,
  lastError,
  lastCommand,
}: CommandAssistantProps) {
  const [naturalLanguage, setNaturalLanguage] = useState("");
  const [activeTab, setActiveTab] = useState("translate");
  const [suggestions, setSuggestions] = useState<CommandSuggestion[]>([]);
  const [explanation, setExplanation] = useState<any>(null);
  const [errorAnalysis, setErrorAnalysis] = useState<any>(null);
  const { toast } = useToast();

  // Translate natural language mutation
  const translateMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await apiRequest("POST", "/api/ai/translate", {
        text,
        serverId,
        previousCommands,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setSuggestions(data.suggestions || []);
    },
    onError: (error: Error) => {
      toast({
        title: "Translation failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Get suggestions mutation
  const suggestMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/ai/suggest", {
        serverId,
        previousCommands,
        currentDirectory,
        lastError,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setSuggestions(data.suggestions || []);
      setActiveTab("suggest");
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to get suggestions",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Explain command mutation
  const explainMutation = useMutation({
    mutationFn: async (command: string) => {
      const response = await apiRequest("POST", "/api/ai/explain", {
        command,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setExplanation(data);
      setActiveTab("explain");
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to explain command",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Analyze error mutation
  const analyzeErrorMutation = useMutation({
    mutationFn: async () => {
      if (!lastError) return null;
      const response = await apiRequest("POST", "/api/ai/analyze-error", {
        errorText: lastError,
        command: lastCommand,
        serverId,
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data) {
        setErrorAnalysis(data);
        setActiveTab("error");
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

  // Auto-analyze error when lastError changes
  useEffect(() => {
    if (lastError && isOpen) {
      analyzeErrorMutation.mutate();
    }
  }, [lastError, isOpen]);

  const handleTranslate = () => {
    if (naturalLanguage.trim()) {
      translateMutation.mutate(naturalLanguage);
    }
  };

  const handleCopyCommand = (command: string) => {
    navigator.clipboard.writeText(command);
    toast({
      title: "Command copied",
      description: "Command copied to clipboard",
      duration: 2000,
    });
  };

  const handleExecuteCommand = (command: string, type?: "translate" | "suggest" | "fix") => {
    onExecute(command);
    
    // Track successful natural language translations and suggestions
    if (serverId && type) {
      let feedbackData: any = {
        serverId,
        suggestion: command,
        accepted: true,
        previousCommands,
      };
      
      // Add context based on type
      if (type === "translate" && naturalLanguage) {
        feedbackData.actualCommand = naturalLanguage; // Store the natural language query
        feedbackData.rating = 1.0;
      } else if (type === "fix" && lastError) {
        feedbackData.errorContext = lastError;
        feedbackData.rating = 1.0;
      } else if (type === "suggest" && currentDirectory) {
        feedbackData.currentDirectory = currentDirectory;
      }
      
      apiRequest("POST", "/api/ai/feedback", feedbackData)
        .catch(err => console.error("Failed to track command feedback:", err));
    }
    
    toast({
      title: "Command executed",
      description: `Executing: ${command}`,
      duration: 2000,
    });
  };

  if (!isOpen) return null;

  return (
    <Card className="fixed bottom-4 right-4 w-[480px] max-h-[600px] z-50 shadow-xl" data-testid="assistant-panel">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-primary" />
          <CardTitle className="text-lg">AI Command Assistant</CardTitle>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={onClose}
          data-testid="button-close-assistant"
        >
          <X className="w-4 h-4" />
        </Button>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4 h-9">
            <TabsTrigger value="translate" className="text-xs">
              <Wand2 className="w-3 h-3 mr-1" />
              Translate
            </TabsTrigger>
            <TabsTrigger value="suggest" className="text-xs">
              <Lightbulb className="w-3 h-3 mr-1" />
              Suggest
            </TabsTrigger>
            <TabsTrigger value="explain" className="text-xs">
              <BookOpen className="w-3 h-3 mr-1" />
              Explain
            </TabsTrigger>
            <TabsTrigger value="error" className="text-xs">
              <AlertTriangle className="w-3 h-3 mr-1" />
              Errors
            </TabsTrigger>
          </TabsList>

          <TabsContent value="translate" className="mt-4">
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Describe what you want to do
                </label>
                <Textarea
                  value={naturalLanguage}
                  onChange={(e) => setNaturalLanguage(e.target.value)}
                  placeholder="e.g., Find all large files in the current directory"
                  className="min-h-20"
                  data-testid="input-natural-language"
                />
                <Button
                  onClick={handleTranslate}
                  disabled={!naturalLanguage.trim() || translateMutation.isPending}
                  className="w-full"
                  data-testid="button-translate"
                >
                  <Wand2 className="w-4 h-4 mr-2" />
                  {translateMutation.isPending ? "Translating..." : "Translate to Command"}
                </Button>
              </div>

              {suggestions.length > 0 && (
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {suggestions.map((suggestion, idx) => (
                      <Card key={idx} className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <code className="text-sm font-mono bg-secondary px-2 py-1 rounded">
                              {suggestion.command}
                            </code>
                            {suggestion.explanation && (
                              <p className="text-xs text-muted-foreground mt-2">
                                {suggestion.explanation}
                              </p>
                            )}
                            {suggestion.confidence && (
                              <Badge variant="outline" className="mt-2 text-xs">
                                {Math.round(suggestion.confidence * 100)}% confidence
                              </Badge>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleCopyCommand(suggestion.command)}
                              data-testid={`button-copy-${idx}`}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleExecuteCommand(suggestion.command, "translate")}
                              data-testid={`button-execute-${idx}`}
                            >
                              <Play className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </TabsContent>

          <TabsContent value="suggest" className="mt-4">
            <div className="space-y-3">
              <Button
                onClick={() => suggestMutation.mutate()}
                disabled={suggestMutation.isPending || !serverId}
                className="w-full"
                data-testid="button-get-suggestions"
              >
                <Lightbulb className="w-4 h-4 mr-2" />
                {suggestMutation.isPending ? "Getting suggestions..." : "Get Context-Based Suggestions"}
              </Button>

              {suggestions.length > 0 && (
                <ScrollArea className="h-[300px]">
                  <div className="space-y-2">
                    {suggestions.map((suggestion, idx) => (
                      <Card key={idx} className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            {suggestion.category && (
                              <Badge variant="secondary" className="mb-1 text-xs">
                                {suggestion.category}
                              </Badge>
                            )}
                            <code className="text-sm font-mono bg-secondary px-2 py-1 rounded block">
                              {suggestion.command}
                            </code>
                            {suggestion.explanation && (
                              <p className="text-xs text-muted-foreground mt-2">
                                {suggestion.explanation}
                              </p>
                            )}
                            {suggestion.tags && suggestion.tags.length > 0 && (
                              <div className="flex gap-1 mt-2 flex-wrap">
                                {suggestion.tags.map((tag, tagIdx) => (
                                  <Badge key={tagIdx} variant="outline" className="text-xs">
                                    {tag}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleCopyCommand(suggestion.command)}
                              data-testid={`button-copy-suggest-${idx}`}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleExecuteCommand(suggestion.command, "suggest")}
                              data-testid={`button-execute-suggest-${idx}`}
                            >
                              <Play className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </TabsContent>

          <TabsContent value="explain" className="mt-4">
            <div className="space-y-3">
              <div className="space-y-2">
                <Input
                  placeholder="Enter a command to explain"
                  defaultValue={lastCommand}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const target = e.target as HTMLInputElement;
                      explainMutation.mutate(target.value);
                    }
                  }}
                  data-testid="input-command-explain"
                />
                <Button
                  onClick={() => {
                    const input = document.querySelector('[data-testid="input-command-explain"]') as HTMLInputElement;
                    if (input?.value) {
                      explainMutation.mutate(input.value);
                    }
                  }}
                  disabled={explainMutation.isPending}
                  className="w-full"
                  data-testid="button-explain"
                >
                  <BookOpen className="w-4 h-4 mr-2" />
                  {explainMutation.isPending ? "Explaining..." : "Explain Command"}
                </Button>
              </div>

              {explanation && (
                <ScrollArea className="h-[300px]">
                  <div className="space-y-3">
                    {explanation.analysis && (
                      <Card className="p-3">
                        <h4 className="text-sm font-semibold mb-2">Command Analysis</h4>
                        <div className="space-y-1 text-xs">
                          <p><strong>Command:</strong> <code className="bg-secondary px-1 rounded">{explanation.analysis.baseCommand}</code></p>
                          <p><strong>Description:</strong> {explanation.analysis.description}</p>
                          {explanation.analysis.options?.length > 0 && (
                            <div>
                              <strong>Options:</strong>
                              <ul className="list-disc list-inside mt-1">
                                {explanation.analysis.options.map((opt: any, idx: number) => (
                                  <li key={idx}>
                                    <code className="bg-secondary px-1 rounded">{opt.option}</code>: {opt.description}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {explanation.analysis.risks && explanation.analysis.risks.length > 0 && (
                            <Alert className="mt-2">
                              <AlertTriangle className="h-3 w-3" />
                              <AlertDescription className="text-xs">
                                <strong>Warnings:</strong>
                                <ul className="list-disc list-inside mt-1">
                                  {explanation.analysis.risks.map((risk: string, idx: number) => (
                                    <li key={idx}>{risk}</li>
                                  ))}
                                </ul>
                              </AlertDescription>
                            </Alert>
                          )}
                        </div>
                      </Card>
                    )}

                    {explanation.relatedCommands && explanation.relatedCommands.length > 0 && (
                      <Card className="p-3">
                        <h4 className="text-sm font-semibold mb-2">Related Commands</h4>
                        <div className="space-y-1">
                          {explanation.relatedCommands.map((cmd: string, idx: number) => (
                            <div key={idx} className="flex items-center justify-between">
                              <code className="text-xs bg-secondary px-2 py-1 rounded">
                                {cmd}
                              </code>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => explainMutation.mutate(cmd)}
                                data-testid={`button-explain-related-${idx}`}
                              >
                                <BookOpen className="w-3 h-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}
                  </div>
                </ScrollArea>
              )}
            </div>
          </TabsContent>

          <TabsContent value="error" className="mt-4">
            {errorAnalysis ? (
              <ScrollArea className="h-[350px]">
                <div className="space-y-3">
                  {errorAnalysis.errorAnalysis && (
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle>Error Detected</AlertTitle>
                      <AlertDescription className="mt-2 space-y-2">
                        <p className="text-sm">{errorAnalysis.errorAnalysis.type}: {errorAnalysis.errorAnalysis.description}</p>
                        {errorAnalysis.errorAnalysis.fixes && errorAnalysis.errorAnalysis.fixes.length > 0 && (
                          <div className="mt-3">
                            <p className="font-semibold text-sm mb-2">Suggested Fixes:</p>
                            <div className="space-y-2">
                              {errorAnalysis.errorAnalysis.fixes.map((fix: any, idx: number) => (
                                <Card key={idx} className="p-2 bg-background">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1">
                                      <code className="text-xs bg-secondary px-2 py-1 rounded block">
                                        {fix.command}
                                      </code>
                                      <p className="text-xs text-muted-foreground mt-1">
                                        {fix.explanation}
                                      </p>
                                    </div>
                                    <div className="flex gap-1">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleCopyCommand(fix.command)}
                                        data-testid={`button-copy-fix-${idx}`}
                                      >
                                        <Copy className="w-3 h-3" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="default"
                                        onClick={() => handleExecuteCommand(fix.command, "fix")}
                                        data-testid={`button-apply-fix-${idx}`}
                                      >
                                        Apply Fix
                                      </Button>
                                    </div>
                                  </div>
                                </Card>
                              ))}
                            </div>
                          </div>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              </ScrollArea>
            ) : lastError ? (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Analyzing error... Please wait.
                </AlertDescription>
              </Alert>
            ) : (
              <Alert>
                <Terminal className="h-4 w-4" />
                <AlertDescription>
                  No errors detected. Errors will appear here automatically.
                </AlertDescription>
              </Alert>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}