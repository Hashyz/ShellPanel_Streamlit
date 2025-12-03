import streamlit as st
from datetime import datetime
from typing import List
from src.database.storage import storage
from src.models.schemas import AutomationTask, Server
from src.utils.task_scheduler import task_scheduler

def render_automation_panel(workspace_id: str, servers: List[Server]):
    st.subheader("Automation Tasks")
    
    col1, col2 = st.columns([4, 1])
    with col2:
        if st.button("➕ New Task", key="new_task_btn"):
            st.session_state["show_task_form"] = True
    
    if st.session_state.get("show_task_form"):
        render_task_form(workspace_id, servers)
    
    tasks = storage.get_automation_tasks(workspace_id)
    
    if not tasks:
        st.info("No automation tasks yet. Create one to get started!")
        return
    
    for task in tasks:
        render_task_card(task, servers)
    
    st.markdown("---")
    st.subheader("Execution History")
    render_execution_history()

def render_task_form(workspace_id: str, servers: List[Server], edit_task: "AutomationTask | None" = None):
    with st.form("task_form"):
        st.markdown("### " + ("Edit Task" if edit_task else "Create New Task"))
        
        name = st.text_input("Task Name", value=edit_task.name if edit_task else "")
        description = st.text_area("Description", value=edit_task.description if edit_task else "")
        
        task_type = st.selectbox(
            "Task Type",
            options=["template", "scheduled", "batch"],
            index=["template", "scheduled", "batch"].index(edit_task.type) if edit_task else 0,
            format_func=lambda x: {"template": "Template (Manual)", "scheduled": "Scheduled (Cron)", "batch": "Batch (Parallel)"}[x]
        )
        
        schedule = None
        if task_type == "scheduled":
            st.markdown("**Cron Schedule Format:** `minute hour day month day_of_week`")
            schedule = st.text_input(
                "Schedule",
                value=edit_task.schedule if edit_task and edit_task.schedule else "0 2 * * *",
                help="Example: '0 2 * * *' = Daily at 2 AM"
            )
        
        server_options = {s.id: s.name for s in servers}
        selected_servers = st.multiselect(
            "Target Servers",
            options=list(server_options.keys()),
            default=edit_task.server_ids if edit_task else [],
            format_func=lambda x: server_options.get(x, x)
        )
        
        commands_text = st.text_area(
            "Commands (one per line)",
            value="\n".join(edit_task.commands) if edit_task else "",
            height=150,
            help="Enter each command on a new line"
        )
        
        col1, col2 = st.columns(2)
        
        with col1:
            submitted = st.form_submit_button("Save Task", type="primary")
        
        with col2:
            cancelled = st.form_submit_button("Cancel")
        
        if submitted:
            if not name:
                st.error("Task name is required")
            elif not selected_servers:
                st.error("Select at least one server")
            elif not commands_text.strip():
                st.error("At least one command is required")
            else:
                commands = [cmd.strip() for cmd in commands_text.split("\n") if cmd.strip()]
                
                if edit_task:
                    storage.update_automation_task(edit_task.id, {
                        "name": name,
                        "description": description,
                        "type": task_type,
                        "schedule": schedule,
                        "commands": commands,
                        "server_ids": selected_servers
                    })
                    
                    if task_type == "scheduled" and schedule:
                        updated_task = storage.get_automation_task(edit_task.id)
                        if updated_task:
                            task_scheduler.add_scheduled_task(updated_task)
                    
                    st.success("Task updated!")
                else:
                    task = AutomationTask(
                        name=name,
                        description=description,
                        type=task_type,
                        schedule=schedule,
                        commands=commands,
                        server_ids=selected_servers,
                        workspace_id=workspace_id
                    )
                    task = storage.create_automation_task(task)
                    
                    if task_type == "scheduled" and schedule:
                        task_scheduler.add_scheduled_task(task)
                    
                    st.success("Task created!")
                
                st.session_state["show_task_form"] = False
                st.rerun()
        
        if cancelled:
            st.session_state["show_task_form"] = False
            st.rerun()

