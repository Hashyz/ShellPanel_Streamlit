import streamlit as st
import sys
sys.path.insert(0, '.')

from src.components.theme import apply_theme
from src.utils.auth import is_authenticated, get_current_user
from src.database.storage import storage
from src.components.automation import render_automation_panel
from src.utils.task_scheduler import task_scheduler

st.set_page_config(
    page_title="ShellPanel - Automation",
    page_icon="⚡",
    layout="wide"
)

apply_theme()

if not is_authenticated():
    st.switch_page("pages/1_Auth.py")

user = get_current_user()
if not user:
    st.switch_page("pages/1_Auth.py")

task_scheduler.load_all_tasks(user.workspace_id)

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

st.title("Automation")

st.markdown("""
<div style="background-color: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
    <h4 style="margin: 0 0 8px 0; color: #e6edf3;">Task Types</h4>
    <div style="display: flex; gap: 20px; flex-wrap: wrap;">
        <div>
            <span style="background-color: rgba(88, 166, 255, 0.2); color: #58a6ff; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">TEMPLATE</span>
            <span style="color: #8b949e; font-size: 13px; margin-left: 8px;">Manual execution, sequential commands</span>
        </div>
        <div>
            <span style="background-color: rgba(163, 113, 247, 0.2); color: #a371f7; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">SCHEDULED</span>
            <span style="color: #8b949e; font-size: 13px; margin-left: 8px;">Automatic cron-based execution</span>
        </div>
        <div>
            <span style="background-color: rgba(210, 153, 34, 0.2); color: #d29922; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">BATCH</span>
            <span style="color: #8b949e; font-size: 13px; margin-left: 8px;">Parallel execution across servers</span>
        </div>
    </div>
</div>
""", unsafe_allow_html=True)

servers = storage.get_servers(user.workspace_id)

if not servers:
    st.warning("No servers configured. Add servers first to create automation tasks.")
    if st.button("Go to Dashboard"):
        st.switch_page("pages/2_Dashboard.py")
else:
    render_automation_panel(user.workspace_id, servers)
