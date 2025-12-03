DARK_THEME_CSS = """
<style>
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap');
    
    :root {
        --bg-primary: #0d1117;
        --bg-secondary: #161b22;
        --bg-tertiary: #21262d;
        --border-color: #30363d;
        --text-primary: #e6edf3;
        --text-secondary: #8b949e;
        --accent-green: #3fb950;
        --accent-red: #f85149;
        --accent-yellow: #d29922;
        --accent-blue: #58a6ff;
        --accent-purple: #a371f7;
    }
    
    /* Hide default Streamlit page navigation */
    [data-testid="stSidebarNav"] {
        display: none !important;
    }
    
    .stApp {
        background-color: var(--bg-primary);
    }
    
    .stApp > header {
        background-color: var(--bg-secondary) !important;
    }
    
    .stSidebar {
        background-color: var(--bg-secondary) !important;
    }
    
    .stSidebar [data-testid="stSidebarContent"] {
        background-color: var(--bg-secondary) !important;
    }
    
    h1, h2, h3, h4, h5, h6 {
        color: var(--text-primary) !important;
        font-family: 'Inter', sans-serif !important;
    }
    
    p, span, label, div {
        color: var(--text-primary);
    }
    
    .stTextInput > div > div > input {
        background-color: var(--bg-tertiary) !important;
        border: 1px solid var(--border-color) !important;
        color: var(--text-primary) !important;
        font-family: 'JetBrains Mono', monospace !important;
    }
    
    .stTextArea > div > div > textarea {
        background-color: var(--bg-tertiary) !important;
        border: 1px solid var(--border-color) !important;
        color: var(--text-primary) !important;
        font-family: 'JetBrains Mono', monospace !important;
    }
    
    .stSelectbox > div > div {
        background-color: var(--bg-tertiary) !important;
        border: 1px solid var(--border-color) !important;
    }
    
    .stButton > button {
        background-color: var(--accent-green) !important;
        color: #ffffff !important;
        border: none !important;
        font-weight: 600 !important;
        border-radius: 6px !important;
        transition: all 0.2s ease !important;
    }
    
    .stButton > button:hover {
        background-color: #2ea043 !important;
        transform: translateY(-1px);
    }
    
    .secondary-btn > button {
        background-color: var(--bg-tertiary) !important;
        border: 1px solid var(--border-color) !important;
        color: var(--text-primary) !important;
    }
    
    .danger-btn > button {
        background-color: var(--accent-red) !important;
    }
    
    .terminal-output {
        background-color: #0d1117;
        border: 1px solid var(--border-color);
        border-radius: 8px;
        padding: 16px;
        font-family: 'JetBrains Mono', monospace;
        font-size: 13px;
        line-height: 1.6;
        color: var(--text-primary);
        overflow-x: auto;
        white-space: pre-wrap;
        max-height: 500px;
        overflow-y: auto;
    }
    
    .server-card {
        background-color: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: 8px;
        padding: 16px;
        margin-bottom: 12px;
        transition: border-color 0.2s ease;
    }
    
    .server-card:hover {
        border-color: var(--accent-blue);
    }
    
    .server-card.connected {
        border-left: 3px solid var(--accent-green);
    }
    
    .server-card.disconnected {
        border-left: 3px solid var(--accent-red);
    }
    
    .status-badge {
        display: inline-block;
        padding: 4px 12px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 600;
        text-transform: uppercase;
    }
    
    .status-connected {
        background-color: rgba(63, 185, 80, 0.2);
        color: var(--accent-green);
    }
    
    .status-disconnected {
        background-color: rgba(248, 81, 73, 0.2);
        color: var(--accent-red);
    }
    
    .metric-card {
        background-color: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: 8px;
        padding: 20px;
        text-align: center;
    }
    
    .metric-value {
        font-size: 32px;
        font-weight: 700;
        color: var(--accent-blue);
        font-family: 'JetBrains Mono', monospace;
    }
    
    .metric-label {
        font-size: 14px;
        color: var(--text-secondary);
        margin-top: 8px;
    }
    
    .file-item {
        display: flex;
        align-items: center;
        padding: 8px 12px;
        border-radius: 6px;
        cursor: pointer;
        transition: background-color 0.2s ease;
    }
    
    .file-item:hover {
        background-color: var(--bg-tertiary);
    }
    
    .file-icon {
        margin-right: 12px;
        color: var(--text-secondary);
    }
    
    .breadcrumb {
        display: flex;
        align-items: center;
        padding: 12px 16px;
        background-color: var(--bg-secondary);
        border-radius: 6px;
        margin-bottom: 16px;
        font-family: 'JetBrains Mono', monospace;
        font-size: 13px;
    }
    
    .breadcrumb-separator {
        margin: 0 8px;
        color: var(--text-secondary);
    }
    
    .task-card {
        background-color: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: 8px;
        padding: 16px;
        margin-bottom: 12px;
    }
    
    .task-type-badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
    }
    
    .task-type-template {
        background-color: rgba(88, 166, 255, 0.2);
        color: var(--accent-blue);
    }
    
    .task-type-scheduled {
        background-color: rgba(163, 113, 247, 0.2);
        color: var(--accent-purple);
    }
    
    .task-type-batch {
        background-color: rgba(210, 153, 34, 0.2);
        color: var(--accent-yellow);
    }
    
    .snippet-card {
        background-color: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: 8px;
        padding: 12px 16px;
        margin-bottom: 8px;
        cursor: pointer;
        transition: all 0.2s ease;
    }
    
    .snippet-card:hover {
        border-color: var(--accent-blue);
        background-color: var(--bg-tertiary);
    }
    
    .snippet-command {
        font-family: 'JetBrains Mono', monospace;
        font-size: 13px;
        color: var(--accent-green);
        background-color: var(--bg-primary);
        padding: 8px 12px;
        border-radius: 4px;
        margin-top: 8px;
    }
    
    .session-card {
        background-color: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: 8px;
        padding: 12px 16px;
        margin-bottom: 8px;
    }
    
    .session-attached {
        border-left: 3px solid var(--accent-green);
    }
    
    .session-detached {
        border-left: 3px solid var(--text-secondary);
    }
    
    .alert-card {
        padding: 12px 16px;
        border-radius: 6px;
        margin-bottom: 8px;
    }
    
    .alert-warning {
        background-color: rgba(210, 153, 34, 0.2);
        border: 1px solid var(--accent-yellow);
    }
    
    .alert-critical {
        background-color: rgba(248, 81, 73, 0.2);
        border: 1px solid var(--accent-red);
    }
    
    .stDataFrame {
        background-color: var(--bg-secondary) !important;
    }
    
    .stDataFrame td, .stDataFrame th {
        background-color: var(--bg-secondary) !important;
        color: var(--text-primary) !important;
        border-color: var(--border-color) !important;
    }
    
    [data-testid="stMetricValue"] {
        color: var(--accent-blue) !important;
    }
    
    [data-testid="stMetricDelta"] svg {
        stroke: var(--accent-green) !important;
    }
    
    .stTabs [data-baseweb="tab-list"] {
        background-color: var(--bg-secondary);
        border-radius: 8px;
        padding: 4px;
    }
    
    .stTabs [data-baseweb="tab"] {
        color: var(--text-secondary) !important;
    }
    
    .stTabs [aria-selected="true"] {
        color: var(--text-primary) !important;
        background-color: var(--bg-tertiary) !important;
    }
    
    .stExpander {
        background-color: var(--bg-secondary) !important;
        border: 1px solid var(--border-color) !important;
    }
    
    .stExpander > div > div > div > div {
        color: var(--text-primary) !important;
    }
    
    [data-testid="stForm"] {
        background-color: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: 8px;
        padding: 20px;
    }
    
    .stProgress > div > div > div {
        background-color: var(--accent-green) !important;
    }
    
    hr {
        border-color: var(--border-color) !important;
    }
    
    ::-webkit-scrollbar {
        width: 8px;
        height: 8px;
    }
    
    ::-webkit-scrollbar-track {
        background: var(--bg-primary);
    }
    
    ::-webkit-scrollbar-thumb {
        background: var(--border-color);
        border-radius: 4px;
    }
    
    ::-webkit-scrollbar-thumb:hover {
        background: var(--text-secondary);
    }
</style>
"""

def apply_theme():
    import streamlit as st
    st.markdown(DARK_THEME_CSS, unsafe_allow_html=True)
