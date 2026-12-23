# Rudra Gym — Complete Very Step-by-Step Beginner Guide (Admin Login, Full Website & AWS EC2)

> **READ THIS FIRST — WHY "ADMIN PASSWORD WRONG" HAPPENS**
>
> There are **two exact reasons** people get stuck trying to open the Admin page:
> 1. **You used the Sign Up / Registration page (`/register`) instead of the Login page (`/login`).**
>    - `/register` ("Join Now" / "Register") is **ONLY** for new gym members. For security, it can **never** create or log in as a Super Admin.
>    - To open the Admin dashboard, you MUST go to **`/login`**, **NOT** `/register`.
> 2. **Your backend + PostgreSQL database must be running first** (and you must use the matching password):
>    - On **your Windows PC**, right now only the **frontend** (`http://localhost:5173`) is running. You must install PostgreSQL and start the **backend** (`http://localhost:4000`) and run `npm run seed` before ANY login works.
>    - On **AWS EC2**, the deploy script creates a **different random password** (NOT `ChangeMeImmediately#2026`) and prints it at the end of deployment AND saves it inside `/var/www/rudra-gym/backend/.env`.

---

## PART 1 — Where to Go to Access the Admin Page (Step by Step)

### Step 1: Choose Where You Are Running Rudra Gym
- **Option A — On your Windows PC (Local):** follow **PART 2** below first to start PostgreSQL + Backend.
- **Option B — On AWS EC2 (Live Server for your sir):** follow **PART 3** below first to deploy on EC2.

---

### Step 2: Open the LOGIN Page (DO NOT click "Join Now" / "Register"!)
1. Open Chrome (or Edge) on your computer or phone.
2. Click the address bar at the very top of the browser.
3. Type the **LOGIN** URL and press **Enter**:
   - **Local Windows PC:** `http://localhost:5173/login`
   - **EC2 (IP address):** `http://<YOUR_EC2_PUBLIC_IP>/login`
   - **EC2 (Custom domain):** `https://yourdomain.com/login`
4. Or, if you are on the Home page, click the **`Login`** button in the top-right navigation bar (NOT `Join Now`).

---

### Step 3: Enter the Correct Super Admin Credentials
Look at the form titled **`ACCOUNT LOGIN`**:

| Field on `/login` | Local Windows PC (after `npm run seed`) | AWS EC2 Server (after `deploy-ec2.sh`) |
| --- | --- | --- |
| **Email or Phone Number** | `admin@rudragym.local` *(or `9384722040`)* | The email you passed with `--email` (or `admin@rudragym.local`) |
| **Password** | `ChangeMeImmediately#2026` | The **random password printed on EC2** (see check command below) |

> **Forgot/Can't find the EC2 password?**
> Connect to EC2 via SSH and run this exact command to view the exact seeded email and password:
> ```bash
> sudo grep SEED_SUPER_ADMIN /var/www/rudra-gym/backend/.env
> ```
> Copy the value inside the quotes next to `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD` (do **not** include the quote marks `"`).

---

### Step 4: Click **`Sign In`**
- You will automatically be redirected to the **Admin & Super Admin Portal**:
  - **Local:** `http://localhost:5173/admin`
  - **EC2 IP:** `http://<YOUR_EC2_PUBLIC_IP>/admin`
  - **EC2 Domain:** `https://yourdomain.com/admin`
- Top-left badge will say **`SUPER ADMIN`**.

---

### Step 5: Change Your Admin Password Immediately (Recommended!)
1. Inside `/admin`, look at the **left sidebar menu**.
2. Scroll down to the bottom and click **`Security`**.
3. Type your **Current password**.
4. Type your **New password** (at least 8 characters — use a strong password only you and your sir know).
5. Click **`Update Password`**.
6. Wait for the green toast message: `Password updated securely.`

*(Remember: from now on, use your **new** password on `/login`!)*

---

## PART 2 — Step-by-Step Local Windows Setup (So `/login` Works on Your PC)

Right now, your frontend runs at `http://localhost:5173/`, but **PostgreSQL is not installed yet** and the **backend (`localhost:4000`) is not started**. Follow these exact steps ONCE:

