#!/usr/bin/env bash
set -euo pipefail

# Automated update script for Rudra Gym on AWS EC2 Ubuntu
# Called automatically by GitHub Actions on every push to `main`
APP_DIR="/var/www/rudra-gym"
cd "${APP_DIR}"

if [[ -d .git ]]; then
  echo "==> Pulling latest code from Git..."
  git fetch origin main
  git checkout main
  git pull --ff-only origin main
fi

echo "==> Installing & rebuilding backend..."
cd "${APP_DIR}/backend"
if [[ -f package-lock.json ]]; then
  npm ci
else
  npm install
fi
npx prisma generate
if [[ -d prisma/migrations && "$(ls -A prisma/migrations 2>/dev/null)" ]]; then
  npx prisma migrate deploy
else
  npx prisma db push
fi
npm run build
pm2 startOrReload "${APP_DIR}/deployment/ecosystem.config.cjs" --update-env
pm2 save

echo "==> Installing & rebuilding frontend..."
cd "${APP_DIR}/frontend"
if [[ -f package-lock.json ]]; then
  npm ci
else
  npm install
fi
npm run build

echo "==> Reloading Nginx..."
nginx -t && systemctl reload nginx

sleep 2
curl -sf http://127.0.0.1:4000/api/health
echo ""
echo "Automated EC2 update completed successfully!"
