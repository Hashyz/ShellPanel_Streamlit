import os
from pymongo import MongoClient
from pymongo.database import Database
from datetime import datetime

_client = None
_db = None

def get_database() -> Database:
    global _client, _db
    if _db is None:
        mongo_uri = os.environ.get("MONGODB_URI", "mongodb://localhost:27017")
        _client = MongoClient(mongo_uri)
        _db = _client.get_database("shellpanel")
        create_indexes()
    return _db

def create_indexes():
    if _db is None:
        return
    _db.servers.create_index("workspace_id")
    _db.command_history.create_index([("server_id", 1), ("executed_at", -1)])
    _db.screen_sessions.create_index("server_id")
    _db.automation_tasks.create_index("workspace_id")
    _db.task_executions.create_index([("task_id", 1), ("created_at", -1)])
    _db.command_snippets.create_index("workspace_id")
    _db.server_metrics.create_index([("server_id", 1), ("timestamp", -1)])
    _db.server_alerts.create_index([("server_id", 1), ("acknowledged", 1)])
    _db.recordings.create_index([("server_id", 1), ("created_at", -1)])
    _db.log_streams.create_index("server_id")
    _db.log_entries.create_index([("stream_id", 1), ("timestamp", -1)])
    _db.users.create_index("email", unique=True)
    _db.workspaces.create_index("owner_id")

def get_collection(name: str):
    return get_database()[name]
