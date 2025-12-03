/**
 * Command Intelligence Engine - Smart command assistance and suggestions
 */

import { commandDB, CommandInfo, CommandCategory, ErrorPattern } from './command-db';
import { NaturalLanguageParser } from './nl-parser';
import type { MongoStorage } from './mongo-storage';
import { 
  getCommandPatternsCollection,
  getCommandSequencesCollection,
  getCommandUsageCollection,
  getSuggestionFeedbackCollection,
  getUserPreferencesCollection
} from './mongodb';

export interface CommandContext {
  serverId: string;
  previousCommands: string[];
  currentDirectory?: string;
  lastError?: string;
  sessionType?: 'interactive' | 'script' | 'automation';
}

export interface CommandSuggestion {
  command: string;
  description: string;
  category: CommandCategory;
  confidence: number;
  reasoning: string;
  isDestructive?: boolean;
  requiresSudo?: boolean;
  relatedCommands?: string[];
}

export interface CommandWorkflow {
  name: string;
  description: string;
  steps: WorkflowStep[];
  category: CommandCategory;
  tags: string[];
}

export interface WorkflowStep {
  command: string;
  description: string;
  waitFor?: string; // regex pattern to wait for in output
  onError?: string; // command to run on error
}

export interface CommandAnalysis {
  isValid: boolean;
  baseCommand: string;
  flags: string[];
  arguments: string[];
  category?: CommandCategory;
  warnings?: string[];
  suggestions?: string[];
  explanation?: string;
}

export interface ErrorAnalysis {
  error: string;
  possibleCauses: string[];
  solutions: CommandSuggestion[];
  relatedCommands: CommandInfo[];
}

export class CommandIntelligenceEngine {
  private nlParser: NaturalLanguageParser;
  private storage?: MongoStorage;
  private commonWorkflows: Map<string, CommandWorkflow>;
  private commandSequences: Map<string, string[]>;

  constructor(storage?: MongoStorage) {
    this.nlParser = new NaturalLanguageParser();
    this.storage = storage;
    this.commonWorkflows = new Map();
    this.commandSequences = new Map();
    this.initializeWorkflows();
    this.initializeSequences();
  }

  private initializeWorkflows(): void {
    // System Update Workflow
    this.addWorkflow({
      name: "system_update",
      description: "Complete system update and upgrade",
      category: CommandCategory.PackageManagement,
      tags: ["maintenance", "update", "security"],
      steps: [
        { 
          command: "sudo apt update", 
          description: "Update package lists",
          waitFor: "packages can be upgraded"
        },
        { 
          command: "sudo apt upgrade -y", 
          description: "Upgrade all packages",
          waitFor: "upgraded.*newly installed"
        },
        { 
          command: "sudo apt autoremove -y", 
          description: "Remove unnecessary packages" 
        },
        { 
          command: "sudo apt autoclean", 
          description: "Clean package cache" 
        }
      ]
    });

    // Docker Deployment Workflow
    this.addWorkflow({
      name: "docker_deploy",
      description: "Deploy application with Docker",
      category: CommandCategory.Docker,
      tags: ["deployment", "docker", "container"],
      steps: [
        { 
          command: "docker pull {image}", 
          description: "Pull latest image" 
        },
        { 
          command: "docker stop {container_name}", 
          description: "Stop existing container",
          onError: "echo 'No existing container'"
        },
        { 
          command: "docker rm {container_name}", 
          description: "Remove old container",
          onError: "echo 'No container to remove'"
        },
        { 
          command: "docker run -d --name {container_name} {image}", 
          description: "Start new container" 
        },
        { 
          command: "docker logs {container_name}", 
          description: "Check container logs" 
        }
      ]
    });

    // Backup Workflow
    this.addWorkflow({
      name: "create_backup",
      description: "Create comprehensive system backup",
      category: CommandCategory.Archives,
      tags: ["backup", "archive", "safety"],
      steps: [
        { 
          command: "mkdir -p /backup/$(date +%Y%m%d)", 
          description: "Create backup directory" 
        },
        { 
          command: "tar -czf /backup/$(date +%Y%m%d)/home_backup.tar.gz /home", 
          description: "Backup home directories" 
        },
        { 
          command: "tar -czf /backup/$(date +%Y%m%d)/etc_backup.tar.gz /etc", 
          description: "Backup configuration files" 
        },
        { 
          command: "mysqldump --all-databases > /backup/$(date +%Y%m%d)/mysql_backup.sql", 
          description: "Backup MySQL databases",
          onError: "echo 'MySQL not available'"
        },
        { 
          command: "ls -lh /backup/$(date +%Y%m%d)/", 
          description: "Verify backup files" 
        }
      ]
    });

    // Service Troubleshooting Workflow
    this.addWorkflow({
      name: "troubleshoot_service",
      description: "Diagnose and fix service issues",
      category: CommandCategory.ServiceManagement,
      tags: ["troubleshooting", "debug", "service"],
      steps: [
        { 
          command: "systemctl status {service}", 
          description: "Check service status" 
        },
        { 
          command: "journalctl -u {service} -n 50", 
          description: "View service logs" 
        },
        { 
          command: "systemctl restart {service}", 
          description: "Try restarting service" 
        },
        { 
          command: "systemctl status {service}", 
          description: "Verify service is running" 
        }
      ]
    });

    // Disk Cleanup Workflow
    this.addWorkflow({
      name: "disk_cleanup",
      description: "Free up disk space",
      category: CommandCategory.DiskManagement,
      tags: ["cleanup", "maintenance", "disk"],
      steps: [
        { 
          command: "df -h", 
          description: "Check current disk usage" 
        },
        { 
          command: "du -sh /var/log/*", 
          description: "Check log file sizes" 
        },
        { 
          command: "find /var/log -type f -name '*.log' -mtime +30 -delete", 
          description: "Delete old log files" 
        },
        { 
          command: "apt-get clean", 
          description: "Clean package cache" 
        },
        { 
          command: "docker system prune -a -f", 
          description: "Clean Docker resources",
          onError: "echo 'Docker not installed'"
        },
        { 
          command: "df -h", 
          description: "Verify freed space" 
        }
      ]
    });
  }

