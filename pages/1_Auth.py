import streamlit as st
import sys
sys.path.insert(0, '.')

from src.components.theme import apply_theme
from src.utils.auth import login, signup, set_current_user, is_authenticated

st.set_page_config(
    page_title="ShellPanel - Login",
    page_icon="🔐",
    layout="centered"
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

st.markdown("""
<div style="text-align: center; margin-bottom: 40px;">
    <h1 style="font-size: 48px; margin-bottom: 8px;">🖥️ ShellPanel</h1>
    <p style="color: #8b949e; font-size: 16px;">SSH Automation Panel</p>
</div>
""", unsafe_allow_html=True)

tab1, tab2 = st.tabs(["Login", "Sign Up"])

with tab1:
    with st.form("login_form"):
        st.markdown("### Welcome Back")
        email = st.text_input("Email", placeholder="you@example.com")
        password = st.text_input("Password", type="password", placeholder="Your password")
        
        submitted = st.form_submit_button("Login", type="primary", use_container_width=True)
        
        if submitted:
            if not email or not password:
                st.error("Please enter email and password")
            else:
                success, message, user = login(email, password)
                if success and user:
                    set_current_user(user)
                    st.success("Welcome back!")
                    st.switch_page("pages/2_Dashboard.py")
                else:
                    st.error(message)

with tab2:
    with st.form("signup_form"):
        st.markdown("### Create Account")
        name = st.text_input("Full Name", placeholder="John Doe", key="signup_name")
        email = st.text_input("Email", placeholder="you@example.com", key="signup_email")
        password = st.text_input("Password", type="password", placeholder="Min 8 characters", key="signup_password")
        confirm_password = st.text_input("Confirm Password", type="password", placeholder="Confirm password", key="signup_confirm")
        
        submitted = st.form_submit_button("Create Account", type="primary", use_container_width=True)
        
        if submitted:
            if not name or not email or not password:
                st.error("Please fill in all fields")
            elif password != confirm_password:
                st.error("Passwords do not match")
            elif len(password) < 8:
                st.error("Password must be at least 8 characters")
            else:
                success, message, user = signup(email, password, name)
                if success and user:
                    set_current_user(user)
                    st.success("Account created! Welcome to ShellPanel!")
                    st.switch_page("pages/2_Dashboard.py")
                else:
                    st.error(message)

st.markdown("""
<div style="text-align: center; margin-top: 40px; color: #8b949e; font-size: 12px;">
    <p>Secure SSH management for your servers</p>
</div>
""", unsafe_allow_html=True)
