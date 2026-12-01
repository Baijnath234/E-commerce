# DigitalOcean Production Deployment Guide

## 1. Provisioning Infrastructure

1. Create a DigitalOcean Droplet (Ubuntu 24.04 LTS, >= 4GB RAM, 2 vCPU) or Managed PostgreSQL + Managed Redis + App Platform.
2. Point your DNS `A` record (`shop.yourdomain.com`) to the Droplet's public IPv4 address.
3. Configure UFW firewall: allow `22/tcp` (SSH), `80/tcp` (HTTP), and `443/tcp` (HTTPS). Keep `5432` and `6379` bound internally inside Docker network or VPC.

## 2. Environment & Secrets Setup

```bash
git clone <repo-url> /opt/ecommerce-platform
cd /opt/ecommerce-platform
cp .env.example .env
# Generate strong JWT secrets:
openssl rand -hex 32
```

Populate `DB_PASSWORD`, `REDIS_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `CORS_ORIGINS`, and `SMTP_*` in `.env`.

## 3. SSL/TLS Certificates (Certbot + Nginx)

```bash
apt-get update && apt-get install -y certbot
certbot certonly --standalone -d shop.yourdomain.com
```

Add the `listen 443 ssl;` block referencing `/etc/letsencrypt/live/shop.yourdomain.com/fullchain.pem` and `privkey.pem` in `infrastructure/nginx/nginx.conf`, and mount `/etc/letsencrypt` (already configured in `docker-compose.prod.yml`).

## 4. Launch Stack & Run Migrations

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec backend npm run migration:run
docker compose -f docker-compose.prod.yml exec backend npm run seed
```

Verify API health at `https://shop.yourdomain.com/api/v1/health`.

## 5. Backups & Monitoring

- Schedule `infrastructure/scripts/backup-postgres.sh` daily at 02:00 UTC via `crontab`:
  `0 2 * * * cd /opt/ecommerce-platform && ./infrastructure/scripts/backup-postgres.sh >> /var/log/pg-backup.log 2>&1`
- Test recovery periodically using `./infrastructure/scripts/restore-postgres.sh <file.sql.gz>`.
- Monitor logs via `docker compose -f docker-compose.prod.yml logs -f backend worker nginx`.
