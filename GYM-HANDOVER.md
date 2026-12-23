# Rudra Gym Website — Handover Guide for Mohan and the Gym Owner

**Date prepared:** 23 December 2026
**Purpose:** Use this document to collect the correct details from the gym, set up all accounts in the gym's name, explain monthly costs clearly, and hand over the website safely.

> **Simple rule:** The gym should own the domain, AWS, Razorpay, WhatsApp/Meta, and Google accounts. Mohan should be added as an admin or developer. This protects both sides.

> **Current status to confirm before launch:** The website code has features for members, plans, payments, Razorpay autopay, email, and WhatsApp messages. Before taking real member payments, the gym must still confirm its real prices, timings, trainers, and policies, and the live domain/HTTPS, Razorpay live account, email sending, and WhatsApp templates must be set up and tested. Do not treat sample prices, class times, or trainer details on the site as final until the gym approves them in writing.

---

## 1. Details to ask the gym

Ask for these details in one list. Do not guess any of them.

### A. Business details

- [ ] Business legal name exactly as written on GST/PAN/bank records: ____________________
- [ ] Gym display/brand name for the website: ____________________
- [ ] Business type: Proprietorship / Partnership / Private Limited / LLP / Other: __________
- [ ] Full gym address with PIN code: ________________________________________________
- [ ] City and state: ____________________
- [ ] Google Maps location link: ____________________
- [ ] GST number, if the gym has GST: ____________________
- [ ] PAN of the business or proprietor, as applicable: ____________________
  - Keep the PAN/GST documents ready for Razorpay KYC. Upload them only inside Razorpay or show them in person. Do not send full document copies casually on WhatsApp.
- [ ] Owner's full name: ____________________
- [ ] Owner's mobile number for account recovery: ____________________
- [ ] Business email address the gym controls: ____________________
  - Best: an email on the gym domain, for example `owner@yourgym.in` or `info@yourgym.in`.
  - If that is not ready yet, use a Gmail account owned by the gym owner, not Mohan's personal email and not a staff member's personal email.
- [ ] Public contact phone number for the website: ____________________
- [ ] Public contact email for the website: ____________________
- [ ] Instagram/Facebook/YouTube links, if any: ____________________

### B. Domain choice

- [ ] First-choice domain name, for example `rudragym.in`: ____________________
- [ ] Second-choice domain name: ____________________
- [ ] Does the gym already own a domain? Yes / No
  - If yes: domain name, registrar name, expiry date, and who can log in?
- [ ] Does the gym prefer `.in`, `.com`, or both?
  - `.in` is usually enough for a local Indian gym and is cheaper.
  - Buying both is optional. One can redirect to the other.

### C. WhatsApp Business number

- [ ] Dedicated WhatsApp Business number for the gym: ____________________
- [ ] Is this a new SIM/number, or an existing number?
- [ ] Who physically holds the SIM and can receive OTP calls/SMS on it?

**Important:** For WhatsApp Business Platform/API messages (OTP, payment confirmation, expiry reminders), use a dedicated gym number. A number actively used in the normal WhatsApp app generally cannot be used for the API at the same time. Do not use Mohan's personal number or a trainer's personal number. The SIM should stay with the gym owner or a trusted gym manager.

### D. Razorpay and bank details

The gym owner should keep these ready. Mohan should not collect bank passwords, card PINs, net-banking passwords, or OTPs.

- [ ] Legal business name for Razorpay: ____________________
- [ ] Business PAN: keep document ready for KYC
- [ ] GST certificate, if applicable: keep document ready for KYC
- [ ] Bank account holder name: ____________________
- [ ] Bank name and branch: ____________________
- [ ] Bank account number and IFSC: enter only inside Razorpay during setup
- [ ] Cancelled cheque or bank statement, if Razorpay asks for it
- [ ] Business proof Razorpay may ask for, depending on business type — for example Udyam registration, Shop Act licence, partnership deed, company incorporation documents, or address proof
- [ ] Owner identity/address proof, if Razorpay asks for it during KYC
- [ ] Who will approve refunds: ____________________
- [ ] Who will check Razorpay settlements in the bank account: ____________________

### E. Plans, prices, and offers

For every plan, ask:

