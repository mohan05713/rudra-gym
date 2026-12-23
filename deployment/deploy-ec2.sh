#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# Rudra Gym — One-Command AWS EC2 Ubuntu Setup & Deploy Script
# Usage:
#   HTTP (EC2 Public IP):   sudo bash deployment/deploy-ec2.sh
#   HTTPS (Custom Domain):  sudo bash deployment/deploy-ec2.sh --domain yourdomain.com --email admin@yourdomain.com
# =============================================================================

APP_DIR="/var/www/rudra-gym"
DOMAIN=""
CERT_EMAIL=""
DB_NAME="rudra_gym"
DB_USER="rudra_user"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) DOMAIN="${2:-}"; shift 2 ;;
    --email) CERT_EMAIL="${2:-}"; shift 2 ;;
    *) echo "Unknown argument: $1"; exit 1 ;;
  esac
done

echo "==> [1/8] Updating system packages & installing Node.js 22, PostgreSQL, Nginx, Certbot..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl ca-certificates gnupg git unzip nginx postgresql postgresql-contrib certbot python3-certbot-nginx ufw

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

if ! command -v pm2 >/dev/null 2>&1; then
  npm install -g pm2
fi

# Auto-add 2GB swap on small EC2 instances (e.g. t2.micro / t3.micro 1GB RAM) to prevent build OOM
TOTAL_RAM_MB="$(free -m | awk '/^Mem:/{print $2}')"
SWAP_MB="$(free -m | awk '/^Swap:/{print $2}')"
if [[ "${TOTAL_RAM_MB:-2048}" -lt 1800 && "${SWAP_MB:-0}" -lt 512 && ! -f /swapfile ]]; then
  echo "==> Low RAM (${TOTAL_RAM_MB}MB) detected — creating 2GB swapfile for reliable builds..."
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

get_public_ip() {
  local ip=""
  local token=""
  token="$(curl -sf --max-time 2 -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 60" 2>/dev/null || true)"
  if [[ -n "$token" ]]; then
    ip="$(curl -sf --max-time 2 -H "X-aws-ec2-metadata-token: $token" "http://169.254.169.254/latest/meta-data/public-ipv4" 2>/dev/null || true)"
  fi
  if [[ -z "$ip" ]]; then
    ip="$(curl -sf --max-time 4 "https://checkip.amazonaws.com" 2>/dev/null | tr -d '[:space:]' || true)"
  fi
  echo "${ip:-localhost}"
}

echo "==> [2/8] Configuring PostgreSQL database (${DB_NAME})..."
systemctl enable --now postgresql

if [[ ! -f "${APP_DIR}/backend/.env" ]]; then
  DB_PASS="$(openssl rand -hex 20)"
  JWT_SECRET="$(openssl rand -hex 32)"
  MED_KEY="$(openssl rand -hex 32)"
  ADMIN_PASS="$(openssl rand -base64 16 | tr -d '=/+')"

  su - postgres -c "psql -v ON_ERROR_STOP=1" <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASS}';
  ELSE
    ALTER ROLE ${DB_USER} WITH PASSWORD '${DB_PASS}';
  END IF;
END
\$\$;
SQL

  if ! su - postgres -c "psql -tAc \"SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'\"" | grep -q 1; then
    su - postgres -c "createdb -O ${DB_USER} ${DB_NAME}"
  fi

  PUBLIC_IP="$(get_public_ip)"
  if [[ -n "${DOMAIN}" ]]; then
    FRONTEND_ORIGIN="https://${DOMAIN},https://www.${DOMAIN}"
    BACKEND_ORIGIN="https://${DOMAIN}"
    COOKIE_SEC="true"
    ALLOW_INSECURE="false"
  else
    FRONTEND_ORIGIN="http://${PUBLIC_IP}"
    BACKEND_ORIGIN="http://${PUBLIC_IP}"
    COOKIE_SEC="false"
    ALLOW_INSECURE="true"
    echo "WARNING: no domain - IP-only HTTP install. Login cookies are insecure and"
    echo "Razorpay/WhatsApp webhooks + SES links need HTTPS. Add a domain ASAP."
  fi

  cat > "${APP_DIR}/backend/.env" <<EOF
