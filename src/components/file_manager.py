import streamlit as st
import os
from src.utils.ssh_manager import ssh_manager

def render_file_manager(server_id: str):
    if f"current_path_{server_id}" not in st.session_state:
        st.session_state[f"current_path_{server_id}"] = "/"
    
    current_path = st.session_state[f"current_path_{server_id}"]
    
    path_parts = current_path.split('/')
    breadcrumb_html = "<div class='breadcrumb'>"
    accumulated_path = ""
    for i, part in enumerate(path_parts):
        if part == "":
            part = "/"
            accumulated_path = "/"
        else:
            accumulated_path = os.path.join(accumulated_path, part) if accumulated_path != "/" else f"/{part}"
        
        if i > 0:
            breadcrumb_html += "<span class='breadcrumb-separator'>/</span>"
        breadcrumb_html += f"<span style='color: #58a6ff; cursor: pointer;'>{part}</span>"
    breadcrumb_html += "</div>"
    st.markdown(breadcrumb_html, unsafe_allow_html=True)
    
    col1, col2, col3, col4 = st.columns([2, 1, 1, 1])
    
    with col1:
        new_path = st.text_input("Path", value=current_path, key=f"path_input_{server_id}", label_visibility="collapsed")
        if new_path != current_path:
            st.session_state[f"current_path_{server_id}"] = new_path
            st.rerun()
    
    with col2:
        if st.button("⬆️ Up", key=f"up_{server_id}"):
            parent = os.path.dirname(current_path)
            st.session_state[f"current_path_{server_id}"] = parent if parent else "/"
            st.rerun()
    
    with col3:
        if st.button("🔄 Refresh", key=f"refresh_{server_id}"):
            st.rerun()
    
    with col4:
        if st.button("📁 New Folder", key=f"newfolder_{server_id}"):
            st.session_state[f"show_new_folder_{server_id}"] = True
    
    if st.session_state.get(f"show_new_folder_{server_id}"):
        with st.form(f"new_folder_form_{server_id}"):
            folder_name = st.text_input("Folder name")
            col1, col2 = st.columns(2)
            with col1:
                if st.form_submit_button("Create"):
                    if folder_name:
                        new_path = os.path.join(current_path, folder_name)
                        success, error = ssh_manager.create_directory(server_id, new_path)
                        if success:
                            st.success(f"Created folder: {folder_name}")
                            st.session_state[f"show_new_folder_{server_id}"] = False
                            st.rerun()
                        else:
                            st.error(f"Failed: {error}")
            with col2:
                if st.form_submit_button("Cancel"):
                    st.session_state[f"show_new_folder_{server_id}"] = False
                    st.rerun()
    
    files, error = ssh_manager.list_files(server_id, current_path)
    
    if error:
        st.error(f"Error listing files: {error}")
        return
    
    if not files:
        st.info("This directory is empty")
        return
    
    for file in files:
        col1, col2, col3, col4 = st.columns([4, 1, 1, 1])
        
        with col1:
            icon = "📁" if file["is_directory"] else get_file_icon(file["type"])
            name = file["name"]
            
            if file["is_directory"]:
                if st.button(f"{icon} {name}", key=f"file_{server_id}_{file['path']}"):
                    st.session_state[f"current_path_{server_id}"] = file["path"]
                    st.rerun()
            else:
                st.markdown(f"{icon} {name}")
        
        with col2:
            if file["is_directory"]:
                st.markdown("-")
            else:
                st.markdown(format_size(file["size"]))
        
        with col3:
            if not file["is_directory"]:
                if st.button("✏️", key=f"edit_{server_id}_{file['path']}", help="Edit"):
                    st.session_state[f"editing_file_{server_id}"] = file["path"]
                    st.rerun()
        
        with col4:
            if st.button("🗑️", key=f"delete_{server_id}_{file['path']}", help="Delete"):
                success, error = ssh_manager.delete_file(server_id, file["path"], file["is_directory"])
                if success:
                    st.success(f"Deleted: {file['name']}")
                    st.rerun()
                else:
                    st.error(f"Failed: {error}")
    
    if st.session_state.get(f"editing_file_{server_id}"):
        render_file_editor(server_id, st.session_state[f"editing_file_{server_id}"])

def render_file_editor(server_id: str, file_path: str):
    st.markdown("---")
    st.subheader(f"Editing: {os.path.basename(file_path)}")
    
    content, error = ssh_manager.read_file(server_id, file_path)
    
    if error:
        st.error(f"Error reading file: {error}")
        if st.button("Close Editor"):
            del st.session_state[f"editing_file_{server_id}"]
            st.rerun()
        return
    
    edited_content = st.text_area(
        "File content",
        value=content,
        height=400,
        key=f"editor_{server_id}_{file_path}",
        label_visibility="collapsed"
    )
    
    col1, col2 = st.columns(2)
    
    with col1:
        if st.button("💾 Save", key=f"save_{server_id}_{file_path}", type="primary"):
            success, error = ssh_manager.write_file(server_id, file_path, edited_content)
            if success:
                st.success("File saved successfully!")
            else:
                st.error(f"Failed to save: {error}")
    
    with col2:
        if st.button("❌ Close", key=f"close_{server_id}_{file_path}"):
            del st.session_state[f"editing_file_{server_id}"]
            st.rerun()

def get_file_icon(file_type: str) -> str:
    icons = {
        "python": "🐍",
        "javascript": "📜",
        "typescript": "📜",
        "json": "📋",
        "yaml": "📋",
        "shell": "⚙️",
        "config": "⚙️",
        "log": "📝",
        "text": "📄",
        "markdown": "📖",
        "html": "🌐",
        "css": "🎨",
        "xml": "📄"
    }
    return icons.get(file_type, "📄")

def format_size(size_bytes: int) -> str:
    size = float(size_bytes)
    for unit in ['B', 'KB', 'MB', 'GB']:
        if size < 1024:
            return f"{size:.1f} {unit}"
        size /= 1024
    return f"{size:.1f} TB"