| Plan name | Duration | Price (₹) | Joining fee (₹) | What is included? | Offer/discount | Autopay allowed? |
|---|---:|---:|---:|---|---|---|
| Example: 1 Month | 1 month |  |  | Gym access only / trainer / diet plan |  | Yes / No |
|  |  |  |  |  |  |  |
|  |  |  |  |  |  |  |
|  |  |  |  |  |  |  |

Also ask:

- [ ] Are prices inclusive of GST or is GST extra?
- [ ] Is there a joining/admission fee? How much?
- [ ] Is personal training charged separately? How much?
- [ ] Is a diet/workout plan included or charged separately?
- [ ] Any student, couple, family, corporate, or festival offers?
- [ ] Can a member pause/freeze membership? For how many days? Any fee?
- [ ] Can membership be transferred to another person? Any fee?
- [ ] What happens if a member pays online but wants to cancel the same day?

### F. Timings, classes, and trainers

- [ ] Gym opening and closing time, Monday to Sunday: ____________________
- [ ] Separate timings for men/women, if any: ____________________
- [ ] Holiday closing days: ____________________
- [ ] Class schedule: class name, day, start time, end time, trainer name
- [ ] Free trial: Is it available? How many days? Any conditions?
- [ ] Trainer names, photos, experience, specialisation, and qualifications
- [ ] Owner/head coach name, photo, and short introduction

### G. Photos, logo, and website content

- [ ] Gym logo file (PNG with transparent background is best)
- [ ] Clear photos of gym floor, equipment, trainers, and entrance
- [ ] Permission to use member photos/testimonials, if any are shown
- [ ] Short "About the gym" text
- [ ] Facilities list: parking, shower, locker, steam, cardio, strength, CrossFit area, etc.
- [ ] Any awards, certificates, or achievements to show

Use only photos the gym has permission to publish. Do not use random photos copied from Google or another gym's Instagram.

### H. Policies the gym must approve

The gym owner must decide and approve these in writing. Mohan should not invent them.

- [ ] Refund rules: Is any refund given? In what cases? Within how many days?
- [ ] Cancellation rules for normal plans and autopay plans
- [ ] Membership pause/freeze rules
- [ ] Membership transfer rules
- [ ] Late payment / expiry grace period, if any
- [ ] Gym rules: dress code, shoes, towel, equipment use, guest entry, age limit
- [ ] Health declaration: Should members declare medical conditions before joining?
- [ ] Privacy notice: What member data is collected, and will WhatsApp/email notifications be sent?
- [ ] Terms and conditions for using the website and buying a plan online
- [ ] Contact details for refund/complaint requests

These policies should be shown on the website before live payments start. Razorpay may also check that the website has clear contact, terms, privacy, and refund/cancellation information.

### I. Admin users

Ask who should get website admin access. Give each person their own login. Never share one admin password among staff.

| Name | Mobile | Email | Role needed | Notes |
|---|---|---|---|---|
|  |  |  | Super Admin / Manager / Trainer | Gym owner should be Super Admin |
|  |  |  | Manager / Trainer |  |
|  |  |  | Trainer |  |
| Mohan |  |  | Developer/Admin support | Only while support is agreed |

Role guide:

- **Super Admin:** Gym owner. Full control.
- **Manager:** Day-to-day member and payment work, as allowed by the system.
- **Trainer:** Only the work a trainer needs, such as assigned members/plans.
- **Mohan:** Developer/support access only for the agreed support period.

---

## 2. Who should own each account?

### Recommended ownership

| Account | Owner should be | Mohan's role | Why |
|---|---|---|---|
| Domain registrar | Gym owner / gym business | Admin or technical contact, if the registrar allows it | The domain is the gym's online name. If Mohan owns it and later becomes unavailable, the gym can lose its website name. |
| AWS account | Gym owner / gym business | IAM admin/developer user | The server, database, backups, email sending, and bills belong to the gym. |
| Razorpay | Gym legal business, with gym bank account | Team member/developer, if needed | Member money must settle directly to the gym's bank account. KYC, GST, refunds, and chargebacks are the gym's responsibility. |
| Meta Business / WhatsApp Business | Gym business | Admin/developer | The WhatsApp number, templates, and member messages belong to the gym. |
| Google account / Google Business Profile | Gym owner | Manager | Reviews, map listing, Search Console, and Analytics should stay with the gym. |
| Business email | Gym owner | Admin only if needed for setup | Password-reset emails for all other accounts should go to the gym, not to Mohan. |
| GitHub/code | Decide in the written agreement | Developer | Decide clearly whether Mohan is selling the software, giving a licence to use it, or handing over source code. See Section 9. |

