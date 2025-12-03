# SSH Automation Panel

A web-based SSH automation panel for managing remote servers, executing commands, and monitoring screen sessions through a terminal-inspired interface.

## Overview

This application provides a user-friendly web interface for SSH server management with features including:
- Remote server connection management
- Real-time command execution with terminal output
- Persistent screen session management
- Command history tracking
- **Comprehensive automation system** with scheduled tasks, templates, and batch operations
- Task execution queue with real-time monitoring
- Dark/light theme support

## Architecture

### Backend
- **Express.js** server with REST API endpoints
- **WebSocket** integration for real-time terminal communication
- **SSH2** library for SSH connections and command execution
- **MongoDB** database for persistent storage
- **node-cron** for scheduled task execution
- Background task executor with queue management

### Frontend
- **React** with TypeScript
- **TanStack Query** for data fetching and caching
- **Wouter** for routing
- **Shadcn UI** components with Tailwind CSS
- **WebSocket** client for real-time updates

## Database Schema

### MongoDB Collections
1. **servers** - SSH server connection details
   - Stores host, port, username, and credentials
   - Tracks connection status and last active time

2. **command_history** - Command execution history
   - Records all executed commands with output
   - Links to server via serverId

3. **screen_sessions** - Active screen sessions
   - Syncs with remote screen sessions
   - Tracks session status and metadata

4. **automation_tasks** - Automation task definitions
   - Stores task configuration (name, type, commands, schedule)
   - Links to target servers via serverIds array
   - Supports template, scheduled, and batch task types

5. **task_executions** - Task execution history
   - Records all task executions with status and output
   - Links to task via taskId
   - Tracks execution timing and results

## Security Considerations

### Current Implementation
- SSH passwords are stored in the database but **never exposed via API responses**
- The storage layer redacts passwords from all GET endpoints
- Only internal SSH connection logic can access credentials via `getServerWithPassword()`

### Production Recommendations
For enhanced security in production, consider:
- **SSH key-based authentication** (recommended) - More secure and eliminates password storage
- **Encrypt credentials at rest** - Add encryption layer for stored passwords
- **Secrets management service** - Use external vault (HashiCorp Vault, AWS Secrets Manager)
- **Session-based credentials** - Require password entry per session without persistence

## Project Structure

```
├── client/                 # Frontend React application
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── lib/          # API client and utilities
│   │   ├── pages/        # Page components
│   │   └── hooks/        # Custom React hooks
├── server/                # Backend Express application
│   ├── routes.ts         # API route handlers
│   ├── ssh-manager.ts    # SSH connection management
│   ├── mongo-storage.ts  # MongoDB storage operations
│   ├── mongodb.ts        # MongoDB connection
│   └── task-executor.ts  # Background task executor with queue
└── shared/               # Shared types and schemas
    └── schema.ts         # Database schema definitions
```

## API Endpoints

### Server Management
- `GET /api/servers` - List all servers
- `GET /api/servers/:id` - Get server details
- `POST /api/servers` - Create new server
- `PATCH /api/servers/:id` - Update server
- `DELETE /api/servers/:id` - Delete server
- `POST /api/servers/:id/connect` - Establish SSH connection
- `POST /api/servers/:id/disconnect` - Close SSH connection
- `POST /api/servers/:id/execute` - Execute command

### Command History
- `GET /api/servers/:id/history` - Get command history
- `DELETE /api/servers/:id/history` - Clear history

### Screen Sessions
- `GET /api/servers/:id/sessions` - List sessions (syncs with remote)
- `POST /api/servers/:id/sessions` - Create new session
- `DELETE /api/sessions/:id` - Kill session

### Automation Tasks
- `GET /api/tasks` - List all automation tasks
- `POST /api/tasks` - Create new automation task
- `PATCH /api/tasks/:id` - Update task (enable/disable)
- `DELETE /api/tasks/:id` - Delete task
- `POST /api/tasks/:id/execute` - Queue task for execution
- `GET /api/executions` - Get task execution history
- `GET /api/queue/status` - Get queue status (queueLength, isProcessing)

### WebSocket
- `ws://host/ws` - Real-time terminal communication
  - Send: `{type: "init", serverId: string}`
  - Send: `{type: "execute", command: string}`
  - Receive: `{type: "output", command, output, success, timestamp}`

## Development

The application runs on port 5000 with:
- Express backend serving API endpoints
- Vite dev server for frontend hot reload
- WebSocket server for real-time features

## Recent Changes

### November 2025 - Log Aggregation & Search
- **Centralized Log Management** - Monitor and search logs from all servers
  - Real-time log streaming via SSH tail -f
  - Common log paths with custom input support
  - Advanced search with regex and time range filtering
  - Log level filtering (info, warn, error, debug)
  - Analytics dashboard with error rate charts
  - Alert configuration for threshold monitoring
  - Export logs as CSV or JSON
  - Auto-cleanup of old logs with TTL indexes

