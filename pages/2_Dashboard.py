import streamlit as st
import sys
sys.path.insert(0, '.')

from src.components.theme import apply_theme
from src.utils.auth import is_authenticated, get_current_user, logout
from src.utils.ssh_manager import ssh_manager
from src.database.storage import storage
from src.models.schemas import Server
from src.components.server_card import render_server_card

st.set_page_config(
    page_title="ShellPanel - Dashboard",
    page_icon="🖥️",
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
        <div style="font-size: 12px; color: #8b949e; margin-top: 4px;">Welcome, {user.name}</div>
    </div>
    """, unsafe_allow_html=True)
    
    st.page_link("pages/2_Dashboard.py", label="Dashboard", icon="🏠")
    st.page_link("pages/3_Terminal.py", label="Terminal", icon="💻")
    st.page_link("pages/4_Files.py", label="File Manager", icon="📁")
    st.page_link("pages/5_Monitoring.py", label="Monitoring", icon="📊")
    st.page_link("pages/6_Automation.py", label="Automation", icon="⚡")
    st.page_link("pages/7_Snippets.py", label="Snippets", icon="📋")
    st.page_link("pages/8_Sessions.py", label="Screen Sessions", icon="🖼️")
    
    st.markdown("---")
    
    if st.button("🚪 Logout", use_container_width=True):
        for server in storage.get_servers(user.workspace_id):
            ssh_manager.disconnect(server.id)
        logout()
        st.switch_page("pages/1_Auth.py")

st.title("Dashboard")

col1, col2, col3 = st.columns(3)

servers = storage.get_servers(user.workspace_id)
connected_count = sum(1 for s in servers if ssh_manager.is_connected(s.id))

with col1:
    st.metric(label="Total Servers", value=len(servers))

with col2:
    st.metric(label="Connected", value=connected_count)

with col3:
    st.metric(label="Disconnected", value=len(servers) - connected_count)

st.markdown("---")

col1, col2 = st.columns([4, 1])

with col1:
    st.subheader("Servers")

with col2:
    if st.button("➕ Add Server", type="primary"):
        st.session_state["show_add_server"] = True

if st.session_state.get("show_add_server"):
    with st.form("add_server_form"):
        st.markdown("### Add New Server")
        
        col1, col2 = st.columns(2)
        
        with col1:
            name = st.text_input("Server Name", placeholder="My Server")
            host = st.text_input("Host", placeholder="192.168.1.1 or hostname")
            username = st.text_input("Username", placeholder="root")
        
        with col2:
            port = st.number_input("Port", value=22, min_value=1, max_value=65535)
            password = st.text_input("Password", type="password", placeholder="SSH password")
        
        st.markdown("---")
        st.markdown("#### Tunnel Settings (Optional)")
        st.caption("Use tunneling to connect via HTTPS when direct SSH is blocked")
        
        use_tunnel = st.checkbox("Enable Tunnel Connection")
        
        if use_tunnel:
            tcol1, tcol2 = st.columns(2)
            with tcol1:
                tunnel_url = st.text_input("Tunnel URL", placeholder="https://your-tunnel.trycloudflare.com")
            with tcol2:
                tunnel_type = st.selectbox("Tunnel Type", ["cloudflare", "ngrok", "https_proxy"])
        else:
            tunnel_url = ""
            tunnel_type = "cloudflare"
        
        col1, col2 = st.columns(2)
        
        with col1:
            submitted = st.form_submit_button("Add Server", type="primary")
        
        with col2:
            cancelled = st.form_submit_button("Cancel")
        
        if submitted:
            if not name or not host or not username or not password:
                st.error("Please fill in all required fields")
            elif use_tunnel and not tunnel_url:
                st.error("Please enter a tunnel URL when tunnel is enabled")
            else:
                server = Server(
                    name=name,
                    host=host,
                    port=port,
                    username=username,
                    password=password,
                    workspace_id=user.workspace_id,
                    use_tunnel=use_tunnel,
                    tunnel_url=tunnel_url,
                    tunnel_type=tunnel_type
                )
                storage.create_server(server)
                st.success(f"Server '{name}' added successfully!")
                st.session_state["show_add_server"] = False
                st.rerun()
        
        if cancelled:
            st.session_state["show_add_server"] = False
            st.rerun()

if st.session_state.get("editing_server"):
    server = storage.get_server(st.session_state["editing_server"], user.workspace_id)
    if server:
        with st.form("edit_server_form"):
            st.markdown(f"### Edit Server: {server.name}")
            
            col1, col2 = st.columns(2)
            
            with col1:
                name = st.text_input("Server Name", value=server.name)
                host = st.text_input("Host", value=server.host)
                username = st.text_input("Username", value=server.username)
            
            with col2:
                port = st.number_input("Port", value=server.port, min_value=1, max_value=65535)
                password = st.text_input("New Password (leave empty to keep current)", type="password")
            
            st.markdown("---")
            st.markdown("#### Tunnel Settings")
            
            use_tunnel = st.checkbox("Enable Tunnel Connection", value=server.use_tunnel)
            
            if use_tunnel:
                tcol1, tcol2 = st.columns(2)
                with tcol1:
                    tunnel_url = st.text_input("Tunnel URL", value=server.tunnel_url, placeholder="https://your-tunnel.trycloudflare.com")
                with tcol2:
                    tunnel_types = ["cloudflare", "ngrok", "https_proxy"]
                    tunnel_idx = tunnel_types.index(server.tunnel_type) if server.tunnel_type in tunnel_types else 0
                    tunnel_type = st.selectbox("Tunnel Type", tunnel_types, index=tunnel_idx)
            else:
                tunnel_url = ""
                tunnel_type = server.tunnel_type
            
            col1, col2 = st.columns(2)
            
            with col1:
                submitted = st.form_submit_button("Save Changes", type="primary")
            
            with col2:
                cancelled = st.form_submit_button("Cancel")
            
            if submitted:
                update_data = {
                    "name": name,
                    "host": host,
                    "port": port,
                    "username": username,
                    "use_tunnel": use_tunnel,
                    "tunnel_url": tunnel_url,
                    "tunnel_type": tunnel_type
                }
                if password:
                    update_data["password"] = password
                
                storage.update_server(server.id, update_data, user.workspace_id)
                st.success("Server updated!")
                del st.session_state["editing_server"]
                st.rerun()
            
            if cancelled:
                del st.session_state["editing_server"]
                st.rerun()

if not servers:
    st.info("No servers yet. Add your first server to get started!")
else:
    def handle_connect(server_id):
        server = storage.get_server_with_password(server_id)
        if server:
            with st.spinner(f"Connecting to {server.name}..." + (" (via tunnel)" if server.use_tunnel else "")):
                success, message = ssh_manager.connect(
                    server.id, server.host, server.port, server.username, server.password,
                    use_tunnel=server.use_tunnel,
                    tunnel_url=server.tunnel_url,
                    tunnel_type=server.tunnel_type
                )
                if success:
                    storage.update_server_status(server_id, "connected")
                    st.success(f"Connected to {server.name}" + (" via tunnel" if server.use_tunnel else ""))
                else:
                    st.error(f"Connection failed: {message}")
        st.rerun()
    
    def handle_disconnect(server_id):
        ssh_manager.disconnect(server_id)
        storage.update_server_status(server_id, "disconnected")
        st.success("Disconnected")
        st.rerun()
    
    def handle_terminal(server_id):
        st.session_state["active_server"] = server_id
        st.switch_page("pages/3_Terminal.py")
    
    def handle_edit(server_id):
        st.session_state["editing_server"] = server_id
        st.rerun()
    
    def handle_delete(server_id):
        ssh_manager.disconnect(server_id)
        storage.delete_server(server_id, user.workspace_id)
        st.success("Server deleted")
        st.rerun()
    
    for server in servers:
        render_server_card(
            server,
            on_connect=handle_connect,
            on_disconnect=handle_disconnect,
            on_terminal=handle_terminal,
            on_edit=handle_edit,
            on_delete=handle_delete
        )
