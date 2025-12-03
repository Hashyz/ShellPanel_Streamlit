import streamlit as st
from src.models.schemas import Server
from src.utils.ssh_manager import ssh_manager

def render_server_card(server: Server, on_connect=None, on_disconnect=None, on_terminal=None, on_edit=None, on_delete=None):
    is_connected = ssh_manager.is_connected(server.id)
    status_class = "connected" if is_connected else "disconnected"
    
    tunnel_badge = ""
    if server.use_tunnel:
        tunnel_badge = f"""<span style="
            display: inline-block;
            padding: 2px 6px;
            border-radius: 8px;
            font-size: 10px;
            font-weight: 600;
            margin-left: 6px;
            background-color: rgba(136, 87, 229, 0.2);
            color: #a371f7;
        ">TUNNEL</span>"""
    
    with st.container():
        col1, col2 = st.columns([3, 1])
        
        with col1:
            st.markdown(f"""
            <div style="margin-bottom: 4px;">
                <span style="font-size: 16px; font-weight: 600; color: #e6edf3;">{server.name}</span>
                <span style="
                    display: inline-block;
                    padding: 2px 8px;
                    border-radius: 12px;
                    font-size: 11px;
                    font-weight: 600;
                    margin-left: 8px;
                    background-color: {'rgba(63, 185, 80, 0.2)' if is_connected else 'rgba(248, 81, 73, 0.2)'};
                    color: {'#3fb950' if is_connected else '#f85149'};
                ">{'CONNECTED' if is_connected else 'DISCONNECTED'}</span>{tunnel_badge}
            </div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 13px; color: #8b949e;">
                {server.username}@{server.host}:{server.port}
            </div>
            """, unsafe_allow_html=True)
        
        with col2:
            btn_cols = st.columns(4)
            
            with btn_cols[0]:
                if is_connected:
                    if st.button("🔌", key=f"disconnect_{server.id}", help="Disconnect"):
                        if on_disconnect:
                            on_disconnect(server.id)
                else:
                    if st.button("🔗", key=f"connect_{server.id}", help="Connect"):
                        if on_connect:
                            on_connect(server.id)
            
            with btn_cols[1]:
                if st.button("💻", key=f"terminal_{server.id}", help="Terminal", disabled=not is_connected):
                    if on_terminal:
                        on_terminal(server.id)
            
            with btn_cols[2]:
                if st.button("✏️", key=f"edit_{server.id}", help="Edit"):
                    if on_edit:
                        on_edit(server.id)
            
            with btn_cols[3]:
                if st.button("🗑️", key=f"delete_{server.id}", help="Delete"):
                    if on_delete:
                        on_delete(server.id)
        
        st.markdown("---")
