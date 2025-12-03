// AI Assistant Types

export interface CommandSuggestion {
  command: string;
  explanation?: string;
  confidence?: number;
  category?: string;
  tags?: string[];
  riskLevel?: "low" | "medium" | "high";
}

export interface CommandContext {
  serverId?: string;
  previousCommands?: string[];
  currentDirectory?: string;
  lastError?: string;
  sessionType?: "interactive" | "script" | "automation";
}

export interface CommandExplanation {
  analysis: {
    baseCommand: string;
    description: string;
    options?: Array<{
      option: string;
      description: string;
    }>;
    arguments?: Array<{
      position: number;
      value: string;
      description: string;
    }>;
    risks?: string[];
  };
  commandInfo?: {
    category?: string;
    bestPractices?: string[];
    securityNotes?: string[];
  };
  relatedCommands?: string[];
}

export interface ErrorAnalysis {
  type: string;
  description: string;
  severity: "low" | "medium" | "high" | "critical";
  fixes: Array<{
    command: string;
    explanation: string;
    confidence?: number;
    riskLevel?: "low" | "medium" | "high";
  }>;
  documentation?: string;
  commonCauses?: string[];
}

export interface TranslationResult {
  suggestions: CommandSuggestion[];
  original: string;
}

export interface CompletionResult {
  completions: CommandSuggestion[];
  partial: string;
}

export interface CommandWorkflow {
  id: string;
  name: string;
  description: string;
  category: string;
  commands: string[];
  tags: string[];
  prerequisites?: string[];
}