import streamlit as st
import time
from typing import List
from src.utils.ssh_manager import ssh_manager
from src.database.storage import storage

def render_screen_sessions(server_id: str):
    st.subheader("Screen Sessions")
    
    if not ssh_manager.is_connected(server_id):
        st.warning("Connect to the server to manage screen sessions")
        return
    
    watching_session = st.session_state.get("watching_session")
    if watching_session and watching_session.get("server_id") == server_id:
        render_live_view(server_id, watching_session.get("session"))
        return
    
    col1, col2 = st.columns([4, 1])
    with col2:
        if st.button("➕ New Session", key="new_session_btn"):
            st.session_state["show_session_form"] = True
        
        if st.button("🔄 Refresh", key="refresh_sessions"):
            sync_sessions(server_id)
            st.rerun()
    
    if st.session_state.get("show_session_form"):
        render_session_form(server_id)
    
    sessions = ssh_manager.get_screen_sessions(server_id)
    storage.sync_screen_sessions(server_id, sessions)
    
    if not sessions:
        st.info("No screen sessions running")
        return
    
    for session in sessions:
        render_session_card(server_id, session)

def render_live_view(server_id: str, session: dict):
    session_name = session.get("name", "Unknown")
    status = session.get("status", "detached")
    status_color = "#3fb950" if status == "attached" else "#8b949e"
    
    st.markdown(f"""
    <div style="display: flex; align-items: center; margin-bottom: 16px;">
        <span style="font-size: 20px; font-weight: 600; color: #e6edf3; margin-right: 12px;">
            {session_name}
        </span>
        <span style="
            display: inline-block;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: 600;
            background-color: {'rgba(63, 185, 80, 0.2)' if status == 'attached' else 'rgba(139, 148, 158, 0.2)'};
            color: {status_color};
            margin-right: 8px;
        ">{status.upper()}</span>
        <span style="
            display: inline-flex;
            align-items: center;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: 600;
            background-color: rgba(248, 81, 73, 0.2);
            color: #f85149;
            animation: pulse 1.5s infinite;
        ">
            <span style="
                width: 8px;
                height: 8px;
                background-color: #f85149;
                border-radius: 50%;
                margin-right: 6px;
                animation: blink 1s infinite;
            "></span>
            LIVE
        </span>
    </div>
    <style>
        @keyframes blink {{
            0%, 50% {{ opacity: 1; }}
            51%, 100% {{ opacity: 0.3; }}
        }}
        @keyframes pulse {{
            0%, 100% {{ opacity: 1; }}
            50% {{ opacity: 0.8; }}
        }}
    </style>
    """, unsafe_allow_html=True)
    
    col1, col2 = st.columns([1, 4])
    with col1:
        if st.button("⬅️ Stop Watching", key="stop_watching"):
            st.session_state["watching_session"] = None
            st.session_state["auto_refresh_live"] = False
            st.rerun()
    
    with col2:
        auto_refresh = st.checkbox(
            "Auto-refresh (every 2 seconds)",
            value=st.session_state.get("auto_refresh_live", True),
            key="auto_refresh_checkbox"
        )
        st.session_state["auto_refresh_live"] = auto_refresh
    
    output, error = ssh_manager.get_screen_output(server_id, session_name)
    
    if error:
        st.error(f"Failed to capture screen output: {error}")
    else:
        display_output = output.strip() if output.strip() else "(No output captured - session may be empty or waiting for input)"
        
        st.markdown(f"""
        <div style="
            background-color: #0d1117;
            border: 1px solid #30363d;
            border-radius: 8px;
            padding: 16px;
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
            font-size: 13px;
            line-height: 1.5;
            color: #c9d1d9;
            overflow-x: auto;
            white-space: pre-wrap;
            word-wrap: break-word;
            max-height: 500px;
            overflow-y: auto;
        "><pre style="margin: 0; white-space: pre-wrap;">{display_output}</pre></div>
        """, unsafe_allow_html=True)
    
    st.markdown(f"""
    <div style="margin-top: 12px; font-size: 12px; color: #8b949e;">
        PID: {session.get('pid', 'N/A')} | Last updated: {time.strftime('%H:%M:%S')}
    </div>
    """, unsafe_allow_html=True)
    
    if auto_refresh:
        time.sleep(2)
        st.rerun()

def render_session_form(server_id: str):
    with st.form("session_form"):
        st.markdown("### Create Screen Session")
        
        name = st.text_input("Session Name", placeholder="my-session")
        command = st.text_input("Initial Command (optional)", placeholder="tail -f /var/log/syslog")
        
        col1, col2 = st.columns(2)
        
        with col1:
            submitted = st.form_submit_button("Create", type="primary")
        
        with col2:
            cancelled = st.form_submit_button("Cancel")
        
        if submitted:
            if not name:
                st.error("Session name is required")
            else:
                success, message = ssh_manager.create_screen_session(server_id, name, command)
                if success:
                    st.success(message)
                    st.session_state["show_session_form"] = False
                    st.rerun()
                else:
                    st.error(message)
        
        if cancelled:
            st.session_state["show_session_form"] = False
            st.rerun()

def render_session_card(server_id: str, session: dict):
    status = session.get("status", "detached")
    status_color = "#3fb950" if status == "attached" else "#8b949e"
    
    with st.container():
        col1, col2, col3 = st.columns([4, 1, 1])
        
        with col1:
            st.markdown(f"""
            <div style="margin-bottom: 4px;">
                <span style="color: {status_color}; margin-right: 8px;">●</span>
                <span style="font-size: 14px; font-weight: 600; color: #e6edf3;">{session.get('name', 'Unknown')}</span>
                <span style="
                    display: inline-block;
                    padding: 2px 6px;
                    border-radius: 4px;
                    font-size: 10px;
                    font-weight: 600;
                    margin-left: 8px;
                    background-color: {'rgba(63, 185, 80, 0.2)' if status == 'attached' else 'rgba(139, 148, 158, 0.2)'};
                    color: {status_color};
                ">{status.upper()}</span>
            </div>
            <div style="font-family: monospace; font-size: 12px; color: #8b949e;">
                PID: {session.get('pid', 'N/A')}
            </div>
            """, unsafe_allow_html=True)
        
        with col2:
            if st.button("👁️", key=f"watch_session_{session.get('name', '')}_{session.get('pid', 0)}", help="Watch Live"):
                st.session_state["watching_session"] = {
                    "server_id": server_id,
                    "session": session
                }
                st.session_state["auto_refresh_live"] = True
                st.rerun()
        
        with col3:
            if st.button("🗑️", key=f"kill_session_{session.get('name', '')}_{session.get('pid', 0)}", help="Kill Session"):
                success, message = ssh_manager.kill_screen_session(server_id, session.get("name", ""))
                if success:
                    st.success(message)
                    st.rerun()
                else:
                    st.error(message)
        
        st.markdown("---")

def sync_sessions(server_id: str):
    if ssh_manager.is_connected(server_id):
        sessions = ssh_manager.get_screen_sessions(server_id)
        storage.sync_screen_sessions(server_id, sessions)
