import streamlit as st
import plotly.graph_objects as go
import plotly.express as px
from datetime import datetime, timedelta
from src.utils.ssh_manager import ssh_manager
from src.database.storage import storage
from src.models.schemas import ServerMetric

def render_monitoring(server_id: str, server_name: str):
    st.subheader(f"Server Monitoring: {server_name}")
    
    col1, col2 = st.columns([1, 4])
    with col1:
        if st.button("🔄 Refresh Metrics", key=f"refresh_metrics_{server_id}"):
            collect_metrics(server_id)
            st.rerun()
    
    metrics = ssh_manager.get_server_metrics(server_id)
    
    if not metrics:
        st.warning("Unable to collect metrics. Make sure the server is connected.")
        return
    
    col1, col2, col3, col4 = st.columns(4)
    
    with col1:
        cpu_color = get_status_color(metrics.get("cpu_usage", 0), 80, 90)
        st.metric(
            label="CPU Usage",
            value=f"{metrics.get('cpu_usage', 0):.1f}%",
            delta=None
        )
        render_gauge(metrics.get("cpu_usage", 0), "CPU", cpu_color)
    
    with col2:
        mem_percent = metrics.get("memory_percent", 0)
        mem_color = get_status_color(mem_percent, 80, 90)
        st.metric(
            label="Memory Usage",
            value=f"{mem_percent:.1f}%",
            delta=None
        )
        render_gauge(mem_percent, "Memory", mem_color)
    
    with col3:
        disk_usage = metrics.get("disk_usage", [])
        if disk_usage:
            root_disk = next((d for d in disk_usage if d["mountpoint"] == "/"), disk_usage[0])
            disk_percent = root_disk.get("use_percent", 0)
            disk_color = get_status_color(disk_percent, 80, 90)
            st.metric(
                label="Disk Usage (/)",
                value=f"{disk_percent:.1f}%",
                delta=None
            )
            render_gauge(disk_percent, "Disk", disk_color)
        else:
            st.metric(label="Disk Usage", value="N/A")
    
    with col4:
        load = metrics.get("load_average", [0, 0, 0])
        uptime_seconds = metrics.get("uptime", 0)
        uptime_str = format_uptime(uptime_seconds)
        st.metric(label="Load Average (1m)", value=f"{load[0]:.2f}")
        st.markdown(f"**Uptime:** {uptime_str}")
    
    st.markdown("---")
    
    col1, col2 = st.columns(2)
    
    with col1:
        st.subheader("Load Average")
        load = metrics.get("load_average", [0, 0, 0])
        fig = go.Figure(go.Bar(
            x=['1 min', '5 min', '15 min'],
            y=load,
            marker_color=['#58a6ff', '#3fb950', '#a371f7']
        ))
        fig.update_layout(
            paper_bgcolor='rgba(0,0,0,0)',
            plot_bgcolor='rgba(0,0,0,0)',
            font=dict(color='#e6edf3'),
            height=200,
            margin=dict(l=20, r=20, t=20, b=20),
            yaxis=dict(gridcolor='#30363d')
        )
        st.plotly_chart(fig, use_container_width=True)
    
    with col2:
        st.subheader("Disk Usage")
        disk_usage = metrics.get("disk_usage", [])
        if disk_usage:
            fig = go.Figure()
            for disk in disk_usage[:5]:
                fig.add_trace(go.Bar(
                    name=disk["mountpoint"],
                    x=[disk["mountpoint"]],
                    y=[disk["use_percent"]],
                    marker_color=get_status_color(disk["use_percent"], 80, 90)
                ))
            fig.update_layout(
                paper_bgcolor='rgba(0,0,0,0)',
                plot_bgcolor='rgba(0,0,0,0)',
                font=dict(color='#e6edf3'),
                height=200,
                margin=dict(l=20, r=20, t=20, b=20),
                showlegend=False,
                yaxis=dict(gridcolor='#30363d', range=[0, 100])
            )
            st.plotly_chart(fig, use_container_width=True)
    
    st.subheader("Historical Metrics")
    historical = storage.get_server_metrics(server_id, limit=100)
    
    if historical:
        historical.reverse()
        
        timestamps = [m.timestamp for m in historical]
        cpu_values = [m.cpu_usage for m in historical]
        mem_values = [m.memory_percent for m in historical]
        
        fig = go.Figure()
        fig.add_trace(go.Scatter(
            x=timestamps,
            y=cpu_values,
            mode='lines',
            name='CPU %',
            line=dict(color='#58a6ff', width=2)
        ))
        fig.add_trace(go.Scatter(
            x=timestamps,
            y=mem_values,
            mode='lines',
            name='Memory %',
            line=dict(color='#3fb950', width=2)
        ))
        fig.update_layout(
            paper_bgcolor='rgba(0,0,0,0)',
            plot_bgcolor='rgba(0,0,0,0)',
            font=dict(color='#e6edf3'),
            height=300,
            margin=dict(l=20, r=20, t=20, b=20),
            xaxis=dict(gridcolor='#30363d'),
            yaxis=dict(gridcolor='#30363d', range=[0, 100]),
            legend=dict(orientation='h', yanchor='bottom', y=1.02, xanchor='right', x=1)
        )
        st.plotly_chart(fig, use_container_width=True)
    else:
        st.info("No historical data available yet. Metrics will be collected automatically.")

def collect_metrics(server_id: str):
    metrics_data = ssh_manager.get_server_metrics(server_id)
    if metrics_data:
        metric = ServerMetric(
            server_id=server_id,
            cpu_usage=metrics_data.get("cpu_usage", 0),
            memory_usage=metrics_data.get("memory_usage", 0),
            memory_total=metrics_data.get("memory_total", 0),
            memory_percent=metrics_data.get("memory_percent", 0),
            disk_usage=metrics_data.get("disk_usage", []),
            load_average=metrics_data.get("load_average", [0, 0, 0]),
            uptime=metrics_data.get("uptime", 0),
            timestamp=datetime.now()
        )
        storage.create_server_metric(metric)

def render_gauge(value: float, label: str, color: str):
    fig = go.Figure(go.Indicator(
        mode="gauge+number",
        value=value,
        gauge={
            'axis': {'range': [0, 100], 'tickcolor': '#8b949e'},
            'bar': {'color': color},
            'bgcolor': '#21262d',
            'bordercolor': '#30363d',
            'steps': [
                {'range': [0, 60], 'color': 'rgba(63, 185, 80, 0.1)'},
                {'range': [60, 80], 'color': 'rgba(210, 153, 34, 0.1)'},
                {'range': [80, 100], 'color': 'rgba(248, 81, 73, 0.1)'}
            ]
        },
        number={'suffix': '%', 'font': {'color': '#e6edf3'}}
    ))
    fig.update_layout(
        paper_bgcolor='rgba(0,0,0,0)',
        font=dict(color='#e6edf3'),
        height=150,
        margin=dict(l=20, r=20, t=20, b=20)
    )
    st.plotly_chart(fig, use_container_width=True)

def get_status_color(value: float, warning: float, critical: float) -> str:
    if value >= critical:
        return '#f85149'
    elif value >= warning:
        return '#d29922'
    return '#3fb950'

def format_uptime(seconds: int) -> str:
    days = seconds // 86400
    hours = (seconds % 86400) // 3600
    minutes = (seconds % 3600) // 60
    
    parts = []
    if days > 0:
        parts.append(f"{days}d")
    if hours > 0:
        parts.append(f"{hours}h")
    if minutes > 0:
        parts.append(f"{minutes}m")
    
    return " ".join(parts) if parts else "< 1m"
