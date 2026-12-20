# Rudra Gym — Complete Internship Setup Guide (Local + AWS EC2 + S3 + SES + Razorpay + Domain/HTTPS)

This guide is attached directly inside the project so you **never get stuck** during your internship. Follow each section **in exact order**—every button click, AWS console screen, command, URL, `.env` variable, and error fix is included.

---

## Quick Map: Where Everything Lives in This Project

| File / Folder | Purpose |
| --- | --- |
| `frontend/` | React + Vite + Tailwind CSS website (Public pages, `/dashboard`, `/admin`) |
| `backend/` | Node.js + Express + Prisma + PostgreSQL API server (port `4000`) |
| `backend/prisma/schema.prisma` | Complete 19-table PostgreSQL database schema |
| `backend/prisma/seed.ts` | Creates Super Admin, 5 plans (1/2/3/6/12 mo), Coach Ajay, email templates & default website config |
| `deployment/deploy-ec2.sh` | One-command Ubuntu EC2 installer (Node 22, PostgreSQL, Nginx, PM2, Certbot, backups) |
| `deployment/update-ec2.sh` | One-command redeploy script for future updates on EC2 |
| `deployment/backup-db.sh` | Daily PostgreSQL backup script (`pg_dump | gzip` + optional S3 upload) |
| `deployment/nginx-rudra-gym-http.conf` | Nginx config for testing with EC2 Public IP (`http://<EC2_IP>`) |
| `deployment/nginx-rudra-gym.conf` | Nginx config for Custom Domain + HTTPS (`https://yourdomain.com`) |
| `deployment/ecosystem.config.cjs` | PM2 process manager config for keeping backend alive 24/7 |
| `deployment/package-for-ec2.ps1` | Windows script that creates `rudra-gym-ec2.zip` for upload to EC2 |
| `rudra-gym-ec2.zip` | Ready-to-upload Linux-friendly bundle (excludes `node_modules`, `.env`, `dist`, `.git`) |

---

## Architecture: How Frontend, Backend, PostgreSQL, S3 & SES Connect

```text
User Browser (Phone / Laptop)
   │
   ▼
Nginx (Port 80 HTTP / Port 443 HTTPS)
   ├── /           → React Built Website (/var/www/rudra-gym/frontend/dist)
   ├── /api/*      → Express API (http://127.0.0.1:4000/api/*) managed by PM2
   └── /uploads/*  → Local fallback uploads (only used before AWS S3 keys are added)
                          │
                          ├── PostgreSQL (127.0.0.1:5432, database: rudra_gym)
                          ├── AWS S3 (Photos, avatars, Coach Ajay certificates, website images)
                          ├── Amazon SES (Welcome, receipts, expiry reminders, password reset)
                          └── Razorpay (Online membership payments + backend HMAC verification)
```

> **Why "Cannot connect to the backend API" happens:**
> Your browser opened the **frontend** (`http://localhost:5173`), which tried to call the **backend** (`http://localhost:4000/api/auth/login`). Until **PostgreSQL + Backend** are running (either locally via Section 1 OR on EC2 via Section 2), login/register/dashboards cannot connect.

---

## SECTION 1 — Local Windows Setup (Run Everything on Your Laptop)

### 1.1 Check Node.js & Git
Open **PowerShell** and run:
```powershell
node -v
npm -v
git --version
```
All three should print version numbers (Node `v20+` or `v24`, npm, Git).

### 1.2 Install PostgreSQL 17 on Windows
1. Go to `https://www.postgresql.org/download/windows/`
2. Click **Download the installer** (EnterpriseDB) → download **PostgreSQL 17** for Windows x86-64.
3. Run the `.exe`:
   - Folder: keep `C:\Program Files\PostgreSQL\17`
   - Components: keep ALL checked (`PostgreSQL Server`, `pgAdmin 4`, `Command Line Tools`)
   - Password: choose a simple local password like **`postgres123`** — **write it down!**
   - Port: keep **`5432`**
   - Finish installation.

