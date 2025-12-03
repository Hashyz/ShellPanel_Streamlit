/**
 * Command Database - Comprehensive Linux/bash command knowledge base
 */

export interface CommandInfo {
  command: string;
  category: CommandCategory;
  description: string;
  syntax: string;
  commonFlags: Flag[];
  examples: Example[];
  relatedCommands: string[];
  errorPatterns?: ErrorPattern[];
  bestPractices?: string[];
  warnings?: string[];
  requiresSudo?: boolean;
  isDestructive?: boolean;
}

export interface Flag {
  flag: string;
  description: string;
  example?: string;
}

export interface Example {
  command: string;
  description: string;
  output?: string;
}

export interface ErrorPattern {
  pattern: RegExp;
  explanation: string;
  solution: string;
}

export enum CommandCategory {
  FileOperations = "file_operations",
  ProcessManagement = "process_management",
  NetworkOperations = "network_operations",
  SystemInfo = "system_info",
  PackageManagement = "package_management",
  UserManagement = "user_management",
  Permissions = "permissions",
  TextProcessing = "text_processing",
  Archives = "archives",
  Docker = "docker",
  Git = "git",
  Monitoring = "monitoring",
  DiskManagement = "disk_management",
  ServiceManagement = "service_management",
  Search = "search",
  Environment = "environment",
}

export class CommandDatabase {
  private commands: Map<string, CommandInfo>;
  private commandsByCategory: Map<CommandCategory, CommandInfo[]>;
  private errorDatabase: Map<string, ErrorPattern[]>;

  constructor() {
    this.commands = new Map();
    this.commandsByCategory = new Map();
    this.errorDatabase = new Map();
    this.initializeDatabase();
  }

