import socket
import ssl
from typing import Optional, Tuple
from urllib.parse import urlparse
import re


class TunnelConnection:
    @staticmethod
    def parse_tunnel_url(tunnel_url: str, tunnel_type: str) -> Tuple[str, int, str]:
        """Parse tunnel URL and return (host, port, error)"""
        tunnel_url = tunnel_url.strip()
        
        if tunnel_type == "ngrok":
            if tunnel_url.startswith("tcp://"):
                match = re.match(r"tcp://([^:]+):(\d+)", tunnel_url)
                if match:
                    return match.group(1), int(match.group(2)), ""
                return "", 0, "Invalid ngrok URL format. Expected: tcp://host:port"
            
            match = re.match(r"([^:]+):(\d+)", tunnel_url)
            if match:
                return match.group(1), int(match.group(2)), ""
            
            return "", 0, "Invalid ngrok URL. Use format: tcp://0.tcp.ngrok.io:12345 or host:port"
        
        elif tunnel_type == "cloudflare":
            parsed = urlparse(tunnel_url)
            if parsed.scheme in ("https", "http", ""):
                host = parsed.hostname or tunnel_url.replace("https://", "").replace("http://", "").split("/")[0]
                port = parsed.port or (443 if parsed.scheme == "https" or not parsed.scheme else 80)
                return host, port, ""
            return "", 0, "Invalid Cloudflare URL. Expected: https://xxx.trycloudflare.com"
        
        elif tunnel_type == "https_proxy":
            parsed = urlparse(tunnel_url)
            if not parsed.scheme:
                tunnel_url = f"https://{tunnel_url}"
                parsed = urlparse(tunnel_url)
            host = parsed.hostname or ""
            port = parsed.port or 443
            if host:
                return host, port, ""
            return "", 0, "Invalid proxy URL"
        
        return "", 0, f"Unknown tunnel type: {tunnel_type}"
    
    @staticmethod
    def create_tcp_connection(host: str, port: int, use_ssl: bool = False) -> Tuple[Optional[socket.socket], str]:
        """Create a raw TCP connection to the tunnel endpoint"""
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(30)
            
            if use_ssl:
                context = ssl.create_default_context()
                sock = context.wrap_socket(sock, server_hostname=host)
            
            sock.connect((host, port))
            return sock, ""
            
        except socket.timeout:
            return None, f"Connection to {host}:{port} timed out"
        except socket.gaierror:
            return None, f"Could not resolve hostname: {host}"
        except ConnectionRefusedError:
            return None, f"Connection refused by {host}:{port}"
        except Exception as e:
            return None, f"TCP connection failed: {str(e)}"
    
    @staticmethod
    def create_https_proxy_connection(tunnel_url: str, target_host: str, target_port: int) -> Tuple[Optional[socket.socket], str]:
        """Create connection through HTTPS CONNECT proxy"""
        try:
            parsed = urlparse(tunnel_url)
            
            if not parsed.scheme:
                tunnel_url = f"https://{tunnel_url}"
                parsed = urlparse(tunnel_url)
            
            proxy_host = parsed.hostname
            proxy_port = parsed.port or 443
            
            if not proxy_host:
                return None, "Invalid proxy URL: no hostname"
            
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(30)
            
            if parsed.scheme == "https" or proxy_port == 443:
                context = ssl.create_default_context()
                sock = context.wrap_socket(sock, server_hostname=proxy_host)
            
            sock.connect((proxy_host, proxy_port))
            
            connect_request = (
                f"CONNECT {target_host}:{target_port} HTTP/1.1\r\n"
                f"Host: {target_host}:{target_port}\r\n"
                f"User-Agent: ShellPanel-SSH/1.0\r\n"
                f"Proxy-Connection: Keep-Alive\r\n"
                f"\r\n"
            )
            sock.sendall(connect_request.encode())
            
            response = b""
            while b"\r\n\r\n" not in response:
                chunk = sock.recv(1024)
                if not chunk:
                    break
                response += chunk
            
            response_str = response.decode("utf-8", errors="replace")
            first_line = response_str.split("\r\n")[0]
            
            if "200" in first_line:
                return sock, ""
            else:
                sock.close()
                return None, f"Proxy CONNECT failed: {first_line}"
                
        except socket.timeout:
            return None, "Proxy connection timed out"
        except Exception as e:
            return None, f"HTTPS proxy connection failed: {str(e)}"
    
    @staticmethod
    def connect(tunnel_url: str, tunnel_type: str, target_host: str, target_port: int) -> Tuple[Optional[socket.socket], str]:
        """
        Create tunnel connection based on tunnel type.
        
        - ngrok: Direct TCP connection to ngrok endpoint (tcp://host:port)
        - cloudflare: Direct TCP/TLS connection to Cloudflare tunnel endpoint
        - https_proxy: HTTPS CONNECT proxy for SSH passthrough
        """
        host, port, error = TunnelConnection.parse_tunnel_url(tunnel_url, tunnel_type)
        if error:
            return None, error
        
        if tunnel_type == "ngrok":
            return TunnelConnection.create_tcp_connection(host, port, use_ssl=False)
        
        elif tunnel_type == "cloudflare":
            return TunnelConnection.create_tcp_connection(host, port, use_ssl=True)
        
        elif tunnel_type == "https_proxy":
            return TunnelConnection.create_https_proxy_connection(tunnel_url, target_host, target_port)
        
        else:
            return None, f"Unsupported tunnel type: {tunnel_type}"