NODE_ENV=production
PORT=4000
FRONTEND_URL=${FRONTEND_ORIGIN}
BACKEND_URL=${BACKEND_ORIGIN}
DATABASE_URL="postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:5432/${DB_NAME}?schema=public"
JWT_SECRET="${JWT_SECRET}"
JWT_EXPIRES_IN="7d"
COOKIE_SECURE=${COOKIE_SEC}
ALLOW_INSECURE_HTTP=${ALLOW_INSECURE:-false}
MEDICAL_ENCRYPTION_KEY="${MED_KEY}"
SEED_SUPER_ADMIN_EMAIL="${CERT_EMAIL:-admin@rudragym.local}"
SEED_SUPER_ADMIN_PHONE="9384722040"
SEED_SUPER_ADMIN_PASSWORD="${ADMIN_PASS}"
SEED_SUPER_ADMIN_NAME="Coach Ajay"
RAZORPAY_KEY_ID=""
RAZORPAY_KEY_SECRET=""
RAZORPAY_WEBHOOK_SECRET=""
AWS_REGION="ap-south-1"
AWS_ACCESS_KEY_ID=""
AWS_SECRET_ACCESS_KEY=""
AWS_S3_BUCKET=""
AWS_S3_PUBLIC_BASE_URL=""
SES_FROM_EMAIL="no-reply@${DOMAIN:-rudragym.local}"
SES_FROM_NAME="Rudra Gym"
SES_ENABLED=false
ENABLE_CRON_JOBS=true
EOF
  chmod 600 "${APP_DIR}/backend/.env"

  echo "================================================================="
  echo " Generated initial backend/.env with super-admin credentials."
  echo "   Email:    ${CERT_EMAIL:-admin@rudragym.local}"
  echo "   Password: stored only in ${APP_DIR}/backend/.env (chmod 600) - read it via SSH, never printed to logs."
  echo "   File:     ${APP_DIR}/backend/.env"
  echo "================================================================="
else
  echo "    Existing ${APP_DIR}/backend/.env detected — keeping it unchanged."
fi

echo "==> [3/8] Preparing frontend/.env..."
if [[ ! -f "${APP_DIR}/frontend/.env" ]]; then
  cat > "${APP_DIR}/frontend/.env" <<EOF
VITE_API_BASE_URL=/api
VITE_RAZORPAY_KEY_ID=
EOF
fi

echo "==> [4/8] Installing backend dependencies, migrating DB, seeding & building..."
cd "${APP_DIR}/backend"
if [[ -f package-lock.json ]]; then
  npm ci
else
  npm install
fi
npx prisma generate
# No baseline migration exists yet (EC2 DB was created with db push; the
# migrations/ folder holds additive-only changes). migrate deploy would fail
# on fresh DBs and on DBs already db-pushed. Use db push until a baseline
# migration is created and resolved as applied on EC2.
npx prisma db push
npm run seed
npm run build

echo "==> [5/8] Installing frontend dependencies & building production bundle..."
cd "${APP_DIR}/frontend"
if [[ -f package-lock.json ]]; then
  npm ci
else
  npm install
fi
npm run build

echo "==> [6/8] Starting backend API with PM2..."
mkdir -p "${APP_DIR}/backend/uploads"
pm2 startOrReload "${APP_DIR}/deployment/ecosystem.config.cjs" --update-env
pm2 save
env PATH=$PATH:/usr/bin pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

echo "==> [7/8] Configuring Nginx reverse proxy & firewall..."
rm -f /etc/nginx/sites-enabled/default
if [[ -n "${DOMAIN}" ]]; then
  cp "${APP_DIR}/deployment/nginx-rudra-gym-http.conf" /etc/nginx/sites-available/rudra-gym
  sed -i "s/server_name _;/server_name ${DOMAIN} www.${DOMAIN};/" /etc/nginx/sites-available/rudra-gym
  ln -sf /etc/nginx/sites-available/rudra-gym /etc/nginx/sites-enabled/rudra-gym
  nginx -t && systemctl reload nginx

  if [[ -n "${CERT_EMAIL}" ]]; then
    certbot --nginx -d "${DOMAIN}" -d "www.${DOMAIN}" --non-interactive --agree-tos -m "${CERT_EMAIL}" --redirect
  else
    certbot --nginx -d "${DOMAIN}" -d "www.${DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect
  fi
else
  cp "${APP_DIR}/deployment/nginx-rudra-gym-http.conf" /etc/nginx/sites-available/rudra-gym
  ln -sf /etc/nginx/sites-available/rudra-gym /etc/nginx/sites-enabled/rudra-gym
  nginx -t && systemctl reload nginx
fi

ufw allow OpenSSH >/dev/null 2>&1 || true
ufw allow 'Nginx Full' >/dev/null 2>&1 || true
ufw --force enable >/dev/null 2>&1 || true

echo "==> [8/8] Setting up daily PostgreSQL backup cron & verifying health..."
chmod +x "${APP_DIR}/deployment/backup-db.sh"
CRON_LINE="0 2 * * * . ${APP_DIR}/backend/.env && ${APP_DIR}/deployment/backup-db.sh >> /var/log/rudra-gym-backup.log 2>&1"
(crontab -l 2>/dev/null | grep -v "backup-db.sh" || true; echo "${CRON_LINE}") | crontab -

sleep 2
curl -sf http://127.0.0.1:4000/api/health
echo ""
echo "================================================================="
echo " Rudra Gym deployment complete!"
if [[ -n "${DOMAIN}" ]]; then
  echo " Visit: https://${DOMAIN}"
else
  PUBLIC_IP="$(get_public_ip)"
  echo " Visit: http://${PUBLIC_IP}"
fi
echo " Next: Edit ${APP_DIR}/backend/.env for Razorpay, AWS S3 & SES keys,"
echo "       then run: pm2 restart rudra-gym-api --update-env"
echo "================================================================="