  private initializeDatabase(): void {
    // File Operations Commands
    this.addCommand({
      command: "ls",
      category: CommandCategory.FileOperations,
      description: "List directory contents",
      syntax: "ls [OPTIONS] [FILE]...",
      commonFlags: [
        { flag: "-l", description: "Long format with details", example: "ls -l" },
        { flag: "-a", description: "Show hidden files", example: "ls -a" },
        { flag: "-h", description: "Human-readable sizes", example: "ls -lh" },
        { flag: "-R", description: "List subdirectories recursively", example: "ls -R" },
        { flag: "-t", description: "Sort by modification time", example: "ls -lt" },
        { flag: "-S", description: "Sort by file size", example: "ls -lS" },
      ],
      examples: [
        { command: "ls -la", description: "List all files with details" },
        { command: "ls -lh /var/log", description: "List /var/log with human-readable sizes" },
        { command: "ls -lt | head -10", description: "Show 10 most recently modified files" },
      ],
      relatedCommands: ["find", "tree", "dir", "stat"],
    });

    this.addCommand({
      command: "cd",
      category: CommandCategory.FileOperations,
      description: "Change directory",
      syntax: "cd [DIRECTORY]",
      commonFlags: [],
      examples: [
        { command: "cd /home", description: "Change to /home directory" },
        { command: "cd ..", description: "Go up one directory" },
        { command: "cd -", description: "Go to previous directory" },
        { command: "cd ~", description: "Go to home directory" },
      ],
      relatedCommands: ["pwd", "pushd", "popd"],
    });

    this.addCommand({
      command: "cp",
      category: CommandCategory.FileOperations,
      description: "Copy files or directories",
      syntax: "cp [OPTIONS] SOURCE DEST",
      commonFlags: [
        { flag: "-r", description: "Copy directories recursively", example: "cp -r dir1 dir2" },
        { flag: "-i", description: "Prompt before overwrite", example: "cp -i file1 file2" },
        { flag: "-v", description: "Verbose output", example: "cp -v file1 file2" },
        { flag: "-p", description: "Preserve file attributes", example: "cp -p file1 file2" },
        { flag: "-u", description: "Copy only newer files", example: "cp -u file1 file2" },
      ],
      examples: [
        { command: "cp file1.txt file2.txt", description: "Copy file1.txt to file2.txt" },
        { command: "cp -r /src/* /dest/", description: "Copy all contents of /src to /dest" },
        { command: "cp -av source/ dest/", description: "Archive copy with verbose output" },
      ],
      relatedCommands: ["mv", "rsync", "dd"],
      warnings: ["Be careful with -f flag as it forces overwrite without prompting"],
    });

    this.addCommand({
      command: "rm",
      category: CommandCategory.FileOperations,
      description: "Remove files or directories",
      syntax: "rm [OPTIONS] FILE...",
      commonFlags: [
        { flag: "-r", description: "Remove directories recursively", example: "rm -r directory" },
        { flag: "-f", description: "Force removal without prompting", example: "rm -f file" },
        { flag: "-i", description: "Prompt before each removal", example: "rm -i file" },
        { flag: "-v", description: "Verbose output", example: "rm -v file" },
      ],
      examples: [
        { command: "rm file.txt", description: "Remove file.txt" },
        { command: "rm -rf directory/", description: "Force remove directory and contents" },
        { command: "rm -i *.log", description: "Interactively remove all .log files" },
      ],
      relatedCommands: ["rmdir", "unlink", "shred"],
      warnings: ["rm -rf / is extremely dangerous and will delete everything"],
      isDestructive: true,
    });

    // Process Management Commands
    this.addCommand({
      command: "ps",
      category: CommandCategory.ProcessManagement,
      description: "Display information about running processes",
      syntax: "ps [OPTIONS]",
      commonFlags: [
        { flag: "aux", description: "Show all processes with details", example: "ps aux" },
        { flag: "-ef", description: "Full format listing", example: "ps -ef" },
        { flag: "-e", description: "Show all processes", example: "ps -e" },
        { flag: "-u", description: "Show processes for user", example: "ps -u username" },
        { flag: "-p", description: "Show specific process ID", example: "ps -p 1234" },
      ],
      examples: [
        { command: "ps aux | grep nginx", description: "Find nginx processes" },
        { command: "ps -ef --forest", description: "Show process tree" },
        { command: "ps aux --sort=-mem | head", description: "Top memory consuming processes" },
      ],
      relatedCommands: ["top", "htop", "pstree", "pgrep"],
    });

    this.addCommand({
      command: "kill",
      category: CommandCategory.ProcessManagement,
      description: "Terminate processes by PID",
      syntax: "kill [OPTIONS] PID...",
      commonFlags: [
        { flag: "-9", description: "Force kill (SIGKILL)", example: "kill -9 1234" },
        { flag: "-15", description: "Graceful termination (SIGTERM)", example: "kill -15 1234" },
        { flag: "-HUP", description: "Hangup signal", example: "kill -HUP 1234" },
        { flag: "-l", description: "List signal names", example: "kill -l" },
      ],
      examples: [
        { command: "kill 1234", description: "Send SIGTERM to process 1234" },
        { command: "kill -9 1234", description: "Force kill process 1234" },
        { command: "kill -HUP $(pgrep nginx)", description: "Reload nginx processes" },
      ],
      relatedCommands: ["killall", "pkill", "xkill"],
      requiresSudo: false,
      isDestructive: true,
    });

    // Network Operations Commands
    this.addCommand({
      command: "netstat",
      category: CommandCategory.NetworkOperations,
      description: "Display network connections and statistics",
      syntax: "netstat [OPTIONS]",
      commonFlags: [
        { flag: "-a", description: "Show all connections", example: "netstat -a" },
        { flag: "-t", description: "Show TCP connections", example: "netstat -t" },
        { flag: "-u", description: "Show UDP connections", example: "netstat -u" },
        { flag: "-l", description: "Show listening ports", example: "netstat -l" },
        { flag: "-n", description: "Show numerical addresses", example: "netstat -n" },
        { flag: "-p", description: "Show process using socket", example: "netstat -p" },
      ],
      examples: [
        { command: "netstat -tlnp", description: "Show all listening TCP ports with programs" },
        { command: "netstat -an | grep :80", description: "Find connections on port 80" },
        { command: "netstat -i", description: "Display network interface statistics" },
      ],
      relatedCommands: ["ss", "lsof", "nmap", "iftop"],
    });

    this.addCommand({
      command: "curl",
      category: CommandCategory.NetworkOperations,
      description: "Transfer data from or to a server",
      syntax: "curl [OPTIONS] URL",
      commonFlags: [
        { flag: "-X", description: "Specify request method", example: "curl -X POST url" },
        { flag: "-H", description: "Add header", example: "curl -H 'Content-Type: application/json'" },
        { flag: "-d", description: "Send data", example: "curl -d 'data' url" },
        { flag: "-o", description: "Output to file", example: "curl -o file.html url" },
        { flag: "-I", description: "Headers only", example: "curl -I url" },
        { flag: "-L", description: "Follow redirects", example: "curl -L url" },
      ],
      examples: [
        { command: "curl https://api.example.com", description: "Simple GET request" },
        { command: "curl -X POST -d '{\"key\":\"value\"}' -H 'Content-Type: application/json' url", description: "POST JSON data" },
        { command: "curl -o file.zip https://example.com/file.zip", description: "Download file" },
      ],
      relatedCommands: ["wget", "httpie", "fetch"],
    });

    // System Information Commands
    this.addCommand({
      command: "df",
      category: CommandCategory.DiskManagement,
      description: "Display disk space usage",
      syntax: "df [OPTIONS] [FILE]...",
      commonFlags: [
        { flag: "-h", description: "Human-readable sizes", example: "df -h" },
        { flag: "-T", description: "Show filesystem type", example: "df -T" },
        { flag: "-i", description: "Show inode information", example: "df -i" },
        { flag: "-a", description: "Include all filesystems", example: "df -a" },
      ],
      examples: [
        { command: "df -h", description: "Show disk usage in human-readable format" },
        { command: "df -h /home", description: "Show disk usage for /home" },
        { command: "df -Th", description: "Show disk usage with filesystem types" },
      ],
      relatedCommands: ["du", "lsblk", "fdisk"],
    });

    this.addCommand({
      command: "du",
      category: CommandCategory.DiskManagement,
      description: "Display directory space usage",
      syntax: "du [OPTIONS] [FILE]...",
      commonFlags: [
        { flag: "-h", description: "Human-readable sizes", example: "du -h" },
        { flag: "-s", description: "Summary only", example: "du -s" },
        { flag: "-a", description: "Include files", example: "du -a" },
        { flag: "--max-depth", description: "Limit depth", example: "du --max-depth=1" },
        { flag: "-c", description: "Show total", example: "du -c" },
      ],
      examples: [
        { command: "du -sh *", description: "Show size of each item in current directory" },
        { command: "du -h --max-depth=1 /var", description: "Show /var subdirectory sizes" },
        { command: "du -sh /var/log/*.log", description: "Show size of each log file" },
      ],
      relatedCommands: ["df", "ncdu", "tree"],
    });

    this.addCommand({
      command: "top",
      category: CommandCategory.Monitoring,
      description: "Display and update sorted information about processes",
      syntax: "top [OPTIONS]",
      commonFlags: [
        { flag: "-d", description: "Update delay", example: "top -d 5" },
        { flag: "-n", description: "Number of iterations", example: "top -n 1" },
        { flag: "-p", description: "Monitor specific PIDs", example: "top -p 1234,5678" },
        { flag: "-u", description: "Show user's processes", example: "top -u username" },
      ],
      examples: [
        { command: "top", description: "Interactive process viewer" },
        { command: "top -n 1 -b", description: "Batch mode, one iteration" },
        { command: "top -p $(pgrep nginx | tr '\\n' ',')", description: "Monitor nginx processes" },
      ],
      relatedCommands: ["htop", "atop", "iotop", "ps"],
    });

    // Text Processing Commands
    this.addCommand({
      command: "grep",
      category: CommandCategory.TextProcessing,
      description: "Search text patterns in files",
      syntax: "grep [OPTIONS] PATTERN [FILE]...",
      commonFlags: [
        { flag: "-i", description: "Case insensitive", example: "grep -i pattern file" },
        { flag: "-r", description: "Recursive search", example: "grep -r pattern ." },
        { flag: "-n", description: "Show line numbers", example: "grep -n pattern file" },
        { flag: "-v", description: "Invert match", example: "grep -v pattern file" },
        { flag: "-E", description: "Extended regex", example: "grep -E 'pat1|pat2' file" },
        { flag: "-l", description: "List matching files", example: "grep -l pattern *" },
      ],
      examples: [
        { command: "grep 'error' /var/log/syslog", description: "Find errors in syslog" },
        { command: "grep -r 'TODO' .", description: "Find all TODOs in current directory" },
        { command: "ps aux | grep nginx", description: "Find nginx processes" },
      ],
      relatedCommands: ["egrep", "fgrep", "ack", "ag", "ripgrep"],
    });

    this.addCommand({
      command: "find",
      category: CommandCategory.Search,
      description: "Search for files and directories",
      syntax: "find [PATH] [OPTIONS] [EXPRESSION]",
      commonFlags: [
        { flag: "-name", description: "Search by name", example: "find . -name '*.log'" },
        { flag: "-type", description: "Search by type", example: "find . -type f" },
        { flag: "-size", description: "Search by size", example: "find . -size +100M" },
        { flag: "-mtime", description: "Modified time", example: "find . -mtime -7" },
        { flag: "-exec", description: "Execute command", example: "find . -name '*.tmp' -exec rm {} \\;" },
      ],
      examples: [
        { command: "find / -name '*.log'", description: "Find all log files" },
        { command: "find . -type f -size +100M", description: "Find files larger than 100MB" },
        { command: "find /tmp -mtime +7 -delete", description: "Delete files older than 7 days" },
      ],
      relatedCommands: ["locate", "which", "whereis", "fd"],
    });

    // Docker Commands
    this.addCommand({
      command: "docker",
      category: CommandCategory.Docker,
      description: "Manage Docker containers and images",
      syntax: "docker [OPTIONS] COMMAND [ARG...]",
      commonFlags: [
        { flag: "ps", description: "List containers", example: "docker ps -a" },
        { flag: "images", description: "List images", example: "docker images" },
        { flag: "run", description: "Run container", example: "docker run -d nginx" },
        { flag: "stop", description: "Stop container", example: "docker stop container_id" },
        { flag: "rm", description: "Remove container", example: "docker rm container_id" },
      ],
      examples: [
        { command: "docker ps -a", description: "List all containers" },
        { command: "docker run -d -p 80:80 nginx", description: "Run nginx container" },
        { command: "docker exec -it container_id bash", description: "Enter container shell" },
        { command: "docker logs container_id", description: "View container logs" },
      ],
      relatedCommands: ["docker-compose", "podman", "kubectl"],
    });

    // Docker Compose Commands
    this.addCommand({
      command: "docker-compose",
      category: CommandCategory.Docker,
      description: "Manage multi-container Docker applications",
      syntax: "docker-compose [OPTIONS] COMMAND [ARGS...]",
      commonFlags: [
        { flag: "up", description: "Create and start containers", example: "docker-compose up -d" },
        { flag: "down", description: "Stop and remove containers", example: "docker-compose down" },
        { flag: "ps", description: "List containers", example: "docker-compose ps" },
        { flag: "logs", description: "View output from containers", example: "docker-compose logs -f" },
        { flag: "build", description: "Build or rebuild services", example: "docker-compose build" },
        { flag: "exec", description: "Execute command in container", example: "docker-compose exec web bash" },
      ],
      examples: [
        { command: "docker-compose up -d", description: "Start services in background" },
        { command: "docker-compose down -v", description: "Stop services and remove volumes" },
        { command: "docker-compose logs -f web", description: "Follow logs from web service" },
        { command: "docker-compose restart", description: "Restart all services" },
        { command: "docker-compose exec db psql", description: "Access database shell" },
      ],
      relatedCommands: ["docker", "docker stack", "kubectl"],
    });

    // Service Management Commands
    this.addCommand({
      command: "systemctl",
      category: CommandCategory.ServiceManagement,
      description: "Control systemd services",
      syntax: "systemctl [OPTIONS] COMMAND [NAME...]",
      commonFlags: [
        { flag: "start", description: "Start service", example: "systemctl start nginx" },
        { flag: "stop", description: "Stop service", example: "systemctl stop nginx" },
        { flag: "restart", description: "Restart service", example: "systemctl restart nginx" },
        { flag: "status", description: "Show service status", example: "systemctl status nginx" },
        { flag: "enable", description: "Enable service at boot", example: "systemctl enable nginx" },
      ],
      examples: [
        { command: "systemctl status nginx", description: "Check nginx service status" },
        { command: "systemctl restart apache2", description: "Restart Apache service" },
        { command: "systemctl list-units --type=service", description: "List all services" },
      ],
      relatedCommands: ["service", "journalctl", "systemd-analyze"],
      requiresSudo: true,
    });

    // Git Commands  
    this.addCommand({
      command: "git",
      category: CommandCategory.Git,
      description: "Version control with Git",
      syntax: "git [OPTIONS] COMMAND [ARGS...]",
      commonFlags: [
        { flag: "status", description: "Show working tree status", example: "git status" },
        { flag: "add", description: "Add file contents to index", example: "git add ." },
        { flag: "commit", description: "Record changes", example: "git commit -m 'message'" },
        { flag: "push", description: "Update remote refs", example: "git push origin main" },
        { flag: "pull", description: "Fetch and merge", example: "git pull origin main" },
        { flag: "clone", description: "Clone repository", example: "git clone URL" },
        { flag: "checkout", description: "Switch branches", example: "git checkout branch" },
        { flag: "branch", description: "List/create branches", example: "git branch -a" },
        { flag: "merge", description: "Merge branches", example: "git merge branch" },
        { flag: "log", description: "Show commit logs", example: "git log --oneline" },
      ],
      examples: [
        { command: "git status", description: "Check working directory status" },
        { command: "git add -A", description: "Stage all changes" },
        { command: "git commit -m 'Initial commit'", description: "Commit with message" },
        { command: "git push -u origin main", description: "Push to remote with tracking" },
        { command: "git pull --rebase", description: "Pull with rebase" },
        { command: "git log --oneline -10", description: "Show last 10 commits" },
        { command: "git diff HEAD~1", description: "Show changes from last commit" },
        { command: "git branch -d feature", description: "Delete local branch" },
      ],
      relatedCommands: ["svn", "hg", "cvs"],
    });

    // Archive Commands
    this.addCommand({
      command: "tar",
      category: CommandCategory.Archives,
      description: "Archive files",
      syntax: "tar [OPTIONS] [FILE]...",
      commonFlags: [
        { flag: "-c", description: "Create archive", example: "tar -cf archive.tar files/" },
        { flag: "-x", description: "Extract archive", example: "tar -xf archive.tar" },
        { flag: "-z", description: "Use gzip", example: "tar -czf archive.tar.gz files/" },
        { flag: "-v", description: "Verbose", example: "tar -cvf archive.tar files/" },
        { flag: "-f", description: "File name", example: "tar -cf archive.tar files/" },
      ],
      examples: [
        { command: "tar -czf backup.tar.gz /home/user", description: "Create compressed backup" },
        { command: "tar -xzf archive.tar.gz", description: "Extract compressed archive" },
        { command: "tar -tzf archive.tar.gz", description: "List contents of compressed archive" },
      ],
      relatedCommands: ["zip", "gzip", "bzip2", "7z"],
    });

    // Add error patterns for common errors
    this.addErrorPattern("Permission denied", {
      pattern: /Permission denied/i,
      explanation: "You don't have permission to perform this operation",
      solution: "Try running with sudo or check file permissions with 'ls -l'"
    });

    this.addErrorPattern("No such file or directory", {
      pattern: /No such file or directory/i,
      explanation: "The specified file or directory doesn't exist",
      solution: "Check the path with 'ls' or 'find' command"
    });

    this.addErrorPattern("Command not found", {
      pattern: /command not found/i,
      explanation: "The command is not installed or not in PATH",
      solution: "Install the package or check PATH with 'echo $PATH'"
    });

    this.addErrorPattern("Connection refused", {
      pattern: /Connection refused/i,
      explanation: "The service is not running or port is blocked",
      solution: "Check service status with 'systemctl status' or 'netstat -tlnp'"
    });

    this.addErrorPattern("No space left on device", {
      pattern: /No space left on device/i,
      explanation: "The disk is full",
      solution: "Check disk usage with 'df -h' and clean up with 'du -sh *'"
    });
  }

