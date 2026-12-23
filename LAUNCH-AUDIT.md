# Rudra Gym — Launch Audit (23 Dec 2026)

Repo: `mohan05713/rudra-gym` (public), audited/fixed locally at `~/workspace/projects/rudra-gym-audit`.
**Nothing was pushed, deployed, or run with live Razorpay/AWS keys.** EC2 is already running per Mohan; deploy steps below need his EC2 access confirmation first.

Stack: React+Vite frontend, Express+Prisma+PostgreSQL backend, Razorpay, AWS S3/SES, EC2+Nginx+PM2.

## Verified by coordinator (final, after all workers)
- Backend: `npm run build` ✅, `npm test` **26/26 pass** ✅
- Frontend: `npm run lint` 0 errors (5 pre-existing warnings), `npm run build` ✅ (route-split; main chunk 389 kB / gzip 123 kB, was single 1,088 kB)
- Backend smoke (dummy env, no DB): `GET /api/health` 200 ✅. DB-backed routes 500 without Postgres (expected; no local Postgres in this VM).
- Frontend preview smoke: all 11 routes HTTP 200 (SPA shell; no click-through browser test done).
- Not run: `prisma validate` clean run (engine download ECONNRESET in VM), `npm audit` (registry 403), live DB migration/seed, real Razorpay/SES.

## Critical/high security fixes
1. **Published default SUPER_ADMIN password** was in `seed.ts`/`.env.example`/guides → seed now refuses production without a unique ≥12-char password; examples/guides scrubbed. ⚠️ If EC2 was ever seeded with the default, **rotate that password immediately** — it is in public git history.
2. **Known example `MEDICAL_ENCRYPTION_KEY`/JWT secret** accepted in prod → `assertProductionSecrets()` rejects placeholders, JWT ≥32 chars, medical key 64-hex unique, explicit https CORS origins, cookies forced Secure in prod. ⚠️ Changing medical key makes existing encrypted records unreadable — rotate only if example key was used, with re-encryption plan.
3. **JWT in localStorage + login JSON** → cookie-only auth (httpOnly, SameSite=Lax), token removed from JSON, legacy token purged, HS256 pinned, `tokenVersion` session invalidation on password/role/deactivation changes, logout cookie attrs aligned.
4. **Manager could deactivate SUPER_ADMIN** → managers limited to member targets; trainer finance/PII exposure reduced.
5. **Upload spoofing** (any `image/*` incl. SVG) → allow-list + magic-byte sniffing, size/field limits, `/uploads` nosniff+CSP sandbox+dotfiles denied.
6. Login enumeration timing (dummy bcrypt), split rate limits, IDOR receipt 404, validation hardening (phone/DOB/password≤72/URL schemes/attendance window/honeypot), error-leakage cleanup, morgan path-only logs.
7. Secrets grep: no live Razorpay/AWS/GitHub/private keys in repo; `.env` untracked.

## Auth / email
- Registration forces MEMBER; email verification implemented (hashed 24h token, `/login?verifyToken=` handled in frontend, resend endpoint, non-blocking for existing members).
- Password reset: `/login?resetToken=` UI fixed (was ignored), 32-byte hashed token, session invalidation.
- SES abstraction never throws; `SES_ENABLED=false` = dry-run log; built-in templates (welcome, verify, reset **with link** — previously missing if DB unseeded, receipt, failed, expiry 7/3/1d, subscription events); HTML escaped.

## Razorpay (orders + autopay)
- Amount **server-side only** from DB plan price; client amount ignored. Receipt ids, notes, clean 502s.
- Verify: timing-safe HMAC, ownership check, idempotent activation (conditional claim in transaction; unique payment id), duplicate verify/webhook = no-op.
- Webhook `POST /api/payments/webhook`: raw-body HMAC (app.ts captures `req.rawBody`), fail-closed, amount/currency match, event dedupe, payment.captured/failed, order.paid, refund.processed (membership not auto-revoked), full subscription lifecycle.
- **Autopay/Subscriptions**: create/verify/cancel/status; plan auto-created from DB pricing or pinned via `RAZORPAY_PLAN_ID_MAP`; activation only on `subscription.charged`; receipt per charge. Frontend autopay button **not yet wired** (backend ready; see Remaining).
- Expiry reminders 7/3/1-day, deduped, Asia/Kolkata 09:00 cron, autopay-aware copy.