### 1.3 Add PostgreSQL to Windows `PATH`
1. Press the **`Win`** key → search **`Edit the system environment variables`** → open it.
2. Click **Environment Variables...**
3. Under **System variables** (bottom list), select **`Path`** → click **Edit...**
4. Click **New** → paste:
   ```text
   C:\Program Files\PostgreSQL\17\bin
   ```
5. Click **OK → OK → OK**.
6. **Close ALL PowerShell windows** and open a **brand-new** PowerShell window.

Verify `psql` works:
```powershell
psql --version
```

### 1.4 Create the Local Database (`rudra_gym`)
```powershell
psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE rudra_gym;"
```
Type your `postgres` password (nothing appears while typing — normal!) and press **Enter**.
Expected output: `CREATE DATABASE`

### 1.5 Create `.env` Files
```powershell
cd "c:\Users\mohan\Downloads\Rudra Gym"
Copy-Item "backend\.env.example" "backend\.env"
Copy-Item "frontend\.env.example" "frontend\.env"
notepad "backend\.env"
```
In `backend\.env`, change `YOUR_PASSWORD` to your real PostgreSQL password from Step 1.2:
```env
DATABASE_URL="postgresql://postgres:postgres123@localhost:5432/rudra_gym?schema=public"
```
Generate your own real 64-character `MEDICAL_ENCRYPTION_KEY` (optional locally, **required** in prod):
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Paste that value into `MEDICAL_ENCRYPTION_KEY="..."` in `backend\.env`. Save (`Ctrl + S`) and close Notepad.

### 1.6 Build Database Tables & Create the Super Admin Account
```powershell
cd "c:\Users\mohan\Downloads\Rudra Gym\backend"
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
```
Expected last line:
`Seed completed cleanly. Super Admin email: admin@rudragym.local`

### 1.7 Run Both Backend & Frontend Locally (2 PowerShell Windows!)
- **Window 1 — Backend API (`localhost:4000`):**
  ```powershell
  cd "c:\Users\mohan\Downloads\Rudra Gym\backend"
  npm run dev
  ```
  Test in Chrome: `http://localhost:4000/api/health` → must show `{"status":"ok",...}`

- **Window 2 — Frontend Website (`localhost:5173`):**
  ```powershell
  cd "c:\Users\mohan\Downloads\Rudra Gym\frontend"
  npm run dev
  ```
  Open in Chrome: `http://localhost:5173/`

### 1.8 Sign In as Super Admin Locally
1. Go to **`http://localhost:5173/login`** *(NOT `/register`!)*
2. Email or Phone: **`admin@rudragym.local`** *(or `9384722040`)*
3. Password: **`ChangeMeImmediately#2026`**
4. Click **Sign In** → redirects to **`http://localhost:5173/admin`**!
5. Go to **Security** in the left sidebar and change your password.

---

## SECTION 2 — AWS Console: EC2 Setup (Step-by-Step Clicks)

### 2.1 Choose AWS Region
1. Sign in to `https://console.aws.amazon.com/`
2. At the top-right corner, select **`Asia Pacific (Mumbai) ap-south-1`** (closest to Trichy, Tamil Nadu — lowest latency!).

### 2.2 Launch an EC2 Ubuntu Instance
1. In the top AWS search bar, type **`EC2`** → click **EC2**.
2. Click the orange **`Launch instance`** button.
3. **Name and tags**: Type `rudra-gym-server`
4. **Application and OS Images (AMI)**:
   - Click **`Ubuntu`**
   - Choose **`Ubuntu Server 24.04 LTS (HVM), SSD Volume Type`** (64-bit x86)
5. **Instance type**:
   - Recommended: **`t3.small`** (2 vCPU, 2 GB RAM)
   - Free-tier testing: **`t2.micro`** (1 vCPU, 1 GB RAM — you will add 2 GB swap in Step 2.5)
6. **Key pair (login)**:
   - Click **`Create new key pair`**
   - Name: `rudra-gym-key`
   - Key pair type: **`RSA`**
   - Private key file format: **`.pem`** (for Windows PowerShell OpenSSH)
   - Click **`Create key pair`** → move the downloaded `rudra-gym-key.pem` to **`C:\keys\rudra-gym-key.pem`**.
   - **Never share or commit `.pem` files!**
