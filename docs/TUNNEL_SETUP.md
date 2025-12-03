# SSH Tunnel Setup Guide

This guide explains how to set up SSH tunneling so you can connect to your servers from platforms that block outgoing SSH connections (like Streamlit Cloud).

## Overview

When platforms block port 22 (SSH), you can use tunnels to expose SSH through alternative ports. ShellPanel supports:

1. **Ngrok** (Recommended) - Easy setup, works immediately
2. **Cloudflare Tunnel** - Free, requires Cloudflare account
3. **HTTPS Proxy** - Generic proxy support for enterprise environments

---

## Option 1: Ngrok (Recommended - Easiest Setup)

Ngrok is the easiest way to expose your SSH server. It works immediately and requires minimal configuration.

### Step 1: Sign up and get auth token

1. Go to https://ngrok.com and create a free account
2. Get your auth token from the dashboard

### Step 2: Install ngrok on your server

```bash
# Download directly
wget https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-linux-amd64.tgz
tar xvzf ngrok-v3-stable-linux-amd64.tgz
sudo mv ngrok /usr/local/bin/

# Or using apt (Debian/Ubuntu)
curl -s https://ngrok-agent.s3.amazonaws.com/ngrok.asc | sudo tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null
echo "deb https://ngrok-agent.s3.amazonaws.com buster main" | sudo tee /etc/apt/sources.list.d/ngrok.list
sudo apt update && sudo apt install ngrok
```

### Step 3: Authenticate and start tunnel

```bash
# Authenticate (one time)
ngrok authtoken YOUR_AUTH_TOKEN

# Start TCP tunnel for SSH
ngrok tcp 22
```

This will output something like:
```
Forwarding    tcp://0.tcp.ngrok.io:12345 -> localhost:22
```

**Important:** Note down the `tcp://0.tcp.ngrok.io:12345` URL - you'll need this for ShellPanel.

### Step 4: Keep tunnel running

```bash
screen -dmS ngrok ngrok tcp 22
```

Or create a systemd service for persistence:
```bash
sudo tee /etc/systemd/system/ngrok-ssh.service << EOF
[Unit]
Description=Ngrok SSH Tunnel
After=network.target

[Service]
Type=simple
User=root
ExecStart=/usr/local/bin/ngrok tcp 22 --log=stdout
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl enable ngrok-ssh
sudo systemctl start ngrok-ssh
```

### Step 5: Configure in ShellPanel

1. Add a new server or edit existing
2. Enable "Tunnel Connection"
3. Enter your tunnel URL: `tcp://0.tcp.ngrok.io:12345` (use your actual URL from ngrok output)
4. Select tunnel type: `ngrok`
5. Enter your SSH credentials as usual

---

## Option 2: Cloudflare Tunnel

Cloudflare Tunnel is free and provides excellent performance, but requires more setup.

### Step 1: Create a Cloudflare account

1. Go to https://dash.cloudflare.com and create an account
2. Add a domain to Cloudflare (required for named tunnels)

### Step 2: Install cloudflared on your server

```bash
# Debian/Ubuntu
curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared.deb

# CentOS/RHEL
curl -L --output cloudflared.rpm https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-x86_64.rpm
sudo rpm -i cloudflared.rpm
```

### Step 3: Login and create a named tunnel

```bash
# Login to Cloudflare
cloudflared tunnel login

# Create a tunnel
cloudflared tunnel create my-ssh-tunnel

# Configure the tunnel
mkdir -p ~/.cloudflared
cat > ~/.cloudflared/config.yml << EOF
tunnel: my-ssh-tunnel
credentials-file: /root/.cloudflared/<TUNNEL_ID>.json

ingress:
  - hostname: ssh.yourdomain.com
    service: tcp://localhost:22
  - service: http_status:404
EOF

# Route the tunnel to your hostname
cloudflared tunnel route dns my-ssh-tunnel ssh.yourdomain.com
```

### Step 4: Run the tunnel

```bash
# Test run
cloudflared tunnel run my-ssh-tunnel

# Or install as service
cloudflared service install
systemctl start cloudflared
```

### Step 5: Configure in ShellPanel

1. Add a new server or edit existing
2. Enable "Tunnel Connection"  
3. Enter your tunnel URL: `https://ssh.yourdomain.com` (use your configured hostname)
4. Select tunnel type: `cloudflare`
5. Enter your SSH credentials as usual

**Note:** For Cloudflare tunnels to work with ShellPanel, you need a named tunnel with a custom hostname. Quick tunnels (`trycloudflare.com`) require `cloudflared access` on the client side and are not supported.

---

## Option 3: HTTPS Proxy

If you have access to an HTTPS proxy that supports the CONNECT method:

### Configure in ShellPanel

1. Add a new server or edit existing
2. Enable "Tunnel Connection"
3. Enter your proxy URL: `https://proxy.example.com:443`
4. Select tunnel type: `https_proxy`
5. Enter your SSH credentials as usual

**How it works:** ShellPanel sends an HTTP CONNECT request to the proxy, which then establishes a TCP tunnel to your SSH server.

---

## Troubleshooting

### Connection timeout
- Verify the tunnel is running on your server: `screen -ls` or `systemctl status ngrok-ssh`
- Check that the tunnel URL is correct and hasn't changed (ngrok URLs change on restart)
- Ensure no firewall is blocking the connection

### Authentication fails
- Double-check your SSH username and password
- Ensure SSH is running on the target server: `sudo systemctl status sshd`
- Verify SSH allows password authentication in `/etc/ssh/sshd_config`

### Tunnel disconnects frequently
- Use systemd service instead of screen for more reliable operation
- Consider ngrok paid plan for persistent URLs and better uptime

### Ngrok URL changed
- Free ngrok URLs change every time you restart the tunnel
- Update the tunnel URL in ShellPanel after restarting ngrok
- Consider ngrok paid plan for persistent subdomains

---

## Security Notes

1. **Use strong SSH passwords** when exposing servers via tunnels

2. **Ngrok free tier** URLs are public and change on restart. Anyone with the URL can attempt to connect.

3. **Consider SSH key authentication** for better security (configure in your SSH server)

4. **Monitor access logs** on your servers to detect unauthorized connection attempts

5. The tunnel provides transport encryption, but SSH credentials are still required for authentication.

---

## URL Format Reference

| Tunnel Type | URL Format | Example |
|-------------|------------|---------|
| Ngrok | `tcp://host:port` | `tcp://0.tcp.ngrok.io:12345` |
| Cloudflare | `https://hostname` | `https://ssh.yourdomain.com` |
| HTTPS Proxy | `https://host:port` | `https://proxy.company.com:443` |

---

## Credits

This tunneling feature was created by [Hashyz](https://github.com/Hashyz).
