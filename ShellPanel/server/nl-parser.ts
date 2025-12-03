/**
 * Natural Language Parser - Convert natural language to bash commands
 */

import { commandDB, CommandCategory } from './command-db';

export interface ParseResult {
  command: string;
  confidence: number;
  explanation: string;
  alternatives?: string[];
  category?: CommandCategory;
}

export interface IntentPattern {
  patterns: RegExp[];
  command: (matches: RegExpMatchArray) => string;
  explanation: string;
  category: CommandCategory;
}

export class NaturalLanguageParser {
  private intentPatterns: IntentPattern[];
  private synonymMap: Map<string, string[]>;
  private commonPhrases: Map<string, string>;

  constructor() {
    this.intentPatterns = [];
    this.synonymMap = new Map();
    this.commonPhrases = new Map();
    this.initializePatterns();
    this.initializeSynonyms();
    this.initializeCommonPhrases();
  }

  private initializePatterns(): void {
    // File Operations Patterns
    this.addPattern({
      patterns: [
        /(?:show|list|display|view)\s+(?:all\s+)?files?\s+(?:in|from)?\s*(.*)$/i,
        /(?:what|which)\s+files?\s+(?:are\s+)?(?:in|from)\s+(.*)$/i,
        /ls\s+(.*)$/i
      ],
      command: (matches) => {
        const path = matches[1]?.trim() || '.';
        return `ls -la ${path}`;
      },
      explanation: "List all files with details",
      category: CommandCategory.FileOperations
    });

    this.addPattern({
      patterns: [
        /(?:create|make)\s+(?:a\s+)?(?:new\s+)?(?:folder|directory|dir)\s+(?:called|named)?\s*(.+)$/i,
        /mkdir\s+(.+)$/i
      ],
      command: (matches) => `mkdir -p ${matches[1].trim()}`,
      explanation: "Create directory (including parent directories if needed)",
      category: CommandCategory.FileOperations
    });

    this.addPattern({
      patterns: [
        /(?:delete|remove|rm)\s+(?:the\s+)?file\s+(.+)$/i,
        /(?:delete|remove|rm)\s+(.+)\s+file$/i
      ],
      command: (matches) => `rm ${matches[1].trim()}`,
      explanation: "Remove file",
      category: CommandCategory.FileOperations
    });

    this.addPattern({
      patterns: [
        /(?:delete|remove|rm)\s+(?:the\s+)?(?:folder|directory|dir)\s+(.+)$/i,
        /(?:delete|remove|rm)\s+(.+)\s+(?:folder|directory)$/i
      ],
      command: (matches) => `rm -rf ${matches[1].trim()}`,
      explanation: "Remove directory and all its contents",
      category: CommandCategory.FileOperations
    });

    this.addPattern({
      patterns: [
        /(?:copy|cp)\s+(.+)\s+to\s+(.+)$/i,
        /(?:duplicate)\s+(.+)\s+(?:to|as)\s+(.+)$/i
      ],
      command: (matches) => `cp -r ${matches[1].trim()} ${matches[2].trim()}`,
      explanation: "Copy file or directory",
      category: CommandCategory.FileOperations
    });

    this.addPattern({
      patterns: [
        /(?:move|mv|rename)\s+(.+)\s+to\s+(.+)$/i,
        /(?:rename)\s+(.+)\s+(?:to|as)\s+(.+)$/i
      ],
      command: (matches) => `mv ${matches[1].trim()} ${matches[2].trim()}`,
      explanation: "Move or rename file/directory",
      category: CommandCategory.FileOperations
    });

    this.addPattern({
      patterns: [
        /(?:find|search|locate)\s+(?:all\s+)?files?\s+(?:named|called|with\s+name)\s+(.+)$/i,
        /(?:where|which)\s+(?:is|are)\s+(?:the\s+)?(.+)\s+files?$/i
      ],
      command: (matches) => `find . -name "*${matches[1].trim()}*"`,
      explanation: "Find files by name pattern",
      category: CommandCategory.Search
    });

    this.addPattern({
      patterns: [
        /(?:find|search)\s+(?:for\s+)?(?:text|string|pattern)\s+['"]?(.+?)['"]?\s+in\s+(.+)$/i,
        /grep\s+['"]?(.+?)['"]?\s+(?:in\s+)?(.+)$/i
      ],
      command: (matches) => `grep -r "${matches[1].trim()}" ${matches[2].trim()}`,
      explanation: "Search for text pattern in files",
      category: CommandCategory.TextProcessing
    });

    // Disk and System Info Patterns
    this.addPattern({
      patterns: [
        /(?:show|display|check)\s+disk\s+(?:usage|space|free\s+space)$/i,
        /(?:how\s+much)\s+(?:disk\s+)?(?:space|storage)\s+(?:is\s+)?(?:available|free|left)$/i,
        /df$/i
      ],
      command: () => "df -h",
      explanation: "Show disk space usage in human-readable format",
      category: CommandCategory.DiskManagement
    });

    this.addPattern({
      patterns: [
        /(?:show|find|list)\s+(?:the\s+)?(?:largest|biggest)\s+files?\s*(?:in\s+(.+))?$/i,
        /(?:what|which)\s+files?\s+(?:are\s+)?(?:taking|using)\s+(?:the\s+)?most\s+(?:space|storage)$/i
      ],
      command: (matches) => {
        const path = matches[1]?.trim() || '.';
        return `du -ah ${path} | sort -rh | head -20`;
      },
      explanation: "Find the 20 largest files and directories",
      category: CommandCategory.DiskManagement
    });

    this.addPattern({
      patterns: [
        /(?:show|check|display)\s+(?:folder|directory)\s+size\s+(?:of\s+)?(.+)$/i,
        /(?:how\s+big|what\s+size)\s+is\s+(?:the\s+)?(?:folder|directory)\s+(.+)$/i
      ],
      command: (matches) => `du -sh ${matches[1].trim()}`,
      explanation: "Show total size of directory",
      category: CommandCategory.DiskManagement
    });

    // Process Management Patterns
    this.addPattern({
      patterns: [
        /(?:show|list|display)\s+(?:all\s+)?(?:running\s+)?process(?:es)?$/i,
        /(?:what|which)\s+(?:processes|programs)\s+are\s+running$/i,
        /ps$/i
      ],
      command: () => "ps aux",
      explanation: "Show all running processes with details",
      category: CommandCategory.ProcessManagement
    });

    this.addPattern({
      patterns: [
        /(?:kill|stop|terminate)\s+(?:process|pid)\s+(\d+)$/i,
        /(?:stop|end)\s+(?:the\s+)?process\s+(\d+)$/i
      ],
      command: (matches) => `kill ${matches[1]}`,
      explanation: "Terminate process by PID",
      category: CommandCategory.ProcessManagement
    });

    this.addPattern({
      patterns: [
        /(?:force\s+)?kill\s+(?:process|pid)\s+(\d+)$/i,
        /(?:forcefully|force)\s+(?:stop|terminate|kill)\s+(\d+)$/i
      ],
      command: (matches) => `kill -9 ${matches[1]}`,
      explanation: "Force kill process by PID",
      category: CommandCategory.ProcessManagement
    });

    this.addPattern({
      patterns: [
        /(?:find|show|list)\s+(?:all\s+)?(?:process(?:es)?|pid)\s+(?:for|of|named|called)\s+(.+)$/i,
        /(?:what|which)\s+(?:is\s+the\s+)?pid\s+(?:for|of)\s+(.+)$/i
      ],
      command: (matches) => `ps aux | grep ${matches[1].trim()}`,
      explanation: "Find processes by name",
      category: CommandCategory.ProcessManagement
    });

    this.addPattern({
      patterns: [
        /(?:show|display)\s+(?:system\s+)?(?:resource\s+)?(?:usage|monitor|stats?)$/i,
        /(?:monitor|watch)\s+(?:system|cpu|memory)\s+(?:usage)?$/i,
        /top$/i
      ],
      command: () => "top",
      explanation: "Monitor system resource usage",
      category: CommandCategory.Monitoring
    });

    // Network Patterns
    this.addPattern({
      patterns: [
        /(?:show|list|display)\s+(?:all\s+)?(?:network\s+)?(?:connections?|ports?)$/i,
        /(?:what|which)\s+ports?\s+(?:are\s+)?(?:open|listening)$/i,
        /netstat$/i
      ],
      command: () => "netstat -tlnp",
      explanation: "Show all listening TCP ports",
      category: CommandCategory.NetworkOperations
    });

    this.addPattern({
      patterns: [
        /(?:check|test)\s+(?:if\s+)?port\s+(\d+)\s+(?:is\s+)?(?:open|listening)$/i,
        /(?:is\s+)?port\s+(\d+)\s+(?:open|listening)$/i
      ],
      command: (matches) => `netstat -an | grep :${matches[1]}`,
      explanation: "Check if specific port is open",
      category: CommandCategory.NetworkOperations
    });

    this.addPattern({
      patterns: [
        /(?:download|get|fetch)\s+(?:file\s+)?(?:from\s+)?(.+)$/i,
        /curl\s+(.+)$/i,
        /wget\s+(.+)$/i
      ],
      command: (matches) => `curl -O ${matches[1].trim()}`,
      explanation: "Download file from URL",
      category: CommandCategory.NetworkOperations
    });

    this.addPattern({
      patterns: [
        /(?:ping|check\s+connection\s+to)\s+(.+)$/i,
        /(?:test|check)\s+(?:if\s+)?(.+)\s+(?:is\s+)?(?:up|reachable|online)$/i
      ],
      command: (matches) => `ping -c 4 ${matches[1].trim()}`,
      explanation: "Test network connectivity",
      category: CommandCategory.NetworkOperations
    });

    // Service Management Patterns
    this.addPattern({
      patterns: [
        /(?:start|run)\s+(?:the\s+)?(?:service\s+)?(.+)\s+service$/i,
        /(?:start|run)\s+(.+)$/i,
        /systemctl\s+start\s+(.+)$/i
      ],
      command: (matches) => `systemctl start ${matches[1].trim()}`,
      explanation: "Start system service",
      category: CommandCategory.ServiceManagement
    });

    this.addPattern({
      patterns: [
        /(?:stop|halt)\s+(?:the\s+)?(?:service\s+)?(.+)\s+service$/i,
        /systemctl\s+stop\s+(.+)$/i
      ],
      command: (matches) => `systemctl stop ${matches[1].trim()}`,
      explanation: "Stop system service",
      category: CommandCategory.ServiceManagement
    });

    this.addPattern({
      patterns: [
        /(?:restart|reload)\s+(?:the\s+)?(?:service\s+)?(.+)\s+service$/i,
        /systemctl\s+restart\s+(.+)$/i
      ],
      command: (matches) => `systemctl restart ${matches[1].trim()}`,
      explanation: "Restart system service",
      category: CommandCategory.ServiceManagement
    });

    this.addPattern({
      patterns: [
        /(?:check|show|display)\s+(?:status\s+of\s+)?(?:service\s+)?(.+)\s+service$/i,
        /(?:is\s+)?(.+)\s+(?:service\s+)?(?:running|active)$/i,
        /systemctl\s+status\s+(.+)$/i
      ],
      command: (matches) => `systemctl status ${matches[1].trim()}`,
      explanation: "Check service status",
      category: CommandCategory.ServiceManagement
    });

    // Docker Patterns
    this.addPattern({
      patterns: [
        /(?:show|list|display)\s+(?:all\s+)?(?:docker\s+)?containers?$/i,
        /docker\s+ps$/i
      ],
      command: () => "docker ps -a",
      explanation: "List all Docker containers",
      category: CommandCategory.Docker
    });

    this.addPattern({
      patterns: [
        /(?:show|list|display)\s+(?:all\s+)?(?:docker\s+)?images?$/i,
        /docker\s+images$/i
      ],
      command: () => "docker images",
      explanation: "List Docker images",
      category: CommandCategory.Docker
    });

    this.addPattern({
      patterns: [
        /(?:stop|halt)\s+(?:docker\s+)?container\s+(.+)$/i,
        /docker\s+stop\s+(.+)$/i
      ],
      command: (matches) => `docker stop ${matches[1].trim()}`,
      explanation: "Stop Docker container",
      category: CommandCategory.Docker
    });

    this.addPattern({
      patterns: [
        /(?:start|run)\s+(?:docker\s+)?container\s+(.+)$/i,
        /docker\s+start\s+(.+)$/i
      ],
      command: (matches) => `docker start ${matches[1].trim()}`,
      explanation: "Start Docker container",
      category: CommandCategory.Docker
    });

    this.addPattern({
      patterns: [
        /(?:show|view|display)\s+(?:docker\s+)?(?:container\s+)?logs?\s+(?:for\s+)?(.+)$/i,
        /docker\s+logs\s+(.+)$/i
      ],
      command: (matches) => `docker logs ${matches[1].trim()}`,
      explanation: "View Docker container logs",
      category: CommandCategory.Docker
    });

    // Archive Patterns
    this.addPattern({
      patterns: [
        /(?:extract|unzip|decompress)\s+(.+)$/i,
        /(?:unpack|open)\s+(?:archive\s+)?(.+)$/i
      ],
      command: (matches) => {
        const file = matches[1].trim();
        if (file.endsWith('.zip')) return `unzip ${file}`;
        if (file.endsWith('.tar.gz') || file.endsWith('.tgz')) return `tar -xzf ${file}`;
        if (file.endsWith('.tar')) return `tar -xf ${file}`;
        return `tar -xf ${file}`;
      },
      explanation: "Extract archive file",
      category: CommandCategory.Archives
    });

    this.addPattern({
      patterns: [
        /(?:compress|zip|archive)\s+(.+?)(?:\s+(?:to|as|into)\s+(.+))?$/i,
        /(?:create|make)\s+(?:an?\s+)?archive\s+(?:of\s+)?(.+)$/i
      ],
      command: (matches) => {
        const source = matches[1].trim();
        const dest = matches[2]?.trim() || `${source}.tar.gz`;
        return `tar -czf ${dest} ${source}`;
      },
      explanation: "Create compressed archive",
      category: CommandCategory.Archives
    });

    // User and Permission Patterns
    this.addPattern({
      patterns: [
        /(?:show|display)\s+(?:current\s+)?user$/i,
        /(?:who|what)\s+(?:am\s+i|user\s+am\s+i)$/i,
        /whoami$/i
      ],
      command: () => "whoami",
      explanation: "Show current user",
      category: CommandCategory.UserManagement
    });

    this.addPattern({
      patterns: [
        /(?:change|set)\s+(?:file\s+)?permissions?\s+(?:of\s+)?(.+)\s+to\s+(\d{3})$/i,
        /chmod\s+(\d{3})\s+(.+)$/i
      ],
      command: (matches) => `chmod ${matches[2]} ${matches[1].trim()}`,
      explanation: "Change file permissions",
      category: CommandCategory.Permissions
    });

    this.addPattern({
      patterns: [
        /(?:make)\s+(.+)\s+executable$/i,
        /(?:add|give)\s+(?:execute|exec)\s+(?:permission|perms?)\s+(?:to\s+)?(.+)$/i
      ],
      command: (matches) => `chmod +x ${matches[1].trim()}`,
      explanation: "Make file executable",
      category: CommandCategory.Permissions
    });

    // Log and Text Processing Patterns
    this.addPattern({
      patterns: [
        /(?:show|view|display)\s+(?:the\s+)?(?:last|recent)\s+(?:(\d+)\s+)?lines?\s+(?:of\s+)?(.+)$/i,
        /tail\s+(.+)$/i
      ],
      command: (matches) => {
        const lines = matches[1] || '10';
        const file = matches[2]?.trim() || matches[1]?.trim();
        return `tail -n ${lines} ${file}`;
      },
      explanation: "Show last lines of file",
      category: CommandCategory.TextProcessing
    });

    this.addPattern({
      patterns: [
        /(?:show|view|display)\s+(?:the\s+)?(?:first|top)\s+(?:(\d+)\s+)?lines?\s+(?:of\s+)?(.+)$/i,
        /head\s+(.+)$/i
      ],
      command: (matches) => {
        const lines = matches[1] || '10';
        const file = matches[2]?.trim() || matches[1]?.trim();
        return `head -n ${lines} ${file}`;
      },
      explanation: "Show first lines of file",
      category: CommandCategory.TextProcessing
    });

    this.addPattern({
      patterns: [
        /(?:follow|watch|monitor)\s+(?:log\s+)?(?:file\s+)?(.+)$/i,
        /tail\s+-f\s+(.+)$/i
      ],
      command: (matches) => `tail -f ${matches[1].trim()}`,
      explanation: "Follow file updates in real-time",
      category: CommandCategory.TextProcessing
    });

    this.addPattern({
      patterns: [
        /(?:count)\s+(?:lines|words|chars?)\s+(?:in\s+)?(.+)$/i,
        /wc\s+(.+)$/i
      ],
      command: (matches) => `wc -lwc ${matches[1].trim()}`,
      explanation: "Count lines, words, and characters",
      category: CommandCategory.TextProcessing
    });

    // Environment Patterns
    this.addPattern({
      patterns: [
        /(?:show|display|list)\s+(?:all\s+)?(?:environment\s+)?(?:variables?|vars?)$/i,
        /(?:what|which)\s+(?:are\s+the\s+)?(?:env|environment)\s+(?:variables?|vars?)$/i,
        /env$/i
      ],
      command: () => "env",
      explanation: "Show environment variables",
      category: CommandCategory.Environment
    });

    this.addPattern({
      patterns: [
        /(?:show|display|get)\s+(?:the\s+)?(?:value\s+of\s+)?(?:env|environment)\s+(?:variable|var)\s+(.+)$/i,
        /echo\s+\$(.+)$/i
      ],
      command: (matches) => `echo $${matches[1].trim()}`,
      explanation: "Show environment variable value",
      category: CommandCategory.Environment
    });
  }

  private initializeSynonyms(): void {
    this.synonymMap.set('folder', ['directory', 'dir']);
    this.synonymMap.set('file', ['document', 'item']);
    this.synonymMap.set('delete', ['remove', 'rm', 'erase', 'clear']);
    this.synonymMap.set('create', ['make', 'new', 'add']);
    this.synonymMap.set('show', ['display', 'list', 'view', 'get']);
    this.synonymMap.set('find', ['search', 'locate', 'look for']);
    this.synonymMap.set('process', ['program', 'application', 'app']);
    this.synonymMap.set('kill', ['stop', 'terminate', 'end', 'close']);
    this.synonymMap.set('start', ['run', 'launch', 'begin', 'execute']);
    this.synonymMap.set('network', ['connection', 'internet', 'net']);
    this.synonymMap.set('disk', ['storage', 'drive', 'hdd', 'ssd']);
  }

  private initializeCommonPhrases(): void {
    // Direct common phrase mappings
    this.commonPhrases.set('clear screen', 'clear');
    this.commonPhrases.set('clear terminal', 'clear');
    this.commonPhrases.set('go home', 'cd ~');
    this.commonPhrases.set('go back', 'cd ..');
    this.commonPhrases.set('previous directory', 'cd -');
    this.commonPhrases.set('current directory', 'pwd');
    this.commonPhrases.set('where am i', 'pwd');
    this.commonPhrases.set('list services', 'systemctl list-units --type=service');
    this.commonPhrases.set('system info', 'uname -a');
    this.commonPhrases.set('memory usage', 'free -h');
    this.commonPhrases.set('cpu info', 'lscpu');
    this.commonPhrases.set('network interfaces', 'ip a');
    this.commonPhrases.set('routing table', 'ip route');
    this.commonPhrases.set('dns servers', 'cat /etc/resolv.conf');
    this.commonPhrases.set('system uptime', 'uptime');
    this.commonPhrases.set('kernel version', 'uname -r');
    this.commonPhrases.set('distribution info', 'lsb_release -a');
    this.commonPhrases.set('disk partitions', 'lsblk');
    this.commonPhrases.set('mounted filesystems', 'mount');
    this.commonPhrases.set('running containers', 'docker ps');
    this.commonPhrases.set('all containers', 'docker ps -a');
    this.commonPhrases.set('docker images', 'docker images');
    this.commonPhrases.set('system logs', 'journalctl -xe');
    this.commonPhrases.set('kernel logs', 'dmesg');
    this.commonPhrases.set('login history', 'last');
    this.commonPhrases.set('failed logins', 'lastb');
    this.commonPhrases.set('open files', 'lsof');
    this.commonPhrases.set('list users', 'cat /etc/passwd');
    this.commonPhrases.set('list groups', 'cat /etc/group');
    this.commonPhrases.set('cron jobs', 'crontab -l');
    this.commonPhrases.set('scheduled tasks', 'crontab -l');
    this.commonPhrases.set('firewall rules', 'iptables -L');
    this.commonPhrases.set('firewall status', 'ufw status');
    this.commonPhrases.set('package list', 'apt list --installed');
    this.commonPhrases.set('update packages', 'apt update');
    this.commonPhrases.set('upgrade packages', 'apt upgrade');
    this.commonPhrases.set('search packages', 'apt search');
    this.commonPhrases.set('install package', 'apt install');
    this.commonPhrases.set('remove package', 'apt remove');
  }

  private addPattern(pattern: IntentPattern): void {
    this.intentPatterns.push(pattern);
  }

  public parse(input: string): ParseResult[] {
    const results: ParseResult[] = [];
    const normalizedInput = input.toLowerCase().trim();

    // Check direct phrase mapping first
    if (this.commonPhrases.has(normalizedInput)) {
      const command = this.commonPhrases.get(normalizedInput)!;
      const explanation = commandDB.explainCommand(command).explanation;
      results.push({
        command,
        confidence: 1.0,
        explanation,
        category: this.getCategoryForCommand(command)
      });
      return results;
    }

    // Try pattern matching
    for (const pattern of this.intentPatterns) {
      for (const regex of pattern.patterns) {
        const matches = normalizedInput.match(regex);
        if (matches) {
          const command = pattern.command(matches);
          results.push({
            command,
            confidence: this.calculateConfidence(normalizedInput, regex),
            explanation: pattern.explanation,
            category: pattern.category
          });
        }
      }
    }

    // Sort by confidence
    results.sort((a, b) => b.confidence - a.confidence);

    // Add alternatives if we have multiple good matches
    if (results.length > 1) {
      const topResult = results[0];
      const alternatives = results.slice(1, 4)
        .filter(r => r.confidence > 0.5)
        .map(r => r.command);
      
      if (alternatives.length > 0) {
        topResult.alternatives = alternatives;
      }
    }

    // If no results, try to suggest based on keywords
    if (results.length === 0) {
      const suggestions = this.suggestBasedOnKeywords(normalizedInput);
      if (suggestions.length > 0) {
        results.push(...suggestions);
      }
    }

    return results;
  }

  private calculateConfidence(input: string, pattern: RegExp): number {
    // Base confidence starts at 0.7 for any match
    let confidence = 0.7;

    // Increase confidence if pattern is more specific (longer)
    if (pattern.source.length > 50) {
      confidence += 0.1;
    }

    // Increase confidence if input is more specific (longer)
    if (input.length > 20) {
      confidence += 0.1;
    }

    // Check for exact command keywords
    const commandKeywords = ['ls', 'cd', 'rm', 'cp', 'mv', 'grep', 'find', 'ps', 'kill', 'docker', 'systemctl'];
    for (const keyword of commandKeywords) {
      if (input.includes(keyword)) {
        confidence += 0.1;
        break;
      }
    }

    return Math.min(confidence, 1.0);
  }

  private suggestBasedOnKeywords(input: string): ParseResult[] {
    const suggestions: ParseResult[] = [];
    const words = input.split(/\s+/);

    // Check for command keywords
    const commandKeywords: { [key: string]: { command: string, explanation: string, category: CommandCategory } } = {
      'file': { command: 'ls -la', explanation: 'List files', category: CommandCategory.FileOperations },
      'files': { command: 'ls -la', explanation: 'List files', category: CommandCategory.FileOperations },
      'process': { command: 'ps aux', explanation: 'Show processes', category: CommandCategory.ProcessManagement },
      'processes': { command: 'ps aux', explanation: 'Show processes', category: CommandCategory.ProcessManagement },
      'disk': { command: 'df -h', explanation: 'Show disk usage', category: CommandCategory.DiskManagement },
      'space': { command: 'df -h', explanation: 'Show disk space', category: CommandCategory.DiskManagement },
      'network': { command: 'netstat -tlnp', explanation: 'Show network connections', category: CommandCategory.NetworkOperations },
      'port': { command: 'netstat -tlnp', explanation: 'Show open ports', category: CommandCategory.NetworkOperations },
      'ports': { command: 'netstat -tlnp', explanation: 'Show open ports', category: CommandCategory.NetworkOperations },
      'docker': { command: 'docker ps -a', explanation: 'Show Docker containers', category: CommandCategory.Docker },
      'container': { command: 'docker ps -a', explanation: 'Show Docker containers', category: CommandCategory.Docker },
      'service': { command: 'systemctl status', explanation: 'Show service status', category: CommandCategory.ServiceManagement },
      'log': { command: 'tail -f /var/log/syslog', explanation: 'Follow system log', category: CommandCategory.TextProcessing },
      'logs': { command: 'journalctl -xe', explanation: 'Show system logs', category: CommandCategory.TextProcessing },
    };

    for (const word of words) {
      if (commandKeywords[word]) {
        const { command, explanation, category } = commandKeywords[word];
        suggestions.push({
          command,
          confidence: 0.5,
          explanation: `${explanation} (keyword match)`,
          category
        });
      }
    }

    // Remove duplicates
    const unique = new Map<string, ParseResult>();
    for (const suggestion of suggestions) {
      if (!unique.has(suggestion.command)) {
        unique.set(suggestion.command, suggestion);
      }
    }

    return Array.from(unique.values());
  }

  private getCategoryForCommand(command: string): CommandCategory {
    const baseCommand = command.split(/\s+/)[0];
    const cmdInfo = commandDB.getCommand(baseCommand);
    return cmdInfo?.category || CommandCategory.FileOperations;
  }

  public getConfidenceExplanation(confidence: number): string {
    if (confidence >= 0.9) return "Very high confidence";
    if (confidence >= 0.7) return "High confidence";
    if (confidence >= 0.5) return "Moderate confidence";
    if (confidence >= 0.3) return "Low confidence";
    return "Very low confidence";
  }
}