  private addCommand(info: CommandInfo): void {
    this.commands.set(info.command, info);
    
    if (!this.commandsByCategory.has(info.category)) {
      this.commandsByCategory.set(info.category, []);
    }
    this.commandsByCategory.get(info.category)!.push(info);
  }

  private addErrorPattern(key: string, pattern: ErrorPattern): void {
    if (!this.errorDatabase.has(key)) {
      this.errorDatabase.set(key, []);
    }
    this.errorDatabase.get(key)!.push(pattern);
  }

  public getCommand(command: string): CommandInfo | undefined {
    return this.commands.get(command);
  }

  public getCommandsByCategory(category: CommandCategory): CommandInfo[] {
    return this.commandsByCategory.get(category) || [];
  }

  public searchCommands(query: string): CommandInfo[] {
    const results: CommandInfo[] = [];
    const lowerQuery = query.toLowerCase();

    for (const [_, info] of Array.from(this.commands)) {
      if (
        info.command.includes(lowerQuery) ||
        info.description.toLowerCase().includes(lowerQuery) ||
        info.category.includes(lowerQuery)
      ) {
        results.push(info);
      }
    }

    return results;
  }

  public getAllCommands(): CommandInfo[] {
    return Array.from(this.commands.values());
  }

  public analyzeError(errorText: string): ErrorPattern[] {
    const matches: ErrorPattern[] = [];

    for (const [_, patterns] of Array.from(this.errorDatabase)) {
      for (const pattern of patterns) {
        if (pattern.pattern.test(errorText)) {
          matches.push(pattern);
        }
      }
    }

    return matches;
  }

