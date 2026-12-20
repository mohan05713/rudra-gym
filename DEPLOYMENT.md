# Rudra Gym — Setup, Running & AWS EC2 Deployment Guide

## 1. Local Windows Setup (Beginner-Friendly)

### Install PostgreSQL
1. Download PostgreSQL 17 (or 16) from `https://www.postgresql.org/download/windows/`.
2. Remember your `postgres` password and keep port `5432`.
3. Add `C:\Program Files\PostgreSQL\17\bin` to System `PATH` and open a new PowerShell window.
4. Create the database:
```powershell
psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE rudra_gym;"
```

### Configure Environment Files
1. Copy `backend\.env.example` to `backend\.env` and fill in:
   - `DATABASE_URL` (with your PostgreSQL password)
   - `JWT_SECRET` (random 64+ chars)
   - `MEDICAL_ENCRYPTION_KEY` (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `SEED_SUPER_ADMIN_EMAIL` & `SEED_SUPER_ADMIN_PASSWORD`
   - Optional: Razorpay keys, AWS S3 bucket/keys, Amazon SES sender email
2. Copy `frontend\.env.example` to `frontend\.env`.

### Initialize Database & Run Locally
```powershell
cd "c:\Users\mohan\Downloads\Rudra Gym\backend"
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

In a second PowerShell window:
```powershell
cd "c:\Users\mohan\Downloads\Rudra Gym\frontend"
npm run dev
```

- Public Website: `http://localhost:5173/`
- Member Portal: `http://localhost:5173/dashboard`
- Admin / Super Admin Portal: `http://localhost:5173/admin`
- Backend Health Check: `http://localhost:4000/api/health`

---

## 2. Production Deployment on AWS EC2 (Ubuntu)

### Server Packages
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx certbot python3-certbot-nginx postgresql postgresql-contrib git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

### Deploy App
```bash
sudo mkdir -p /var/www/rudra-gym
sudo chown -R $USER:$USER /var/www/rudra-gym
git clone <YOUR_REPO_URL> /var/www/rudra-gym

# Backend
cd /var/www/rudra-gym/backend
cp .env.example .env   # Fill production secrets!
npm ci
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run build
pm2 start /var/www/rudra-gym/deployment/ecosystem.config.cjs
pm2 save
pm2 startup

# Frontend
cd /var/www/rudra-gym/frontend
cp .env.example .env   # Set VITE_API_BASE_URL=https://yourdomain.com/api
npm ci
npm run build
```

### Nginx + HTTPS (Certbot)
```bash
sudo cp /var/www/rudra-gym/deployment/nginx-rudra-gym.conf /etc/nginx/sites-available/rudra-gym
sudo ln -s /etc/nginx/sites-available/rudra-gym /etc/nginx/sites-enabled/
sudo sed -i 's/yourdomain.com/YOUR_REAL_DOMAIN.com/g' /etc/nginx/sites-available/rudra-gym
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d YOUR_REAL_DOMAIN.com -d www.YOUR_REAL_DOMAIN.com
```

### Daily Database Backups
```bash
chmod +x /var/www/rudra-gym/deployment/backup-db.sh
# Add to crontab (crontab -e):
0 2 * * * DATABASE_URL="postgresql://..." AWS_BACKUP_BUCKET="your-private-backup-bucket" /var/www/rudra-gym/deployment/backup-db.sh
```
