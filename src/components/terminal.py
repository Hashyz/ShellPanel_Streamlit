import streamlit as st
from datetime import datetime
from src.utils.ssh_manager import ssh_manager
from src.database.storage import storage
from src.models.schemas import CommandHistory

def render_terminal(server_id: str, server_name: str):
    st.markdown(f"""
    <div style="
        background-color: #161b22;
        border: 1px solid #30363d;
        border-radius: 8px 8px 0 0;
        padding: 8px 16px;
        display: flex;
        align-items: center;
    ">
        <span style="color: #3fb950; margin-right: 8px;">●</span>
        <span style="font-family: 'JetBrains Mono', monospace; font-size: 13px; color: #e6edf3;">
            {server_name}
        </span>
    </div>
    """, unsafe_allow_html=True)
    
    if f"terminal_output_{server_id}" not in st.session_state:
        st.session_state[f"terminal_output_{server_id}"] = []
    
    output_container = st.container()
    
    with output_container:
        output_html = "<div class='terminal-output'>"
        for entry in st.session_state[f"terminal_output_{server_id}"]:
            cmd = entry.get("command", "")
            result = entry.get("output", "")
            success = entry.get("success", True)
            color = "#3fb950" if success else "#f85149"
            
            output_html += f"<div style='color: #58a6ff;'>$ {cmd}</div>"
            output_html += f"<div style='color: {color}; margin-bottom: 12px; white-space: pre-wrap;'>{result}</div>"
        
        if not st.session_state[f"terminal_output_{server_id}"]:
            output_html += "<div style='color: #8b949e;'>Ready for commands...</div>"
        
        output_html += "</div>"
        st.markdown(output_html, unsafe_allow_html=True)
    
    col1, col2, col3 = st.columns([6, 1, 1])
    
    with col1:
        command = st.text_input(
            "Command",
            key=f"cmd_input_{server_id}",
            placeholder="Enter command...",
            label_visibility="collapsed"
        )
    
    with col2:
        execute = st.button("Run", key=f"run_{server_id}", type="primary")
    
    with col3:
        if st.button("Clear", key=f"clear_{server_id}"):
            st.session_state[f"terminal_output_{server_id}"] = []
            st.rerun()
    
    if execute and command:
        with st.spinner("Executing..."):
            output, success = ssh_manager.execute_command(server_id, command)
            
            st.session_state[f"terminal_output_{server_id}"].append({
                "command": command,
                "output": output,
                "success": success
            })
            
            history = CommandHistory(
                server_id=server_id,
                command=command,
                output=output,
                success=success,
                executed_at=datetime.now()
            )
            storage.add_command_history(history)
            
            st.rerun()

def render_command_history(server_id: str):
    st.subheader("Command History")
    
    history = storage.get_command_history(server_id, limit=50)
    
    if not history:
        st.info("No command history yet")
        return
    
    col1, col2 = st.columns([4, 1])
    with col2:
        if st.button("Clear History", key=f"clear_history_{server_id}"):
            storage.clear_command_history(server_id)
            st.success("History cleared")
            st.rerun()
    
    for cmd in history:
        with st.expander(f"$ {cmd.command[:50]}{'...' if len(cmd.command) > 50 else ''}", expanded=False):
            st.markdown(f"""
            <div style="font-size: 12px; color: #8b949e; margin-bottom: 8px;">
                {cmd.executed_at.strftime('%Y-%m-%d %H:%M:%S')} | 
                <span style="color: {'#3fb950' if cmd.success else '#f85149'}">
                    {'Success' if cmd.success else 'Failed'}
                </span>
            </div>
            """, unsafe_allow_html=True)
            
            st.code(cmd.output if cmd.output else "(no output)", language="bash")