  private initializeSequences(): void {
    // Common command sequences
    this.commandSequences.set('git_commit', [
      'git status',
      'git add .',
      'git commit -m "{message}"',
      'git push'
    ]);

    this.commandSequences.set('find_and_replace', [
      'grep -r "{old_text}" .',
      'find . -type f -exec sed -i "s/{old_text}/{new_text}/g" {} +'
    ]);

    this.commandSequences.set('process_investigation', [
      'ps aux | grep {process}',
      'lsof -p {pid}',
      'strace -p {pid}'
    ]);

    this.commandSequences.set('network_debug', [
      'ping -c 4 {host}',
      'traceroute {host}',
      'nslookup {host}',
      'netstat -rn'
    ]);

    this.commandSequences.set('performance_check', [
      'top -n 1',
      'free -h',
      'df -h',
      'iostat -x 1 5',
      'vmstat 1 5'
    ]);
  }

  private addWorkflow(workflow: CommandWorkflow): void {
    this.commonWorkflows.set(workflow.name, workflow);
  }

  /**
   * Get command suggestions based on context
   */
  public async getSuggestions(context: CommandContext): Promise<CommandSuggestion[]> {
    const suggestions: CommandSuggestion[] = [];

    // Analyze the last command if available
    const lastCommand = context.previousCommands[context.previousCommands.length - 1];
    
    if (lastCommand) {
      // Suggest next logical commands based on the last one
      suggestions.push(...this.getNextCommandSuggestions(lastCommand, context));
    }

    // If there was an error, suggest fixes
    if (context.lastError) {
      const errorSuggestions = this.analyzeError(context.lastError);
      suggestions.push(...errorSuggestions.solutions);
    }

    // Suggest commands based on current directory
    if (context.currentDirectory) {
      suggestions.push(...this.getDirectoryBasedSuggestions(context.currentDirectory));
    }

    // Add workflow suggestions if we detect a pattern
    const workflowSuggestions = this.detectWorkflowPattern(context.previousCommands);
    suggestions.push(...workflowSuggestions);

    // Sort by confidence and remove duplicates
    const unique = new Map<string, CommandSuggestion>();
    for (const suggestion of suggestions) {
      if (!unique.has(suggestion.command)) {
        unique.set(suggestion.command, suggestion);
      }
    }

    return Array.from(unique.values())
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 10); // Return top 10 suggestions
  }

  /**
   * Get suggestions for the next command based on the previous one
   */
  private getNextCommandSuggestions(lastCommand: string, context: CommandContext): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];
    const baseCommand = lastCommand.split(/\s+/)[0];

    // Common follow-up patterns
    const followUpPatterns: { [key: string]: CommandSuggestion[] } = {
      'cd': [
        {
          command: 'ls -la',
          description: 'List files in new directory',
          category: CommandCategory.FileOperations,
          confidence: 0.9,
          reasoning: 'Common to list files after changing directory'
        },
        {
          command: 'pwd',
          description: 'Confirm current directory',
          category: CommandCategory.FileOperations,
          confidence: 0.7,
          reasoning: 'Verify location after navigation'
        }
      ],
      'git': this.getGitFollowUpCommands(lastCommand),
      'docker': this.getDockerFollowUpCommands(lastCommand),
      'tar': [
        {
          command: 'ls -lh *.tar.gz',
          description: 'List archive files',
          category: CommandCategory.Archives,
          confidence: 0.8,
          reasoning: 'Verify archive creation'
        }
      ],
      'apt': this.getAptFollowUpCommands(lastCommand),
      'systemctl': this.getSystemctlFollowUpCommands(lastCommand),
      'find': [
        {
          command: lastCommand.replace('find', 'find') + ' -exec rm {} \\;',
          description: 'Delete found files',
          category: CommandCategory.FileOperations,
          confidence: 0.6,
          reasoning: 'Common to delete after finding',
          isDestructive: true
        }
      ],
      'ps': [
        {
          command: 'kill $(pgrep processname)',
          description: 'Kill processes by name',
          category: CommandCategory.ProcessManagement,
          confidence: 0.7,
          reasoning: 'Often need to kill processes after viewing',
          isDestructive: true
        }
      ]
    };

    if (followUpPatterns[baseCommand]) {
      suggestions.push(...followUpPatterns[baseCommand]);
    }

    // Check for command sequences
    for (const [name, sequence] of Array.from(this.commandSequences)) {
      const index = sequence.indexOf(lastCommand);
      if (index >= 0 && index < sequence.length - 1) {
        suggestions.push({
          command: sequence[index + 1],
          description: `Next in ${name} sequence`,
          category: this.getCategoryFromCommand(sequence[index + 1]),
          confidence: 0.85,
          reasoning: `Part of common ${name} workflow`
        });
      }
    }

    return suggestions;
  }

  private getGitFollowUpCommands(lastCommand: string): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];

    if (lastCommand.includes('clone')) {
      suggestions.push({
        command: 'cd ' + lastCommand.split(' ').pop()?.replace('.git', ''),
        description: 'Enter cloned repository',
        category: CommandCategory.Git,
        confidence: 0.95,
        reasoning: 'Navigate into cloned repository'
      });
    } else if (lastCommand.includes('status')) {
      suggestions.push({
        command: 'git add .',
        description: 'Stage all changes',
        category: CommandCategory.Git,
        confidence: 0.8,
        reasoning: 'Stage changes after checking status'
      });
    } else if (lastCommand.includes('add')) {
      suggestions.push({
        command: 'git commit -m "commit message"',
        description: 'Commit staged changes',
        category: CommandCategory.Git,
        confidence: 0.9,
        reasoning: 'Commit after staging files'
      });
    } else if (lastCommand.includes('commit')) {
      suggestions.push({
        command: 'git push',
        description: 'Push commits to remote',
        category: CommandCategory.Git,
        confidence: 0.9,
        reasoning: 'Push after committing'
      });
    }

    return suggestions;
  }

  private getDockerFollowUpCommands(lastCommand: string): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];

    if (lastCommand.includes('build')) {
      suggestions.push({
        command: 'docker images',
        description: 'List Docker images',
        category: CommandCategory.Docker,
        confidence: 0.8,
        reasoning: 'Verify image was built'
      });
    } else if (lastCommand.includes('run')) {
      suggestions.push({
        command: 'docker ps',
        description: 'List running containers',
        category: CommandCategory.Docker,
        confidence: 0.9,
        reasoning: 'Verify container is running'
      });
    } else if (lastCommand.includes('stop')) {
      const containerId = lastCommand.split(' ').pop();
      suggestions.push({
        command: `docker rm ${containerId}`,
        description: 'Remove stopped container',
        category: CommandCategory.Docker,
        confidence: 0.7,
        reasoning: 'Clean up after stopping container'
      });
    }

    return suggestions;
  }

  private getAptFollowUpCommands(lastCommand: string): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];

    if (lastCommand.includes('update')) {
      suggestions.push({
        command: 'apt upgrade -y',
        description: 'Upgrade all packages',
        category: CommandCategory.PackageManagement,
        confidence: 0.9,
        reasoning: 'Upgrade after updating package lists',
        requiresSudo: true
      });
    } else if (lastCommand.includes('install')) {
      const packageName = lastCommand.split(' ').pop();
      suggestions.push({
        command: `systemctl status ${packageName}`,
        description: 'Check service status',
        category: CommandCategory.ServiceManagement,
        confidence: 0.7,
        reasoning: 'Check if installed service is running'
      });
    }

    return suggestions;
  }

  private getSystemctlFollowUpCommands(lastCommand: string): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];
    const service = lastCommand.split(' ').pop();

    if (lastCommand.includes('status')) {
      suggestions.push({
        command: `journalctl -u ${service} -n 50`,
        description: 'View service logs',
        category: CommandCategory.ServiceManagement,
        confidence: 0.8,
        reasoning: 'Check logs for more details'
      });
      suggestions.push({
        command: `systemctl restart ${service}`,
        description: 'Restart service',
        category: CommandCategory.ServiceManagement,
        confidence: 0.7,
        reasoning: 'Restart if service has issues',
        requiresSudo: true
      });
    } else if (lastCommand.includes('start') || lastCommand.includes('restart')) {
      suggestions.push({
        command: `systemctl status ${service}`,
        description: 'Verify service status',
        category: CommandCategory.ServiceManagement,
        confidence: 0.9,
        reasoning: 'Confirm service started successfully'
      });
    }

    return suggestions;
  }

  /**
   * Get suggestions based on current directory
   */
  private getDirectoryBasedSuggestions(directory: string): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];

    if (directory.includes('/var/log')) {
      suggestions.push(
        {
          command: 'tail -f syslog',
          description: 'Follow system log',
          category: CommandCategory.TextProcessing,
          confidence: 0.7,
          reasoning: 'Common in log directory'
        },
        {
          command: 'ls -lt | head -20',
          description: 'Show recent log files',
          category: CommandCategory.FileOperations,
          confidence: 0.6,
          reasoning: 'Find recently updated logs'
        }
      );
    } else if (directory.includes('/etc')) {
      suggestions.push({
        command: 'ls -la',
        description: 'List configuration files',
        category: CommandCategory.FileOperations,
        confidence: 0.6,
        reasoning: 'View configuration files'
      });
    } else if (directory.includes('/home')) {
      suggestions.push({
        command: 'du -sh *',
        description: 'Check directory sizes',
        category: CommandCategory.DiskManagement,
        confidence: 0.6,
        reasoning: 'Common in home directories'
      });
    }

    return suggestions;
  }

  /**
   * Detect workflow patterns from command history
   */
  private detectWorkflowPattern(commands: string[]): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];
    
    if (commands.length < 2) return suggestions;

    // Check if recent commands match any workflow start
    for (const [name, workflow] of Array.from(this.commonWorkflows)) {
      const recentCommands = commands.slice(-3).join(' ');
      
      // Check if we're in the middle of a workflow
      for (let i = 0; i < workflow.steps.length - 1; i++) {
        if (recentCommands.includes(workflow.steps[i].command.split(' ')[0])) {
          suggestions.push({
            command: workflow.steps[i + 1].command,
            description: workflow.steps[i + 1].description,
            category: workflow.category,
            confidence: 0.75,
            reasoning: `Continue ${workflow.description} workflow`
          });
        }
      }
    }

    return suggestions;
  }

  /**
   * Analyze an error and suggest fixes
   */
  public analyzeError(errorText: string): ErrorAnalysis {
    const errorPatterns = commandDB.analyzeError(errorText);
    const solutions: CommandSuggestion[] = [];
    const possibleCauses: string[] = [];

    // Add solutions from error patterns
    for (const pattern of errorPatterns) {
      possibleCauses.push(pattern.explanation);
      
      // Parse the solution to extract commands
      const commandMatch = pattern.solution.match(/['"`]([^'"`]+)['"`]/g);
      if (commandMatch) {
        for (const match of commandMatch) {
          const command = match.replace(/['"`]/g, '');
          if (command.includes(' ') && !command.includes('$')) { // Likely a command
            solutions.push({
              command,
              description: pattern.solution,
              category: this.getCategoryFromCommand(command),
              confidence: 0.8,
              reasoning: `Fix: ${pattern.explanation}`
            });
          }
        }
      }
    }

    // Add specific error-based suggestions
    if (errorText.includes('Permission denied')) {
      solutions.push({
        command: 'sudo !!',
        description: 'Retry last command with sudo',
        category: CommandCategory.Permissions,
        confidence: 0.9,
        reasoning: 'Permission error - need elevated privileges',
        requiresSudo: true
      });
    }

    if (errorText.includes('No such file or directory')) {
      solutions.push({
        command: 'ls -la',
        description: 'List files to verify path',
        category: CommandCategory.FileOperations,
        confidence: 0.7,
        reasoning: 'File not found - check current directory'
      });
    }

    if (errorText.includes('command not found')) {
      const commandMatch = errorText.match(/(\w+): command not found/);
      if (commandMatch) {
        const missingCommand = commandMatch[1];
        solutions.push({
          command: `apt install ${missingCommand}`,
          description: `Install ${missingCommand}`,
          category: CommandCategory.PackageManagement,
          confidence: 0.8,
          reasoning: 'Command not installed',
          requiresSudo: true
        });
      }
    }

    // Get related commands
    const relatedCommands: CommandInfo[] = [];
    const words = errorText.toLowerCase().split(/\s+/);
    for (const word of words) {
      const found = commandDB.searchCommands(word);
      relatedCommands.push(...found.slice(0, 3));
    }

    return {
      error: errorText,
      possibleCauses,
      solutions,
      relatedCommands: relatedCommands.slice(0, 5)
    };
  }

  /**
   * Translate natural language to command
   */
  public translateNaturalLanguage(input: string, context?: CommandContext): CommandSuggestion[] {
    const parseResults = this.nlParser.parse(input);
    const suggestions: CommandSuggestion[] = [];

    for (const result of parseResults) {
      const cmdInfo = commandDB.getCommand(result.command.split(' ')[0]);
      
      suggestions.push({
        command: result.command,
        description: result.explanation,
        category: result.category || CommandCategory.FileOperations,
        confidence: result.confidence,
        reasoning: this.nlParser.getConfidenceExplanation(result.confidence),
        isDestructive: cmdInfo?.isDestructive,
        requiresSudo: cmdInfo?.requiresSudo,
        relatedCommands: result.alternatives
      });
    }

    return suggestions;
  }

  /**
   * Explain what a command does
   */
  public explainCommand(commandLine: string): CommandAnalysis {
    const parts = commandLine.trim().split(/\s+/);
    const baseCommand = parts[0];
    const cmdInfo = commandDB.getCommand(baseCommand);
    const analysis = commandDB.explainCommand(commandLine);

    const flags = parts.filter(p => p.startsWith('-') && !p.startsWith('--'));
    const longFlags = parts.filter(p => p.startsWith('--'));
    const args = parts.filter(p => !p.startsWith('-')).slice(1);

    const warnings: string[] = [];
    const suggestions: string[] = [];

    // Add warnings
    if (cmdInfo?.warnings) {
      warnings.push(...cmdInfo.warnings);
    }

    if (cmdInfo?.isDestructive) {
      warnings.push('⚠️ This command is destructive and will permanently modify/delete data');
    }

    if (cmdInfo?.requiresSudo && !commandLine.includes('sudo')) {
      suggestions.push(`Consider using 'sudo ${commandLine}' if you need elevated privileges`);
    }

    // Add command-specific warnings
    if (baseCommand === 'rm' && commandLine.includes('-rf')) {
      warnings.push('⚠️ Force removal without prompting - be very careful!');
      if (commandLine.includes('/*') || commandLine === 'rm -rf /') {
        warnings.push('🚨 EXTREMELY DANGEROUS: This could delete your entire system!');
      }
    }

    // Add suggestions for improvements
    if (baseCommand === 'find' && !commandLine.includes('-type')) {
      suggestions.push("Consider adding '-type f' for files only or '-type d' for directories only");
    }

    if (baseCommand === 'grep' && !commandLine.includes('-i') && !commandLine.includes('-E')) {
      suggestions.push("Add '-i' for case-insensitive search or '-E' for extended regex");
    }

    return {
      isValid: !!cmdInfo,
      baseCommand,
      flags: [...flags, ...longFlags],
      arguments: args,
      category: cmdInfo?.category,
      warnings: warnings.length > 0 ? warnings : undefined,
      suggestions: suggestions.length > 0 ? suggestions : undefined,
      explanation: analysis.explanation
    };
  }

  /**
   * Autocomplete partial commands
   */
  public async autocomplete(partial: string, context?: CommandContext): Promise<CommandSuggestion[]> {
    const suggestions: CommandSuggestion[] = [];
    const parts = partial.trim().split(/\s+/);
    const baseCommand = parts[0].toLowerCase();

    // If only typing the command, suggest command completions
    if (parts.length === 1) {
      const allCommands = commandDB.getAllCommands();
      
      // First, find exact prefix matches
      for (const cmd of allCommands) {
        if (cmd.command.toLowerCase().startsWith(baseCommand)) {
          suggestions.push({
            command: cmd.command,
            description: cmd.description,
            category: cmd.category,
            confidence: 0.9,
            reasoning: `Matches command: ${cmd.command}`,
            isDestructive: cmd.isDestructive,
            requiresSudo: cmd.requiresSudo
          });
        }
      }
      
      // Also add common variations for Docker and other commands
      if ("docker".startsWith(baseCommand) && baseCommand.length >= 2) {
        if (!suggestions.some(s => s.command === 'docker')) {
          const dockerCmd = commandDB.getCommand('docker');
          if (dockerCmd) {
            suggestions.push({
              command: 'docker',
              description: dockerCmd.description,
              category: dockerCmd.category,
              confidence: 0.95,
              reasoning: 'Docker container management',
              isDestructive: false,
              requiresSudo: false
            });
          }
        }
        
        // Add common docker subcommands
        const dockerCommands = [
          { cmd: 'docker ps', desc: 'List running containers' },
          { cmd: 'docker images', desc: 'List Docker images' },
          { cmd: 'docker run', desc: 'Run a new container' },
          { cmd: 'docker exec', desc: 'Execute command in container' },
          { cmd: 'docker logs', desc: 'View container logs' },
          { cmd: 'docker stop', desc: 'Stop running container' }
        ];
        
        for (const dc of dockerCommands) {
          if (dc.cmd.toLowerCase().startsWith(baseCommand)) {
            suggestions.push({
              command: dc.cmd,
              description: dc.desc,
              category: CommandCategory.Docker,
              confidence: 0.85,
              reasoning: 'Common Docker command',
              isDestructive: dc.cmd.includes('stop') || dc.cmd.includes('rm'),
              requiresSudo: false
            });
          }
        }
      }
      
      // Handle docker-compose
      if ("docker-compose".startsWith(baseCommand) && baseCommand.length >= 2) {
        suggestions.push({
          command: 'docker-compose',
          description: 'Manage multi-container Docker applications',
          category: CommandCategory.Docker,
          confidence: 0.9,
          reasoning: 'Docker Compose orchestration',
          isDestructive: false,
          requiresSudo: false
        });
        
        // Add common docker-compose subcommands
        const composeCommands = [
          { cmd: 'docker-compose up', desc: 'Start services' },
          { cmd: 'docker-compose down', desc: 'Stop and remove containers' },
          { cmd: 'docker-compose ps', desc: 'List containers' },
          { cmd: 'docker-compose logs', desc: 'View output from containers' },
          { cmd: 'docker-compose build', desc: 'Build or rebuild services' }
        ];
        
        for (const cc of composeCommands) {
          if (cc.cmd.toLowerCase().startsWith(baseCommand)) {
            suggestions.push({
              command: cc.cmd,
              description: cc.desc,
              category: CommandCategory.Docker,
              confidence: 0.8,
              reasoning: 'Common Docker Compose command',
              isDestructive: cc.cmd.includes('down'),
              requiresSudo: false
            });
          }
        }
      }
      
      // Handle git commands
      if ("git".startsWith(baseCommand) && baseCommand.length >= 1) {
        const gitCmd = commandDB.getCommand('git');
        if (gitCmd && !suggestions.some(s => s.command === 'git')) {
          suggestions.push({
            command: 'git',
            description: gitCmd.description,
            category: gitCmd.category,
            confidence: 0.95,
            reasoning: 'Version control with Git',
            isDestructive: false,
            requiresSudo: false
          });
        }
        
        // Add common git subcommands
        const gitCommands = [
          { cmd: 'git status', desc: 'Show working tree status' },
          { cmd: 'git add', desc: 'Add file contents to index' },
          { cmd: 'git commit', desc: 'Record changes to repository' },
          { cmd: 'git push', desc: 'Update remote refs' },
          { cmd: 'git pull', desc: 'Fetch and integrate changes' },
          { cmd: 'git clone', desc: 'Clone a repository' },
          { cmd: 'git checkout', desc: 'Switch branches' },
          { cmd: 'git branch', desc: 'List, create, or delete branches' }
        ];
        
        for (const gc of gitCommands) {
          if (gc.cmd.toLowerCase().startsWith(baseCommand)) {
            suggestions.push({
              command: gc.cmd,
              description: gc.desc,
              category: CommandCategory.Git,
              confidence: 0.85,
              reasoning: 'Common Git command',
              isDestructive: false,
              requiresSudo: false
            });
          }
        }
      }
      
    } else {
      // Suggest flags for the command
      const cmdInfo = commandDB.getCommand(parts[0]);
      if (cmdInfo) {
        const lastPart = parts[parts.length - 1];
        
        if (lastPart.startsWith('-')) {
          // Suggest matching flags
          for (const flag of cmdInfo.commonFlags) {
            if (flag.flag.startsWith(lastPart)) {
              const fullCommand = partial.slice(0, -lastPart.length) + flag.flag;
              suggestions.push({
                command: fullCommand,
                description: flag.description,
                category: cmdInfo.category,
                confidence: 0.8,
                reasoning: `Flag: ${flag.description}`,
                isDestructive: cmdInfo.isDestructive,
                requiresSudo: cmdInfo.requiresSudo
              });
            }
          }
        } else {
          // Suggest common flag additions
          for (const flag of cmdInfo.commonFlags.slice(0, 5)) {
            suggestions.push({
              command: `${partial} ${flag.flag}`,
              description: `${cmdInfo.description} - ${flag.description}`,
              category: cmdInfo.category,
              confidence: 0.7,
              reasoning: `Common flag: ${flag.description}`,
              isDestructive: cmdInfo.isDestructive,
              requiresSudo: cmdInfo.requiresSudo
            });
          }
        }
      }
    }

    // Add context-based completions
    if (context?.previousCommands && context.previousCommands.length > 0) {
      const contextSuggestions = await this.getSuggestions(context);
      for (const suggestion of contextSuggestions) {
        if (suggestion.command.toLowerCase().startsWith(partial.toLowerCase())) {
          suggestions.push(suggestion);
        }
      }
    }

    // Remove duplicates based on command and limit results
    const uniqueSuggestions = new Map<string, CommandSuggestion>();
    for (const suggestion of suggestions) {
      if (!uniqueSuggestions.has(suggestion.command) || 
          uniqueSuggestions.get(suggestion.command)!.confidence < suggestion.confidence) {
        uniqueSuggestions.set(suggestion.command, suggestion);
      }
    }
    
    // Sort by confidence and return top 10
    return Array.from(uniqueSuggestions.values())
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 10);
  }

  /**
   * Get workflows matching criteria
   */
  public getWorkflows(category?: CommandCategory, tags?: string[]): CommandWorkflow[] {
    let workflows = Array.from(this.commonWorkflows.values());

    if (category) {
      workflows = workflows.filter(w => w.category === category);
    }

    if (tags && tags.length > 0) {
      workflows = workflows.filter(w => 
        tags.some(tag => w.tags.includes(tag))
      );
    }

    return workflows;
  }

  /**
   * Helper method to determine category from command
   */
  private getCategoryFromCommand(command: string): CommandCategory {
    const baseCommand = command.split(/\s+/)[0].replace('sudo', '').trim();
    const cmdInfo = commandDB.getCommand(baseCommand);
    
    if (cmdInfo) {
      return cmdInfo.category;
    }

    // Fallback category detection
    if (command.includes('docker')) return CommandCategory.Docker;
    if (command.includes('git')) return CommandCategory.Git;
    if (command.includes('systemctl') || command.includes('service')) return CommandCategory.ServiceManagement;
    if (command.includes('apt') || command.includes('yum')) return CommandCategory.PackageManagement;
    
    return CommandCategory.FileOperations;
  }

  /**
   * Track command usage for learning (if storage is available)
   */
  public async trackCommandUsage(serverId: string, command: string, success: boolean, context?: {
    executionTime?: number;
    exitCode?: number;
    directory?: string;
    sessionId?: string;
    errorOutput?: string;
    previousCommand?: string;
  }): Promise<void> {
    if (!this.storage) return;

    try {
      const parts = command.trim().split(/\s+/);
      const baseCommand = parts[0];
      const flags = parts.filter(p => p.startsWith('-'));
      const args = parts.filter(p => !p.startsWith('-')).slice(1);
      
      // Track individual command usage
      await this.storage.trackCommandUsage({
        serverId,
        command,
        baseCommand,
        flags,
        arguments: args,
        directory: context?.directory || null,
        exitCode: context?.exitCode ?? null,
        executionTime: context?.executionTime ?? null,
        errorOutput: context?.errorOutput || null,
        sessionId: context?.sessionId || null,
      });

      // Update command patterns
      await this.updateCommandPattern(serverId, command, success);

      // Track command sequences for workflow detection
      if (context?.previousCommand) {
        await this.trackCommandSequence(serverId, [context.previousCommand, command], success);
      }

      // Update user preferences for successful commands
      if (success) {
        await this.updateUserPreferences(serverId, command, 'command_execution');
      }
    } catch (error) {
      console.error('Error tracking command usage:', error);
    }
  }

  /**
   * Track when a suggestion is accepted or rejected
   */
  public async trackSuggestionFeedback(serverId: string, suggestion: string, accepted: boolean, context?: {
    previousCommands: string[];
    currentDirectory?: string;
    errorContext?: string;
    actualCommand?: string;
    rating?: number;
  }): Promise<void> {
    if (!this.storage) return;

    try {
      // Track feedback for the suggestion
      await this.storage.trackSuggestionFeedback({
        serverId,
        suggestion,
        accepted,
        actualCommand: context?.actualCommand || null,
        context: {
          previousCommands: context?.previousCommands || [],
          currentDirectory: context?.currentDirectory || null,
          errorContext: context?.errorContext || null,
        },
        rating: context?.rating || null,
      });

      // Update user preferences based on feedback
      await this.storage.updateUserSuggestionPreferences(serverId, accepted ? 'accepted' : 'rejected');

      // If accepted, track it as a successful pattern
      if (accepted && context?.actualCommand) {
        await this.updateUserPreferences(serverId, context.actualCommand, 'suggestion_accepted');
      }
    } catch (error) {
      console.error('Error tracking suggestion feedback:', error);
    }
  }

  /**
   * Update command pattern frequencies
   */
  private async updateCommandPattern(serverId: string, pattern: string, success: boolean): Promise<void> {
    if (!this.storage) return;
    
    try {
      const existing = await this.storage.getCommandPattern(serverId, pattern);
      const category = this.getCategoryFromCommand(pattern);
      
      if (existing) {
        await this.storage.updateCommandPattern(existing.id, {
          frequency: existing.frequency + 1,
          lastUsed: new Date(),
          success,
        });
      } else {
        await this.storage.createCommandPattern({
          serverId,
          pattern,
          frequency: 1,
          category,
          lastUsed: new Date(),
          success,
        });
      }
    } catch (error) {
      console.error('Error updating command pattern:', error);
    }
  }

  /**
   * Track command sequences for workflow learning
   */
  private async trackCommandSequence(serverId: string, sequence: string[], success: boolean): Promise<void> {
    if (!this.storage) return;
    
    try {
      const existing = await this.storage.getCommandSequence(serverId, sequence);
      
      if (existing) {
        await this.storage.updateCommandSequence(existing.id, {
          frequency: existing.frequency + 1,
          lastUsed: new Date(),
        });
      } else {
        const category = this.getCategoryFromCommand(sequence[0]);
        await this.storage.createCommandSequence({
          serverId,
          sequence,
          frequency: 1,
          category,
          lastUsed: new Date(),
        });
      }

      // If this sequence is frequent, add it to known workflows
      if (existing && existing.frequency >= 3) {
        this.addLearnedWorkflow(serverId, sequence, existing.name || `Custom workflow ${sequence.length}`);
      }
    } catch (error) {
      console.error('Error tracking command sequence:', error);
    }
  }

  /**
   * Update user preferences based on command execution
   */
  private async updateUserPreferences(serverId: string, command: string, action: 'command_execution' | 'suggestion_accepted' | 'nl_translation'): Promise<void> {
    if (!this.storage) return;
    
    try {
      const preferences = await this.storage.getUserPreferences(serverId);
      
      if (!preferences) {
        // Create new preferences
        await this.storage.createUserPreferences({
          serverId,
          preferredCommands: [{
            task: action,
            command,
            frequency: 1,
            successRate: 1,
            lastUsed: new Date(),
          }],
          nlTranslations: [],
          commandShortcuts: [],
          suggestionFeedback: {
            acceptedCount: action === 'suggestion_accepted' ? 1 : 0,
            rejectedCount: 0,
            ignoredCount: 0,
          },
        });
      } else {
        // Update existing preferences
        // Initialize preferredCommands if it's undefined
        if (!preferences.preferredCommands) {
          preferences.preferredCommands = [];
        }
        
        const cmdIndex = preferences.preferredCommands.findIndex(pc => pc.command === command);
        
        if (cmdIndex >= 0) {
          preferences.preferredCommands[cmdIndex].frequency++;
          preferences.preferredCommands[cmdIndex].lastUsed = new Date();
        } else {
          preferences.preferredCommands.push({
            task: action,
            command,
            frequency: 1,
            successRate: 1,
            lastUsed: new Date(),
          });
        }

        if (action === 'suggestion_accepted') {
          // Initialize suggestionFeedback if it's undefined
          if (!preferences.suggestionFeedback) {
            preferences.suggestionFeedback = {
              acceptedCount: 0,
              rejectedCount: 0,
              ignoredCount: 0,
            };
          }
          preferences.suggestionFeedback.acceptedCount++;
        }

        await this.storage.updateUserPreferences(preferences.id, preferences);
      }
    } catch (error) {
      console.error('Error updating user preferences:', error);
    }
  }

  /**
   * Add a learned workflow from repeated sequences
   */
  private addLearnedWorkflow(serverId: string, sequence: string[], name: string): void {
    const workflowKey = `${serverId}_${sequence.join('_')}`;
    
    if (!this.commonWorkflows.has(workflowKey)) {
      const workflow: CommandWorkflow = {
        name: name.toLowerCase().replace(/\s+/g, '_'),
        description: `Learned workflow: ${name}`,
        category: this.getCategoryFromCommand(sequence[0]),
        tags: ['learned', 'custom', serverId],
        steps: sequence.map((cmd, idx) => ({
          command: cmd,
          description: `Step ${idx + 1}: ${cmd.split(' ')[0]}`,
        })),
      };
      
      this.commonWorkflows.set(workflowKey, workflow);
    }
  }

  /**
   * Learn from existing command history in the database
   */
  public async learnFromHistoricalData(serverId: string): Promise<void> {
    if (!this.storage) return;
    
    try {
      // Get historical command data from the existing command_history collection
      const historicalCommands = await this.storage.getCommandHistory(serverId, 500);
      
      // Analyze historical commands for patterns
      const commandFrequency = new Map<string, number>();
      const commandSuccess = new Map<string, { success: number; total: number }>();
      const commandPairs = new Map<string, Map<string, number>>();
      
      for (let i = 0; i < historicalCommands.length; i++) {
        const cmd = historicalCommands[i];
        const baseCommand = cmd.command.split(' ')[0];
        
        // Track frequency
        commandFrequency.set(baseCommand, (commandFrequency.get(baseCommand) || 0) + 1);
        
        // Track success rate
        const stats = commandSuccess.get(baseCommand) || { success: 0, total: 0 };
        stats.total++;
        if (cmd.success) stats.success++;
        commandSuccess.set(baseCommand, stats);
        
        // Track command sequences (pairs)
        if (i > 0) {
          const prevCmd = historicalCommands[i - 1].command.split(' ')[0];
          if (!commandPairs.has(prevCmd)) {
            commandPairs.set(prevCmd, new Map());
          }
          const pairMap = commandPairs.get(prevCmd)!;
          pairMap.set(baseCommand, (pairMap.get(baseCommand) || 0) + 1);
        }
      }
      
      // Store patterns in the database
      for (const [command, frequency] of commandFrequency.entries()) {
        const stats = commandSuccess.get(command);
        if (stats && stats.total > 3) {
          const successRate = stats.success / stats.total;
          
          // Store as a command pattern
          await getCommandPatternsCollection().updateOne(
            { serverId, command },
            {
              $set: {
                serverId,
                command,
                frequency,
                successRate,
                lastUsed: new Date(),
                totalExecutions: frequency
              }
            },
            { upsert: true }
          );
        }
      }
      
      // Store command sequences
      for (const [firstCmd, pairs] of commandPairs.entries()) {
        for (const [secondCmd, count] of pairs.entries()) {
          if (count > 2) { // Only store sequences that occurred more than twice
            const sequence = [firstCmd, secondCmd];
            const stats = commandSuccess.get(secondCmd);
            const successRate = stats ? stats.success / stats.total : 0.5;
            
            await getCommandSequencesCollection().updateOne(
              { serverId, sequence },
              {
                $set: {
                  serverId,
                  sequence,
                  frequency: count,
                  successRate,
                  lastExecuted: new Date()
                }
              },
              { upsert: true }
            );
          }
        }
      }
      
      console.log(`Learned from ${historicalCommands.length} historical commands for server ${serverId}`);
    } catch (error) {
      console.error("Failed to learn from historical data:", error);
    }
  }

  /**
   * Get personalized suggestions based on user history
   */
  public async getPersonalizedSuggestions(serverId: string, context: CommandContext): Promise<CommandSuggestion[]> {
    const suggestions: CommandSuggestion[] = [];
    
    if (!this.storage) {
      return this.getSuggestions(context);
    }

    try {
      // Get user preferences
      const preferences = await this.storage.getUserPreferences(serverId);
      const recentPatterns = await this.storage.getRecentCommandPatterns(serverId, 10);
      
      // Weight suggestions by user's historical usage
      if (preferences && preferences.preferredCommands.length > 0) {
        // Sort by frequency and recency
        const sortedCommands = preferences.preferredCommands
          .sort((a, b) => {
            const scoreA = a.frequency * (a.lastUsed ? 1 / (Date.now() - a.lastUsed.getTime()) : 0);
            const scoreB = b.frequency * (b.lastUsed ? 1 / (Date.now() - b.lastUsed.getTime()) : 0);
            return scoreB - scoreA;
          })
          .slice(0, 5);

        for (const pc of sortedCommands) {
          const cmdInfo = commandDB.getCommand(pc.command.split(' ')[0]);
          suggestions.push({
            command: pc.command,
            description: `Frequently used: ${pc.command} (${pc.frequency} times)`,
            category: cmdInfo?.category || CommandCategory.System,
            confidence: Math.min(0.9, 0.5 + (pc.frequency * 0.05)),
            reasoning: `Used ${pc.frequency} times with ${Math.round(pc.successRate * 100)}% success rate`,
          });
        }
      }

      // Add suggestions from recent patterns
      if (recentPatterns.length > 0 && context.previousCommands.length > 0) {
        const lastCommand = context.previousCommands[context.previousCommands.length - 1];
        
        for (const pattern of recentPatterns) {
          if (pattern.pattern.includes(lastCommand.split(' ')[0])) {
            suggestions.push({
              command: pattern.pattern,
              description: `Recent pattern: ${pattern.pattern}`,
              category: pattern.category as CommandCategory,
              confidence: Math.min(0.85, 0.6 + (pattern.frequency * 0.03)),
              reasoning: `Matched recent usage pattern (${pattern.frequency} times)`,
            });
          }
        }
      }

      // Check for learned workflows
      const learnedWorkflows = Array.from(this.commonWorkflows.entries())
        .filter(([key, _]) => key.startsWith(serverId))
        .map(([_, workflow]) => workflow);

      for (const workflow of learnedWorkflows) {
        if (context.previousCommands.length > 0) {
          const lastCmd = context.previousCommands[context.previousCommands.length - 1];
          const stepIndex = workflow.steps.findIndex(s => s.command.includes(lastCmd.split(' ')[0]));
          
          if (stepIndex >= 0 && stepIndex < workflow.steps.length - 1) {
            suggestions.push({
              command: workflow.steps[stepIndex + 1].command,
              description: workflow.steps[stepIndex + 1].description,
              category: workflow.category,
              confidence: 0.8,
              reasoning: `Next step in learned workflow: ${workflow.name}`,
            });
          }
        }
      }

      // Add base suggestions with lower confidence
      const baseSuggestions = await this.getSuggestions(context);
      for (const suggestion of baseSuggestions) {
        if (!suggestions.some(s => s.command === suggestion.command)) {
          suggestion.confidence *= 0.7; // Lower confidence for non-personalized suggestions
          suggestions.push(suggestion);
        }
      }

      // Sort by confidence and return top suggestions
      return suggestions
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 10);
    } catch (error) {
      console.error('Error getting personalized suggestions:', error);
      return this.getSuggestions(context);
    }
  }
}

// Export singleton instance
export const intelligenceEngine = new CommandIntelligenceEngine();