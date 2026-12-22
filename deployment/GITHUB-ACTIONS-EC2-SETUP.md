# Automated AWS EC2 Deployment via GitHub Actions

Your repository now includes **`.github/workflows/ci-cd.yml`**, which automatically:
1. **Validates & tests every push** (`prisma validate`, `prisma generate`, backend `tsc` build, backend unit tests, frontend `oxlint`, frontend `vite build`).
2. **Automatically sets up & deploys your AWS EC2 Ubuntu server** — **zero manual SSH commands required** after you add 3 GitHub Secrets!
   - **First run on a brand-new EC2 instance**: Clones the repo to `/var/www/rudra-gym` and runs `deploy-ec2.sh` (installs Node.js 22, PostgreSQL, Nginx, PM2, Certbot, UFW firewall, database, seed, daily backups, and starts the site!).
   - **Every future `git push` to `main`**: Automatically pulls the latest code, rebuilds backend + frontend, runs Prisma schema updates, reloads PM2 & Nginx, and checks `/api/health`!

---

## One-Time Setup (Takes 2 Minutes)

### Step 1: Launch a Blank Ubuntu 24.04 EC2 Instance in AWS
1. AWS Console → **EC2 → Launch Instance** (`ap-south-1` Mumbai).
2. Name: `rudra-gym-server`, AMI: **Ubuntu Server 24.04 LTS**, Type: `t3.small` (or `t2.micro` with 2 GB swap), Storage: `20 GB gp3`.
3. Create/download your `.pem` key file (e.g. `rudra-gym-key.pem`).
4. Inbound Security Group rules: **SSH (22)**, **HTTP (80)**, **HTTPS (443)** *(keep `4000` and `5432` closed)*.
5. Copy the **Public IPv4 address** of the EC2 instance.

### Step 2: Add GitHub Repository Secrets
Open your repo: **`https://github.com/mohan05713/rudra-gym/settings/secrets/actions`**

Click **`New repository secret`** and add:

| Secret Name | Required? | Exact Value |
| --- | --- | --- |
| `EC2_HOST` | **YES** | Your EC2 Public IPv4 address (example: `13.232.10.20`) |
| `EC2_USER` | **YES** | `ubuntu` |
| `EC2_SSH_KEY` | **YES** | Full text contents of your `.pem` key file (including `-----BEGIN RSA PRIVATE KEY-----` and `-----END RSA PRIVATE KEY-----`) |
| `EC2_DOMAIN` | Optional | Your custom domain (example: `rudragym.in`) for automatic Certbot HTTPS |
| `EC2_ADMIN_EMAIL` | Optional | Email for SSL certificate + initial Super Admin login |
| `GH_DEPLOY_TOKEN` | Only if repo is **Private** | GitHub Fine-Grained Personal Access Token with **Contents: Read** for `rudra-gym` |

### Step 3: Trigger Automatic EC2 Deployment!
Either:
- Push any commit to `main`, **OR**
- Go to **`https://github.com/mohan05713/rudra-gym/actions`** → select **`Rudra Gym CI/CD`** → click **`Run workflow`** → **`Run workflow`**!

GitHub Actions will build, test, connect to your EC2 server, install everything, seed PostgreSQL, start PM2 & Nginx, and print the health check result right inside the Actions log!

### Step 4: Find Your Auto-Generated Super Admin Password on EC2
SSH into EC2 once (or check the **first deploy** Actions log) and run:
```bash
sudo grep SEED_SUPER_ADMIN /var/www/rudra-gym/backend/.env
```
Then open `http://<EC2_PUBLIC_IP>/login` (or `https://yourdomain.com/login`) and sign in!

---

## Important Security Notes
- **Never commit `.pem` keys or `.env` files** into Git — store them strictly in **GitHub Repository Secrets**.
- If `EC2_HOST`, `EC2_USER`, and `EC2_SSH_KEY` are not added yet, the **CI Build & Test job still runs and passes**, and the deploy job safely skips with a helpful notice until you add those secrets.