### Why gym ownership matters

1. **The gym keeps control.** If Mohan is busy, changes his number, or stops support, the gym can still log in, pay bills, renew the domain, and hire another developer.
2. **Money goes to the right place.** Razorpay settlements, refunds, GST invoices, and bank records stay in the gym's name.
3. **Bills and tax records are clean.** AWS, domain, and WhatsApp invoices should be in the gym's name, with GST details added where the provider allows it.
4. **Trust is clear.** The gym is not locked in, and Mohan is not blamed for accounts he does not own.
5. **Handover is easy.** Mohan can be removed from admin access when support ends, without moving the whole business.

### Safe credential handover rules

- **Never share passwords or OTPs** on WhatsApp, phone calls, or screenshots.
- The account owner should type their own password and OTP themselves.
- Turn on **two-factor authentication (2FA/MFA)** on AWS, domain registrar, Razorpay, Meta, Google, and GitHub.
- Use a password manager for the gym owner. Do not keep passwords in a notebook photo or a WhatsApp chat.
- Add Mohan as a separate admin/developer user wherever possible. Do not give Mohan the owner's root/main password.
- API keys and secrets (Razorpay secret, WhatsApp token, AWS keys, database password) must live only on the server configuration. Never put them in WhatsApp, email, GitHub, or screenshots.
- When a staff member leaves, remove their admin login the same day and change any shared secret they knew.
- When Mohan's support ends, the gym should remove Mohan's access and rotate server/API secrets if needed. Agree this process in advance so it is normal, not a fight.

---

## 3. Domain buying steps and cost

### Steps

1. Search the name on a registrar such as Cloudflare Registrar, Namecheap, Hostinger, BigRock, GoDaddy, or another registrar the gym trusts. Check the exact spelling.
2. Prefer a short, easy-to-say name. Avoid confusing spellings and extra hyphens.
3. Create the registrar account using the **gym owner's business email**. Turn on 2FA.
4. Add the gym's correct legal/contact details. Add GST details if the registrar asks and the gym wants a GST invoice.
5. Check the **renewal price**, not only the first-year offer. Remove unwanted add-ons such as paid hosting, website builder, or premium email if not needed.
6. Buy for 1 year first, or 2–3 years if the price is good and the gym is sure about the name.
7. Turn on **auto-renew** and keep a valid payment method. Also set a calendar reminder 30 days before expiry.
8. Turn on domain lock/transfer lock if available.
9. Give Mohan admin/technical access if possible, or let the owner log in and Mohan guide the DNS steps. Do not share the password.
10. Add DNS records to point the domain to the server, then enable HTTPS. Keep a screenshot/record of DNS settings in the handover file (without passwords).

### Typical yearly cost — estimates only

Prices change by registrar, offer, and date. **Check the registrar checkout page before buying.** The ranges below are planning estimates for India in December 2026, including a rough GST allowance where applicable:

| Domain | Typical renewal estimate per year | Note |
|---|---:|---|
| `.in` | **₹700–₹1,100/year** | Good default for a local gym |
| `.co.in` | **₹550–₹950/year** | Also fine for an Indian business |
| `.com` | **₹1,550–₹2,050/year** | Buy if the name is important or the `.in` is taken |

First-year offers can be much cheaper, but renewal is the real yearly cost. If a registrar shows a very cheap first year, always check year-2 renewal and add-ons before paying.

---

## 4. Razorpay setup steps, fees, and autopay

### Setup steps

1. Gym owner creates the Razorpay account with the gym business email and mobile number. Turn on 2FA.
2. Complete KYC with the gym's legal name, PAN, GST (if applicable), bank account, and business/address proof as Razorpay asks.
3. Make sure the bank account name matches the business/proprietor name Razorpay expects. Mismatch is a common reason for delay.
4. Add the website domain and business details in Razorpay.
5. Keep the website's contact, terms, privacy, and refund/cancellation pages ready. Razorpay may review them.
6. First test in **test mode** with test keys. Test a successful payment, a failed payment, and a refund flow if possible.
7. After KYC/live activation, generate **live keys**. Put live secret keys only on the server. Never share them on WhatsApp or commit them to GitHub.
8. Set the payment webhook to the live HTTPS website URL and confirm successful webhook deliveries in the Razorpay dashboard.
9. Do one small real payment test with the owner's permission, confirm the membership activates, receipt/confirmation is sent, and settlement appears in Razorpay. Then refund the test payment if that was the agreed plan.
10. Decide who checks settlements and refunds every week.

