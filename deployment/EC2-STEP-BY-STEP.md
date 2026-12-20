# Deploy Rudra Gym to AWS EC2 (Ubuntu) — Complete Guide for You & Your Sir

This guide takes you from zero to a live **Rudra Gym** website + Express API + PostgreSQL database + Nginx + PM2 + HTTPS + automated backups on **AWS EC2**.

---

## Step 1: Launch an EC2 Instance in AWS Console

1. Sign in to **AWS Console → EC2 → Launch Instance**.
2. **Name**: `rudra-gym-server`
3. **OS Image (AMI)**: **Ubuntu Server 24.04 LTS** (64-bit x86) *(22.04 LTS also works)*
4. **Instance type**: `t3.small` (recommended, 2 GB RAM) or `t2.micro` (add 2 GB swap below if using free tier!)
5. **Key pair**: Create or select your `.pem` key file (save it safely on Windows, e.g., `C:\keys\rudra-gym.pem`).
6. **Network / Security Group** — allow **ONLY** these inbound ports:
   - **SSH (22)**: My IP (or `0.0.0.0/0` temporarily if your IP changes)
   - **HTTP (80)**: `0.0.0.0/0`
   - **HTTPS (443)**: `0.0.0.0/0`
   - **DO NOT** open ports `4000` or `5432` to the internet (Nginx proxies `/api/` internally on `127.0.0.1:4000`).
7. **Storage**: `20 GB gp3`.
8. Click **Launch instance** and copy its **Public IPv4 address** (example: `13.232.10.20`).

*(If using `t2.micro` with 1 GB RAM, add swap once after SSH login: `sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`)*

---

## Step 2: Upload the Project to EC2 (No GitHub Required!)

On your **Windows PC** in PowerShell inside `c:\Users\mohan\Downloads\Rudra Gym`:

```powershell
# 1. Create clean ZIP bundle (excludes node_modules, .env, dist)
.\deployment\package-for-ec2.ps1

# 2. Upload the ZIP to your EC2 server (replace key path and EC2 IP)
scp -i "C:\keys\rudra-gym.pem" "rudra-gym-ec2.zip" ubuntu@<EC2_PUBLIC_IP>:~/
```

---

## Step 3: SSH Into EC2 & Run the One-Command Deploy Script

From PowerShell on Windows:

```powershell
ssh -i "C:\keys\rudra-gym.pem" ubuntu@<EC2_PUBLIC_IP>
```

Now, inside the **EC2 Ubuntu terminal**, run:

```bash
sudo mkdir -p /var/www/rudra-gym
sudo apt-get update -y && sudo apt-get install -y unzip
sudo unzip -o ~/rudra-gym-ec2.zip -d /var/www/rudra-gym
sudo bash /var/www/rudra-gym/deployment/deploy-ec2.sh
```

What `deploy-ec2.sh` does automatically:
1. Installs Node.js 22 LTS, PostgreSQL, Nginx, PM2, Certbot, and UFW firewall.
2. Creates the `rudra_gym` PostgreSQL database + user with a strong random password.
3. Generates `backend/.env` with strong random `JWT_SECRET` and 64-hex `MEDICAL_ENCRYPTION_KEY`, and prints your initial **Super Admin email & password** (SAVE THEM!).
4. Generates `frontend/.env` with `VITE_API_BASE_URL=/api`.
5. Installs packages, runs `prisma generate`, pushes/migrates schema, seeds default 5 membership plans + Coach Ajay + email templates + default website config, and builds backend & frontend.
6. Starts Express API via **PM2** (auto-restarts on reboot/crash).
7. Configures **Nginx** reverse proxy (`/api/` → `127.0.0.1:4000`, `/uploads/` → `127.0.0.1:4000`, `/` → React SPA).
8. Schedules daily **2:00 AM PostgreSQL backups** to `/var/backups/rudra-gym/`.

### Test Immediately!
Open in your browser:
- Public Website: `http://<EC2_PUBLIC_IP>/`
- Backend Health: `http://<EC2_PUBLIC_IP>/api/health`
- Login & Admin Portal: `http://<EC2_PUBLIC_IP>/login` → use the printed Super Admin credentials!

---

## Step 4: Connect Custom Domain + Free HTTPS (SSL)

1. In your DNS provider (Route 53 / GoDaddy / Namecheap / Cloudflare), add two **A records** pointing to `<EC2_PUBLIC_IP>`:
   - `@` → `<EC2_PUBLIC_IP>`
   - `www` → `<EC2_PUBLIC_IP>`
2. Wait 2–5 minutes for DNS propagation, then run on EC2:
   ```bash
   sudo bash /var/www/rudra-gym/deployment/deploy-ec2.sh --domain yourdomain.com --email admin@yourdomain.com
   ```
3. Also update `backend/.env`:
   - `FRONTEND_URL=https://yourdomain.com,https://www.yourdomain.com`
   - `BACKEND_URL=https://yourdomain.com`
   - `COOKIE_SECURE=true`
4. Restart backend:
   ```bash
   pm2 restart rudra-gym-api --update-env
   ```

---

## Step 5: Add Production Keys (Razorpay, AWS S3, Amazon SES)

Edit `/var/www/rudra-gym/backend/.env` with `sudo nano /var/www/rudra-gym/backend/.env`:
- **Razorpay**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (also set `VITE_RAZORPAY_KEY_ID` in `frontend/.env` and rebuild frontend with `cd /var/www/rudra-gym/frontend && npm run build`).
- **AWS S3**: `AWS_REGION=ap-south-1`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET`, `AWS_S3_PUBLIC_BASE_URL`.
- **Amazon SES**: `SES_FROM_EMAIL` (must be verified in SES), `SES_ENABLED=true`.

Then reload:
```bash
pm2 restart rudra-gym-api --update-env
```

---

## Useful EC2 Monitoring & Update Commands

```bash
pm2 status                         # Check backend status
pm2 logs rudra-gym-api             # Live backend logs
sudo systemctl status nginx        # Check Nginx status
sudo tail -n 50 /var/log/nginx/error.log
sudo bash /var/www/rudra-gym/deployment/update-ec2.sh  # Redeploy after code update
```

## Common Errors & Fixes
- **Site won't load at `http://<EC2_IP>`**: Check AWS EC2 Security Group allows Inbound **HTTP (80)** from `0.0.0.0/0`.
- **502 Bad Gateway**: Backend isn't running — run `pm2 logs rudra-gym-api` to see why (usually a missing `.env` variable or PostgreSQL stopped).
- **Certbot fails**: Confirm your domain DNS A records already resolve to `<EC2_PUBLIC_IP>` before running Certbot.