## New gym features added
- Backend: **Workout/diet plans** (`MemberPlan`, admin/trainer assign, member reads own, IDOR-safe); **Class schedule** (`GET /api/public/schedule`, admin CRUD, 6 seeded placeholder entries — confirm times with gym); **Free-trial booking** (`POST /api/public/trial-booking` → inquiry type FREE_TRIAL).
- Frontend: public **BMI calculator** (Plans page), **free-trial CTA** (Home/Plans/Trainers/BMI → contact prefill), offers display from real prices (₹/month, save %, best value), gym hours surfaced, 404 page, error boundary, admin delete confirms, debounced search.
- Already existed: attendance, body metrics/BMI logging, enquiries, trainers, reviews, expenses/finance, website customizer.

## Deployment fixes
- Backup script: strips Prisma `?schema=` (pg_dump would fail), `umask 077`, chmod 600.
- Deploy script: removed `--accept-data-loss`.
- Nginx (both confs): CSP allowing Razorpay Checkout, Permissions-Policy, existing HSTS/headers kept.
- CI: deploy token no longer persisted in EC2 `.git/config` (remote reset after deploy).
- ⚠️ **No baseline Prisma migration** (EC2 DB made via `db push`). New additive migration `20261223220000_auth_verification_plans_schedule` must reach EC2 DB via `prisma db push` or a baselined `migrate deploy` **before/with** this code, else auth/plan/schedule queries fail. Do not run `migrate deploy` blindly — it would try recreating all tables.

## Remaining blockers / Mohan steps (exact)
1. **EC2 access**: confirm host/user/key path + domain (if any) before any deploy. Then: backup DB first, `prisma db push` (additive), deploy, health check, rotate super-admin password if default ever used, set real `JWT_SECRET`/`MEDICAL_ENCRYPTION_KEY` in server `.env` only.
2. **Domain/HTTPS**: point DNS to EC2, run deploy with `--domain --email` (Certbot), set `FRONTEND_URL=https://<domain>`, `COOKIE_SECURE=true`.
3. **Razorpay live**: KYC → live keys into server `.env` only (`rzp_live_…`); enable Subscriptions (may need Razorpay approval); webhook `https://<domain>/api/payments/webhook` with strong secret = `RAZORPAY_WEBHOOK_SECRET`, events: payment.captured/failed, order.paid, subscription.activated/charged/pending/halted/cancelled/completed/paused/resumed, refund.processed. Test with test keys first, confirm webhook 200s. Optionally pin `RAZORPAY_PLAN_ID_MAP`.
4. **SES**: verify domain DKIM/SPF, exit sandbox, `SES_FROM_EMAIL` on domain, prefer EC2 IAM role `ses:SendEmail`, `SES_ENABLED=true`, test reset email.
5. **S3**: bucket + IAM role (prefer role over static keys), CORS for domain.
6. **Frontend follow-ups** (code, not Mohan): autopay button/cancel UI, workout/diet + schedule + trial-booking UI using new endpoints, resend-verification button. Backend endpoints ready.
7. Confirm gym facts: class schedule times, plan prices, trainer details, offers — seed/config placeholders must match real gym.
8. Nice-to-have schema: `reminded3d`, `razorpayPlanId`, autopay fields on subscription, WebhookEvent table, coupon model, per-user broadcast read state.