### Fees — planning note

Razorpay pricing can change and can differ by payment method, offer, and agreement. **Check the gym's Razorpay dashboard/pricing page before finalising plan prices.**

For planning:

- Standard domestic payment gateway fee is commonly **2% + 18% GST on the fee**, which equals **2.36% of the payment amount**.
  - Example: On a ₹1,000 online payment, fee is about ₹20 + ₹3.60 GST = **₹23.60**. The gym receives about **₹976.40** before any other charges.
  - Example: On ₹1,00,000 of online payments in a month, standard fees are about **₹2,360**.
- Some methods, international payments, EMI, instant settlement, or special offers can cost more or less.
- There is normally no need to pay Mohan a percentage of Razorpay collections unless that is separately agreed in writing.

### Autopay / subscriptions

- Autopay means the member gives a mandate once, and Razorpay automatically charges the plan amount on each renewal date.
- The gym may need Subscriptions/autopay enabled on its Razorpay account. Razorpay may ask for extra approval/KYC.
- Autopay usually has an **extra subscription fee on top of the normal payment fee**. For planning, budget roughly an extra **0.9%–1% + GST** for recurring card/subscription charges, and confirm the exact UPI AutoPay/e-mandate pricing in the dashboard because it can be quoted differently.
  - Planning example: ₹1,000 autopay charge may cost roughly ₹35–₹36 total in fees if standard 2% plus about 1% subscription fee and GST apply. Confirm the real rate before promising prices.
- Members must be able to cancel autopay. The gym must clearly tell members how cancellation and refunds work.
- Failed autopay charges can happen because of low balance, bank limits, or mandate cancellation. Decide who follows up with the member.

### Settlement

- Razorpay does not usually give the money instantly by default. Standard settlement is commonly **T+2 business days** (about two working days after payment), but the exact cycle depends on the account and bank holidays.
- Instant/same-day settlement, if enabled, usually costs extra. Do not enable it without the owner's written approval.
- Refunds go back through Razorpay to the member's original payment method. Refund timing depends on Razorpay and the member's bank. Note: the original gateway fee may not always come back fully on a refund, so the gym's refund policy should be decided with this in mind.

### Test mode vs live mode

| Mode | Use | Real money? |
|---|---|---|
| Test mode | Checking payment flow before launch | No |
| Live mode | Real members paying real money | Yes |

Never launch public payment buttons with test keys, and never test with live keys using members' money without owner approval.

---

## 5. EC2 on a friend's AWS account — risks and migration plan

If the current EC2 server is running in a friend's AWS account, treat it as **temporary only**. It is okay for a short demo if everyone agrees, but it is risky for a real gym with member data and payments.

### Risks

1. **The friend controls the server.** The friend can stop, delete, or lock the EC2 instance, database, snapshots, and backups.
2. **Billing problems can shut the site.** If the friend's card fails, free credits end, or the account is suspended, the gym website can go down.
3. **GST and invoices are in the wrong name.** The gym cannot cleanly claim or record AWS costs if invoices are in the friend's name.
4. **Member data privacy risk.** The account owner can access the server and database, which may contain member phone numbers, health/medical notes, attendance, and payment records.
5. **No clear responsibility.** If data is deleted or the site is down during admissions, it is unclear who is responsible.
6. **Friend may become unavailable.** Exams, job change, travel, or a disagreement can block urgent access.
7. **Domain and HTTPS can break.** If the server IP changes or the instance is deleted, the domain, Razorpay webhook, email, and WhatsApp flows can stop.
8. **Handover becomes harder later.** The longer real members and payments depend on the friend's account, the more painful migration becomes.

### Migration plan to a gym-owned AWS account

Do this before heavy public launch, or as soon as possible after launch.

