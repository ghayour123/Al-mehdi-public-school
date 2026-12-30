# Deployment

Target: one Linux server (Ubuntu 24.04, 2 GB RAM or more) with Node.js 22, PostgreSQL 16 and a reverse proxy providing HTTPS.
These steps have not been run on a real server yet; try them on a test server first.

## 1. Database
```bash
sudo -u postgres createuser --pwprompt almehdi
sudo -u postgres createdb -O almehdi almehdi
```

## 2. Application
Copy the project (without `node_modules`, `.next`, `.pgdata`, `.env`, `storage`, `backups`) to `/srv/almehdi`, owned by an unprivileged user.

`/srv/almehdi/.env` (mode 600):
```
DATABASE_URL="postgresql://almehdi:DB_PASSWORD@127.0.0.1:5432/almehdi"
APP_URL="https://your-domain"
SUPER_ADMIN_USERNAME="superadmin"
SUPER_ADMIN_PASSWORD="a-long-unique-password-1"
STORAGE_DIR="/srv/almehdi/storage"
```
Optional: `SMTP_URL`, `MAIL_FROM` for password-reset email; `PG_BIN` if `pg_dump` is not found. Leave `COOKIE_SECURE` empty.

```bash
npm ci
npm run db:deploy
npm run db:seed        # then remove SUPER_ADMIN_PASSWORD from .env
npm run build
```
Never run `db:demo` against the production database (it will refuse).

## 3. Service
`/etc/systemd/system/almehdi.service`:
```ini
[Unit]
Description=Al Mehdi school system
After=network.target postgresql.service
[Service]
User=almehdi
WorkingDirectory=/srv/almehdi
Environment=NODE_ENV=production
ExecStart=/usr/bin/npx next start -H 127.0.0.1 -p 3000
Restart=always
[Install]
WantedBy=multi-user.target
```
`sudo systemctl enable --now almehdi` · logs: `journalctl -u almehdi` (errors are logged as JSON).

## 4. HTTPS
With Caddy, `/etc/caddy/Caddyfile`:
```
your-domain {
    reverse_proxy 127.0.0.1:3000 {
        header_up X-Forwarded-For {remote_host}
    }
}
```
The proxy must overwrite `X-Forwarded-For` (as above), because it is used for rate limiting and the audit log. Keep port 3000 closed to the internet.

## 5. Backups
Nightly, as the application user (`crontab -e`):
```
30 1 * * * cd /srv/almehdi && bash scripts/backup.sh >> backup.log 2>&1
```
Copy archives off the server (another machine or encrypted cloud storage) and delete old ones on a schedule.

**Restore** (test this every term):
```bash
sudo systemctl stop almehdi
RESTORE_URL="postgresql://almehdi:DB_PASSWORD@127.0.0.1:5432/almehdi" bash scripts/restore.sh backups/backup-XXXX.tar.gz
sudo systemctl start almehdi
```

## 6. Updates
Back up, replace the code, then `npm ci && npm run db:deploy && npm run build && sudo systemctl restart almehdi`.

## Before going live
- [ ] Real school details and reviewed website text
- [ ] Current PEF requirements confirmed; fields and templates configured
- [ ] Super Admin password changed; personal admin accounts created
- [ ] Demo data absent (no yellow banner)
- [ ] A backup restored successfully on a test machine