## Files changed
39 modified + 9 new (incl. this report). Areas: backend app/env/middleware/auth+admin+member+public+payment routes, razorpay/ses/scheduler/s3 services, schema+seed+migration, tests (payments-email, security); frontend api/AuthContext/Login/Member/Admin/Plans/Trainers/Contact/Register/Home/About/Achievements/Reviews, BmiCalculator, ErrorBoundary, links util, vite proxy; deployment scripts/nginx; CI workflow; guides scrubbed.
Commit-ready: review `git diff`, commit in logical chunks (security, payments/email, features, frontend, deployment), push only after Mohan confirms (push to main may auto-deploy via GitHub Actions if EC2 secrets are set — check first!).

---

## Update 23 Dec 2026 (late): WhatsApp verification, purchase/expiry notifications, full QA

Mohan asked for: email verification, WhatsApp OTP verification, automatic email+WhatsApp on package purchase (online + offline), WhatsApp+email expiry reminders, complete full-stack site for a real gym, nook-and-corner check. Implemented locally; **nothing pushed/deployed, no live keys, no real messages sent.**

### Verified by coordinator (final)
- Backend `npm run build` ✅, `npm test` **44/44 pass** (18 new: OTP, phone normalization, confirmation dedupe, DTO secret-stripping, month-end clamp, resend cooldown).
- Frontend `npm run lint` 0 errors (5 pre-existing warnings), `npm run build` ✅.
- ⚠️ `prisma generate` still cannot download engines in this VM (ECONNRESET); backend typecheck used a patched untracked `node_modules/.prisma` stub. Deploy MUST run `prisma generate` + `prisma db push` (additive) with this code. No local Postgres: DB routes/migration/seed not live-tested. No live Razorpay/SES/WhatsApp test.

### WhatsApp OTP verification
- `POST /api/auth/whatsapp/send-otp` + `POST /api/auth/whatsapp/verify-otp {code}` (authenticated, own phone only). 6-digit crypto code, HMAC-hashed bound to user+phone, 10-min expiry, max 5 attempts then burned, 60s resend cooldown, 5/hour cap, IP rate limits, timing-safe compare, generic errors.
- Provider `backend/src/services/whatsapp.ts`: Meta WhatsApp Business Cloud API template messages (OTP with copy-code button, payment confirmation, expiry reminder) + text fallback; never throws; **dry-run when `WHATSAPP_ENABLED=false`** (masked-phone log only; OTP logged only in non-production dry-run).
- Frontend: verification panel in member dashboard + register success (send OTP, code input, cooldown timer, verified badge); email resend button with cooldown; login verify-token inline states. Login stays non-blocking for existing/admin users; phone/email change resets respective verification.

### Purchase confirmation (email + WhatsApp + in-app)
- Central `sendPurchaseConfirmation(paymentId)` on ALL success paths: Razorpay verify, webhook captured/order.paid, subscription.charged (autopay), **admin manual/offline payment**. Content: plan, amount, start/expiry dates, receipt ref, payment method.
- Idempotent: atomic `Payment.confirmationSentAt` claim — verify+webhook double-delivery sends once; claim released only if every channel fails (retry possible). No background retry queue yet.

### Expiry reminders
- 7/3/1-day reminders now email + **WhatsApp** + in-app, atomic dedupe incl. new `reminded3d` column, Asia/Kolkata 09:00 cron, future-start stacked subscriptions excluded (no reminder after renewal).

### Autopay + UI completion
- Server-side `AutopaySubscription` record (persist/sync on create/verify/cancel/webhook), duplicate live mandate per member+plan blocked (409), `GET /api/payments/subscriptions` (mine) so status/cancel work cross-device; frontend wired to it (localStorage only fallback).
- Frontend: autopay subscribe/status/cancel UI, workout & diet tab (member), admin assign/edit/delete member plans, public weekly class schedule, admin schedule CRUD (super-admin write), free-trial form now posts to trial-booking API with date picker, inquiries show trial badge/date.

