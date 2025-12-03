# ShellPanel - SSH Automation Panel

A powerful web-based SSH automation panel for managing remote servers, built with Python and Streamlit.

![Python](https://img.shields.io/badge/Python-3.11+-blue.svg)
![Streamlit](https://img.shields.io/badge/Streamlit-1.28+-red.svg)
![MongoDB](https://img.shields.io/badge/MongoDB-Database-green.svg)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

## Overview

ShellPanel provides a user-friendly web interface for SSH server management with comprehensive features including remote command execution, file management, server monitoring, task automation, and live screen session viewing.

## Features

### Server Management
- Add, edit, and delete SSH server connections
- Secure credential storage with Fernet encryption
- Real-time connection status monitoring
- Multi-server support with workspace isolation

### Terminal
- Execute commands on remote servers
- Real-time output display with terminal styling
- Command history tracking with timestamps
- Clear and intuitive interface

### File Manager
- Browse remote file systems via SFTP
- Create, delete, and edit files
- Folder navigation with breadcrumbs
- Syntax-highlighted file editing

### Server Monitoring
- Real-time CPU, memory, and disk usage
- Load average visualization with Plotly charts
- Historical metrics tracking
- Color-coded status indicators

### Automation
- **Template Tasks** - Save and reuse command templates
- **Scheduled Tasks** - Cron-based automated execution
- **Batch Tasks** - Execute commands across multiple servers
- Execution history and status tracking

### Command Snippets
- Save frequently used commands
- Organize by categories
- Quick search and filtering
- Usage tracking

### Screen Sessions
- List and manage active screen sessions
- Create new detached sessions
- **Watch Live** - Real-time session output monitoring
- Auto-refresh capability

### Security
- User authentication with bcrypt password hashing
- SSH credentials encrypted at rest (Fernet)
- Session-based authentication
- Workspace isolation between users
- Command injection prevention

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Streamlit |
| Backend | Python 3.11+ |
| Database | MongoDB |
| SSH | Paramiko |
| Scheduling | APScheduler |
| Charts | Plotly |
| Encryption | Cryptography (Fernet) |

## Installation

### Prerequisites
- Python 3.11 or higher
- MongoDB instance
- pip package manager

### Setup

1. Clone the repository:
```bash
git clone https://github.com/Hashyz/shellpanel.git
cd shellpanel
```

2. Install dependencies:
```bash
pip install streamlit paramiko pymongo apscheduler plotly bcrypt cryptography python-dotenv
```

3. Set environment variables:
```bash
export MONGODB_URI="mongodb://localhost:27017"
```

4. Run the application:
```bash
streamlit run app.py --server.port=5000
```

## Project Structure

```
shellpanel/
├── app.py                      # Main entry point
├── pages/                      # Streamlit pages
│   ├── 1_Auth.py              # Authentication
│   ├── 2_Dashboard.py         # Server management
│   ├── 3_Terminal.py          # Terminal interface
│   ├── 4_Files.py             # File manager
│   ├── 5_Monitoring.py        # Server monitoring
│   ├── 6_Automation.py        # Task automation
│   ├── 7_Snippets.py          # Command snippets
│   └── 8_Sessions.py          # Screen sessions
├── src/
│   ├── components/            # UI components
│   │   ├── theme.py           # Dark theme styling
│   │   ├── server_card.py     # Server card component
│   │   ├── terminal.py        # Terminal component
│   │   ├── file_manager.py    # File manager component
│   │   ├── monitoring.py      # Monitoring charts
│   │   ├── automation.py      # Automation panel
│   │   ├── snippets.py        # Snippets component
│   │   └── screen_sessions.py # Sessions component
│   ├── database/              # Database layer
│   │   ├── mongodb.py         # MongoDB connection
│   │   └── storage.py         # Data access layer
│   ├── models/                # Data models
│   │   └── schemas.py         # Dataclass schemas
│   └── utils/                 # Utilities
│       ├── ssh_manager.py     # SSH connection management
│       ├── auth.py            # Authentication helpers
│       ├── encryption.py      # Credential encryption
│       └── task_scheduler.py  # Task scheduling
└── .streamlit/
    └── config.toml            # Streamlit configuration
```

## SSH Tunneling

ShellPanel supports SSH over HTTPS tunneling for platforms that block port 22 (like Streamlit Cloud).

**Supported tunnel types:**
- Cloudflare Tunnel (Recommended)
- Ngrok
- HTTPS Proxy

See [Tunnel Setup Guide](docs/TUNNEL_SETUP.md) for detailed instructions on configuring tunnels.

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017` |

## Usage

1. **Create an account** - Sign up on the Auth page
2. **Add servers** - Configure SSH connections on the Dashboard
3. **Connect** - Establish connections to your servers
4. **Manage** - Use Terminal, Files, Monitoring, and other features

## Screenshots

The application features a dark terminal-inspired theme throughout all pages for a consistent and professional appearance.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Author

**Hashyz**

- GitHub: [@Hashyz](https://github.com/Hashyz)

## Credits

This project and all its modules were created and developed by [Hashyz](https://github.com/Hashyz).

### Modules

| Module | Author |
|--------|--------|
| Core Application | [@Hashyz](https://github.com/Hashyz) |
| Authentication System | [@Hashyz](https://github.com/Hashyz) |
| SSH Manager | [@Hashyz](https://github.com/Hashyz) |
| Terminal Component | [@Hashyz](https://github.com/Hashyz) |
| File Manager | [@Hashyz](https://github.com/Hashyz) |
| Server Monitoring | [@Hashyz](https://github.com/Hashyz) |
| Automation System | [@Hashyz](https://github.com/Hashyz) |
| Command Snippets | [@Hashyz](https://github.com/Hashyz) |
| Screen Sessions | [@Hashyz](https://github.com/Hashyz) |
| Database Layer | [@Hashyz](https://github.com/Hashyz) |
| Encryption Utilities | [@Hashyz](https://github.com/Hashyz) |
| Task Scheduler | [@Hashyz](https://github.com/Hashyz) |
| UI Theme & Components | [@Hashyz](https://github.com/Hashyz) |

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

Made with by [Hashyz](https://github.com/Hashyz)