### Step 2.1: Install PostgreSQL 17 on Windows
1. Open your browser and go to: `https://www.postgresql.org/download/windows/`
2. Click **Download the installer** (EnterpriseDB) and download **PostgreSQL 17** for Windows x86-64.
3. Run the downloaded `.exe` installer:
   - Keep the default installation folder: `C:\Program Files\PostgreSQL\17`
   - Keep all components checked (`PostgreSQL Server`, `pgAdmin 4`, `Command Line Tools`)
   - Set a password for user `postgres` (example for local testing: `postgres123`) — **write it down!**
   - Keep port **`5432`**
   - Keep default locale and finish installation.

### Step 2.2: Add PostgreSQL `bin` to Windows `PATH`
1. Press the **`Win`** key on your keyboard.
2. Type `environment variables` and click **Edit the system environment variables**.
3. Click the **Environment Variables...** button.
4. Under **System variables** (bottom box), click **`Path`**, then click **Edit...**.
5. Click **New**, and paste: `C:\Program Files\PostgreSQL\17\bin`
6. Click **OK** → **OK** → **OK**.
7. **Close ALL PowerShell / terminal windows** and open a **brand-new** PowerShell window.

### Step 2.3: Create the `rudra_gym` Database
In the new PowerShell window, paste and press Enter:
```powershell
psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE rudra_gym;"
```
When it asks `Password for user postgres:`, type the password from Step 2.1 (nothing shows on screen while typing — that is normal!) and press **Enter**.

You should see: `CREATE DATABASE`

### Step 2.4: Create the `.env` Configuration Files
In PowerShell, run:
```powershell
cd "c:\Users\mohan\Downloads\Rudra Gym"
Copy-Item "backend\.env.example" "backend\.env"
Copy-Item "frontend\.env.example" "frontend\.env"
notepad "backend\.env"
```
In Notepad, edit **`DATABASE_URL`** to replace `YOUR_PASSWORD` with your PostgreSQL password from Step 2.1:
```env
DATABASE_URL="postgresql://postgres:postgres123@localhost:5432/rudra_gym?schema=public"
```
Keep these lines as-is (or customize them):
```env
SEED_SUPER_ADMIN_EMAIL="admin@rudragym.local"
SEED_SUPER_ADMIN_PHONE="9384722040"
SEED_SUPER_ADMIN_PASSWORD="<choose-a-unique-strong-password-12+-chars>"
```
Save (`Ctrl + S`) and close Notepad.

### Step 2.5: Generate Prisma, Create Tables & Seed the Super Admin Account
In PowerShell inside `c:\Users\mohan\Downloads\Rudra Gym\backend`, run each line one by one:
```powershell
cd "c:\Users\mohan\Downloads\Rudra Gym\backend"
npx prisma generate
npx prisma migrate dev --name init
npm run seed
```
You should see at the end:
`Seed completed cleanly. Super Admin email: admin@rudragym.local`

*(If `npm run seed` says user already exists and you forgot the password, update `SEED_SUPER_ADMIN_PASSWORD` or reset it in DB — note `seed.ts` keeps existing users safe and does not overwrite changed passwords.)*

### Step 2.6: Start BOTH Servers (Two PowerShell Windows!)
- **PowerShell Window 1 (Backend API — port 4000):**
  ```powershell
  cd "c:\Users\mohan\Downloads\Rudra Gym\backend"
  npm run dev
  ```
  You should see: `Rudra Gym backend running on http://localhost:4000`
  Test it in Chrome: `http://localhost:4000/api/health` → should show `{"status":"ok",...}`

- **PowerShell Window 2 (Frontend Website — port 5173):**
  ```powershell
  cd "c:\Users\mohan\Downloads\Rudra Gym\frontend"
  npm run dev
  ```
  You should see: `Local: http://localhost:5173/`

### Step 2.7: Sign In to Admin!
1. Open Chrome and go to **`http://localhost:5173/login`** (NOT `/register`!).
2. Email or Phone: `admin@rudragym.local`
3. Password: `ChangeMeImmediately#2026`
4. Click **Sign In** → you land on **`http://localhost:5173/admin`**!

