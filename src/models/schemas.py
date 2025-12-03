from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional, List, Dict, Any
from bson import ObjectId

@dataclass
class Server:
    id: str = ""
    name: str = ""
    host: str = ""
    port: int = 22
    username: str = ""
    password: str = ""
    status: str = "disconnected"
    workspace_id: str = ""
    last_active: Optional[datetime] = None
    created_at: datetime = field(default_factory=datetime.now)
    use_tunnel: bool = False
    tunnel_url: str = ""
    tunnel_type: str = "cloudflare"
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "host": self.host,
            "port": self.port,
            "username": self.username,
            "password": self.password,
            "status": self.status,
            "workspace_id": self.workspace_id,
            "last_active": self.last_active,
            "created_at": self.created_at,
            "use_tunnel": self.use_tunnel,
            "tunnel_url": self.tunnel_url,
            "tunnel_type": self.tunnel_type
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "Server":
        return cls(
            id=str(data.get("_id", "")),
            name=data.get("name", ""),
            host=data.get("host", ""),
            port=data.get("port", 22),
            username=data.get("username", ""),
            password=data.get("password", ""),
            status=data.get("status", "disconnected"),
            workspace_id=data.get("workspace_id", ""),
            last_active=data.get("last_active"),
            created_at=data.get("created_at", datetime.now()),
            use_tunnel=data.get("use_tunnel", False),
            tunnel_url=data.get("tunnel_url", ""),
            tunnel_type=data.get("tunnel_type", "cloudflare")
        )
    
    def safe_dict(self) -> Dict[str, Any]:
        d = self.to_dict()
        d["id"] = self.id
        del d["password"]
        d["use_tunnel"] = self.use_tunnel
        d["tunnel_url"] = self.tunnel_url
        d["tunnel_type"] = self.tunnel_type
        return d

@dataclass
class CommandHistory:
    id: str = ""
    server_id: str = ""
    command: str = ""
    output: str = ""
    success: bool = True
    executed_at: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "server_id": self.server_id,
            "command": self.command,
            "output": self.output,
            "success": self.success,
            "executed_at": self.executed_at
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "CommandHistory":
        return cls(
            id=str(data.get("_id", "")),
            server_id=data.get("server_id", ""),
            command=data.get("command", ""),
            output=data.get("output", ""),
            success=data.get("success", True),
            executed_at=data.get("executed_at", datetime.now())
        )

@dataclass
class ScreenSession:
    id: str = ""
    server_id: str = ""
    name: str = ""
    pid: int = 0
    status: str = "detached"
    command: str = ""
    created_at: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "server_id": self.server_id,
            "name": self.name,
            "pid": self.pid,
            "status": self.status,
            "command": self.command,
            "created_at": self.created_at
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "ScreenSession":
        return cls(
            id=str(data.get("_id", "")),
            server_id=data.get("server_id", ""),
            name=data.get("name", ""),
            pid=data.get("pid", 0),
            status=data.get("status", "detached"),
            command=data.get("command", ""),
            created_at=data.get("created_at", datetime.now())
        )

@dataclass
class AutomationTask:
    id: str = ""
    name: str = ""
    type: str = "template"
    description: str = ""
    commands: List[str] = field(default_factory=list)
    server_ids: List[str] = field(default_factory=list)
    schedule: Optional[str] = None
    enabled: bool = True
    workspace_id: str = ""
    created_at: datetime = field(default_factory=datetime.now)
    updated_at: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "type": self.type,
            "description": self.description,
            "commands": self.commands,
            "server_ids": self.server_ids,
            "schedule": self.schedule,
            "enabled": self.enabled,
            "workspace_id": self.workspace_id,
            "created_at": self.created_at,
            "updated_at": self.updated_at
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "AutomationTask":
        return cls(
            id=str(data.get("_id", "")),
            name=data.get("name", ""),
            type=data.get("type", "template"),
            description=data.get("description", ""),
            commands=data.get("commands", []),
            server_ids=data.get("server_ids", []),
            schedule=data.get("schedule"),
            enabled=data.get("enabled", True),
            workspace_id=data.get("workspace_id", ""),
            created_at=data.get("created_at", datetime.now()),
            updated_at=data.get("updated_at", datetime.now())
        )

