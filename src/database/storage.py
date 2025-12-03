from datetime import datetime
from typing import List, Optional, Dict, Any
from bson import ObjectId
from src.database.mongodb import get_collection
from src.models.schemas import (
    Server, CommandHistory, ScreenSession, AutomationTask, 
    TaskExecution, CommandSnippet, ServerMetric, User, Workspace
)
from src.utils.encryption import encrypt_password, decrypt_password, is_encrypted

class Storage:
    def _decrypt_server_password(self, server: Server) -> Server:
        if server.password and is_encrypted(server.password):
            server.password = decrypt_password(server.password)
        return server
    
    def get_servers(self, workspace_id: str) -> List[Server]:
        collection = get_collection("servers")
        docs = list(collection.find({"workspace_id": workspace_id}))
        servers = [Server.from_dict(doc) for doc in docs]
        return [self._decrypt_server_password(s) for s in servers]
    
    def get_server(self, server_id: str, workspace_id: str) -> Optional[Server]:
        collection = get_collection("servers")
        doc = collection.find_one({"_id": ObjectId(server_id), "workspace_id": workspace_id})
        if doc:
            server = Server.from_dict(doc)
            return self._decrypt_server_password(server)
        return None
    
    def get_server_with_password(self, server_id: str) -> Optional[Server]:
        collection = get_collection("servers")
        doc = collection.find_one({"_id": ObjectId(server_id)})
        if doc:
            server = Server.from_dict(doc)
            return self._decrypt_server_password(server)
        return None
    
    def create_server(self, server: Server) -> Server:
        collection = get_collection("servers")
        data = server.to_dict()
        if data.get("password"):
            data["password"] = encrypt_password(data["password"])
        result = collection.insert_one(data)
        server.id = str(result.inserted_id)
        return server
    
    def update_server(self, server_id: str, data: Dict[str, Any], workspace_id: str) -> Optional[Server]:
        collection = get_collection("servers")
        data["updated_at"] = datetime.now()
        if "password" in data and data["password"]:
            data["password"] = encrypt_password(data["password"])
        result = collection.find_one_and_update(
            {"_id": ObjectId(server_id), "workspace_id": workspace_id},
            {"$set": data},
            return_document=True
        )
        if result:
            server = Server.from_dict(result)
            return self._decrypt_server_password(server)
        return None
    
    def update_server_status(self, server_id: str, status: str) -> None:
        collection = get_collection("servers")
        collection.update_one(
            {"_id": ObjectId(server_id)},
            {"$set": {"status": status, "last_active": datetime.now()}}
        )
    
    def delete_server(self, server_id: str, workspace_id: str) -> bool:
        collection = get_collection("servers")
        result = collection.delete_one({"_id": ObjectId(server_id), "workspace_id": workspace_id})
        return result.deleted_count > 0
    
    def get_command_history(self, server_id: str, limit: int = 100) -> List[CommandHistory]:
        collection = get_collection("command_history")
        docs = list(collection.find({"server_id": server_id}).sort("executed_at", -1).limit(limit))
        return [CommandHistory.from_dict(doc) for doc in docs]
    
    def add_command_history(self, cmd: CommandHistory) -> CommandHistory:
        collection = get_collection("command_history")
        data = cmd.to_dict()
        result = collection.insert_one(data)
        cmd.id = str(result.inserted_id)
        return cmd
    
    def clear_command_history(self, server_id: str) -> None:
        collection = get_collection("command_history")
        collection.delete_many({"server_id": server_id})
    
    def get_screen_sessions(self, server_id: str) -> List[ScreenSession]:
        collection = get_collection("screen_sessions")
        docs = list(collection.find({"server_id": server_id}))
        return [ScreenSession.from_dict(doc) for doc in docs]
    
    def sync_screen_sessions(self, server_id: str, sessions: List[Dict[str, Any]]) -> List[ScreenSession]:
        collection = get_collection("screen_sessions")
        collection.delete_many({"server_id": server_id})
        
        result = []
        for sess in sessions:
            session = ScreenSession(
                server_id=server_id,
                name=sess["name"],
                pid=sess["pid"],
                status=sess["status"]
            )
            data = session.to_dict()
            insert_result = collection.insert_one(data)
            session.id = str(insert_result.inserted_id)
            result.append(session)
        return result
    
    def get_automation_tasks(self, workspace_id: str) -> List[AutomationTask]:
        collection = get_collection("automation_tasks")
        docs = list(collection.find({"workspace_id": workspace_id}))
        return [AutomationTask.from_dict(doc) for doc in docs]
    
    def get_automation_task(self, task_id: str) -> Optional[AutomationTask]:
        collection = get_collection("automation_tasks")
        doc = collection.find_one({"_id": ObjectId(task_id)})
        return AutomationTask.from_dict(doc) if doc else None
    
    def create_automation_task(self, task: AutomationTask) -> AutomationTask:
        collection = get_collection("automation_tasks")
        data = task.to_dict()
        result = collection.insert_one(data)
        task.id = str(result.inserted_id)
        return task
    
    def update_automation_task(self, task_id: str, data: Dict[str, Any]) -> Optional[AutomationTask]:
        collection = get_collection("automation_tasks")
        data["updated_at"] = datetime.now()
        result = collection.find_one_and_update(
            {"_id": ObjectId(task_id)},
            {"$set": data},
            return_document=True
        )
        return AutomationTask.from_dict(result) if result else None
    
    def delete_automation_task(self, task_id: str) -> bool:
        collection = get_collection("automation_tasks")
        result = collection.delete_one({"_id": ObjectId(task_id)})
        return result.deleted_count > 0
    
    def get_task_executions(self, task_id: Optional[str] = None, limit: int = 50) -> List[TaskExecution]:
        collection = get_collection("task_executions")
        query = {"task_id": task_id} if task_id else {}
        docs = list(collection.find(query).sort("created_at", -1).limit(limit))
        return [TaskExecution.from_dict(doc) for doc in docs]
    
    def create_task_execution(self, execution: TaskExecution) -> TaskExecution:
        collection = get_collection("task_executions")
        data = execution.to_dict()
        result = collection.insert_one(data)
        execution.id = str(result.inserted_id)
        return execution
    
    def update_task_execution(self, execution_id: str, data: Dict[str, Any]) -> Optional[TaskExecution]:
        collection = get_collection("task_executions")
        result = collection.find_one_and_update(
            {"_id": ObjectId(execution_id)},
            {"$set": data},
            return_document=True
        )
        return TaskExecution.from_dict(result) if result else None
    
    def get_command_snippets(self, workspace_id: str, server_id: Optional[str] = None) -> List[CommandSnippet]:
        collection = get_collection("command_snippets")
        query: Dict[str, Any] = {"workspace_id": workspace_id}
        if server_id:
            query["$or"] = [{"is_global": True}, {"server_id": server_id}]
        else:
            query["is_global"] = True
        docs = list(collection.find(query))
        return [CommandSnippet.from_dict(doc) for doc in docs]
    
    def create_command_snippet(self, snippet: CommandSnippet) -> CommandSnippet:
        collection = get_collection("command_snippets")
        data = snippet.to_dict()
        result = collection.insert_one(data)
        snippet.id = str(result.inserted_id)
        return snippet
    
    def update_command_snippet(self, snippet_id: str, data: Dict[str, Any]) -> Optional[CommandSnippet]:
        collection = get_collection("command_snippets")
        data["updated_at"] = datetime.now()
        result = collection.find_one_and_update(
            {"_id": ObjectId(snippet_id)},
            {"$set": data},
            return_document=True
        )
        return CommandSnippet.from_dict(result) if result else None
    
    def delete_command_snippet(self, snippet_id: str) -> bool:
        collection = get_collection("command_snippets")
        result = collection.delete_one({"_id": ObjectId(snippet_id)})
        return result.deleted_count > 0
    
    def increment_snippet_usage(self, snippet_id: str) -> None:
        collection = get_collection("command_snippets")
        collection.update_one(
            {"_id": ObjectId(snippet_id)},
            {"$inc": {"usage_count": 1}}
        )
    
    def create_server_metric(self, metric: ServerMetric) -> ServerMetric:
        collection = get_collection("server_metrics")
        data = metric.to_dict()
        result = collection.insert_one(data)
        metric.id = str(result.inserted_id)
        return metric
    
    def get_server_metrics(self, server_id: str, limit: int = 100) -> List[ServerMetric]:
        collection = get_collection("server_metrics")
        docs = list(collection.find({"server_id": server_id}).sort("timestamp", -1).limit(limit))
        return [ServerMetric.from_dict(doc) for doc in docs]
    
    def get_user_by_email(self, email: str) -> Optional[User]:
        collection = get_collection("users")
        doc = collection.find_one({"email": email.lower()})
        return User.from_dict(doc) if doc else None
    
    def get_user_by_id(self, user_id: str) -> Optional[User]:
        collection = get_collection("users")
        doc = collection.find_one({"_id": ObjectId(user_id)})
        return User.from_dict(doc) if doc else None
    
    def create_user(self, user: User) -> User:
        collection = get_collection("users")
        user.email = user.email.lower()
        data = user.to_dict()
        result = collection.insert_one(data)
        user.id = str(result.inserted_id)
        return user
    
    def get_workspace(self, workspace_id: str) -> Optional[Workspace]:
        collection = get_collection("workspaces")
        doc = collection.find_one({"_id": ObjectId(workspace_id)})
        return Workspace.from_dict(doc) if doc else None
    
    def create_workspace(self, workspace: Workspace) -> Workspace:
        collection = get_collection("workspaces")
        data = workspace.to_dict()
        result = collection.insert_one(data)
        workspace.id = str(result.inserted_id)
        return workspace
    
    def update_workspace(self, workspace_id: str, data: Dict[str, Any]) -> Optional[Workspace]:
        collection = get_collection("workspaces")
        result = collection.find_one_and_update(
            {"_id": ObjectId(workspace_id)},
            {"$set": data},
            return_document=True
        )
        return Workspace.from_dict(result) if result else None
    
    def update_user_workspace(self, user_id: str, workspace_id: str) -> None:
        collection = get_collection("users")
        collection.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"workspace_id": workspace_id}}
        )

storage = Storage()
