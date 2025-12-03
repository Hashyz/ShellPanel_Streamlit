import streamlit as st
import sys
sys.path.insert(0, '.')

from src.components.theme import apply_theme
from src.utils.auth import is_authenticated

st.set_page_config(
    page_title="ShellPanel - SSH Automation Panel",
    page_icon="🖥️",
    layout="wide",
    initial_sidebar_state="collapsed"
)

apply_theme()

st.markdown("""
<style>
    /* Hide all sidebar elements */
    [data-testid="stSidebar"],
    [data-testid="collapsedControl"],
    [data-testid="stSidebarCollapsedControl"],
    section[data-testid="stSidebar"],
    div[data-testid="stSidebarCollapsedControl"],
    .css-1cypcdb,
    .css-18e3th9,
    .css-164nlkn,
    button[kind="headerNoPadding"] {
        display: none !important;
        visibility: hidden !important;
        width: 0 !important;
        height: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        overflow: hidden !important;
    }
    
    /* Hide the collapse arrow button */
    button[data-testid="baseButton-headerNoPadding"],
    [data-testid="stSidebarNavItems"],
    .st-emotion-cache-1cypcdb {
        display: none !important;
    }
</style>
""", unsafe_allow_html=True)

if is_authenticated():
    st.switch_page("pages/2_Dashboard.py")
else:
    st.markdown("""
    <style>
        .main-hero {
            text-align: center;
            padding: 60px 20px;
        }
        .main-title {
            font-size: 64px;
            font-weight: 700;
            margin-bottom: 16px;
            background: linear-gradient(135deg, #58a6ff 0%, #3fb950 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .main-subtitle {
            font-size: 24px;
            color: #8b949e;
            margin-bottom: 40px;
        }
        .feature-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-top: 40px;
        }
        .feature-card {
            background-color: #161b22;
            border: 1px solid #30363d;
            border-radius: 12px;
            padding: 24px;
            text-align: left;
        }
        .feature-icon {
            font-size: 32px;
            margin-bottom: 12px;
        }
        .feature-title {
            font-size: 18px;
            font-weight: 600;
            color: #e6edf3;
            margin-bottom: 8px;
        }
        .feature-desc {
            font-size: 14px;
            color: #8b949e;
        }
    </style>
    
    <div class="main-hero">
        <div class="main-title">🖥️ ShellPanel</div>
        <div class="main-subtitle">SSH Automation Panel for Remote Server Management</div>
    </div>
    """, unsafe_allow_html=True)
    
    col1, col2, col3 = st.columns([1, 2, 1])
    with col2:
        if st.button("🚀 Get Started", type="primary", use_container_width=True):
            st.switch_page("pages/1_Auth.py")
    
    st.markdown("""
    <div class="feature-grid">
        <div class="feature-card">
            <div class="feature-icon">💻</div>
            <div class="feature-title">Terminal Access</div>
            <div class="feature-desc">Execute commands on remote servers with real-time output and command history tracking.</div>
        </div>
        <div class="feature-card">
            <div class="feature-icon">📁</div>
            <div class="feature-title">File Manager</div>
            <div class="feature-desc">Browse, edit, upload, and download files directly from your servers via SFTP.</div>
        </div>
        <div class="feature-card">
            <div class="feature-icon">📊</div>
            <div class="feature-title">Server Monitoring</div>
            <div class="feature-desc">Real-time CPU, memory, disk usage monitoring with historical charts and alerts.</div>
        </div>
        <div class="feature-card">
            <div class="feature-icon">⚡</div>
            <div class="feature-title">Automation</div>
            <div class="feature-desc">Schedule tasks, create templates, and run batch operations across multiple servers.</div>
        </div>
        <div class="feature-card">
            <div class="feature-icon">📋</div>
            <div class="feature-title">Command Snippets</div>
            <div class="feature-desc">Save and organize frequently used commands for quick access and reuse.</div>
        </div>
        <div class="feature-card">
            <div class="feature-icon">🖼️</div>
            <div class="feature-title">Screen Sessions</div>
            <div class="feature-desc">Manage persistent screen sessions for long-running processes.</div>
        </div>
    </div>
    
    <div style="text-align: center; margin-top: 60px; padding: 20px; color: #8b949e; font-size: 14px;">
        <p>Built with Python Streamlit | Secure SSH Management</p>
    </div>
    """, unsafe_allow_html=True)