@dataclass
class TaskExecution:
    id: str = ""
    task_id: str = ""
    server_id: str = ""
    status: str = "pending"
    output: str = ""
    error: str = ""
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "task_id": self.task_id,
            "server_id": self.server_id,
            "status": self.status,
            "output": self.output,
            "error": self.error,
            "started_at": self.started_at,
            "completed_at": self.completed_at,
            "created_at": self.created_at
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "TaskExecution":
        return cls(
            id=str(data.get("_id", "")),
            task_id=data.get("task_id", ""),
            server_id=data.get("server_id", ""),
            status=data.get("status", "pending"),
            output=data.get("output", ""),
            error=data.get("error", ""),
            started_at=data.get("started_at"),
            completed_at=data.get("completed_at"),
            created_at=data.get("created_at", datetime.now())
        )

@dataclass
class CommandSnippet:
    id: str = ""
    name: str = ""
    description: str = ""
    command: str = ""
    category: str = "General"
    tags: List[str] = field(default_factory=list)
    server_id: Optional[str] = None
    is_global: bool = True
    usage_count: int = 0
    workspace_id: str = ""
    created_at: datetime = field(default_factory=datetime.now)
    updated_at: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "command": self.command,
            "category": self.category,
            "tags": self.tags,
            "server_id": self.server_id,
            "is_global": self.is_global,
            "usage_count": self.usage_count,
            "workspace_id": self.workspace_id,
            "created_at": self.created_at,
            "updated_at": self.updated_at
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "CommandSnippet":
        return cls(
            id=str(data.get("_id", "")),
            name=data.get("name", ""),
            description=data.get("description", ""),
            command=data.get("command", ""),
            category=data.get("category", "General"),
            tags=data.get("tags", []),
            server_id=data.get("server_id"),
            is_global=data.get("is_global", True),
            usage_count=data.get("usage_count", 0),
            workspace_id=data.get("workspace_id", ""),
            created_at=data.get("created_at", datetime.now()),
            updated_at=data.get("updated_at", datetime.now())
        )

@dataclass
class ServerMetric:
    id: str = ""
    server_id: str = ""
    cpu_usage: float = 0.0
    memory_usage: int = 0
    memory_total: int = 0
    memory_percent: float = 0.0
    disk_usage: List[Dict[str, Any]] = field(default_factory=list)
    load_average: List[float] = field(default_factory=lambda: [0.0, 0.0, 0.0])
    uptime: int = 0
    timestamp: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "server_id": self.server_id,
            "cpu_usage": self.cpu_usage,
            "memory_usage": self.memory_usage,
            "memory_total": self.memory_total,
            "memory_percent": self.memory_percent,
            "disk_usage": self.disk_usage,
            "load_average": self.load_average,
            "uptime": self.uptime,
            "timestamp": self.timestamp
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "ServerMetric":
        return cls(
            id=str(data.get("_id", "")),
            server_id=data.get("server_id", ""),
            cpu_usage=data.get("cpu_usage", 0.0),
            memory_usage=data.get("memory_usage", 0),
            memory_total=data.get("memory_total", 0),
            memory_percent=data.get("memory_percent", 0.0),
            disk_usage=data.get("disk_usage", []),
            load_average=data.get("load_average", [0.0, 0.0, 0.0]),
            uptime=data.get("uptime", 0),
            timestamp=data.get("timestamp", datetime.now())
        )

@dataclass
class User:
    id: str = ""
    email: str = ""
    password_hash: str = ""
    name: str = ""
    workspace_id: str = ""
    role: str = "member"
    subscription_status: str = "trial"
    created_at: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "email": self.email,
            "password_hash": self.password_hash,
            "name": self.name,
            "workspace_id": self.workspace_id,
            "role": self.role,
            "subscription_status": self.subscription_status,
            "created_at": self.created_at
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "User":
        return cls(
            id=str(data.get("_id", "")),
            email=data.get("email", ""),
            password_hash=data.get("password_hash", ""),
            name=data.get("name", ""),
            workspace_id=data.get("workspace_id", ""),
            role=data.get("role", "member"),
            subscription_status=data.get("subscription_status", "trial"),
            created_at=data.get("created_at", datetime.now())
        )
    
    def safe_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "workspace_id": self.workspace_id,
            "role": self.role,
            "subscription_status": self.subscription_status
        }

@dataclass
class Workspace:
    id: str = ""
    name: str = ""
    owner_id: str = ""
    subscription_status: str = "trial"
    created_at: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "owner_id": self.owner_id,
            "subscription_status": self.subscription_status,
            "created_at": self.created_at
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "Workspace":
        return cls(
            id=str(data.get("_id", "")),
            name=data.get("name", ""),
            owner_id=data.get("owner_id", ""),
            subscription_status=data.get("subscription_status", "trial"),
            created_at=data.get("created_at", datetime.now())
        )
