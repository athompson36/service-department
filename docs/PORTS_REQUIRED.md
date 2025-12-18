# Required Ports for Service Department App

This document lists all required ports for both **internal** (local network) and **external** (internet) connections.

## Overview

The Service Department app consists of:
- **Backend API Server** (Node.js/Express)
- **PostgreSQL Database**
- **Mobile App** (React Native/Expo)
- **macOS Admin App** (Electron/React)

---

## Port Requirements

### 1. Backend API Server

**Purpose**: Main REST API server handling all app requests

| Connection Type | Port | Protocol | Description |
|---------------|------|----------|-------------|
| **Internal** | `4000` | HTTP | Default backend API port (configurable via `PORT` env var) |
| **External** | `4000` or `443` | HTTP/HTTPS | External access (typically behind reverse proxy on 443) |

**Configuration**:
- Default: `4000` (set in `backend/src/config/env.ts`)
- Configurable via `PORT` environment variable
- Docker mapping: `4000:4000` (host:container)

**Endpoints**:
- API Base: `http://<internal-ip>:4000/api/v1` (internal)
- API Base: `https://<external-domain>:443/api/v1` (external)
- Health Check: `GET /api/health`
- API Docs: `http://<server>:4000/api-docs`

---

### 2. PostgreSQL Database

**Purpose**: Primary database for all application data

| Connection Type | Port | Protocol | Description |
|---------------|------|----------|-------------|
| **Internal (Docker)** | `5432` | TCP | PostgreSQL default port (within Docker network) |
| **External (Host)** | `5433` | TCP | Mapped to host to avoid conflicts with existing PostgreSQL |

**Configuration**:
- Internal Docker network: `postgres:5432` (used by backend container)
- External host access: `localhost:5433` or `<server-ip>:5433`
- Docker mapping: `5433:5432` (host:container)

**Connection String Format**:
- Internal (Docker): `postgresql://service_department:<password>@postgres:5432/service_department`
- External (Host): `postgresql://service_department:<password>@<server-ip>:5433/service_department`

**Security Note**: Database should **NOT** be exposed externally in production. Use SSH tunnel or VPN for remote access.

---

## Mobile App Connection Settings

### Internal Connection (Local Network)
- **Address**: `192.168.4.100` (default, configurable)
- **Port**: `4000`
- **Protocol**: `HTTP`
- **Full URL**: `http://192.168.4.100:4000/api/v1`

### External Connection (Internet)
- **Address**: `api.servicedepartment.com` (default, configurable)
- **Port**: `443` (HTTPS) or `80` (HTTP)
- **Protocol**: `HTTPS` (recommended) or `HTTP`
- **Full URL**: `https://api.servicedepartment.com:443/api/v1` or `https://api.servicedepartment.com/api/v1`

**Storage**: Settings stored in `AsyncStorage` (mobile app)

---

## macOS Admin App Connection Settings

### Internal Connection (Local Network)
- **Address**: `192.168.4.100` (default, configurable)
- **Port**: `4000`
- **Protocol**: `HTTP`
- **Full URL**: `http://192.168.4.100:4000/api/v1`

### External Connection (Internet)
- **Address**: `api.servicedepartment.com` (configurable)
- **Port**: `443` (HTTPS) or `80` (HTTP)
- **Protocol**: `HTTPS` (recommended) or `HTTP`
- **Full URL**: `https://api.servicedepartment.com:443/api/v1` or `https://api.servicedepartment.com/api/v1`

**Storage**: Settings stored in `localStorage` (Electron app)

---

## Firewall Configuration

### Internal Network (192.168.4.0/24)
**Required Open Ports**:
- `4000/tcp` - Backend API Server (HTTP)
- `5433/tcp` - PostgreSQL Database (if direct DB access needed)

**Source**: Mobile devices and admin workstations on local network

### External Network (Internet)
**Required Open Ports**:
- `443/tcp` - HTTPS (recommended for production)
- `80/tcp` - HTTP (optional, typically redirects to 443)
- `4000/tcp` - HTTP (if not using reverse proxy)

**Source**: Mobile devices and admin workstations on internet