7. **Network settings** → click **`Edit`** → configure **Inbound Security Group Rules**:
   - Rule 1: **SSH** | Port `22` | Source: **`My IP`** *(or `0.0.0.0/0` only if your internet IP changes often)*
   - Rule 2: **HTTP** | Port `80` | Source: **`Anywhere (0.0.0.0/0)`**
   - Rule 3: **HTTPS** | Port `443` | Source: **`Anywhere (0.0.0.0/0)`**
   - **DO NOT** add rules for `4000` or `5432`! Keeping those closed protects your backend & database.
8. **Configure storage**:
   - Change **`8 GiB`** to **`20 GiB`** (`gp3`).
9. Click **`Launch instance`** → wait ~60 seconds → click **`View all instances`**.
10. Select `rudra-gym-server` and copy its **Public IPv4 address** (example: `13.232.10.20`).

*(Recommended for production: in EC2 left menu → **Network & Security → Elastic IPs → Allocate Elastic IP address → Actions → Associate Elastic IP address** to `rudra-gym-server` so your IP never changes if you stop/start the server!)*

### 2.3 Upload Your Project From Windows PowerShell
If you made code edits, first refresh the ZIP bundle:
```powershell
cd "c:\Users\mohan\Downloads\Rudra Gym"
.\deployment\package-for-ec2.ps1
```
Then upload it to EC2 (replace `<EC2_PUBLIC_IP>` with your real IP):
```powershell
scp -i "C:\keys\rudra-gym-key.pem" "c:\Users\mohan\Downloads\Rudra Gym\rudra-gym-ec2.zip" ubuntu@<EC2_PUBLIC_IP>:~/
```
If asked `Are you sure you want to continue connecting (yes/no)?`, type **`yes`** and press **Enter**.

### 2.4 Connect to EC2 via SSH
```powershell
ssh -i "C:\keys\rudra-gym-key.pem" ubuntu@<EC2_PUBLIC_IP>
```
If you see `UNPROTECTED PRIVATE KEY FILE` error on Windows, run:
```powershell
icacls "C:\keys\rudra-gym-key.pem" /inheritance:r /grant:r "$($env:USERNAME):(R)"
```
Then retry the `ssh` command.

### 2.5 (Only if `t2.micro` 1 GB RAM) Add 2 GB Swap Space
```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 2.6 Run the One-Command Deploy Script on EC2
```bash
sudo mkdir -p /var/www/rudra-gym
sudo apt-get update -y && sudo apt-get install -y unzip
sudo unzip -o ~/rudra-gym-ec2.zip -d /var/www/rudra-gym
sudo bash /var/www/rudra-gym/deployment/deploy-ec2.sh
```
This script automatically:
- Installs Node.js 22 LTS, PostgreSQL, Nginx, PM2, Certbot & UFW firewall
- Creates PostgreSQL database `rudra_gym` and user `rudra_user` with a random password
- Generates `/var/www/rudra-gym/backend/.env` with random `JWT_SECRET`, `MEDICAL_ENCRYPTION_KEY`, and **initial Super Admin password**
- Generates `/var/www/rudra-gym/frontend/.env` (`VITE_API_BASE_URL=/api`)
- Runs `npm ci`, `prisma generate`, `prisma db push` / `migrate deploy`, `npm run seed`, builds backend & frontend
- Starts backend API via **PM2** (auto-restarts on crash/reboot)
- Configures **Nginx** reverse proxy (`/api/` and `/uploads/` → port `4000`, `/` → React SPA)
- Schedules daily **2:00 AM PostgreSQL backups** in `/var/backups/rudra-gym/`
- Checks `http://127.0.0.1:4000/api/health`

**IMPORTANT:** Save the **Super Admin Email & Password** printed at the end!
To view it anytime later on EC2:
```bash
sudo grep SEED_SUPER_ADMIN /var/www/rudra-gym/backend/.env
```

### 2.7 Verify Your Live EC2 Site
Open in Chrome:
- Public Website: `http://<EC2_PUBLIC_IP>/`
- API Health: `http://<EC2_PUBLIC_IP>/api/health` → `{"status":"ok",...}`
- **Admin Login**: `http://<EC2_PUBLIC_IP>/login` → sign in with the printed credentials → lands on `/admin`!

