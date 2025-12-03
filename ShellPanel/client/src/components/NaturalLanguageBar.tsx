import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Wand2,
  Copy,
  Play,
  History,
  ChevronRight,
  MessageSquare,
  Sparkles,
  AlertCircle,
  Clock,
  X,
} from "lucide-react";
import type { CommandSuggestion } from "./types/ai-types";

interface NaturalLanguageBarProps {
  onExecute: (command: string) => void;
  serverId?: string;
  previousCommands?: string[];
  className?: string;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

interface Translation {
  id: string;
  input: string;
  suggestions: CommandSuggestion[];
  timestamp: Date;
}

export default function NaturalLanguageBar({
  onExecute,
  serverId,
  previousCommands = [],
  className,
  expanded = false,
  onToggleExpand,
}: NaturalLanguageBarProps) {
  const [input, setInput] = useState("");
  const [translations, setTranslations] = useState<Translation[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedTranslation, setSelectedTranslation] = useState<Translation | null>(null);
  const { toast } = useToast();

  // Load translation history from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("nl-translations");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setTranslations(
          parsed.map((t: any) => ({
            ...t,
            timestamp: new Date(t.timestamp),
          }))
        );
      } catch {}
    }
  }, []);

  // Save translations to localStorage
  useEffect(() => {
    if (translations.length > 0) {
      const toStore = translations.slice(0, 20); // Keep last 20 translations
      localStorage.setItem("nl-translations", JSON.stringify(toStore));
    }
  }, [translations]);

  // Translation mutation
  const translateMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await apiRequest("POST", "/api/ai/translate", {
        text,
        serverId,
        previousCommands,
      });
      return response.json();
    },
    onSuccess: (data, variables) => {
      const newTranslation: Translation = {
        id: Date.now().toString(),
        input: variables,
        suggestions: data.suggestions || [],
        timestamp: new Date(),
      };
      setTranslations((prev) => [newTranslation, ...prev]);
      setSelectedTranslation(newTranslation);
      setInput("");
    },
    onError: (error: Error) => {
      toast({
        title: "Translation failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleTranslate = () => {
    if (!input.trim()) return;
    translateMutation.mutate(input);
  };

  const handleCopyCommand = (command: string) => {
    navigator.clipboard.writeText(command);
    toast({
      title: "Command copied",
      description: "Command copied to clipboard",
      duration: 2000,
    });
  };

  const handleExecuteCommand = (command: string) => {
    onExecute(command);
    toast({
      title: "Command executed",
      description: `Executing: ${command}`,
      duration: 2000,
    });
  };

  const clearHistory = () => {
    setTranslations([]);
    localStorage.removeItem("nl-translations");
    setShowHistory(false);
    toast({
      title: "History cleared",
      description: "Translation history has been cleared",
      duration: 2000,
    });
  };

  const formatTimestamp = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <Card className={`${className} ${expanded ? "h-auto" : ""}`} data-testid="natural-language-bar">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">Natural Language Command</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {translations.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowHistory(!showHistory)}
                data-testid="button-toggle-history"
              >
                <History className="w-3 h-3 mr-1" />
                History ({translations.length})
              </Button>
            )}
            {onToggleExpand && (
              <Button
                size="sm"
                variant="ghost"
                onClick={onToggleExpand}
                data-testid="button-toggle-expand"
              >
                <ChevronRight className={`w-3 h-3 transition-transform ${expanded ? "rotate-90" : ""}`} />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <MessageSquare className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe what you want to do in plain English..."
              className="pl-10"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleTranslate();
                }
              }}
              disabled={translateMutation.isPending}
              data-testid="input-natural-language"
            />
          </div>
          <Button
            onClick={handleTranslate}
            disabled={!input.trim() || translateMutation.isPending}
            data-testid="button-translate"
          >
            <Wand2 className="w-4 h-4 mr-1" />
            {translateMutation.isPending ? "Translating..." : "Ask AI"}
          </Button>
        </div>

        {translateMutation.isPending && (
          <div className="flex items-center gap-2">
            <Progress className="flex-1" />
            <span className="text-xs text-muted-foreground">Translating your request...</span>
          </div>
        )}

        {selectedTranslation && !showHistory && (
          <div className="space-y-2">
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <Clock className="w-3 h-3" />
              Translated: "{selectedTranslation.input}"
            </div>
            {selectedTranslation.suggestions.length > 0 ? (
              <div className="space-y-2">
                {selectedTranslation.suggestions.map((suggestion, idx) => (
                  <Card key={idx} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <code className="text-sm font-mono bg-secondary px-2 py-1 rounded">
                            {suggestion.command}
                          </code>
                          {suggestion.confidence && (
                            <Badge variant={suggestion.confidence > 0.7 ? "default" : "secondary"} className="text-xs">
                              {Math.round(suggestion.confidence * 100)}%
                            </Badge>
                          )}
                        </div>
                        {suggestion.explanation && (
                          <p className="text-xs text-muted-foreground">
                            {suggestion.explanation}
                          </p>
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
                          variant="default"
                          onClick={() => handleExecuteCommand(suggestion.command)}
                          data-testid={`button-execute-${idx}`}
                        >
                          <Play className="w-3 h-3 mr-1" />
                          Execute
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Could not translate your request. Try being more specific or use different wording.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {showHistory && translations.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Recent Translations
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={clearHistory}
                className="h-6 text-xs"
                data-testid="button-clear-history"
              >
                <X className="w-3 h-3 mr-1" />
                Clear
              </Button>
            </div>
            <ScrollArea className="h-64">
              <div className="space-y-2 pr-4">
                {translations.map((translation) => (
                  <Card
                    key={translation.id}
                    className={`p-3 cursor-pointer transition-colors ${
                      selectedTranslation?.id === translation.id
                        ? "bg-accent"
                        : "hover:bg-accent/50"
                    }`}
                    onClick={() => {
                      setSelectedTranslation(translation);
                      setShowHistory(false);
                    }}
                    data-testid={`history-item-${translation.id}`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium line-clamp-1">
                          {translation.input}
                        </p>
                        <span className="text-xs text-muted-foreground shrink-0">
                          {formatTimestamp(translation.timestamp)}
                        </span>
                      </div>
                      {translation.suggestions.length > 0 && (
                        <div className="flex items-center gap-2">
                          <code className="text-xs font-mono bg-secondary px-2 py-0.5 rounded line-clamp-1 flex-1">
                            {translation.suggestions[0].command}
                          </code>
                          {translation.suggestions.length > 1 && (
                            <Badge variant="secondary" className="text-xs">
                              +{translation.suggestions.length - 1} more
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}
      </CardContent>
    </Card>
  );
}