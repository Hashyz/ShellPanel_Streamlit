import { useState, useEffect, useRef, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ChevronDown,
  ChevronUp,
  Terminal,
  FileText,
  Network,
  Cpu,
  HardDrive,
  Shield,
  Package,
  GitBranch,
  Search,
} from "lucide-react";
import type { CommandSuggestion } from "./types/ai-types";

interface CommandSuggestionsProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (command: string) => void;
  serverId?: string;
  previousCommands?: string[];
  triggerChar?: string;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}

const categoryIcons: Record<string, any> = {
  file: FileText,
  network: Network,
  process: Cpu,
  system: HardDrive,
  security: Shield,
  package: Package,
  git: GitBranch,
  search: Search,
  general: Terminal,
};

export default function CommandSuggestions({
  value,
  onChange,
  onSelect,
  serverId,
  previousCommands = [],
  triggerChar = "$",
  className,
  placeholder = "Type a command...",
  disabled = false,
}: CommandSuggestionsProps) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<CommandSuggestion[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // Autocomplete mutation
  const autocompleteMutation = useMutation({
    mutationFn: async (partial: string) => {
      if (!partial || partial.length < 2) return { completions: [] };
      
      const params = new URLSearchParams({
        partial,
        ...(serverId && { serverId }),
        ...(previousCommands.length > 0 && { previousCommands: previousCommands.join(",") }),
      });

      const response = await fetch(`/api/ai/complete?${params}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to get completions");
      return response.json();
    },
    onSuccess: (data) => {
      setSuggestions(data.completions || []);
      setSelectedIndex(0);
    },
  });

  // Get contextual suggestions mutation
  const suggestMutation = useMutation({
    mutationFn: async () => {
      if (!serverId) return { suggestions: [] };
      
      const response = await apiRequest("POST", "/api/ai/suggest", {
        serverId,
        previousCommands: previousCommands.slice(-5), // Last 5 commands for context
      });
      return response.json();
    },
    onSuccess: (data) => {
      setSuggestions(data.suggestions || []);
      setSelectedIndex(0);
    },
  });

  // Debounced autocomplete
  const debouncedAutocomplete = useCallback((partial: string) => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    
    setIsTyping(true);
    debounceTimer.current = setTimeout(() => {
      autocompleteMutation.mutate(partial);
      setIsTyping(false);
    }, 200);
  }, []);

  // Handle input changes
  useEffect(() => {
    if (value && value.length >= 2) {
      debouncedAutocomplete(value);
      setOpen(true);
    } else {
      setSuggestions([]);
      setOpen(false);
    }
  }, [value]);

  // Get contextual suggestions when input is focused and empty
  const handleFocus = () => {
    if (!value && serverId && previousCommands.length > 0) {
      suggestMutation.mutate();
      setOpen(true);
    }
  };

  // Track rejected suggestions when popover closes without selection
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen && suggestions.length > 0 && serverId && value) {
      // User closed the suggestions without selecting any
      const topSuggestion = suggestions[0];
      if (!value.includes(topSuggestion.command)) {
        apiRequest("POST", "/api/ai/feedback", {
          serverId,
          suggestion: topSuggestion.command,
          accepted: false,
          previousCommands,
          actualCommand: value,
        }).catch(err => console.error("Failed to track rejected suggestion:", err));
      }
    }
    setOpen(isOpen);
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        break;
      case "Enter":
        e.preventDefault();
        if (suggestions[selectedIndex]) {
          handleSelect(suggestions[selectedIndex].command);
        }
        break;
      case "Escape":
        e.preventDefault();
        setOpen(false);
        break;
      case "Tab":
        if (suggestions[selectedIndex]) {
          e.preventDefault();
          handleSelect(suggestions[selectedIndex].command);
        }
        break;
    }
  };

  const handleSelect = (command: string) => {
    // Only populate the input field, don't execute the command
    onChange(command);
    // Remove onSelect call - let the user press Enter to execute
    setOpen(false);
    
    // Track accepted suggestion for AI learning
    if (serverId) {
      const suggestion = suggestions.find(s => s.command === command);
      if (suggestion) {
        apiRequest("POST", "/api/ai/feedback", {
          serverId,
          suggestion: command,
          accepted: true,
          previousCommands,
          rating: suggestion.confidence || 1.0,
        }).catch(err => console.error("Failed to track suggestion feedback:", err));
      }
    }
    
    setSuggestions([]);
    inputRef.current?.focus();
  };

  const getCategoryIcon = (category?: string) => {
    const Icon = categoryIcons[category || "general"] || Terminal;
    return <Icon className="w-3 h-3" />;
  };

  const getConfidenceColor = (confidence?: number) => {
    if (!confidence) return "text-muted-foreground";
    if (confidence >= 0.8) return "text-chart-1";
    if (confidence >= 0.5) return "text-chart-2";
    return "text-chart-3";
  };

  return (
    <div className={className} data-testid="command-suggestions">
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <div className="relative w-full">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-chart-2 font-mono">
              {triggerChar}
            </span>
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onFocus={handleFocus}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={disabled}
              className="w-full pl-8 pr-3 py-2 bg-background border border-input rounded-md text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="input-command"
            />
            {isTyping && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="animate-pulse text-xs text-muted-foreground">...</div>
              </div>
            )}
          </div>
        </PopoverTrigger>
        <PopoverContent
          className="w-full p-0"
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
          sideOffset={5}
        >
          {suggestions.length > 0 ? (
            <Command>
              <CommandList>
                <CommandGroup>
                  {suggestions.map((suggestion, index) => (
                    <CommandItem
                      key={index}
                      value={suggestion.command}
                      onSelect={() => handleSelect(suggestion.command)}
                      className={`p-3 cursor-pointer ${
                        index === selectedIndex ? "bg-accent" : ""
                      }`}
                      data-testid={`suggestion-${index}`}
                    >
                      <div className="flex items-start gap-2 w-full">
                        <div className="mt-1">
                          {getCategoryIcon(suggestion.category)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <code className="text-sm font-mono truncate">
                              {suggestion.command}
                            </code>
                            {suggestion.category && (
                              <Badge variant="secondary" className="text-xs shrink-0">
                                {suggestion.category}
                              </Badge>
                            )}
                          </div>
                          {suggestion.explanation && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                              {suggestion.explanation}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mt-2">
                            {suggestion.confidence !== undefined && (
                              <div className="flex items-center gap-1">
                                <Progress
                                  value={suggestion.confidence * 100}
                                  className="w-12 h-1"
                                />
                                <span className={`text-xs ${getConfidenceColor(suggestion.confidence)}`}>
                                  {Math.round(suggestion.confidence * 100)}%
                                </span>
                              </div>
                            )}
                            {suggestion.tags && suggestion.tags.length > 0 && (
                              <div className="flex gap-1">
                                {suggestion.tags.slice(0, 2).map((tag, tagIdx) => (
                                  <Badge key={tagIdx} variant="outline" className="text-xs h-5">
                                    {tag}
                                  </Badge>
                                ))}
                                {suggestion.tags.length > 2 && (
                                  <Badge variant="outline" className="text-xs h-5">
                                    +{suggestion.tags.length - 2}
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
              {autocompleteMutation.isPending && (
                <div className="p-2 text-xs text-center text-muted-foreground border-t">
                  Loading suggestions...
                </div>
              )}
            </Command>
          ) : (
            <div className="p-4 text-sm text-center text-muted-foreground">
              {isTyping ? (
                "Getting suggestions..."
              ) : value.length < 2 ? (
                "Type at least 2 characters for suggestions"
              ) : (
                "No suggestions available"
              )}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}