---

## SECTION 3 — AWS Console: S3 Bucket Setup (Gym Images, Certificates & Backups)

### 3.1 Create the Public Media Bucket (`rudra-gym-media-<unique>`)
1. In the AWS top search bar, type **`S3`** → click **S3**.
2. Click **`Create bucket`**.
3. **AWS Region**: **`ap-south-1` (Mumbai)** (same region as EC2!).
4. **Bucket name**: Must be globally unique, lowercase, e.g., **`rudra-gym-media-trichy-2026`**.
5. **Object Ownership**: Keep **`ACLs disabled (recommended)`**.
6. **Block Public Access settings**:
   - Uncheck **`Block all public access`** (ONLY for this public gym media bucket — **never** store private medical records or DB backups in a public bucket!).
   - Check the acknowledgement box *"I acknowledge that the current settings might result in this bucket and the objects within becoming public."*
7. **Default encryption**: Keep **`SSE-S3`** enabled.
8. Click **`Create bucket`**.

### 3.2 Allow Public Read ONLY for Uploaded Gym Media Folders
1. Click your new bucket name → open the **`Permissions`** tab.
2. Under **Bucket policy**, click **`Edit`** and paste (replace `rudra-gym-media-trichy-2026` with your exact bucket name):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGymMedia",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": [
        "arn:aws:s3:::rudra-gym-media-trichy-2026/profiles/*",
        "arn:aws:s3:::rudra-gym-media-trichy-2026/achievements/*",
        "arn:aws:s3:::rudra-gym-media-trichy-2026/certificates/*",
        "arn:aws:s3:::rudra-gym-media-trichy-2026/website/*",
        "arn:aws:s3:::rudra-gym-media-trichy-2026/trainers/*"
      ]
    }
  ]
}
```
3. Click **`Save changes`**.

### 3.3 Configure CORS on the Media Bucket
1. Still in **Permissions**, scroll to **Cross-origin resource sharing (CORS)** → click **`Edit`**.
2. Paste:
```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
    "AllowedOrigins": [
      "http://localhost:5173",
      "https://yourdomain.com",
      "https://www.yourdomain.com"
    ],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```
3. Click **`Save changes`**.

### 3.4 Create a Separate PRIVATE Bucket for Database Backups
1. Click **S3 → Create bucket**.
2. Name: **`rudra-gym-backups-trichy-2026`** (Region: `ap-south-1`).
3. **Keep `Block all public access` CHECKED (ON)!** Database backups contain encrypted user & medical data and must NEVER be public.
4. Click **`Create bucket`**.

### 3.5 Create an IAM User With Least-Privilege S3 + SES Permissions
1. Search **`IAM`** in AWS top bar → click **IAM**.
2. Left menu → **`Users`** → click **`Create user`**.
3. User name: **`rudra-gym-app-user`** → click **`Next`**.
4. Select **`Attach policies directly`** → click **`Create policy`** (opens a new tab).
5. Click **`JSON`** tab and paste (replace bucket names with yours!):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "MediaBucketAccess",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::rudra-gym-media-trichy-2026",
        "arn:aws:s3:::rudra-gym-media-trichy-2026/*"
      ]
    },
    {
      "Sid": "BackupBucketUpload",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject"
      ],
      "Resource": [
        "arn:aws:s3:::rudra-gym-backups-trichy-2026/postgres/*"
      ]
    },
    {
      "Sid": "AmazonSESSend",
      "Effect": "Allow",
      "Action": [
        "ses:SendEmail",
        "ses:SendRawEmail"
      ],
      "Resource": "*"
    }
  ]
}
```
6. Click **`Next`** → Policy name: **`RudraGymAppPolicy`** → click **`Create policy`**.
7. Go back to the **Create user** tab → click the refresh icon → check **`RudraGymAppPolicy`** → **`Next`** → **`Create user`**.
8. Click **`rudra-gym-app-user`** → **`Security credentials`** tab → under **Access keys**, click **`Create access key`**.
9. Choose **`Application running outside AWS`** → check confirmation → **`Next`** → **`Create access key`**.
10. **Copy & save BOTH values safely** (shown only once!):
    - `Access key ID`
    - `Secret access key`