### Full QA sweep + critical fixes
- Read-only audit of all 12 frontend routes + 95 backend routes, guards/IDOR/API-contract cross-check, env/deploy/schema, gym feature-gap matrix.
- Fixed: **C-1** payment verify leaked `passwordHash`/token hashes → whitelisted DTOs + regression test. **C-2** deploy scripts used `migrate deploy` with additive-only migration → now `db push` until baseline exists. **C-3** IP-only prod crash-loop → explicit `ALLOW_INSECURE_HTTP=true` escape hatch (loud warning; HTTPS still required for webhooks). **C-4** generated admin password echoed to CI logs → stored only in chmod-600 `.env`. **H-1** member delete blocked (409) when verified payments exist. **H-2** month-end expiry overflow clamped. **H-3** renewal race (serializable txn+retry), future subs excluded from counts/reminders. **H-4** autopay record (above). **H-6** empty plans/trainers from DB no longer show hard-coded defaults. **H-7** admin edit no longer logs user out unless role/password/deactivation actually changes. **H-10** nginx access log no longer records query strings (reset/verify tokens). **H-11** update script backs up DB first, builds frontend before restarting backend, no `npm install` fallback; CI no longer cancels in-progress deploys. **M-1** phones normalized to +91 E.164 server-side. Nginx security headers repeated in index/assets locations; `/api` and `/uploads` bare paths 404.
- Deferred (documented, not launch-blocking for a single gym): soft-delete/anonymise, broadcast queue, refund accounting/admin alert, inquiry status pipeline + staff alerting, trainer scoping, IST finance dates, attendance correction/history, notification read model, review anti-spam, config JSON schema, S3 IAM-role chain, SEO/terms-privacy-refund pages, pagination ceilings, DPDP export/delete, integration tests. Confirm seeded prices/schedule/hours with the gym.

### WhatsApp setup Mohan / the gym must do (exact)
1. Create/verify a **Meta Business account** (business.facebook.com) for the gym; add a **WhatsApp Business Account (WABA)** in Meta Business Suite → WhatsApp Manager.
2. Add a **dedicated phone number** for the gym (cannot be actively used in the normal WhatsApp app; use a new SIM/virtual number), verify it via OTP in WhatsApp Manager, set display name (gym name — Meta approval may take time).
3. Create a Meta developer app (developers.facebook.com) → add **WhatsApp** product → link the WABA → note **Phone Number ID** and generate a **permanent access token** (System User in Business Settings with `whatsapp_business_messaging` + `whatsapp_business_management` permissions; temporary 24h tokens are only for testing).
4. Create + get approved these **message templates** in WhatsApp Manager (category Utility; Authentication for OTP if available):
   - `rudra_otp` — body with `{{1}}` = code (+ copy-code button), e.g. "Your Rudra Gym verification code is {{1}}. It expires in 10 minutes."
   - `rudra_payment_confirmation` — params in order: `{{1}}` name, `{{2}}` plan, `{{3}}` amount, `{{4}}` start date, `{{5}}` expiry date, `{{6}}` receipt, `{{7}}` payment method.
   - `rudra_expiry_reminder` — params: `{{1}}` name, `{{2}}` plan, `{{3}}` expiry date, `{{4}}` days left.
   Template names/language must match env vars below; approval usually minutes–24h. Note: Meta charges per conversation/message by category/country — check current India pricing; utility/auth messages are paid, budget for it.
5. Set on EC2 `backend/.env` only (never in chat/git): `WHATSAPP_ENABLED=true`, `WHATSAPP_ACCESS_TOKEN=<permanent token>`, `WHATSAPP_PHONE_NUMBER_ID=<id>`, `WHATSAPP_TEMPLATE_OTP=rudra_otp`, `WHATSAPP_TEMPLATE_PAYMENT_CONFIRMATION=rudra_payment_confirmation`, `WHATSAPP_TEMPLATE_EXPIRY_REMINDER=rudra_expiry_reminder`, `WHATSAPP_TEMPLATE_LANGUAGE=en`, `WHATSAPP_API_VERSION=v21.0`, optional `WHATSAPP_OTP_SECRET=<random>`. Restart backend.
6. Test with Mohan's own number first: register → WhatsApp OTP → test-mode Razorpay purchase → confirm email+WhatsApp arrive once → check expiry reminder via admin run-reminders. Only then enable for gym members. **Do not show the verification panel to members until `WHATSAPP_ENABLED=true` with approved templates** (dry-run tells the member a code was sent).
7. Keep token secret; rotate if leaked. WhatsApp opt-in: members provide phone at registration — mention WhatsApp notifications in gym terms/privacy notice.

