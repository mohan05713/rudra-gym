#!/usr/bin/env bash
set -euo pipefail

# Quick update script for future deployments on EC2
APP_DIR="/var/www/rudra-gym"
cd "${APP_DIR}"

if [[ -d .git ]]; then
  echo "==> Pulling latest code from Git..."
  git pull --ff-only
fi

echo "==> Rebuilding backend..."
cd "${APP_DIR}/backend"
npm install
npx prisma generate
if [[ -d prisma/migrations && "$(ls -A prisma/migrations 2>/dev/null)" ]]; then
  npx prisma migrate deploy
else
  npx prisma db push
fi
npm run build
pm2 reload rudra-gym-api --update-env

echo "==> Rebuilding frontend..."
cd "${APP_DIR}/frontend"
npm install
npm run build

echo "==> Reloading Nginx..."
nginx -t && systemctl reload nginx
curl -sf http://127.0.0.1:4000/api/health
echo ""
echo "Update completed!"