### 3.6 Put Your S3 Keys in `backend/.env` (EC2)
On EC2:
```bash
sudo nano /var/www/rudra-gym/backend/.env
```
Update:
```env
AWS_REGION="ap-south-1"
AWS_ACCESS_KEY_ID="YOUR_REAL_ACCESS_KEY_ID"
AWS_SECRET_ACCESS_KEY="YOUR_REAL_SECRET_ACCESS_KEY"
AWS_S3_BUCKET="rudra-gym-media-trichy-2026"
AWS_S3_PUBLIC_BASE_URL="https://rudra-gym-media-trichy-2026.s3.ap-south-1.amazonaws.com"
```
Save (`Ctrl + O`, `Enter`, `Ctrl + X`) and restart backend:
```bash
pm2 restart rudra-gym-api --update-env
```
Now every profile photo, Coach Ajay achievement photo, certificate, and website hero image uploads straight to **AWS S3**!

*(To send daily DB backups to your private backup bucket too, add `AWS_BACKUP_BUCKET="rudra-gym-backups-trichy-2026"` inside `/var/www/rudra-gym/backend/.env` and install AWS CLI on EC2 with `sudo apt-get install -y awscli`.)*

---

## SECTION 4 — AWS Console: Amazon SES (Email Notifications)

1. Search **`SES`** in AWS top bar → open **Amazon Simple Email Service** (make sure region is **`ap-south-1` Mumbai**).
2. Left menu → **`Identities`** → click **`Create identity`**.
3. Choose **Domain** (`yourdomain.com` — best for production) OR **Email address** (`yourgym@gmail.com` — quickest for internship testing).
4. Complete the verification link / DNS records AWS gives you until Status = **`Verified`**.
5. *Note on SES Sandbox:* New AWS accounts start in **Sandbox mode** (can only email verified addresses). To email any gym member, go to **Account dashboard → Request production access** in SES.
6. Update `/var/www/rudra-gym/backend/.env`:
   ```env
   SES_FROM_EMAIL="your-verified-sender@yourdomain.com"
   SES_FROM_NAME="Rudra Gym"
   SES_ENABLED=true
   ```
7. Restart backend:
   ```bash
   pm2 restart rudra-gym-api --update-env
   ```

---

## SECTION 5 — Razorpay Payments (Test Mode for Internship, Live Mode for Launch)

1. Sign in at `https://dashboard.razorpay.com/`.
2. Switch toggle at top to **Test Mode** first.
3. Go to **Account & Settings → API Keys → Generate Key**.
4. Copy **Key ID** (`rzp_test_...`) and **Key Secret**.
5. Add to `/var/www/rudra-gym/backend/.env`:
   ```env
   RAZORPAY_KEY_ID="rzp_test_YOUR_KEY_ID"
   RAZORPAY_KEY_SECRET="YOUR_KEY_SECRET"
   ```
6. Add ONLY the public Key ID (NEVER the secret!) to `/var/www/rudra-gym/frontend/.env`:
   ```env
   VITE_RAZORPAY_KEY_ID=rzp_test_YOUR_KEY_ID
   ```
7. Rebuild frontend & restart backend:
   ```bash
   cd /var/www/rudra-gym/frontend && npm run build
   pm2 restart rudra-gym-api --update-env
   ```

---

## SECTION 6 — Custom Domain + Free HTTPS (SSL) on EC2

1. In your domain DNS panel (Route 53 / GoDaddy / Namecheap / Cloudflare), create:
   - **A Record**: Host **`@`** → Value **`<EC2_PUBLIC_IP>`**
   - **A Record**: Host **`www`** → Value **`<EC2_PUBLIC_IP>`**
2. Wait 5 minutes, then SSH into EC2 and run:
   ```bash
   sudo bash /var/www/rudra-gym/deployment/deploy-ec2.sh --domain yourdomain.com --email admin@yourdomain.com
   ```
3. Update `/var/www/rudra-gym/backend/.env`:
   ```env
   FRONTEND_URL=https://yourdomain.com,https://www.yourdomain.com
   BACKEND_URL=https://yourdomain.com
   COOKIE_SECURE=true
   ```
