# Firewall Rules and Network Security Guide

This guide provides firewall configuration recommendations and network security best practices for the Service Department Management System.

## Overview

Proper firewall configuration is critical for:
- Protecting backend API
- Securing database access
- Limiting attack surface
- Compliance requirements

## Firewall Strategy

### Defense in Depth

Use multiple layers:
1. **Cloud/Network Firewall** (if applicable)
2. **Server Firewall** (iptables/ufw/firewalld)
3. **Application Firewall** (Nginx rate limiting, etc.)

## Required Ports

### Inbound Ports

| Port | Protocol | Service | Access | Notes |
|------|----------|---------|--------|-------|
| 80 | TCP | HTTP | Public | Redirects to HTTPS |
| 443 | TCP | HTTPS | Public | API endpoint |
| 22 | TCP | SSH | Restricted | Admin access only |

### Outbound Ports

| Port | Protocol | Service | Access | Notes |
|------|----------|---------|--------|-------|
| 5432 | TCP | PostgreSQL | Internal | Database connection |
| 6379 | TCP | Redis | Internal | Cache (if used) |
| 443 | TCP | HTTPS | Public | External API calls |
| 587 | TCP | SMTP | Public | Email sending |
| 465 | TCP | SMTPS | Public | Secure email |

### Internal Only (No External Access)

- **Database (5432)**: Only accessible from backend
- **Redis (6379)**: Only accessible from backend
- **Backend API (4000)**: Only accessible via Nginx (443)

## Firewall Configuration

### Ubuntu/Debian (UFW)

```bash
# Enable UFW
sudo ufw enable

# Allow SSH (CRITICAL - do this first!)
sudo ufw allow 22/tcp

# Allow HTTP and HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Allow from specific IPs only (optional, for SSH)
sudo ufw allow from 192.168.1.0/24 to any port 22

# Deny all other incoming
sudo ufw default deny incoming

# Allow all outgoing
sudo ufw default allow outgoing

# Check status
sudo ufw status verbose

# View rules
sudo ufw status numbered
```

### CentOS/RHEL (firewalld)

```bash
# Start and enable firewalld
sudo systemctl start firewalld
sudo systemctl enable firewalld

# Allow SSH
sudo firewall-cmd --permanent --add-service=ssh

# Allow HTTP and HTTPS
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https

# Reload firewall
sudo firewall-cmd --reload

# Check status
sudo firewall-cmd --list-all
```

### iptables (Advanced)

```bash
# Flush existing rules
sudo iptables -F
sudo iptables -X

# Set default policies
sudo iptables -P INPUT DROP
sudo iptables -P FORWARD DROP
sudo iptables -P OUTPUT ACCEPT

# Allow loopback
sudo iptables -A INPUT -i lo -j ACCEPT

# Allow established connections
sudo iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# Allow SSH (from specific IPs - adjust as needed)
sudo iptables -A INPUT -p tcp --dport 22 -s 192.168.1.0/24 -j ACCEPT

# Allow HTTP
sudo iptables -A INPUT -p tcp --dport 80 -j ACCEPT

# Allow HTTPS
sudo iptables -A INPUT -p tcp --dport 443 -j ACCEPT

# Save rules (Ubuntu/Debian)
sudo iptables-save > /etc/iptables/rules.v4

# Save rules (CentOS/RHEL)
sudo service iptables save
```

## Docker Network Security

### Isolated Networks

```yaml
# docker-compose.yml
version: '3.8'

networks:
  frontend:
    driver: bridge
  backend:
    driver: bridge
    internal: true  # No external access
  database:
    driver: bridge
    internal: true  # No external access

services:
  nginx:
    networks:
      - frontend
    ports:
      - "443:443"

  backend:
    networks:
      - frontend
      - backend
    expose:
      - "4000"

  postgres:
    networks:
      - backend
    expose:
      - "5432"
```

## Network Segmentation

### Recommended Architecture

```
Internet
  │
  ├─ [Firewall] Port 443 (HTTPS)
  │     │
  │     └─ Nginx (Reverse Proxy)
  │           │
  │           └─ Backend API (Internal)
  │                 │
  │                 ├─ Database (Internal Only)
  │                 └─ Redis (Internal Only)
  │
  └─ [Firewall] Port 22 (SSH - Restricted IPs)
```

## Security Rules

### 1. SSH Access Restriction

**Restrict SSH to specific IPs:**

```bash
# UFW
sudo ufw allow from 192.168.1.0/24 to any port 22

# iptables
sudo iptables -A INPUT -p tcp --dport 22 -s 192.168.1.0/24 -j ACCEPT
```

**Use SSH keys only (disable password auth):**

```bash
# /etc/ssh/sshd_config
PasswordAuthentication no
PubkeyAuthentication yes
```

### 2. Rate Limiting

**Nginx rate limiting:**