1. **Create a new AWS account in the gym owner's name**
   - Use the gym business email for the root user.
   - Owner sets the root password and MFA. Mohan never receives the root password or OTP.
   - Add the gym's payment method and GST/tax details where AWS allows.
   - Create a separate IAM admin/developer user for Mohan.
   - Set billing alerts, for example at ₹1,000, ₹2,000, and ₹3,000, so there is no surprise bill.

2. **Prepare the new server**
   - Launch a new EC2 instance in the Mumbai region (`ap-south-1`) unless there is a reason to choose another region. Recommended starting size: `t3.small`.
   - Use a fresh Ubuntu server, security group with only needed ports open, and a new SSH key controlled for this project.
   - Allocate a new **Elastic IP** in the gym's AWS account and attach it to the new server. Do not depend on a temporary public IP.
   - Install the app, Nginx, PM2, PostgreSQL, and HTTPS tooling using the deployment guide.

3. **Back up everything from the old server**
   - Take a full PostgreSQL database backup.
   - Back up uploaded files/photos and any S3 media.
   - Copy the list of environment variable names needed. Secret values must be transferred securely and, where possible, regenerated in the new account.
   - Note current DNS records, Razorpay webhook URL, SES settings, and WhatsApp settings.

4. **Restore and test on the new server**
   - Restore the database backup into the new server.
   - Restore uploaded files or point the app to the gym-owned S3 bucket.
   - Run database migration/update steps required by the current code before starting the new version.
   - Test login, admin panel, member registration, plan purchase in Razorpay test mode, email, WhatsApp test message, and health check.
   - Keep the old server running during testing. Do not delete it yet.

5. **Plan the cutover window**
   - Choose a low-traffic time, for example late night or early morning.
   - Tell the gym owner the expected downtime, ideally under 30–60 minutes if testing was done well.
   - Lower DNS TTL to 300 seconds (5 minutes) at least 24 hours before cutover, if the registrar allows it.
   - Just before cutover, take one final fresh database backup from the old server and restore it to the new server so no new member/payment records are lost.
   - Avoid taking new online payments during the final cutover minutes, or clearly record any payment made in that window and verify it manually after cutover.

6. **DNS cutover**
   - Point the domain `A` records (`@` and `www`) to the new Elastic IP.
   - Enable/renew HTTPS certificate for the domain on the new server.
   - Update app URLs to the final `https://` domain.
   - Confirm Razorpay webhook, SES domain verification/DKIM/SPF, and WhatsApp settings still work with the same domain.

7. **Verify after cutover**
   - Open the website on mobile and desktop.
   - Test member login, admin login, registration, trial booking/enquiry, test payment, purchase confirmation, password reset email, and WhatsApp OTP/confirmation if enabled.
   - Check server logs and Razorpay webhook delivery status.
   - Watch the site closely for the first 24–48 hours.

8. **Keep rollback ready, then decommission the friend account setup**
   - Keep the old server untouched for 7–14 days as rollback, unless cost or security requires earlier shutdown.
   - After the gym owner confirms the new server is stable, take a final archive backup and store it in the gym-owned account.
   - Remove Mohan/friend access that is no longer needed.
   - Delete or stop the old EC2 instance, old Elastic IP, old snapshots, and old access keys in the friend's account, with the friend's confirmation.
   - Rotate any secret that was shared or stored in the old account.

**Alternative:** An AMI/snapshot can be copied or shared from the old account to the new account, but a clean new server plus database/file restore is usually easier to understand and safer because old keys, users, and settings are not carried forward by mistake. If AMI/snapshot copy is used, still change passwords/keys and test fully before DNS cutover.

---

## 6. Monthly running cost estimate

All figures below are **estimates for planning only**. AWS, Meta, Razorpay, domain, and exchange-rate prices change. Check the actual provider dashboards before the gym commits.

Assumptions: one small gym, one EC2 `t3.small` in Mumbai running 24×7, about 30 GB disk, normal website traffic, a few hundred emails, and a few hundred WhatsApp utility/authentication messages per month. GST/tax treatment can vary by provider and account setup.