### Remaining blockers
1. Deploy: backup DB → `prisma db push` + `prisma generate` → deploy (push to `main` may auto-deploy via Actions — confirm first). Existing DB email-template rows override enriched built-ins; update them or accept old copy.
2. Domain/HTTPS (Razorpay + WhatsApp webhooks, secure cookies), Razorpay live KYC/keys + Subscriptions enable + webhook, SES domain DKIM/SPF + exit sandbox, S3 bucket/IAM.
3. WhatsApp Business setup above (number, templates, token, paid messaging budget).
4. Confirm real gym facts: prices, schedule times, trainers, hours, policies (terms/privacy/refund pages still to add).

## Update 23 Dec 2026 (handover pass): homepage, admin editability, GYM-HANDOVER.md

Mohan is giving/selling the site to a real gym. Implemented locally; nothing pushed/deployed, no live keys/spending.

### Verified by coordinator (final, after all workers)
- Backend `npm run build` ✅, `npm test` **55/55 pass** (11 new admin-editability/auth tests).
- Frontend `npm run lint` 0 errors (6 warnings), `npm run build` ✅.
- Same caveats: no local Postgres, no live Razorpay/SES/WhatsApp test, `prisma generate`+`db push` needed at deploy.

### Homepage
- Richer sections from real config/DB data only (hero+hours+ticker, features/membership strip, plans preview with save%/best-value, trainer spotlight/grid, achievements, reviews, class schedule, BMI+free-trial, visit/contact/hours/social, CTA); graceful empty states, no fake stats/testimonials/offers. Admin section order/visibility preserved.
- Tasteful animation: IntersectionObserver scroll-reveal (`Reveal.tsx`, transform/opacity only, once), hero drift, ticker, hover zoom; all disabled under `prefers-reduced-motion`, admin motion-off, print. No new libraries; lazy images.

### Admin editability (no code needed)
- Packages/plans/prices/features/popular/active/order: CRUD + new safe delete (used plans deactivate instead, receipts preserved). Timings/hours incl. new Saturday+note, shared `GymHours` across public pages. Homepage hero/stats/sections/copy/pillars/theme/branding. Trainers CRUD+order. Schedule CRUD (manager+super). **Offers**: new admin tab (title/badge/desc/CTA/active/valid window/order), shown on Plans, auto-hides expired. Contact/social incl. new gym email + X/Twitter. **Policies**: new editable terms/privacy/refund with public `/terms` `/privacy` `/refund` (generic starter copy — gym must review before launch).
- Backend: zod validation of WebsiteConfig on draft save AND publish (URL schemes, bounds, offer window; unknown keys stripped). No schema migration for offers/policies (existing JSON config). Plan durations remain 1/2/3/6/12 months (schema enum); payment/email/WhatsApp credentials stay env-only.

### Auth/notifications re-verified
- Email verification (hashed 24h token, resend cooldown, non-blocking), password reset (30-min hashed single-use token, generic response, session invalidation), expiry 7/3/1-day email+WhatsApp+in-app atomic dedupe — confirmed in code + new tests (token single-use/expiry/replay, expiry copy, WhatsApp template order).

### Handover
- New `GYM-HANDOVER.md`: details to ask gym, gym-owns-accounts model (AWS/domain/Razorpay/WhatsApp/Meta/Google; Mohan admin), domain steps + .in/.com cost estimates, Razorpay KYC/fees, friend's-EC2 risks + migration to gym-owned AWS, monthly running-cost estimate (~₹2,400–₹3,500 fixed excl. Razorpay/marketing), free-vs-paid agreement, handover checklist/sign-off, copy-paste WhatsApp script for Mohan.
