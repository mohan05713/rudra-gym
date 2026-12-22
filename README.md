# Rudra Gym — Full-Stack Website & Management System

Complete full-stack platform built with **React + Vite + Tailwind CSS**, **Node.js + Express**, **PostgreSQL + Prisma**, **Razorpay**, **AWS S3**, **Amazon SES**, and **AWS EC2 (Ubuntu + Nginx + PM2 + HTTPS)**.

## Start Here — Attached Step-by-Step Guides
1. **[INTERNSHIP-COMPLETE-AWS-AND-SETUP-GUIDE.md](INTERNSHIP-COMPLETE-AWS-AND-SETUP-GUIDE.md)** — **Main Complete Guide**: Local Windows PostgreSQL setup, AWS Console click-by-click **EC2**, **S3** (media + private backups + IAM policy + CORS), **Amazon SES**, **Razorpay**, **Domain/HTTPS**, full website usage, and troubleshooting.
2. **[FULL-USER-AND-EC2-GUIDE.md](FULL-USER-AND-EC2-GUIDE.md)** — Super Admin login credentials, why `/register` cannot log in as Admin, and step-by-step usage for every page.
3. **[deployment/GITHUB-ACTIONS-EC2-SETUP.md](deployment/GITHUB-ACTIONS-EC2-SETUP.md)** — Automated CI/CD deployment to AWS EC2 via **GitHub Actions** (add 3 secrets → zero manual SSH needed!).
4. **[deployment/EC2-STEP-BY-STEP.md](deployment/EC2-STEP-BY-STEP.md)** — Manual EC2 deployment reference.

## Project Structure
- `frontend/` — Public website (9 pages), Member Dashboard (`/dashboard`), Admin & Super Admin Portal (`/admin`) with drag-and-drop Website Builder.
- `backend/` — Express API, Prisma PostgreSQL schema (19 tables), AES-256-GCM medical encryption, Razorpay HMAC verification, recurring Monthly Gym Rent & Net Profit calculator, S3/SES/cron services, and unit tests.
- `deployment/` — `deploy-ec2.sh`, `update-ec2.sh`, `backup-db.sh`, `package-for-ec2.ps1`, Nginx configs, and PM2 config.

## Quick Local Commands
```powershell
# Backend (after installing PostgreSQL & setting backend/.env)
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev

# Frontend (second PowerShell window)
cd frontend
npm install
npm run dev
```
- Public Site: `http://localhost:5173/`
- Admin Login (**use `/login`, NOT `/register`**): `http://localhost:5173/login`
- Backend Health: `http://localhost:4000/api/health`