| Item | Estimate per month | Notes |
|---|---:|---|
| EC2 `t3.small` server | ₹1,650–₹1,900 | Always-on server. On-demand price; reserved/savings plans can reduce cost later but need commitment. |
| EBS disk, about 30 GB | ₹250–₹350 | Website, database, logs, and uploaded files if stored on server. |
| Public IPv4 / Elastic IP and small data transfer | ₹300–₹450 | Elastic IP attached to a running server and normal traffic. Unused IPs can cost extra, so delete unused ones. |
| Domain cost spread per month | ₹60–₹170 | `.in` at the low end, `.com` at the high end. Domain is paid yearly, not monthly. |
| Amazon SES email | ₹10–₹50 | Very cheap for normal gym volume. Example: 1,000 emails is only a few rupees to about ₹15 before tax/plan differences. |
| S3 storage for photos/backups | ₹20–₹150 | Depends on photo size and backup retention. |
| Backups/snapshots | ₹50–₹250 | Daily database backups plus a few server snapshots. More retention = more cost. |
| WhatsApp utility/authentication messages | ₹70–₹200 for about 500–1,000 messages | Planning rate: about ₹0.115 per utility/authentication message to India before GST, so about ₹0.14 with GST. Payment confirmations, OTPs, and expiry reminders are in this group if approved as utility/authentication templates. |
| WhatsApp marketing messages, if used | About ₹1.02 per message with GST | Planning rate: about ₹0.8631 before GST. Example: 500 offer messages ≈ ₹510. Marketing needs member consent and approved templates. Do not send spam. |
| Razorpay fees | Variable | Standard planning rate 2.36% of online collections including GST on the fee. Example: ₹1,00,000 online collection ≈ ₹2,360 fees. Autopay can cost extra. |
| **Fixed running subtotal, excluding Razorpay and marketing** | **About ₹2,400–₹3,500/month** | Main cost is the AWS server. Actual bill depends on usage, region, tax, and exchange rate. |
| Optional Mohan maintenance/support fee | Example: ₹1,500–₹5,000/month, if agreed | This is Mohan's service fee, not an AWS/Razorpay charge. Decide based on support hours, updates, backups checking, and response time. Put it in writing. |

### How to explain cost to the gym owner

> "Sir/Ma'am, the website software is one part. The monthly running cost is separate. The server, domain, email, WhatsApp messages, and payment gateway fees are paid to AWS, the domain company, Meta, and Razorpay. For a small gym, please budget roughly ₹2,400–₹3,500 per month for fixed running costs, plus Razorpay fees on online payments. If you want me to maintain the site, my support fee is separate and we will agree it in writing."

### Cost-saving notes

- Do not leave test servers, unused Elastic IPs, or old snapshots running.
- Set AWS billing alerts from day one.
- Compress gym photos before uploading.
- Use WhatsApp marketing messages carefully; utility messages are much cheaper.
- After 2–3 stable months, consider an AWS Savings Plan only if the gym is sure it will continue for a year.

---

## 7. What Mohan should give the gym at handover

At minimum, give the gym:

- [ ] Live website URL: `https://________________________`
- [ ] Admin login URL: `https://________________________/login` or the correct admin path
- [ ] Super Admin account created for the gym owner, with the owner setting their own password
- [ ] Manager/trainer logins created for named staff, each with their own password
- [ ] Confirmation that sample/demo members, sample payments, and wrong prices have been removed or corrected
- [ ] Correct plans, prices, timings, trainers, photos, and policies loaded and approved by the owner
- [ ] Domain registrar name, domain expiry date, and auto-renew status
- [ ] AWS account owner email and confirmation that billing alerts are set
- [ ] Razorpay account status: test/live, KYC status, settlement bank account last 4 digits only
- [ ] WhatsApp Business number and template status: approved/pending/not enabled
- [ ] Email sending status: SES verified/not enabled, sender email address
- [ ] Backup status: where backups are stored and how often they run
- [ ] A simple training session for owner/manager:
  - How to add/edit a member
  - How to record offline/cash payment
  - How to check online payments and expiry dates
  - How to add/edit plans and prices
  - How to see enquiries/free-trial requests
  - How to assign workout/diet plans, if used
  - How to reset a staff password and remove a staff login
  - What not to share: passwords, OTPs, API keys
- [ ] Support terms in writing: support hours, how to contact Mohan, response time, what is included, what costs extra
- [ ] A copy of this handover document and the signed acceptance checklist

Do **not** hand over a paper or WhatsApp message containing all passwords. The owner should store passwords in a password manager and keep 2FA recovery codes safely offline.