**Security Recommendations**:
1. Use HTTPS (port 443) for external connections
2. Implement reverse proxy (nginx/Apache) in front of backend
3. **DO NOT** expose PostgreSQL port (5433) externally
4. Use SSH tunnel or VPN for database access if needed
5. Implement rate limiting and DDoS protection

---

## Docker Port Mappings

From `docker-compose.yml`:

```yaml
services:
  postgres:
    ports:
      - "5433:5432"  # External:Internal
      
  backend:
    ports:
      - "4000:4000"  # External:Internal
```

**Explanation**:
- PostgreSQL: Host port `5433` maps to container port `5432`
- Backend: Host port `4000` maps to container port `4000`

---

## Network Architecture

### Internal Network Flow
```
Mobile App (192.168.4.x)
    ↓ HTTP :4000
Backend Server (192.168.4.100:4000)
    ↓ TCP :5432 (Docker network)
PostgreSQL (postgres:5432)
```

### External Network Flow
```
Mobile App (Internet)
    ↓ HTTPS :443
Reverse Proxy (nginx/Apache)
    ↓ HTTP :4000
Backend Server (localhost:4000)
    ↓ TCP :5432 (Docker network)
PostgreSQL (postgres:5432)
```

---

## Port Summary Table

| Service | Internal Port | External Port | Protocol | Access |
|---------|--------------|---------------|----------|--------|
| **Backend API** | 4000 | 4000 or 443 | HTTP/HTTPS | Mobile & Admin Apps |
| **PostgreSQL** | 5432 (Docker) | 5433 (Host) | TCP | Backend only (internal) |
| **API Docs** | 4000 | 4000 or 443 | HTTP/HTTPS | Browser (optional) |

---

## Configuration Files

### Mobile App
- **File**: `mobile/src/services/connectionService.ts`
- **Default Internal**: `192.168.4.100:4000`
- **Default External**: `api.servicedepartment.com:443`

### macOS Admin App
- **File**: `admin-app/src/services/apiService.js`
- **Default**: `192.168.4.100:4000`

### Backend
- **File**: `backend/src/config/env.ts`
- **Default Port**: `4000` (via `PORT` env var)

### Docker
- **File**: `docker-compose.yml`
- **Backend**: `4000:4000`
- **PostgreSQL**: `5433:5432`

---

## Testing Port Connectivity

### Test Backend API (Internal)
```bash
curl http://192.168.4.100:4000/api/health
```

### Test Backend API (External)
```bash
curl https://api.servicedepartment.com/api/health
```

### Test PostgreSQL (Internal - from server)
```bash
psql -h localhost -p 5433 -U service_department -d service_department
```

### Test PostgreSQL (External - via SSH tunnel)
```bash
ssh -L 5433:localhost:5433 user@server-ip
# Then connect to localhost:5433
```

---

## Troubleshooting

### Port Already in Use
If port `4000` is already in use:
1. Change `PORT` environment variable
2. Update `docker-compose.yml` port mapping
3. Update mobile/admin app connection settings

### Database Connection Issues
- Verify PostgreSQL is running: `docker-compose ps`
- Check port mapping: `docker-compose port postgres 5432`
- Verify `DATABASE_URL` in backend `.env` file

### Firewall Blocking
- Check firewall rules: `sudo ufw status`
- Allow ports: `sudo ufw allow 4000/tcp`
- For production, use reverse proxy on port 443

---

## Security Checklist

- [ ] Backend API uses HTTPS for external connections
- [ ] PostgreSQL port (5433) is NOT exposed externally
- [ ] Firewall rules restrict access to necessary IPs only
- [ ] Reverse proxy (nginx/Apache) configured for production
- [ ] SSL/TLS certificates configured for HTTPS
- [ ] Rate limiting enabled on backend API
- [ ] Database credentials stored securely in environment variables

---

## Quick Reference

**Internal Connection**:
- Backend: `http://192.168.4.100:4000`
- Database: `postgres:5432` (Docker network only)

**External Connection**:
- Backend: `https://api.servicedepartment.com:443`
- Database: **NOT exposed** (use SSH tunnel if needed)

**Default Ports**:
- Backend API: `4000`
- PostgreSQL (internal): `5432`
- PostgreSQL (external): `5433`









