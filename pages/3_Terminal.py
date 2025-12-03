import streamlit as st
import sys
sys.path.insert(0, '.')

from src.components.theme import apply_theme
from src.utils.auth import is_authenticated, get_current_user
from src.utils.ssh_manager import ssh_manager
from src.database.storage import storage
from src.components.terminal import render_terminal, render_command_history

st.set_page_config(
    page_title="ShellPanel - Terminal",
    page_icon="💻",
    layout="wide"
)

apply_theme()

if not is_authenticated():
    st.switch_page("pages/1_Auth.py")

user = get_current_user()
if not user:
    st.switch_page("pages/1_Auth.py")

with st.sidebar:
    st.markdown(f"""
    <div style="padding: 16px 0; border-bottom: 1px solid #30363d; margin-bottom: 16px;">
        <div style="font-size: 18px; font-weight: 600; color: #e6edf3;">🖥️ ShellPanel</div>
    </div>
    """, unsafe_allow_html=True)
    
    st.page_link("pages/2_Dashboard.py", label="Dashboard", icon="🏠")
    st.page_link("pages/3_Terminal.py", label="Terminal", icon="💻")
    st.page_link("pages/4_Files.py", label="File Manager", icon="📁")
    st.page_link("pages/5_Monitoring.py", label="Monitoring", icon="📊")
    st.page_link("pages/6_Automation.py", label="Automation", icon="⚡")
    st.page_link("pages/7_Snippets.py", label="Snippets", icon="📋")
    st.page_link("pages/8_Sessions.py", label="Screen Sessions", icon="🖼️")

st.title("Terminal")

servers = storage.get_servers(user.workspace_id)
connected_servers = [s for s in servers if ssh_manager.is_connected(s.id)]

if not servers:
    st.warning("No servers configured. Go to Dashboard to add a server.")
    if st.button("Go to Dashboard"):
        st.switch_page("pages/2_Dashboard.py")
elif not connected_servers:
    st.warning("No servers connected. Connect to a server first.")
    
    st.subheader("Available Servers")
    for server in servers:
        col1, col2 = st.columns([4, 1])
        with col1:
            st.markdown(f"**{server.name}** - {server.username}@{server.host}:{server.port}")
        with col2:
            if st.button("Connect", key=f"connect_{server.id}"):
                full_server = storage.get_server_with_password(server.id)
                if full_server:
                    with st.spinner(f"Connecting to {server.name}..."):
                        success, message = ssh_manager.connect(
                            server.id, full_server.host, full_server.port, 
                            full_server.username, full_server.password
                        )
                        if success:
                            storage.update_server_status(server.id, "connected")
                            st.session_state["active_server"] = server.id
                            st.success(f"Connected to {server.name}")
                            st.rerun()
                        else:
                            st.error(f"Connection failed: {message}")
else:
    active_server_id = st.session_state.get("active_server")
    
    if not active_server_id or active_server_id not in [s.id for s in connected_servers]:
        active_server_id = connected_servers[0].id
        st.session_state["active_server"] = active_server_id
    
    active_server = next((s for s in connected_servers if s.id == active_server_id), connected_servers[0])
    
    server_options = {s.id: s.name for s in connected_servers}
    selected_server_id = st.selectbox(
        "Active Server",
        options=list(server_options.keys()),
        index=list(server_options.keys()).index(active_server_id),
        format_func=lambda x: server_options[x],
        key="server_selector"
    )
    
    if selected_server_id != active_server_id:
        st.session_state["active_server"] = selected_server_id
        st.rerun()
    
    active_server = next((s for s in connected_servers if s.id == selected_server_id), connected_servers[0])
    
    tab1, tab2 = st.tabs(["Terminal", "History"])
    
    with tab1:
        render_terminal(active_server.id, active_server.name)
    
    with tab2:
        render_command_history(active_server.id)
