import streamlit as st
import sys
sys.path.insert(0, '.')

from src.components.theme import apply_theme
from src.utils.auth import is_authenticated, get_current_user
from src.utils.ssh_manager import ssh_manager
from src.database.storage import storage
from src.components.snippets import render_snippets

st.set_page_config(
    page_title="ShellPanel - Command Snippets",
    page_icon="📋",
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

st.title("Command Snippets")

st.markdown("""
<div style="background-color: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
    <p style="color: #8b949e; margin: 0;">
        Save and organize your frequently used commands. Snippets can be quickly inserted into the terminal for faster workflow.
    </p>
</div>
""", unsafe_allow_html=True)

servers = storage.get_servers(user.workspace_id)
connected_servers = [s for s in servers if ssh_manager.is_connected(s.id)]

active_server_id = None
if connected_servers:
    active_server_id = st.session_state.get("active_server")
    if not active_server_id or active_server_id not in [s.id for s in connected_servers]:
        active_server_id = connected_servers[0].id

def handle_insert(command):
    st.session_state["insert_command"] = command
    st.success(f"Command copied! Go to Terminal to paste.")

render_snippets(user.workspace_id, active_server_id or "", on_insert=handle_insert)