---

## PART 3 — Step-by-Step AWS EC2 Setup (Live Server for Your Sir)

### Step 3.1: Launch EC2 Instance in AWS Console
1. Sign in to **AWS Console** → search **EC2** → click **Launch Instance**.
2. **Name**: `rudra-gym-server`
3. **Application and OS Images**: Select **Ubuntu** → **Ubuntu Server 24.04 LTS** (64-bit x86).
4. **Instance type**: **`t3.small`** (2 GB RAM, recommended) or `t2.micro` (1 GB RAM — add swap in Step 3.3).
5. **Key pair (login)**: Click **Create new key pair** → Name: `rudra-gym` → Type: `RSA` → Format: `.pem` → Download and save it at **`C:\keys\rudra-gym.pem`**.
6. **Network settings** → check **ALL 3**:
   - Allow SSH traffic (port `22`) — choose `My IP`
   - Allow HTTP traffic from the internet (port `80`)
   - Allow HTTPS traffic from the internet (port `443`)
   - *(NEVER open ports `4000` or `5432`!)*
7. **Configure storage**: Change `8 GiB` to **`20 GiB`** (`gp3`).
8. Click **Launch instance** → click **View all instances**.
9. Click `rudra-gym-server` and copy its **Public IPv4 address** (example: `13.232.10.20`).

### Step 3.2: Upload the Ready-Made ZIP Bundle From Windows PowerShell
Open PowerShell on your Windows PC and run (replace `13.232.10.20` with your real EC2 IP):
```powershell
scp -i "C:\keys\rudra-gym.pem" "c:\Users\mohan\Downloads\Rudra Gym\rudra-gym-ec2.zip" ubuntu@13.232.10.20:~/
```
If asked `Are you sure you want to continue connecting (yes/no)?`, type **`yes`** and press **Enter**.

### Step 3.3: Connect to EC2 via SSH
In PowerShell:
```powershell
ssh -i "C:\keys\rudra-gym.pem" ubuntu@13.232.10.20
```
*(Optional — ONLY if you picked `t2.micro` with 1 GB RAM, add 2 GB swap once:)*
```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
```

### Step 3.4: Run the One-Command Deploy Script on EC2
Inside the EC2 Ubuntu terminal, paste and run:
```bash
sudo mkdir -p /var/www/rudra-gym
sudo apt-get update -y && sudo apt-get install -y unzip
sudo unzip -o ~/rudra-gym-ec2.zip -d /var/www/rudra-gym
sudo bash /var/www/rudra-gym/deployment/deploy-ec2.sh
```
Wait 2–4 minutes while it automatically installs **Node.js 22, PostgreSQL, Nginx, PM2, Certbot**, sets up the database, builds backend & frontend, starts PM2, configures Nginx, and schedules daily backups!

**STOP AND SAVE THE BOX IT PRINTS AT THE END:**
```text
Generated initial backend/.env (SAVE THESE SUPER ADMIN CREDENTIALS):
  Email:    admin@rudragym.local
  Password: <RANDOM_EC2_PASSWORD>
  File:     /var/www/rudra-gym/backend/.env
```

### Step 3.5: Open Your Live Website & Admin Panel!
1. Public Home Page: `http://<EC2_PUBLIC_IP>/`
2. Backend Health Check: `http://<EC2_PUBLIC_IP>/api/health`
3. **Admin Login Page**: `http://<EC2_PUBLIC_IP>/login` *(NOT `/register`!)*
4. Enter the exact **Email** & **Password** printed in Step 3.4.
5. Click **Sign In** → lands on `http://<EC2_PUBLIC_IP>/admin`!

### Step 3.6: Connect Your Custom Domain + Free HTTPS (SSL)
1. Go to your domain provider (Route 53 / GoDaddy / Namecheap / Cloudflare) → DNS settings.
2. Add two **A Records**:
   - Host `@` → Value: `<EC2_PUBLIC_IP>`
   - Host `www` → Value: `<EC2_PUBLIC_IP>`
