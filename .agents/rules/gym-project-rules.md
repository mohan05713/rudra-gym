# Gym Website Project Rules

## Product
Build a complete gym website and gym management platform, not a static landing page.

## Stack preference
React + Vite, Tailwind CSS, Node.js + Express, PostgreSQL + Prisma. Use secure authentication and server-side role-based access control. Deploy on AWS EC2 (Ubuntu), Nginx and PM2. Use S3 for media, Razorpay for payments, and Amazon SES for email. Explain alternatives before changing this stack.

## Roles and permissions
Roles: Super Admin, Manager, Trainer, Member. Public registration must never create a Super Admin. Only Super Admin can edit/publish the public website, branding, theme, page sections, membership plan definitions, and global settings. Enforce permissions on the backend, not just by hiding frontend controls.

## Member area
Include profile, profile picture, contact and DOB, height/weight tracking, BMI calculation/history, body-fat estimate tracking, membership status/start/expiry, renewals, payment history/receipts, reviews, notifications, and private medical information.
Do NOT add progress photos, workout history, workout programs, QR gym entry, class booking, or internal live chat.
Members may edit only their own allowed profile and medical fields.

## Medical privacy
Medical information may include conditions, previous injuries, medications (optional), allergies, limitations/restrictions, emergency contact, notes, and consent. Keep it private; encrypt sensitive data, enforce authorization, use HTTPS, log access, and secure backups. Members access their own data. Super Admin access is restricted to authorized purposes. Trainers/staff are denied by default unless explicitly authorized and permitted. Do not diagnose or automatically clear members for exercise.

## Membership and payments
Support 1, 2, 3, 6, and 12-month plans. Super Admin controls prices and plan availability. Use Razorpay with server-side payment verification; never activate or renew membership based only on frontend confirmation. Keep receipts and payment/renewal history.

## Admin functions
Overview, members, trainers, memberships, payments, attendance, revenue analytics, expenses, reviews, Coach Ajay achievements, notifications, website customization, profile/security/settings, audit logs.
Expense categories include electricity, salaries, equipment, repairs, maintenance, rent, and other expenses.

## Monthly gym rent and profit (important)
Gym rent is a recurring monthly operating expense used to calculate the gym owner's profit. Super Admin sets and updates the monthly rent amount. Include it exactly once in each applicable month's expenses and in yearly totals. Do not require the admin to re-enter it as a separate manual expense every month if recurring rent is configured. Prevent double counting if a manual rent transaction is also entered. Show rent as its own line item in monthly/yearly reports.
Net Profit = Total Verified Revenue - (Other Operating Expenses + Monthly Gym Rent).
Clearly define reporting periods and handle months when rent changes; apply the configured effective date so historical reports remain accurate.

## Coach achievements
Provide a public achievements section for Coach Ajay, driven by admin-managed records: title, description, competition/category, awards, certificates, photos, date, publication status, display order. Never invent achievements or credentials.

## Super Admin website customization
Provide both a visual section builder and settings-based customization panel. Super Admin can edit website name/logo/favicon, navigation/footer, page sections, text, images/videos, colors, fonts, buttons, backgrounds, animations, layouts, contact/social links, trainer details, achievement presentation, and plan presentation. Allow add/remove/reorder sections, desktop/mobile preview, drafts, publish, and version restore. Store content/theme dynamically and media in S3. No other role can publish website changes.

## Email and notifications
Use Amazon SES for welcome/registration, membership confirmation, payment receipt, expiry reminders (7 days and 1 day), renewal confirmation, password reset, and admin announcements. Add scheduled jobs, editable templates, notification history, and in-app notifications.

## Public pages and contact
Home, About, Membership Plans, Personal Trainers, Coach Achievements, Contact, Login, Registration, Reviews/Ratings.
Gym address: First Floor, HDFC Bank, Somarasampettai, Vayalur Road, Trichy, Tamil Nadu, India.
Phone: 9384722040 / 8056610696.
Coach name: Ajay.
Add a floating WhatsApp button with a prefilled message. No internal chat.

## Development workflow
Work in small, testable phases. Before coding, inspect the existing project and preserve working code. Do not overwrite files blindly. Give beginner-friendly Windows commands and exact file paths. After each phase, run the app, report changed files, tests, and next step. Use environment variables and provide .env.example without real secrets. Include database migrations, validation, error handling, logging, backups, security checks, and deployment instructions.