---

## 8. Free work vs paid work — always use a written agreement

Even if Mohan is doing this free, for learning, internship, friendship, or portfolio, write a simple agreement and get both sides to sign or confirm it on email/WhatsApp. Free work without writing creates the biggest misunderstandings.

The agreement should clearly say:

1. **Scope:** What website/features Mohan is providing, and what is not included.
2. **Price:** Free / one-time amount / monthly maintenance amount. Who pays AWS, domain, Razorpay fees, WhatsApp, and other third-party costs?
3. **Ownership:** Gym owns its business data, domain, Razorpay, AWS, Meta, and Google accounts.
4. **Software rights:** Is Mohan selling the software, giving the gym a licence to use it, or handing over full source code? See Section 9.
5. **Support:** Support period, timings, response time, and what happens after the free/support period ends.
6. **Changes:** Small text/photo/price changes vs new features. New features may cost extra or need extra time.
7. **Data responsibility:** Gym is responsible for correct member data, prices, policies, refunds, and legal compliance. Mohan is responsible for reasonable technical care as agreed.
8. **Payments and refunds:** Online money settles to the gym. Refund decisions are the gym's responsibility.
9. **Privacy:** Member data must not be sold or shared. Both sides will protect logins and personal data.
10. **Ending the arrangement:** How access is removed, how data is exported, and how long Mohan will help with transition.
11. **No false promises:** No guarantee of admissions, Google ranking, or uninterrupted service unless specifically agreed. Third-party services like AWS, Razorpay, and Meta can have outages or policy changes.

A one- or two-page simple agreement is enough for a small gym. If the amount becomes large, or source-code ownership is being transferred, take proper legal advice.

---

## 9. Giving website access vs selling the software

These are different things. Decide which one is happening and write it down.

| Option | What the gym gets | What Mohan keeps | Best for |
|---|---|---|---|
| **A. Website handover + support** | Live website, admin logins, gym-owned accounts, training, agreed support | Source code ownership, unless agreed otherwise; Mohan may reuse general skills/code patterns for other projects | Most small gyms. Simple and clear. |
| **B. Licence to use the software** | Right to use this website/software for this gym, possibly for one location/branch | Source code and right to sell/licence to others | If Mohan wants to offer the same system to other gyms. |
| **C. Full software sale** | Source code copy, documentation, and rights agreed in the sale agreement | Only the rights clearly kept in the agreement | Higher price. Needs clear written terms on resale, support, and future updates. |
| **D. Free/portfolio project** | Live website and admin access as agreed | Rights as agreed in writing, even if price is ₹0 | Learning/internship, but still needs scope and support limits. |

Questions to settle before handover:

- [ ] Can Mohan show this project in his portfolio/resume?
- [ ] Can Mohan reuse the code for another gym?
- [ ] Can the gym give the code to another developer for maintenance?
- [ ] If the gym opens a second branch, is that included or extra?
- [ ] Who owns the gym logo, photos, and written content? Normally the gym.
- [ ] Who owns member data? The gym, as the business collecting it. Mohan should access it only for agreed support.

---

## 10. Handover checklist

Tick each item only after it is actually checked.

### Accounts and ownership

- [ ] Domain is in the gym owner's registrar account
- [ ] Domain auto-renew is ON and expiry date is noted
- [ ] AWS account is in the gym owner's name/email
- [ ] AWS root MFA is ON; Mohan has separate IAM access only
- [ ] AWS billing alerts are set
- [ ] Razorpay account is in the gym's legal name and settles to the gym bank account
- [ ] Razorpay KYC/live status is confirmed
- [ ] Meta Business/WhatsApp account is owned by the gym
- [ ] WhatsApp number SIM is held by the gym
- [ ] Google Business Profile owner is the gym owner
- [ ] 2FA is ON for owner accounts

### Website content and settings

- [ ] Gym legal/display name, address, phone, email, and map link are correct
- [ ] Plans and prices are correct and approved by owner
- [ ] Timings and class schedule are correct
- [ ] Trainer names/photos/details are correct
- [ ] Logo and gym photos are approved by owner
- [ ] Refund, cancellation, pause, transfer, privacy, and terms policies are approved and visible
- [ ] Sample/demo data is removed or clearly separated from real data
- [ ] Free-trial/enquiry form reaches the correct gym contact

