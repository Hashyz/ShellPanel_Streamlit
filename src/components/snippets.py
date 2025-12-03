import streamlit as st
from typing import List
from src.database.storage import storage
from src.models.schemas import CommandSnippet

CATEGORIES = ["General", "System", "Network", "Docker", "Git", "Database", "Security", "Monitoring"]

def render_snippets(workspace_id: str, server_id: str = "", on_insert=None):
    st.subheader("Command Snippets")
    
    col1, col2 = st.columns([4, 1])
    with col2:
        if st.button("➕ New Snippet", key="new_snippet_btn"):
            st.session_state["show_snippet_form"] = True
    
    if st.session_state.get("show_snippet_form"):
        render_snippet_form(workspace_id, server_id)
    
    snippets = storage.get_command_snippets(workspace_id, server_id)
    
    if not snippets:
        st.info("No snippets yet. Create one to save frequently used commands!")
        return
    
    search = st.text_input("Search snippets...", key="snippet_search", placeholder="Search by name or command...")
    
    selected_category = st.selectbox(
        "Filter by Category",
        options=["All"] + CATEGORIES,
        key="snippet_category_filter"
    )
    
    filtered = snippets
    if search:
        search_lower = search.lower()
        filtered = [s for s in filtered if search_lower in s.name.lower() or search_lower in s.command.lower()]
    
    if selected_category != "All":
        filtered = [s for s in filtered if s.category == selected_category]
    
    for snippet in filtered:
        render_snippet_card(snippet, on_insert)

def render_snippet_form(workspace_id: str, server_id: str = "", edit_snippet: "CommandSnippet | None" = None):
    with st.form("snippet_form"):
        st.markdown("### " + ("Edit Snippet" if edit_snippet else "Create New Snippet"))
        
        name = st.text_input("Name", value=edit_snippet.name if edit_snippet else "")
        description = st.text_area("Description", value=edit_snippet.description if edit_snippet else "", height=80)
        command = st.text_area(
            "Command",
            value=edit_snippet.command if edit_snippet else "",
            height=100,
            help="The command to save"
        )
        
        category = st.selectbox(
            "Category",
            options=CATEGORIES,
            index=CATEGORIES.index(edit_snippet.category) if edit_snippet and edit_snippet.category in CATEGORIES else 0
        )
        
        tags_text = st.text_input(
            "Tags (comma-separated)",
            value=", ".join(edit_snippet.tags) if edit_snippet else "",
            help="Add tags for easier searching"
        )
        
        is_global = st.checkbox(
            "Global snippet (available for all servers)",
            value=edit_snippet.is_global if edit_snippet else True
        )
        
        col1, col2 = st.columns(2)
        
        with col1:
            submitted = st.form_submit_button("Save Snippet", type="primary")
        
        with col2:
            cancelled = st.form_submit_button("Cancel")
        
        if submitted:
            if not name:
                st.error("Snippet name is required")
            elif not command:
                st.error("Command is required")
            else:
                tags = [t.strip() for t in tags_text.split(",") if t.strip()]
                
                if edit_snippet:
                    storage.update_command_snippet(edit_snippet.id, {
                        "name": name,
                        "description": description,
                        "command": command,
                        "category": category,
                        "tags": tags,
                        "is_global": is_global
                    })
                    st.success("Snippet updated!")
                else:
                    snippet = CommandSnippet(
                        name=name,
                        description=description,
                        command=command,
                        category=category,
                        tags=tags,
                        server_id=None if is_global else server_id,
                        is_global=is_global,
                        workspace_id=workspace_id
                    )
                    storage.create_command_snippet(snippet)
                    st.success("Snippet created!")
                
                st.session_state["show_snippet_form"] = False
                st.rerun()
        
        if cancelled:
            st.session_state["show_snippet_form"] = False
            st.rerun()

def render_snippet_card(snippet: CommandSnippet, on_insert=None):
    with st.container():
        col1, col2 = st.columns([4, 1])
        
        with col1:
            st.markdown(f"""
            <div style="margin-bottom: 4px;">
                <span style="font-size: 14px; font-weight: 600; color: #e6edf3;">{snippet.name}</span>
                <span style="
                    display: inline-block;
                    padding: 2px 6px;
                    border-radius: 4px;
                    font-size: 10px;
                    font-weight: 600;
                    margin-left: 8px;
                    background-color: rgba(88, 166, 255, 0.2);
                    color: #58a6ff;
                ">{snippet.category}</span>
            </div>
            """, unsafe_allow_html=True)
            
            if snippet.description:
                st.markdown(f"<div style='color: #8b949e; font-size: 12px;'>{snippet.description}</div>", unsafe_allow_html=True)
            
            st.code(snippet.command, language="bash")
            
            if snippet.tags:
                tags_html = " ".join([f"<span style='background: #21262d; padding: 2px 6px; border-radius: 4px; font-size: 10px; color: #8b949e; margin-right: 4px;'>{tag}</span>" for tag in snippet.tags])
                st.markdown(f"<div style='margin-top: 4px;'>{tags_html}</div>", unsafe_allow_html=True)
            
            st.markdown(f"<div style='color: #8b949e; font-size: 11px; margin-top: 4px;'>Used {snippet.usage_count} times</div>", unsafe_allow_html=True)
        
        with col2:
            btn_cols = st.columns(3)
            
            with btn_cols[0]:
                if on_insert:
                    if st.button("📋", key=f"insert_{snippet.id}", help="Insert"):
                        storage.increment_snippet_usage(snippet.id)
                        on_insert(snippet.command)
            
            with btn_cols[1]:
                if st.button("✏️", key=f"edit_snippet_{snippet.id}", help="Edit"):
                    st.session_state["editing_snippet"] = snippet.id
                    st.rerun()
            
            with btn_cols[2]:
                if st.button("🗑️", key=f"delete_snippet_{snippet.id}", help="Delete"):
                    storage.delete_command_snippet(snippet.id)
                    st.success("Snippet deleted")
                    st.rerun()
        
        st.markdown("---")
