import { useState, useCallback, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Info,
  AlertTriangle,
  Terminal,
  BookOpen,
  Code2,
  ChevronRight,
  Copy,
  HelpCircle,
  Shield,
  Zap,
} from "lucide-react";
import type { CommandExplanation } from "./types/ai-types";

interface CommandExplainerProps {
  command: string;
  inline?: boolean;
  showTrigger?: boolean;
  className?: string;
  onRelatedCommand?: (command: string) => void;
}

export default function CommandExplainer({
  command,
  inline = false,
  showTrigger = true,
  className,
  onRelatedCommand,
}: CommandExplainerProps) {
  const [explanation, setExplanation] = useState<CommandExplanation | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [cachedExplanations, setCachedExplanations] = useState<Map<string, CommandExplanation>>(new Map());
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // Explain command mutation
  const explainMutation = useMutation({
    mutationFn: async (cmd: string) => {
      // Check cache first
      if (cachedExplanations.has(cmd)) {
        return cachedExplanations.get(cmd);
      }

      const response = await apiRequest("POST", "/api/ai/explain", {
        command: cmd,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setExplanation(data);
      // Cache the explanation
      setCachedExplanations(prev => new Map(prev).set(command, data));
    },
  });

  // Debounced explanation fetch
  const fetchExplanation = useCallback((cmd: string) => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    
    debounceTimer.current = setTimeout(() => {
      explainMutation.mutate(cmd);
    }, 300);
  }, []);

  // Fetch explanation when hover card opens
  useEffect(() => {
    if (isOpen && command && !explanation && !explainMutation.isPending) {
      fetchExplanation(command);
    }
  }, [isOpen, command]);

  const handleCopyCommand = (cmd: string) => {
    navigator.clipboard.writeText(cmd);
  };

  const renderExplanationContent = () => {
    if (explainMutation.isPending) {
      return (
        <div className="flex items-center justify-center py-4">
          <div className="animate-pulse text-sm text-muted-foreground">
            Analyzing command...
          </div>
        </div>
      );
    }

    if (explainMutation.isError) {
      return (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Failed to explain command. Please try again.
          </AlertDescription>
        </Alert>
      );
    }

    if (!explanation) {
      return null;
    }

    const { analysis, commandInfo, relatedCommands } = explanation;

    return (
      <div className="space-y-3 max-w-md" data-testid="explain-result">
        {/* Command header */}
        <div className="flex items-start gap-2">
          <Terminal className="w-4 h-4 text-primary mt-0.5" />
          <div className="flex-1">
            <code className="text-sm font-mono font-semibold">{analysis?.baseCommand}</code>
            {commandInfo?.category && (
              <Badge variant="secondary" className="ml-2 text-xs">
                {commandInfo.category}
              </Badge>
            )}
          </div>
        </div>

        {/* Description */}
        {analysis?.description && (
          <p className="text-sm text-muted-foreground">
            {analysis.description}
          </p>
        )}

        {/* Command breakdown */}
        {analysis?.options && analysis.options.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold flex items-center gap-1">
              <Code2 className="w-3 h-3" />
              Options & Arguments
            </h4>
            <div className="space-y-1">
              {analysis.options.map((opt, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs">
                  <code className="bg-secondary px-1.5 py-0.5 rounded font-mono whitespace-nowrap">
                    {opt.option}
                  </code>
                  <span className="text-muted-foreground">{opt.description}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Arguments */}
        {analysis?.arguments && analysis.arguments.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold">Arguments</h4>
            <div className="space-y-1">
              {analysis.arguments.map((arg, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs">
                  <Badge variant="outline" className="text-xs">
                    {arg.position}
                  </Badge>
                  <span className="text-muted-foreground">
                    <strong>{arg.value}:</strong> {arg.description}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Risks and warnings */}
        {analysis?.risks && analysis.risks.length > 0 && (
          <Alert className="py-2">
            <AlertTriangle className="h-3 w-3" />
            <AlertDescription className="text-xs">
              <strong className="block mb-1">Warnings:</strong>
              <ul className="list-disc list-inside space-y-0.5">
                {analysis.risks.map((risk, idx) => (
                  <li key={idx}>{risk}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Best practices */}
        {commandInfo?.bestPractices && commandInfo.bestPractices.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold flex items-center gap-1">
              <Zap className="w-3 h-3" />
              Best Practices
            </h4>
            <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
              {commandInfo.bestPractices.map((practice, idx) => (
                <li key={idx}>{practice}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Security notes */}
        {commandInfo?.securityNotes && commandInfo.securityNotes.length > 0 && (
          <Alert className="py-2">
            <Shield className="h-3 w-3" />
            <AlertDescription className="text-xs">
              <strong className="block mb-1">Security Notes:</strong>
              <ul className="list-disc list-inside space-y-0.5">
                {commandInfo.securityNotes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Related commands */}
        {relatedCommands && relatedCommands.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-xs font-semibold flex items-center gap-1">
                <BookOpen className="w-3 h-3" />
                Related Commands
              </h4>
              <div className="space-y-1">
                {relatedCommands.slice(0, 3).map((cmd, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <code className="text-xs font-mono bg-secondary px-2 py-0.5 rounded">
                      {cmd}
                    </code>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0"
                        onClick={() => handleCopyCommand(cmd)}
                        data-testid={`button-copy-related-${idx}`}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                      {onRelatedCommand && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0"
                          onClick={() => onRelatedCommand(cmd)}
                          data-testid={`button-use-related-${idx}`}
                        >
                          <ChevronRight className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  if (inline) {
    return (
      <Card className={`p-4 ${className}`} data-testid="command-explainer-inline">
        {renderExplanationContent()}
      </Card>
    );
  }

  return (
    <HoverCard open={isOpen} onOpenChange={setIsOpen}>
      <HoverCardTrigger asChild>
        {showTrigger ? (
          <Button
            variant="ghost"
            size="sm"
            className={`h-auto p-1 ${className}`}
            data-testid="button-explain-command"
          >
            <HelpCircle className="w-3 h-3" />
          </Button>
        ) : (
          <span
            className={`cursor-help underline decoration-dotted ${className}`}
            data-testid="command-text"
          >
            {command}
          </span>
        )}
      </HoverCardTrigger>
      <HoverCardContent className="w-auto max-w-md p-0" align="start">
        <ScrollArea className="max-h-[400px]">
          <div className="p-4">
            {renderExplanationContent()}
          </div>
        </ScrollArea>
      </HoverCardContent>
    </HoverCard>
  );
}