### November 2025 - Session Recording & Playback
- **Terminal Session Recording** - Record and replay SSH sessions for auditing and training
  - One-click recording start/stop from terminal headers
  - Visual recording indicators with elapsed time
  - Captures all commands and outputs with timestamps  
  - Video player-like playback interface
  - Timeline scrubber with event markers
  - Variable playback speed (0.5x to 4x)
  - Export recordings as text logs or JSON
  - Search and filter recordings by content, server, or date

### November 2025 - Multi-Terminal Split Panes
- **Multi-Terminal Support** - Work with up to 4 terminal sessions simultaneously
  - Horizontal and vertical split pane layouts
  - Independent terminal sessions with WebSocket multiplexing
  - Resizable panes with drag handles
  - Session-based command routing
  - Connect different panes to same or different servers
  - Individual pane controls (clear, split, close)
  - Visual session counter showing active sessions

### November 2025 - Remote File Manager
- **Complete File Management System** - Browse, upload, download, and edit server files
  - SFTP-based file operations with full directory navigation
  - Monaco editor integration for code editing with syntax highlighting
  - Drag-and-drop file uploads
  - Create new files and folders directly from UI
  - Download files to local machine
  - Delete and rename operations
  - File type icons and size formatting
  - Breadcrumb navigation
  - Search and sort capabilities

### November 2025 - Server Health Monitoring Dashboard
- **Real-time Server Monitoring** - Comprehensive health monitoring system
  - Automatic metrics collection every 30 seconds for connected servers
  - CPU, memory, disk, and network I/O monitoring
  - Visual gauges with color-coded health indicators (green/yellow/red)
  - 24-hour trend charts for historical analysis
  - System information display (OS, kernel, uptime)
  - Top processes monitoring by CPU usage
  - Automatic alert generation for threshold violations (CPU >80%, Memory/Disk >90%)
  - WebSocket-based real-time updates
  - 7-day metrics retention with MongoDB storage

### November 2025 - Command Snippets Feature
- **Command Snippets System** - Save and organize frequently used commands
  - Create reusable command snippets with descriptions and tags
  - Organize by categories (System, Network, Docker, etc.)
  - Search and filter snippets for quick access
  - Track usage count to identify most-used commands
  - Global snippets available for all servers
  - Server-specific snippets option
  - Quick insert into terminal with single click
  - Full CRUD operations (Create, Read, Update, Delete)

### November 2025 - Automation System & MongoDB Migration
- **Migrated from PostgreSQL to MongoDB** for improved scalability and flexibility
- **Implemented comprehensive automation system**:
  - **Template tasks**: Sequential command execution on demand
  - **Scheduled tasks**: Automatic execution via cron scheduling
  - **Batch tasks**: Parallel command execution across multiple servers
  - Background task executor with queue management
  - Real-time execution monitoring and history tracking
- **New Automation UI**:
  - AutomationPanel component with task list and execution history
  - CreateTaskDialog with type-specific form fields
  - Real-time queue status updates (2s polling)
  - Execution history with output preview (5s polling)
  - Task management controls (execute, pause/resume, delete)

### Earlier
- Implemented full backend infrastructure with SSH management
- Connected frontend to backend APIs
- Added WebSocket support for real-time terminal
- Implemented screen session synchronization
- Fixed session cleanup to remove stale database records

## Automation System

### Task Types
1. **Template Tasks** - Reusable command sequences
   - Executes commands sequentially on each server
   - Triggered manually via UI or API
   - Ideal for deployment workflows and common operations

2. **Scheduled Tasks** - Automated cron-based execution
   - Runs automatically on defined schedule (cron format)
   - Can be paused/resumed via UI
   - Schedule format: `second minute hour day month weekday`
   - Example: `0 2 * * * *` = Daily at 2 AM

3. **Batch Tasks** - Parallel multi-server operations
   - Executes commands in parallel across all target servers
   - Triggered manually
   - Ideal for updates and configuration changes

### Task Execution Flow
1. Task queued via UI or cron trigger
2. Task executor picks task from queue
3. Commands executed via SSH on target servers
4. Results stored in execution history
5. Real-time UI updates via polling

### UI Components
- **AutomationPanel**: Main interface with task list and execution history
- **CreateTaskDialog**: Task creation form with type-specific fields
- Task cards show type badges, status, and schedule
- Execution history displays status, output, and errors
- Queue status indicator shows processing state

## Known Issues / TODO

1. **Enhanced Security**: Consider SSH key-based auth or credential encryption (passwords currently stored but never exposed via API)
2. **WebSocket**: Currently basic implementation, could add reconnection logic improvements
3. **Error Handling**: Could add more granular error messages for SSH failures
4. **Session Attach**: Screen session attach/detach functionality needs interactive terminal implementation
5. **Multi-user**: Add authentication and user isolation for production use
6. **Credential Updates**: Add UI for editing server connection details
7. **Automation Enhancements**: 
   - Manual execution for scheduled tasks (currently only pause/resume)
   - Task execution logs persistence
   - Task dependency chains

## User Preferences

- Terminal-inspired dark theme as default
- Monospace fonts (Fira Code, Source Code Pro, Roboto Mono)
- Real-time command output with syntax highlighting
- Persistent screen sessions for long-running tasks
- Comprehensive automation with scheduled, template, and batch operations
- Real-time monitoring of task execution and queue status