3. Wait 5 minutes, then SSH into EC2 and run:
   ```bash
   sudo bash /var/www/rudra-gym/deployment/deploy-ec2.sh --domain yourdomain.com --email admin@yourdomain.com
   ```
4. Update `backend/.env` so cookies & CORS use HTTPS:
   ```bash
   sudo nano /var/www/rudra-gym/backend/.env
   ```
   Set:
   ```env
   FRONTEND_URL=https://yourdomain.com,https://www.yourdomain.com
   BACKEND_URL=https://yourdomain.com
   COOKIE_SECURE=true
   ```
   Save (`Ctrl + O`, `Enter`, `Ctrl + X`), then restart PM2:
   ```bash
   pm2 restart rudra-gym-api --update-env
   ```

### Step 3.7: Add Razorpay, AWS S3 & Amazon SES Keys (When Ready)
1. Edit `/var/www/rudra-gym/backend/.env` (`sudo nano /var/www/rudra-gym/backend/.env`):
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `AWS_REGION=ap-south-1`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET`, `AWS_S3_PUBLIC_BASE_URL`
   - `SES_FROM_EMAIL` (must be verified in Amazon SES), `SES_ENABLED=true`
2. Restart backend: `pm2 restart rudra-gym-api --update-env`
3. Edit `/var/www/rudra-gym/frontend/.env` to set `VITE_RAZORPAY_KEY_ID=rzp_...`, then rebuild frontend:
   ```bash
   cd /var/www/rudra-gym/frontend && npm run build
   ```

---

## PART 4 — How to Use Every Page & Feature

### A. Public Website (Everyone)
| Where to Go | URL | How to Use |
| --- | --- | --- |
| Home | `/` | Hero, facility pillars, 5 plans preview, Coach Ajay spotlight, achievements & reviews previews, CTA banner |
| About Us | `/about` | Facility details, hours, Coach Ajay, Somarasampettai / Vayalur Road, Trichy address |
| Plans | `/plans` | View 1, 2, 3, 6 & 12-month plans, ask fee on WhatsApp, or register |
| Trainers | `/trainers` | View Coach Ajay & any trainers added by Super Admin |
| Achievements | `/achievements` | Filter Coach Ajay's published awards & click to open certificates |
| Reviews | `/reviews` | Read approved member reviews & filter by star rating |
| Contact | `/contact` | Call `9384722040` / `8056610696`, open Google Maps, WhatsApp, or send inquiry |
| Login | `/login` | Sign in for ALL roles (`SUPER_ADMIN`, `MANAGER`, `TRAINER`, `MEMBER`) |
| Register | `/register` | Create a **new Member account only** (never Super Admin) |

### B. Member Dashboard (`/dashboard` — Sign in as Member)
- **Overview**: Check membership status, expiry date, latest BMI & weight.
- **Profile**: Update name, phone, DOB, address & upload profile photo.
- **BMI & Tracking**: Enter height (cm), weight (kg), optional body-fat % → live BMI calculator, category, history table & trend chart.
- **Membership**: Buy or renew 1, 2, 3, 6, or 12-month plan online via Razorpay.
- **Receipts**: View verified payments and click **View Receipt → Print / Save PDF**.
- **Medical Info**: Enter conditions, injuries, medications (optional), allergies, limitations, restrictions, emergency contact, notes & consent (AES-256-GCM encrypted).
- **Reviews**: Rate 1–5 stars and write a review (published after Admin approval).
- **Alerts**: Read welcome messages, payment receipts & 7-day / 1-day expiry reminders.

### C. Admin & Super Admin Portal (`/admin` — Sign in as Super Admin)
1. **Overview**: Live KPIs + bar chart comparing Revenue, Gym Rent, Other Expenses & Net Profit.
2. **Members**: Search members by name, email, or phone and inspect active plans.
3. **Attendance**: Select a date and click **Mark Present** (manual check-in; no QR entry).
4. **Trainers**: View coaching team profiles.
5. **Membership Plans**: Change INR fees for 1, 2, 3, 6 & 12-month plans and Enable/Disable plans (Super Admin only).
6. **Payments**: View verified & pending payment records and receipt numbers.
7. **Rent & Profit**:
   - **Step 1**: Enter your recurring **Monthly Gym Rent** (e.g., `15000`), pick **Effective From** month (`YYYY-MM`), and click **Save Rent Setting**.
   - **Step 2**: Record other expenses (`ELECTRICITY`, `SALARIES`, `EQUIPMENT`, `REPAIRS`, `MAINTENANCE`, `RENT`, `OTHER`).
   - **Step 3**: Switch between **Monthly**, **Quarterly**, and **Yearly** tabs to view exact Net Profit (`Total Verified Revenue − (Other Operating Expenses + Monthly Gym Rent)`). Double-count protection ensures manual `RENT` entries are never counted twice if recurring rent is set for that month!
8. **Reviews**: Click **Approve & Publish** or **Hide** / **Delete** member reviews.
9. **Achievements**: Upload Coach Ajay's verified competition title, award, date, photo & certificate, then check **Publish immediately** to display on `/achievements`.
10. **Medical Access**: Select a member, type an **explicit authorized reason** (min 5 characters), and click **Decrypt & View (Logged)**. Every view is permanently logged in `MedicalAccessLog`.
11. **Emails & Alerts**: Broadcast announcements (in-app or Amazon SES email), run expiry reminder job manually, and inspect SES email templates.
12. **Website Builder** (Super Admin only):
    - Drag the grip icon (`⋮⋮`) beside any homepage section to reorder it, or click **Visible / Hidden**.
    - Edit website name, logo text, primary color, heading font, hero headline/subheadline, upload hero image, and edit address.
    - Click **Desktop / Mobile** to preview live.
    - Click **Save Draft**, then **Publish Live** to push changes to the public website.
    - Click **Restore** on any previous version to roll back!
13. **Audit Logs**: Review security log of logins, plan updates, rent changes, payments, and publishes.
14. **Security**: Change your password.

---

## PART 5 — Troubleshooting (Every Common Error & Exact Fix)

| Error You See | Why It Happened | Exact Fix |
| --- | --- | --- |
| Trying Admin password on **Sign Up (`/register`)** | `/register` creates a *new* Member account; it does NOT log you in as Admin | Click **`Login`** (`/login`) instead and enter your Super Admin email & password |
| `Invalid credentials or account deactivated.` | Wrong password, OR on EC2 you typed the local password instead of the EC2 random password | On EC2 run `sudo grep SEED_SUPER_ADMIN /var/www/rudra-gym/backend/.env` and copy the exact password |
| `Failed to fetch` / `Request failed` on `/login` | Backend (`localhost:4000`) or PostgreSQL is not running yet | Complete **Part 2** (install PostgreSQL, migrate, seed, run `npm run dev` in `backend/`) or deploy to **EC2 (Part 3)** |
| `An account with this email or phone already exists.` | You tried to register `admin@rudragym.local` on `/register` | That account already exists — go to **`/login`**! |
| `Access denied. Insufficient permissions.` | You logged in with a `MEMBER`, `TRAINER`, or `MANAGER` account instead of `SUPER_ADMIN` | Sign out and log back in with the `SUPER_ADMIN` account |
| `psql : The term 'psql' is not recognized` | PostgreSQL `bin` folder missing from Windows `PATH` | Do **Step 2.2** and open a **brand-new** PowerShell window |
| `502 Bad Gateway` on EC2 | Backend process stopped or crashed | Run `pm2 logs rudra-gym-api` on EC2 to read the error |
| EC2 website won't open in browser | Port `80` not open in AWS Security Group | In AWS EC2 → Security Group → Inbound rules → add **HTTP (80)** from `0.0.0.0/0` |
| Need to reset Super Admin password directly on EC2 | Forgot new password after changing it | SSH into EC2 and run `node -e "import('bcryptjs').then(async b => console.log(await b.default.hash('NewPass#1234', 12)))"` inside `/var/www/rudra-gym/backend`, then update `passwordHash` in PostgreSQL for `role = 'SUPER_ADMIN'` |