def render_task_card(task: AutomationTask, servers: List[Server]):
    server_map = {s.id: s.name for s in servers}
    type_colors = {
        "template": ("#58a6ff", "rgba(88, 166, 255, 0.2)"),
        "scheduled": ("#a371f7", "rgba(163, 113, 247, 0.2)"),
        "batch": ("#d29922", "rgba(210, 153, 34, 0.2)")
    }
    color, bg = type_colors.get(task.type, ("#8b949e", "rgba(139, 148, 158, 0.2)"))
    
    with st.container():
        col1, col2 = st.columns([4, 2])
        
        with col1:
            st.markdown(f"""
            <div style="margin-bottom: 8px;">
                <span style="font-size: 16px; font-weight: 600; color: #e6edf3;">{task.name}</span>
                <span style="
                    display: inline-block;
                    padding: 2px 8px;
                    border-radius: 4px;
                    font-size: 11px;
                    font-weight: 600;
                    margin-left: 8px;
                    background-color: {bg};
                    color: {color};
                ">{task.type.upper()}</span>
                <span style="
                    display: inline-block;
                    padding: 2px 8px;
                    border-radius: 4px;
                    font-size: 11px;
                    font-weight: 600;
                    margin-left: 8px;
                    background-color: {'rgba(63, 185, 80, 0.2)' if task.enabled else 'rgba(139, 148, 158, 0.2)'};
                    color: {'#3fb950' if task.enabled else '#8b949e'};
                ">{'ENABLED' if task.enabled else 'DISABLED'}</span>
            </div>
            """, unsafe_allow_html=True)
            
            if task.description:
                st.markdown(f"<div style='color: #8b949e; font-size: 13px;'>{task.description}</div>", unsafe_allow_html=True)
            
            if task.schedule:
                st.markdown(f"<div style='font-family: monospace; color: #58a6ff; font-size: 12px;'>⏰ {task.schedule}</div>", unsafe_allow_html=True)
            
            server_names = [server_map.get(sid, sid) for sid in task.server_ids]
            st.markdown(f"<div style='color: #8b949e; font-size: 12px;'>Servers: {', '.join(server_names)}</div>", unsafe_allow_html=True)
        
        with col2:
            btn_cols = st.columns(4)
            
            with btn_cols[0]:
                if st.button("▶️", key=f"run_task_{task.id}", help="Run Now"):
                    task_scheduler.execute_task_now(task.id)
                    st.success(f"Task '{task.name}' queued for execution")
                    st.rerun()
            
            with btn_cols[1]:
                if task.enabled:
                    if st.button("⏸️", key=f"pause_task_{task.id}", help="Disable"):
                        storage.update_automation_task(task.id, {"enabled": False})
                        task_scheduler.pause_task(task.id)
                        st.rerun()
                else:
                    if st.button("▶️", key=f"resume_task_{task.id}", help="Enable"):
                        storage.update_automation_task(task.id, {"enabled": True})
                        task_scheduler.resume_task(task.id)
                        st.rerun()
            
            with btn_cols[2]:
                if st.button("✏️", key=f"edit_task_{task.id}", help="Edit"):
                    st.session_state["editing_task"] = task.id
                    st.rerun()
            
            with btn_cols[3]:
                if st.button("🗑️", key=f"delete_task_{task.id}", help="Delete"):
                    storage.delete_automation_task(task.id)
                    task_scheduler.remove_scheduled_task(task.id)
                    st.success("Task deleted")
                    st.rerun()
        
        with st.expander("Commands"):
            for i, cmd in enumerate(task.commands, 1):
                st.code(f"{i}. {cmd}", language="bash")
        
        st.markdown("---")

def render_execution_history():
    executions = storage.get_task_executions(limit=20)
    
    if not executions:
        st.info("No execution history yet")
        return
    
    for exec in executions:
        task = storage.get_automation_task(exec.task_id)
        task_name = task.name if task else "Unknown Task"
        
        status_colors = {
            "pending": ("#d29922", "rgba(210, 153, 34, 0.2)"),
            "running": ("#58a6ff", "rgba(88, 166, 255, 0.2)"),
            "completed": ("#3fb950", "rgba(63, 185, 80, 0.2)"),
            "failed": ("#f85149", "rgba(248, 81, 73, 0.2)")
        }
        color, bg = status_colors.get(exec.status, ("#8b949e", "rgba(139, 148, 158, 0.2)"))
        
        with st.expander(f"{task_name} - {exec.created_at.strftime('%Y-%m-%d %H:%M:%S')}"):
            st.markdown(f"""
            <span style="
                display: inline-block;
                padding: 2px 8px;
                border-radius: 4px;
                font-size: 11px;
                font-weight: 600;
                background-color: {bg};
                color: {color};
            ">{exec.status.upper()}</span>
            """, unsafe_allow_html=True)
            
            if exec.output:
                st.code(exec.output, language="bash")
            
            if exec.error:
                st.error(exec.error)