  public getRelatedCommands(command: string): CommandInfo[] {
    const cmdInfo = this.commands.get(command);
    if (!cmdInfo) return [];

    const related: CommandInfo[] = [];
    for (const relatedCmd of cmdInfo.relatedCommands) {
      const info = this.commands.get(relatedCmd);
      if (info) {
        related.push(info);
      }
    }

    return related;
  }

  public explainCommand(commandLine: string): {
    baseCommand: CommandInfo | undefined;
    flags: string[];
    explanation: string;
  } {
    const parts = commandLine.trim().split(/\s+/);
    const baseCmd = parts[0];
    const baseCommand = this.getCommand(baseCmd);
    
    const flags = parts.slice(1).filter(p => p.startsWith('-'));
    
    let explanation = "";
    if (baseCommand) {
      explanation = `${baseCommand.description}`;
      
      if (flags.length > 0) {
        explanation += "\nFlags used:";
        for (const flag of flags) {
          const flagInfo = baseCommand.commonFlags.find(f => f.flag === flag);
          if (flagInfo) {
            explanation += `\n  ${flag}: ${flagInfo.description}`;
          } else {
            explanation += `\n  ${flag}: (custom flag)`;
          }
        }
      }
    } else {
      explanation = `Command '${baseCmd}' not found in database`;
    }

    return { baseCommand, flags, explanation };
  }
}

// Export singleton instance
export const commandDB = new CommandDatabase();