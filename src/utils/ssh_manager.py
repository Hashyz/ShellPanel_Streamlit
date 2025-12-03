import paramiko
from typing import Dict, Tuple, Optional, List, Any, Union
import os
import stat
from datetime import datetime
import io
import socket

class SSHConnection:
    def __init__(self, client: paramiko.SSHClient, server_id: str, tunnel_socket: Optional[Any] = None):
        self.client = client
        self.server_id = server_id
        self.connected = True
        self.last_error: Optional[str] = None
        self.sftp: Optional[paramiko.SFTPClient] = None
        self.tunnel_socket = tunnel_socket

class SSHManager:
    _instance = None
    
    def __init__(self):
        if not hasattr(self, 'connections'):
            self.connections: Dict[str, SSHConnection] = {}
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def connect(self, server_id: str, host: str, port: int, username: str, password: str,
                use_tunnel: bool = False, tunnel_url: str = "", tunnel_type: str = "cloudflare") -> Tuple[bool, str]:
        try:
            if server_id in self.connections:
                self.disconnect(server_id)
            
            client = paramiko.SSHClient()
            client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
            
            tunnel_socket = None
            
            if use_tunnel and tunnel_url:
                success, sock_or_error = self._create_tunnel_connection(tunnel_url, tunnel_type, host, port)
                if not success:
                    return False, sock_or_error
                tunnel_socket = sock_or_error
                
                transport = paramiko.Transport(tunnel_socket)
                transport.connect(username=username, password=password)
                setattr(client, '_transport', transport)
            else:
                client.connect(
                    hostname=host,
                    port=port,
                    username=username,
                    password=password,
                    timeout=30,
                    allow_agent=False,
                    look_for_keys=False
                )
            
            conn = SSHConnection(client, server_id, tunnel_socket)
            self.connections[server_id] = conn
            return True, "Connected successfully" + (" via tunnel" if use_tunnel else "")
        except paramiko.AuthenticationException:
            return False, "Authentication failed. Check username and password."
        except paramiko.SSHException as e:
            return False, f"SSH error: {str(e)}"
        except Exception as e:
            return False, f"Connection failed: {str(e)}"
    
    def _create_tunnel_connection(self, tunnel_url: str, tunnel_type: str, 
                                   target_host: str, target_port: int) -> Tuple[bool, Union[Any, str]]:
        try:
            from src.utils.tunnel_transport import TunnelConnection
            
            sock, error = TunnelConnection.connect(tunnel_url, tunnel_type, target_host, target_port)
            if sock:
                return True, sock
            return False, error
                
        except ImportError as e:
            return False, f"Tunnel transport not available: {str(e)}"
        except Exception as e:
            return False, f"Tunnel connection failed: {str(e)}"
    
    def disconnect(self, server_id: str) -> None:
        if server_id in self.connections:
            conn = self.connections[server_id]
            try:
                if conn.sftp:
                    conn.sftp.close()
                conn.client.close()
                if conn.tunnel_socket:
                    conn.tunnel_socket.close()
            except:
                pass
            del self.connections[server_id]
    
    def is_connected(self, server_id: str) -> bool:
        if server_id not in self.connections:
            return False
        conn = self.connections[server_id]
        try:
            transport = conn.client.get_transport()
            if transport and transport.is_active():
                return True
        except:
            pass
        conn.connected = False
        return False
    
    def execute_command(self, server_id: str, command: str, timeout: int = 60) -> Tuple[str, bool]:
        if not self.is_connected(server_id):
            return "Not connected to server", False
        
        conn = self.connections[server_id]
        try:
            stdin, stdout, stderr = conn.client.exec_command(command, timeout=timeout)
            output = stdout.read().decode('utf-8', errors='replace')
            error = stderr.read().decode('utf-8', errors='replace')
            exit_status = stdout.channel.recv_exit_status()
            
            if error and not output:
                return error, exit_status == 0
            elif error:
                return f"{output}\n{error}", exit_status == 0
            return output, exit_status == 0
        except Exception as e:
            return f"Command execution failed: {str(e)}", False
    
    def get_sftp(self, server_id: str) -> Optional[paramiko.SFTPClient]:
        if not self.is_connected(server_id):
            return None
        
        conn = self.connections[server_id]
        try:
            if conn.sftp is None:
                conn.sftp = conn.client.open_sftp()
            return conn.sftp
        except Exception:
            return None
    
    def list_files(self, server_id: str, path: str = "/") -> Tuple[List[Dict[str, Any]], str]:
        sftp = self.get_sftp(server_id)
        if sftp is None:
            return [], "SFTP connection failed"
        
        try:
            files = []
            for item in sftp.listdir_attr(path):
                mode = item.st_mode if item.st_mode is not None else 0
                mtime = item.st_mtime if item.st_mtime is not None else 0
                is_dir = stat.S_ISDIR(mode)
                files.append({
                    "name": item.filename,
                    "path": os.path.join(path, item.filename),
                    "size": item.st_size,
                    "is_directory": is_dir,
                    "permissions": stat.filemode(mode),
                    "modified_at": datetime.fromtimestamp(mtime),
                    "type": "directory" if is_dir else self._get_file_type(item.filename)
                })
            files.sort(key=lambda x: (not x["is_directory"], x["name"].lower()))
            return files, ""
        except Exception as e:
            return [], str(e)
    
    def _get_file_type(self, filename: str) -> str:
        ext = os.path.splitext(filename)[1].lower()
        type_map = {
            ".py": "python", ".js": "javascript", ".ts": "typescript",
            ".json": "json", ".yml": "yaml", ".yaml": "yaml",
            ".sh": "shell", ".bash": "shell", ".zsh": "shell",
            ".conf": "config", ".cfg": "config", ".ini": "config",
            ".log": "log", ".txt": "text", ".md": "markdown",
            ".html": "html", ".css": "css", ".xml": "xml"
        }
        return type_map.get(ext, "file")
    
    def read_file(self, server_id: str, path: str) -> Tuple[str, str]:
        sftp = self.get_sftp(server_id)
        if sftp is None:
            return "", "SFTP connection failed"
        
        try:
            with sftp.file(path, 'r') as f:
                content = f.read().decode('utf-8', errors='replace')
            return content, ""
        except Exception as e:
            return "", str(e)
    
    def write_file(self, server_id: str, path: str, content: str) -> Tuple[bool, str]:
        sftp = self.get_sftp(server_id)
        if sftp is None:
            return False, "SFTP connection failed"
        
        try:
            with sftp.file(path, 'w') as f:
                f.write(content.encode('utf-8'))
            return True, ""
        except Exception as e:
            return False, str(e)
    
    def upload_file(self, server_id: str, local_path: str, remote_path: str) -> Tuple[bool, str]:
        sftp = self.get_sftp(server_id)
        if sftp is None:
            return False, "SFTP connection failed"
        
        try:
            sftp.put(local_path, remote_path)
            return True, ""
        except Exception as e:
            return False, str(e)
    
    def download_file(self, server_id: str, remote_path: str) -> Tuple[Optional[bytes], str]:
        sftp = self.get_sftp(server_id)
        if sftp is None:
            return None, "SFTP connection failed"
        
        try:
            with io.BytesIO() as f:
                sftp.getfo(remote_path, f)
                f.seek(0)
                return f.read(), ""
        except Exception as e:
            return None, str(e)
    
    def create_directory(self, server_id: str, path: str) -> Tuple[bool, str]:
        sftp = self.get_sftp(server_id)
        if sftp is None:
            return False, "SFTP connection failed"
        
        try:
            sftp.mkdir(path)
            return True, ""
        except Exception as e:
            return False, str(e)
    
    def delete_file(self, server_id: str, path: str, is_directory: bool = False) -> Tuple[bool, str]:
        sftp = self.get_sftp(server_id)
        if sftp is None:
            return False, "SFTP connection failed"
        
        try:
            if is_directory:
                sftp.rmdir(path)
            else:
                sftp.remove(path)
            return True, ""
        except Exception as e:
            return False, str(e)
    
    def rename(self, server_id: str, old_path: str, new_path: str) -> Tuple[bool, str]:
        sftp = self.get_sftp(server_id)
        if sftp is None:
            return False, "SFTP connection failed"
        
        try:
            sftp.rename(old_path, new_path)
            return True, ""
        except Exception as e:
            return False, str(e)
    
    def get_server_metrics(self, server_id: str) -> Optional[Dict[str, Any]]:
        if not self.is_connected(server_id):
            return None
        
        try:
            metrics = {}
            
            cpu_output, _ = self.execute_command(server_id, 
                "top -bn1 | grep 'Cpu(s)' | awk '{print $2}' | cut -d'%' -f1")
            try:
                metrics["cpu_usage"] = float(cpu_output.strip())
            except:
                metrics["cpu_usage"] = 0.0
            
            mem_output, _ = self.execute_command(server_id, 
                "free -b | grep Mem | awk '{print $2,$3,$3/$2*100}'")
            parts = mem_output.strip().split()
            if len(parts) >= 3:
                metrics["memory_total"] = int(parts[0])
                metrics["memory_usage"] = int(parts[1])
                try:
                    metrics["memory_percent"] = float(parts[2])
                except:
                    metrics["memory_percent"] = 0.0
            
            disk_output, _ = self.execute_command(server_id, 
                "df -B1 | grep -E '^/dev' | awk '{print $1,$2,$3,$4,$5,$6}'")
            disk_usage = []
            for line in disk_output.strip().split('\n'):
                parts = line.split()
                if len(parts) >= 6:
                    disk_usage.append({
                        "filesystem": parts[0],
                        "size": int(parts[1]),
                        "used": int(parts[2]),
                        "available": int(parts[3]),
                        "use_percent": float(parts[4].replace('%', '')),
                        "mountpoint": parts[5]
                    })
            metrics["disk_usage"] = disk_usage
            
            load_output, _ = self.execute_command(server_id, "cat /proc/loadavg")
            parts = load_output.strip().split()
            if len(parts) >= 3:
                metrics["load_average"] = [float(parts[0]), float(parts[1]), float(parts[2])]
            
            uptime_output, _ = self.execute_command(server_id, 
                "cat /proc/uptime | awk '{print $1}'")
            try:
                metrics["uptime"] = int(float(uptime_output.strip()))
            except:
                metrics["uptime"] = 0
            
            return metrics
        except Exception:
            return None
    
    def get_screen_sessions(self, server_id: str) -> List[Dict[str, Any]]:
        if not self.is_connected(server_id):
            return []
        
        try:
            output, success = self.execute_command(server_id, "screen -ls")
            sessions = []
            if success or "There is a screen" in output or "There are screens" in output:
                for line in output.split('\n'):
                    if '\t' in line and ('Attached' in line or 'Detached' in line):
                        parts = line.strip().split('\t')
                        if parts:
                            session_info = parts[0]
                            pid_name = session_info.split('.')
                            if len(pid_name) >= 2:
                                pid = int(pid_name[0])
                                name = '.'.join(pid_name[1:])
                                status = "attached" if "Attached" in line else "detached"
                                sessions.append({
                                    "pid": pid,
                                    "name": name,
                                    "status": status
                                })
            return sessions
        except Exception:
            return []
    
    def create_screen_session(self, server_id: str, name: str, command: str = "") -> Tuple[bool, str]:
        if not self.is_connected(server_id):
            return False, "Not connected"
        
        safe_name = self._sanitize_session_name(name)
        if not safe_name:
            return False, "Invalid session name. Use only letters, numbers, dots, dashes and underscores."
        
        try:
            cmd = f"screen -dmS '{safe_name}'"
            if command:
                safe_cmd = command.replace("'", "'\"'\"'")
                cmd = f"screen -dmS '{safe_name}' bash -c '{safe_cmd}'"
            output, success = self.execute_command(server_id, cmd)
            if success:
                return True, f"Screen session '{safe_name}' created"
            return False, output
        except Exception as e:
            return False, str(e)
    
    def kill_screen_session(self, server_id: str, name: str) -> Tuple[bool, str]:
        if not self.is_connected(server_id):
            return False, "Not connected"
        
        safe_name = self._sanitize_session_name(name)
        if not safe_name:
            return False, "Invalid session name"
        
        try:
            output, success = self.execute_command(server_id, f"screen -S '{safe_name}' -X quit")
            return True, f"Screen session '{safe_name}' terminated"
        except Exception as e:
            return False, str(e)
    
    def _sanitize_session_name(self, name: str) -> str:
        """Sanitize screen session name to prevent command injection"""
        import re
        if not re.match(r'^[A-Za-z0-9._-]+$', name):
            return ""
        return name
    
    def get_screen_output(self, server_id: str, session_name: str) -> Tuple[str, str]:
        if not self.is_connected(server_id):
            return "", "Not connected to server"
        
        safe_name = self._sanitize_session_name(session_name)
        if not safe_name:
            return "", "Invalid session name"
        
        try:
            import hashlib
            temp_file = f"/tmp/screen_output_{hashlib.md5(safe_name.encode()).hexdigest()[:8]}.txt"
            cmd = f"screen -S '{safe_name}' -X hardcopy {temp_file} && cat {temp_file} && rm -f {temp_file}"
            output, success = self.execute_command(server_id, cmd)
            if success:
                return output, ""
            else:
                return "", output if output else "Failed to capture screen output"
        except Exception as e:
            return "", str(e)

ssh_manager = SSHManager()
