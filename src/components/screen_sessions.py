import streamlit as st
from typing import List
from src.utils.ssh_manager import ssh_manager
from src.database.storage import storage

def render_screen_sessions(server_id: str):
    st.subheader("Screen Sessions")
    
    if not ssh_manager.is_connected(server_id):
        st.warning("Connect to the server to manage screen sessions")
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
        col1, col2 = st.columns([4, 1])
        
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
