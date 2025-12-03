import bcrypt
import streamlit as st
from typing import Optional, Tuple
from src.database.storage import storage
from src.models.schemas import User, Workspace

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), password_hash.encode('utf-8'))

def signup(email: str, password: str, name: str) -> Tuple[bool, str, Optional[User]]:
    existing = storage.get_user_by_email(email)
    if existing:
        return False, "User with this email already exists", None
    
    if len(password) < 8:
        return False, "Password must be at least 8 characters", None
    
    workspace = Workspace(name=f"{name}'s Workspace", owner_id="")
    workspace = storage.create_workspace(workspace)
    
    user = User(
        email=email,
        password_hash=hash_password(password),
        name=name,
        workspace_id=workspace.id,
        role="owner"
    )
    user = storage.create_user(user)
    
    storage.update_workspace(workspace.id, {"owner_id": user.id})
    
    return True, "Account created successfully", user

def login(email: str, password: str) -> Tuple[bool, str, Optional[User]]:
    user = storage.get_user_by_email(email)
    if not user:
        return False, "Invalid email or password", None
    
    if not verify_password(password, user.password_hash):
        return False, "Invalid email or password", None
    
    return True, "Login successful", user

def get_current_user() -> Optional[User]:
    if "user_id" not in st.session_state:
        return None
    return storage.get_user_by_id(st.session_state.user_id)

def set_current_user(user: User) -> None:
    st.session_state.user_id = user.id
    st.session_state.workspace_id = user.workspace_id
    st.session_state.user_name = user.name
    st.session_state.user_email = user.email

def logout() -> None:
    for key in ["user_id", "workspace_id", "user_name", "user_email"]:
        if key in st.session_state:
            del st.session_state[key]

def is_authenticated() -> bool:
    return "user_id" in st.session_state and st.session_state.user_id is not None

def require_auth():
    if not is_authenticated():
        st.switch_page("pages/1_Auth.py")
