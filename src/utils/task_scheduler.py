import os
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.jobstores.mongodb import MongoDBJobStore
from datetime import datetime
from typing import Dict, Optional
import threading

from src.database.storage import storage
from src.utils.ssh_manager import ssh_manager
from src.models.schemas import AutomationTask, TaskExecution

class TaskScheduler:
    _instance = None
    _lock = threading.Lock()
    
    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized = False
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return
        
        mongo_uri = os.environ.get("MONGODB_URI", "mongodb://localhost:27017")
        
        jobstores = {
            'default': MongoDBJobStore(
                database='shellpanel',
                collection='apscheduler_jobs',
                host=mongo_uri
            )
        }
        
        self.scheduler = BackgroundScheduler(jobstores=jobstores)
        self.jobs: Dict[str, str] = {}
        self.scheduler.start()
        self._load_existing_jobs()
        self._initialized = True
    
    def _load_existing_jobs(self) -> None:
        try:
            existing_jobs = self.scheduler.get_jobs()
            for job in existing_jobs:
                self.jobs[job.id] = job.id
        except Exception as e:
            print(f"Failed to load existing jobs: {e}")
    
    def add_scheduled_task(self, task: AutomationTask) -> bool:
        if not task.schedule or task.type != "scheduled":
            return False
        
        try:
            parts = task.schedule.split()
            if len(parts) == 5:
                minute, hour, day, month, day_of_week = parts
                trigger = CronTrigger(
                    minute=minute,
                    hour=hour,
                    day=day,
                    month=month,
                    day_of_week=day_of_week
                )
            elif len(parts) == 6:
                second, minute, hour, day, month, day_of_week = parts
                trigger = CronTrigger(
                    second=second,
                    minute=minute,
                    hour=hour,
                    day=day,
                    month=month,
                    day_of_week=day_of_week
                )
            else:
                return False
            
            job = self.scheduler.add_job(
                self._execute_task,
                trigger=trigger,
                args=[task.id],
                id=task.id,
                replace_existing=True
            )
            self.jobs[task.id] = job.id
            return True
        except Exception as e:
            print(f"Failed to schedule task {task.id}: {e}")
            return False
    
    def remove_scheduled_task(self, task_id: str) -> bool:
        try:
            if task_id in self.jobs:
                self.scheduler.remove_job(task_id)
                del self.jobs[task_id]
            return True
        except Exception:
            return False
    
    def pause_task(self, task_id: str) -> bool:
        try:
            if task_id in self.jobs:
                self.scheduler.pause_job(task_id)
            return True
        except Exception:
            return False
    
    def resume_task(self, task_id: str) -> bool:
        try:
            if task_id in self.jobs:
                self.scheduler.resume_job(task_id)
            return True
        except Exception:
            return False
    
    def _execute_task(self, task_id: str) -> None:
        task = storage.get_automation_task(task_id)
        if not task or not task.enabled:
            return
        
        for server_id in task.server_ids:
            execution = TaskExecution(
                task_id=task_id,
                server_id=server_id,
                status="running",
                started_at=datetime.now()
            )
            execution = storage.create_task_execution(execution)
            
            try:
                output_parts = []
                success = True
                
                for cmd in task.commands:
                    result, cmd_success = ssh_manager.execute_command(server_id, cmd)
                    output_parts.append(f"$ {cmd}\n{result}")
                    if not cmd_success:
                        success = False
                        break
                
                storage.update_task_execution(execution.id, {
                    "status": "completed" if success else "failed",
                    "output": "\n\n".join(output_parts),
                    "completed_at": datetime.now()
                })
            except Exception as e:
                storage.update_task_execution(execution.id, {
                    "status": "failed",
                    "error": str(e),
                    "completed_at": datetime.now()
                })
    
    def execute_task_now(self, task_id: str) -> bool:
        try:
            thread = threading.Thread(target=self._execute_task, args=[task_id])
            thread.start()
            return True
        except Exception:
            return False
    
    def load_all_tasks(self, workspace_id: str) -> None:
        tasks = storage.get_automation_tasks(workspace_id)
        for task in tasks:
            if task.type == "scheduled" and task.enabled and task.schedule:
                self.add_scheduled_task(task)
    
    def shutdown(self) -> None:
        self.scheduler.shutdown(wait=False)

task_scheduler = TaskScheduler()
