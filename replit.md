# ShellPanel - SSH Automation Panel

A web-based SSH automation panel for managing remote servers, built with Python Streamlit.

## Overview

This application provides a user-friendly web interface for SSH server management with features including:
- Remote server connection management
- Real-time command execution with terminal output
- Persistent screen session management
- Command history tracking
- Comprehensive automation system with scheduled tasks, templates, and batch operations
- File management via SFTP
- Server monitoring with metrics and charts
- Command snippets for frequently used commands
- Dark terminal-inspired theme

## Architecture

### Backend
- **Python Streamlit** - Web application framework
- **Paramiko** - SSH connections and command execution
- **PyMongo** - MongoDB database for persistent storage
- **APScheduler** - Background task scheduling
- **Plotly** - Charts and visualizations
- **bcrypt** - Password hashing

### Database
- **MongoDB** for persistent storage with collections:
  - servers - SSH server connection details
  - users - User accounts
  - workspaces - User workspaces
  - command_history - Command execution history
  - screen_sessions - Active screen sessions
  - automation_tasks - Automation task definitions
  - task_executions - Task execution history
  - command_snippets - Saved command snippets
  - server_metrics - Server monitoring data

## Project Structure

```
├── app.py                  # Main entry point
├── pages/                  # Streamlit pages
│   ├── 1_Auth.py          # Login/Signup page
│   ├── 2_Dashboard.py     # Server management dashboard
│   ├── 3_Terminal.py      # Terminal interface
│   ├── 4_Files.py         # File manager
│   ├── 5_Monitoring.py    # Server monitoring
│   ├── 6_Automation.py    # Task automation
│   ├── 7_Snippets.py      # Command snippets
│   └── 8_Sessions.py      # Screen sessions
├── src/
│   ├── components/        # UI components
│   │   ├── theme.py       # Dark theme CSS
│   │   ├── server_card.py # Server card component
│   │   ├── terminal.py    # Terminal component
│   │   ├── file_manager.py # File manager component
│   │   ├── monitoring.py  # Monitoring charts
│   │   ├── automation.py  # Automation panel
│   │   ├── snippets.py    # Snippets component
│   │   └── screen_sessions.py # Sessions component
│   ├── database/          # Database layer
│   │   ├── mongodb.py     # MongoDB connection
│   │   └── storage.py     # Data access layer
│   ├── models/            # Data models
│   │   └── schemas.py     # Dataclass schemas
│   └── utils/             # Utilities
│       ├── ssh_manager.py # SSH connection management
│       ├── auth.py        # Authentication helpers
│       └── task_scheduler.py # Task scheduling
└── .streamlit/
    └── config.toml        # Streamlit configuration
```

## Features

### Server Management
- Add/Edit/Delete SSH servers
- Connect/Disconnect to servers
- View connection status

### Terminal
- Execute commands on remote servers
- Real-time output display
- Command history with timestamps
- Clear terminal output

### File Manager
- Browse remote file system via SFTP
- Create/Delete files and folders
- Edit files with syntax highlighting
- Navigate with breadcrumbs

### Server Monitoring
- Real-time CPU, memory, disk usage
- Load average charts
- Historical metrics trends
- Visual gauges with color indicators

### Automation
- Template tasks (manual execution)
- Scheduled tasks (cron-based)
- Batch tasks (parallel execution)
- Execution history tracking

### Command Snippets
- Save frequently used commands
- Organize by categories
- Search and filter snippets
- Track usage count

### Screen Sessions
- List active screen sessions
- Create new sessions
- Kill sessions
- **Watch Live** - View real-time output from running sessions with auto-refresh

## Environment Variables

- `MONGODB_URI` - MongoDB connection string (defaults to localhost:27017)

## Development

The application runs on port 5000 with Streamlit's built-in web server.

## Security

- User passwords are hashed with bcrypt
- SSH server credentials are encrypted at rest using Fernet symmetric encryption
- Encryption key is stored in `.encryption_key` file (auto-generated, added to .gitignore)
- Session-based authentication with workspace isolation
- Backward compatible with existing unencrypted credentials

## Recent Changes (Dec 2025)

- Fixed critical security issue: SSH passwords now encrypted at rest using Fernet
- Fixed workspace ownership persistence in signup flow
- Added durable job persistence for APScheduler using MongoDBJobStore
- Fixed all LSP type errors for clean codebase
- All 8 pages fully functional with dark terminal theme
- Added **Watch Live** feature for screen sessions with real-time output and auto-refresh
- Fixed navigation: hidden sidebar on landing/auth pages for cleaner UI
- Added session name sanitization to prevent command injection
- Added **SSH Tunnel Support** for connecting via HTTPS when SSH port 22 is blocked
  - Supports Cloudflare Tunnel, Ngrok, and HTTPS proxies
  - Tunnel configuration in server add/edit forms
  - Visual "TUNNEL" badge on server cards