4. Restart PM2:
   ```bash
   pm2 restart rudra-gym-api --update-env
   ```

---

## SECTION 7 — Complete Website & Admin Usage Guide

- **Public pages (no login)**: `/`, `/about`, `/plans`, `/trainers`, `/achievements`, `/reviews`, `/contact`, `/login`, `/register` *(plus floating WhatsApp button on every page)*
- **Member Portal (`/dashboard` — Member login)**:
  Overview, Profile & Avatar (S3), BMI & Body-Fat Tracking + chart, Membership Buy/Renew (Razorpay), Printable Receipts, Private Encrypted Medical Info (AES-256-GCM + consent), Reviews, Notifications.
- **Admin / Super Admin Portal (`/admin` — Super Admin login at `/login`)**:
  - **Overview**: KPIs + Revenue/Rent/Expenses/Net Profit bar chart
  - **Members & Attendance**: Search members, manual daily check-in (no QR entry)
  - **Membership Plans**: Super Admin manages 1, 2, 3, 6 & 12-month INR prices & active status
  - **Rent & Profit**:
    1. Set recurring **Monthly Gym Rent** + `Effective From (YYYY-MM)` (no need to re-enter monthly!)
    2. Add other expenses (`ELECTRICITY`, `SALARIES`, `EQUIPMENT`, `REPAIRS`, `MAINTENANCE`, `RENT`, `OTHER`)
    3. View **Monthly / Quarterly / Yearly** reports: `Net Profit = Total Verified Revenue − (Other Operating Expenses + Monthly Gym Rent)` (double-count protected!)
  - **Achievements**: Add Coach Ajay's verified awards, upload photo & certificate to S3, toggle Published
  - **Reviews**: Approve/hide/delete submitted member reviews
  - **Medical Access**: Super Admin only — must enter explicit authorized reason (logged in `MedicalAccessLog`)
  - **Emails & Alerts**: Broadcast announcements, run 7-day / 1-day expiry reminders manually, view SES templates
  - **Website Builder**: Drag-and-drop section builder, colors/fonts/logo/hero/contact settings, Desktop/Mobile live preview, Save Draft, Publish Live, Version Restore
  - **Audit Logs & Security**: View security history & change password

---

## SECTION 8 — Troubleshooting Checklist (Fix Any Error Fast)

| Problem | Cause | Exact Fix |
| --- | --- | --- |
| `Cannot connect to the backend API` | Backend (`4000`) or PostgreSQL isn't running | Local: finish **Section 1**. EC2: run `pm2 status` and `pm2 logs rudra-gym-api`. |
| Tried Admin password on **Sign Up (`/register`)** | `/register` creates *Members only* | Go to **`/login`** (NOT `/register`!) |
| `Invalid credentials` on EC2 | Used local password instead of EC2 random password | Run `sudo grep SEED_SUPER_ADMIN /var/www/rudra-gym/backend/.env` |
| `502 Bad Gateway` on EC2 | Backend crashed or stopped | Run `pm2 logs rudra-gym-api --lines 50` and check `.env` / PostgreSQL |
| EC2 IP doesn't open in browser | Port `80` blocked in AWS | AWS EC2 → Security Group → Inbound → add **HTTP (80)** from `0.0.0.0/0` |
| `S3 AccessDenied` on upload | Wrong bucket name or IAM policy mismatch | Match exact bucket name in `RudraGymAppPolicy` and `backend/.env` |
| `SES MessageRejected` | Sender or recipient email not verified in Sandbox | Verify email in **SES → Identities** (or request production access) |
| `Certbot failed` | DNS A record not pointing to EC2 IP yet | Wait for `@` and `www` A records to resolve to `<EC2_PUBLIC_IP>` |
| Forgot how to check live status | Need quick status commands | `pm2 status`, `sudo systemctl status nginx`, `sudo systemctl status postgresql`, `curl http://127.0.0.1:4000/api/health` |
| Updating app after future edits | New code uploaded to `/var/www/rudra-gym` | Run `sudo bash /var/www/rudra-gym/deployment/update-ec2.sh` |
