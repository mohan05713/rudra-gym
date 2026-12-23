#!/usr/bin/env bash
set -euo pipefail

# Automated update script for Rudra Gym on AWS EC2 Ubuntu
# Called automatically by GitHub Actions on every push to `main` (or manually via SSH)

# Auto-detect where the repo was cloned (defaults to /var/www/rudra-gym)
if [[ -d /var/www/rudra-gym/.git ]]; then
  APP_DIR="/var/www/rudra-gym"
elif [[ -d /home/ubuntu/rudra-gym/.git ]]; then
  APP_DIR="/home/ubuntu/rudra-gym"
else
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  APP_DIR="$(dirname "${SCRIPT_DIR}")"
fi

echo "==> Updating Rudra Gym in: ${APP_DIR}"
cd "${APP_DIR}"

# Prevent Git "dubious ownership" error when running via sudo
if [[ -d .git ]]; then
  git config --global --add safe.directory "${APP_DIR}" || true
  echo "==> Pulling latest code from GitHub (origin/main)..."
  git fetch origin main
  git checkout main
  git pull --ff-only origin main
fi

# Ensure swap exists on 1GB RAM free-tier EC2 instances so vite build doesn't OOM
TOTAL_RAM_MB="$(free -m | awk '/^Mem:/{print $2}')"
SWAP_MB="$(free -m | awk '/^Swap:/{print $2}')"
if [[ "${TOTAL_RAM_MB:-2048}" -lt 1800 && "${SWAP_MB:-0}" -lt 512 && ! -f /swapfile ]]; then
  echo "==> Low RAM (${TOTAL_RAM_MB}MB) detected — adding 2GB swapfile..."
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Installing & rebuilding backend..."
cd "${APP_DIR}/backend"
if [[ -f package-lock.json ]]; then
  npm ci
else
  npm install
fi
npx prisma generate
if [[ -x "${APP_DIR}/deployment/backup-db.sh" ]]; then
  echo "==> Backing up database before schema update..."
  "${APP_DIR}/deployment/backup-db.sh" || echo "WARNING: pre-update backup failed - continuing"
fi
# No baseline migration exists yet (EC2 DB was created with db push; the
# migrations/ folder holds additive-only changes). migrate deploy would fail
# on fresh DBs and on DBs already db-pushed. Use db push until a baseline
# migration is created and resolved as applied on EC2.
npx prisma db push
npm run build
npx tsx scripts/migrate-theme-blue.ts || true

echo "==> Installing & rebuilding frontend..."
cd "${APP_DIR}/frontend"
if [[ -f package-lock.json ]]; then
  npm ci
else
  npm install
fi
npm run build

echo "==> Restarting backend (after both builds succeeded)..."
pm2 startOrReload "${APP_DIR}/deployment/ecosystem.config.cjs" --update-env
pm2 save

# Ensure Nginx points to the active APP_DIR dist and disables caching of index.html
if [[ -f /etc/nginx/sites-available/rudra-gym ]]; then
  sed -i "s|/var/www/rudra-gym/frontend/dist|${APP_DIR}/frontend/dist|g" /etc/nginx/sites-available/rudra-gym || true
  if ! grep -q "location = /index.html" /etc/nginx/sites-available/rudra-gym; then
    sed -i 's|    location / {|    location = /index.html {\n        add_header Cache-Control "no-store, no-cache, must-revalidate";\n        expires 0;\n    }\n\n    location / {|' /etc/nginx/sites-available/rudra-gym || true
  fi
fi

echo "==> Reloading Nginx..."
nginx -t && systemctl reload nginx

sleep 2
echo "==> Backend health check:"
curl -sf http://127.0.0.1:4000/api/health
echo ""

# Print live EC2 Public IP URL (IMDSv2 safe)
PUBLIC_IP=""
TOKEN="$(curl -sf --max-time 2 -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 60" 2>/dev/null || true)"
if [[ -n "$TOKEN" ]]; then
  PUBLIC_IP="$(curl -sf --max-time 2 -H "X-aws-ec2-metadata-token: $TOKEN" "http://169.254.169.254/latest/meta-data/public-ipv4" 2>/dev/null || true)"
fi
if [[ -z "$PUBLIC_IP" ]]; then
  PUBLIC_IP="$(curl -sf --max-time 4 "https://checkip.amazonaws.com" 2>/dev/null | tr -d '[:space:]' || echo "<YOUR_EC2_IP>")"
fi

echo "================================================================="
echo " Automated EC2 update completed!"
echo " Latest commit: $(git -C "${APP_DIR}" log -1 --oneline)"
echo " Live URL:      http://${PUBLIC_IP}/"
echo " Admin Login:   http://${PUBLIC_IP}/login"
echo " Theme:         Auto-migrated legacy Orange DB theme to Blue & Black"
echo " Tip:           Hard-refresh your browser (Ctrl+Shift+R) or reopen the tab on phone."
echo "================================================================="