```nginx
# Limit connections per IP
limit_conn_zone $binary_remote_addr zone=conn_limit_per_ip:10m;
limit_conn conn_limit_per_ip 20;

# Limit requests per IP
limit_req_zone $binary_remote_addr zone=req_limit_per_ip:10m rate=10r/s;
limit_req zone=req_limit_per_ip burst=20 nodelay;
```

**Application-level rate limiting:**
- Already implemented in backend middleware
- Configure limits per endpoint

### 3. DDoS Protection

**Consider:**
- Cloudflare or similar CDN
- Fail2ban for SSH protection
- Nginx rate limiting
- Application-level throttling

### 4. Database Access

**Never expose database to internet:**

```bash
# PostgreSQL - bind to localhost only
# /etc/postgresql/*/main/postgresql.conf
listen_addresses = 'localhost'

# Or use firewall to block external access
sudo ufw deny 5432/tcp
```

## Monitoring and Logging

### Firewall Logs

```bash
# UFW logging
sudo ufw logging on
sudo tail -f /var/log/ufw.log

# iptables logging
sudo iptables -A INPUT -j LOG --log-prefix "IPTABLES: "
sudo tail -f /var/log/kern.log
```

### Network Monitoring

```bash
# Monitor connections
sudo netstat -tulpn

# Monitor active connections
sudo ss -tulpn

# Monitor bandwidth
sudo iftop
```

## Cloud Provider Firewalls

### AWS Security Groups

```json
{
  "Inbound Rules": [
    {
      "Type": "HTTPS",
      "Protocol": "TCP",
      "Port": 443,
      "Source": "0.0.0.0/0"
    },
    {
      "Type": "SSH",
      "Protocol": "TCP",
      "Port": 22,
      "Source": "YOUR_IP/32"
    }
  ],
  "Outbound Rules": [
    {
      "Type": "All Traffic",
      "Protocol": "All",
      "Port": "All",
      "Destination": "0.0.0.0/0"
    }
  ]
}
```

### Google Cloud Firewall Rules

```bash
# Create firewall rule
gcloud compute firewall-rules create allow-https \
    --allow tcp:443 \
    --source-ranges 0.0.0.0/0 \
    --target-tags https-server

# Create SSH rule (restricted)
gcloud compute firewall-rules create allow-ssh-restricted \
    --allow tcp:22 \
    --source-ranges YOUR_IP/32 \
    --target-tags ssh-server
```

### Azure Network Security Groups

```json
{
  "Inbound Rules": [
    {
      "Name": "AllowHTTPS",
      "Priority": 1000,
      "Source": "*",
      "Destination": "*",
      "DestinationPortRange": "443",
      "Protocol": "Tcp",
      "Access": "Allow"
    },
    {
      "Name": "AllowSSH",
      "Priority": 1001,
      "Source": "YOUR_IP",
      "Destination": "*",
      "DestinationPortRange": "22",
      "Protocol": "Tcp",
      "Access": "Allow"
    }
  ]
}
```

## Firewall Review Checklist

### Initial Setup

- [ ] Firewall enabled and configured
- [ ] SSH access restricted to specific IPs
- [ ] Only required ports open (80, 443)
- [ ] Database not exposed to internet
- [ ] Default deny policy for incoming traffic
- [ ] Logging enabled

### Security Hardening

- [ ] SSH key authentication only
- [ ] Rate limiting configured
- [ ] DDoS protection considered
- [ ] Network segmentation implemented
- [ ] Monitoring and alerting setup

### Regular Review

- [ ] Monthly firewall log review
- [ ] Quarterly rule review
- [ ] Annual security audit
- [ ] Update rules as needed
- [ ] Test firewall rules

## Best Practices

1. **Principle of Least Privilege**
   - Only open necessary ports
   - Restrict access to specific IPs when possible

2. **Defense in Depth**
   - Multiple firewall layers
   - Application-level security
   - Network segmentation

3. **Regular Updates**
   - Keep firewall rules updated
   - Review and remove unused rules
   - Monitor for new threats

4. **Documentation**
   - Document all firewall rules
   - Maintain change log
   - Keep network diagrams updated

5. **Testing**
   - Test firewall rules regularly
   - Verify blocked ports
   - Test failover scenarios

## Troubleshooting

### Can't Access Server

```bash
# Check firewall status
sudo ufw status
sudo firewall-cmd --list-all
sudo iptables -L

# Check if service is running
sudo systemctl status ufw
sudo systemctl status firewalld

# Check logs
sudo tail -f /var/log/ufw.log
```

### Port Not Accessible

```bash
# Verify port is open
sudo netstat -tulpn | grep 443

# Test from external
telnet your-server-ip 443

# Check firewall rules
sudo ufw status numbered
```

## Resources

- [UFW Documentation](https://help.ubuntu.com/community/UFW)
- [firewalld Documentation](https://firewalld.org/documentation/)
- [iptables Guide](https://www.netfilter.org/documentation/)
- [OWASP Network Security](https://owasp.org/www-community/vulnerabilities/Network_security)