### Technical checks

- [ ] Website opens on `https://` domain without security warning
- [ ] Admin login works for owner
- [ ] Member registration and login work
- [ ] Password reset email works, if email is enabled
- [ ] WhatsApp OTP works, if WhatsApp is enabled
- [ ] Razorpay test payment works
- [ ] One small live payment test is completed with owner approval, if launching payments
- [ ] Payment confirmation email/WhatsApp/in-app message is received once, not multiple times
- [ ] Razorpay webhook shows successful delivery
- [ ] Database backup is running and backup location is known
- [ ] Server health check is OK
- [ ] Old friend-account server is migrated or a migration date is fixed in writing

### Training and support

- [ ] Owner/manager training is completed
- [ ] Support contact method and timings are agreed
- [ ] Monthly running costs are explained to owner
- [ ] Maintenance fee, if any, is agreed in writing
- [ ] Written agreement is signed/confirmed
- [ ] Acceptance sign-off below is completed

---

## 11. Acceptance sign-off

We confirm that the items ticked in the handover checklist were checked together. Any pending item is written below with a date to complete it.

**Gym name:** ________________________________________

**Live website URL:** ________________________________________

**Pending items, if any:**

1. ________________________________________________________________
2. ________________________________________________________________
3. ________________________________________________________________

**Monthly running costs explained:** Yes / No

**Support terms agreed:** Yes / No

**Written agreement signed/confirmed:** Yes / No

| Role | Name | Signature | Date |
|---|---|---|---|
| Gym owner |  |  |  |
| Gym manager, if present |  |  |  |
| Mohan |  |  |  |

---

## 12. Copy-paste WhatsApp script to send the gym

Copy the message below, fill the blanks, and send it to the gym owner. It asks for details without asking for passwords or OTPs.

```text
Hello Sir/Ma'am, I am preparing the gym website for final setup and handover. Please share the below details so I can set everything correctly in the gym's name.

1. Gym legal business name (as per GST/PAN/bank):
2. Gym display name for website:
3. Full gym address with PIN code:
4. Google Maps link:
5. Business email controlled by you:
6. Public phone number for website:
7. Domain name you prefer (example: rudragym.in). Please give 2 choices:
8. Do you already own a domain? If yes, which one?
9. Dedicated WhatsApp Business number for gym (new SIM preferred):
10. Membership plans and prices (plan name, duration, price, joining fee, what is included):
11. Gym timings for all 7 days:
12. Class schedule (class name, day, time, trainer):
13. Trainer names, photos, experience and specialisation:
14. Gym logo and clear gym photos:
15. Facilities available (parking, shower, locker, etc.):
16. Refund, cancellation, pause/freeze and transfer rules:
17. Free trial available? If yes, how many days and conditions?
18. Who should get admin access? Please share name, mobile, email and role (Owner/Manager/Trainer):

For Razorpay live payments, please keep these ready: business PAN, GST certificate if applicable, bank account details, cancelled cheque/bank statement if asked, and business/address proof. I will guide you to enter/upload these only inside Razorpay. Please do not send bank password, card PIN, OTP, or full document copies on WhatsApp.

Also, all accounts like domain, AWS server, Razorpay and WhatsApp Business should be created in the gym's name/email. I will be added only as admin/developer for setup and support. This way full control stays with you.

Please confirm these details, and then I will complete setup, testing and training.
Thank you.
```

### Short follow-up message if details are pending

```text
Hello Sir/Ma'am, gentle reminder for the website setup details. The main pending items are: [write pending items]. Once I receive these, I can finish the domain, payment, WhatsApp and admin setup and give you training. Please do not send any password or OTP on WhatsApp. Thank you.
```

---

## 13. Final advice for Mohan

- Do not launch live payments until prices, policies, domain/HTTPS, Razorpay live KYC, and one test payment are confirmed.
- Do not keep the gym's business on a friend's AWS account or on your personal accounts.
- Do not share or collect passwords/OTPs. Add users properly and use 2FA.
- Explain monthly costs before launch, not after the first bill.
- Even if the work is free, keep the scope, support period, and ownership in writing.
- Give training, tick the checklist together, and take sign-off. A clean handover protects your relationship with the gym.
