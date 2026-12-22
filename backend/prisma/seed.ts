import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEFAULT_SITE_CONFIG = {
  brandName: 'Rudra Gym',
  tagline: 'Disciplined Strength & Personal Coaching in Trichy',
  logoText: 'RUDRA GYM',
  theme: {
    primary: '#2563EB',
    primaryHover: '#1D4ED8',
    onPrimary: '#FFFFFF',
    secondary: '#60A5FA',
    accent: '#38BDF8',
    background: '#05070B',
    surface: '#0B101A',
    surfaceElevated: '#111827',
    text: '#F8FAFC',
    muted: '#94A3B8',
    border: 'rgba(148, 163, 184, 0.16)',
    headingFont: "'Barlow Condensed', system-ui, -apple-system, sans-serif",
    bodyFont: "'Barlow', system-ui, -apple-system, sans-serif",
    baseFontSize: 16,
    headingTracking: '-0.02em',
  },
  motion: {
    enabled: true,
    speed: 'normal',
    entrance: 'fade-up',
    hoverLift: true,
    smoothScroll: true,
    pressFeedback: true,
  },
  contact: {
    address: 'First Floor, HDFC Bank, Somarasampettai, Vayalur Road, Trichy, Tamil Nadu, India.',
    city: 'Trichy, Tamil Nadu',
    phones: ['9384722040', '8056610696'],
    whatsappNumber: '919384722040',
    whatsappPrefill:
      'Hello Coach Ajay, I would like to know more about Rudra Gym memberships and training.',
    coachName: 'Ajay',
    hours: {
      weekdays: 'Mon – Sat: 5:30 AM – 9:30 PM',
      sunday: 'Sunday: Contact gym for hours',
    },
    mapsQueryUrl:
      'https://www.google.com/maps/search/?api=1&query=HDFC+Bank+Somarasampettai+Vayalur+Road+Trichy+Tamil+Nadu',
  },
  socialLinks: {},
  navigation: [
    { label: 'Home', path: '/', visible: true },
    { label: 'About', path: '/about', visible: true },
    { label: 'Plans', path: '/plans', visible: true },
    { label: 'Trainers', path: '/trainers', visible: true },
    { label: 'Achievements', path: '/achievements', visible: true },
    { label: 'Reviews', path: '/reviews', visible: true },
    { label: 'Contact', path: '/contact', visible: true },
  ],
  hero: {
    eyebrow: 'Somarasampettai • Vayalur Road • Trichy',
    headline: 'Train With Purpose. Build Real Strength.',
    subheadline:
      'Rudra Gym brings structured strength training, modern equipment, and attentive guidance from Coach Ajay—built for consistent results at every fitness level.',
    primaryCtaLabel: 'Explore Plans',
    primaryCtaPath: '/plans',
    secondaryCtaLabel: 'Join Rudra Gym',
    secondaryCtaPath: '/register',
    heroImageUrl: '/images/hero-gym.jpg',
    stats: [
      { label: 'Head Coach', value: 'Ajay' },
      { label: 'Plan Durations', value: '1–12 Mo' },
      { label: 'Location', value: 'Vayalur Rd' },
      { label: 'Direct Support', value: '9384722040' },
    ],
  },
  about: {
    eyebrow: 'About Rudra Gym',
    title: 'A Focused Training Floor Built Around Discipline and Safety',
    description:
      'Located on the First Floor above HDFC Bank in Somarasampettai, Vayalur Road, Trichy, Rudra Gym is designed for people who value proper form, clean training equipment, and steady long-term progress.',
    mission:
      'Every member receives transparent membership tracking, body-composition & BMI monitoring in their private dashboard, and respectful guidance without shortcuts or exaggerated claims.',
    facilityImageUrl: '/images/about-facility.jpg',
    pillars: [
      {
        title: 'Structured Free Weights & Racks',
        description:
          'Dedicated Olympic lifting stations, squat racks, dumbbells, and benches arranged for safe spacing and smooth training flow.',
      },
      {
        title: 'Guided Form & Conditioning',
        description:
          'Coaching led by Coach Ajay with emphasis on safe movement mechanics, progressive overload, and sustainable habits.',
      },
      {
        title: 'Transparent Membership & Tracking',
        description:
          'Clear 1, 2, 3, 6, and 12-month plans, verified payment receipts, BMI & body-fat logs, and strictly private member medical records.',
      },
    ],
  },
  homeSections: [
    { id: 'hero', enabled: true, order: 1 },
    { id: 'highlights', enabled: true, order: 2 },
    { id: 'plansPreview', enabled: true, order: 3 },
    { id: 'coachSpotlight', enabled: true, order: 4 },
    { id: 'achievementsPreview', enabled: true, order: 5 },
    { id: 'reviewsPreview', enabled: true, order: 6 },
    { id: 'ctaBanner', enabled: true, order: 7 },
  ],
  footerNote:
    'Rudra Gym — First Floor, HDFC Bank, Somarasampettai, Vayalur Road, Trichy, Tamil Nadu, India.',
};

const DEFAULT_PLANS = [
  {
    slug: 'plan-1m',
    durationMonths: 1,
    label: '1 Month',
    tagline: 'Flexible monthly access to get started',
    priceInr: 1000,
    popular: false,
    displayOrder: 1,
    features: [
      'Full gym floor & free-weight access',
      'Member dashboard with BMI & weight log',
      'Verified digital payment receipt',
    ],
  },
  {
    slug: 'plan-2m',
    durationMonths: 2,
    label: '2 Months',
    tagline: 'Build a steady 8-week training habit',
    priceInr: 1800,
    popular: false,
    displayOrder: 2,
    features: [
      'Full gym floor & free-weight access',
      'BMI history & body-fat estimate tracking',
      'Expiry reminders before renewal',
    ],
  },
  {
    slug: 'plan-3m',
    durationMonths: 3,
    label: '3 Months',
    tagline: 'Quarterly commitment for measurable progress',
    priceInr: 2500,
    popular: true,
    displayOrder: 3,
    features: [
      'Full gym floor & conditioning zone access',
      'BMI, height/weight & body-fat tracking',
      'Online Razorpay renewal & receipt history',
    ],
  },
  {
    slug: 'plan-6m',
    durationMonths: 6,
    label: '6 Months',
    tagline: 'Half-year consistency with sustained momentum',
    priceInr: 4500,
    popular: false,
    displayOrder: 4,
    features: [
      'Uninterrupted 6-month membership access',
      'Private medical profile & safety notes',
      'Automated 7-day & 1-day expiry alerts',
    ],
  },
  {
    slug: 'plan-12m',
    durationMonths: 12,
    label: '1 Year',
    tagline: 'Full-year dedication to strength and longevity',
    priceInr: 8000,
    popular: false,
    displayOrder: 5,
    features: [
      '12 months continuous gym floor access',
      'Complete fitness metric & payment archive',
      'Direct support via Coach Ajay & front desk',
    ],
  },
];

const DEFAULT_EMAIL_TEMPLATES = [
  {
    key: 'welcome',
    name: 'Registration Welcome Email',
    subject: 'Welcome to Rudra Gym, {{fullName}}!',
    htmlBody:
      '<h2>Welcome to Rudra Gym</h2><p>Hi {{fullName}},</p><p>Your member account is ready. Sign in anytime to track your BMI, body-fat estimates, membership status, and receipts.</p><p>— Coach Ajay &amp; Rudra Gym Team</p>',
    textBody:
      'Welcome to Rudra Gym! Hi {{fullName}}, your member account is ready. Sign in to manage your profile and membership.',
  },
  {
    key: 'membership_confirmed',
    name: 'Membership Confirmation',
    subject: 'Your {{planLabel}} Membership is Active — Rudra Gym',
    htmlBody:
      '<h2>Membership Activated</h2><p>Hi {{fullName}},</p><p>Your <strong>{{planLabel}}</strong> membership is active from {{startDate}} to {{expiryDate}}.</p>',
    textBody:
      'Hi {{fullName}}, your {{planLabel}} membership is active from {{startDate}} to {{expiryDate}}.',
  },
  {
    key: 'payment_receipt',
    name: 'Payment Receipt',
    subject: 'Payment Receipt {{receiptNumber}} — Rudra Gym',
    htmlBody:
      '<h2>Payment Receipt</h2><p>Receipt: <strong>{{receiptNumber}}</strong></p><p>Amount: ₹{{amountInr}}</p><p>Plan: {{planLabel}}</p><p>Status: Verified</p>',
    textBody: 'Receipt {{receiptNumber}}: ₹{{amountInr}} verified for {{planLabel}}.',
  },
  {
    key: 'expiry_7d',
    name: 'Membership Expiry Reminder (7 Days)',
    subject: 'Your Rudra Gym Membership Expires in 7 Days',
    htmlBody:
      '<h2>7-Day Expiry Reminder</h2><p>Hi {{fullName}}, your membership expires on {{expiryDate}}. Renew early from your Member Dashboard to keep uninterrupted access.</p>',
    textBody: 'Hi {{fullName}}, your Rudra Gym membership expires on {{expiryDate}} (7 days left).',
  },
  {
    key: 'expiry_1d',
    name: 'Membership Expiry Reminder (1 Day)',
    subject: 'Final Reminder: Membership Expires Tomorrow — Rudra Gym',
    htmlBody:
      '<h2>Expires Tomorrow</h2><p>Hi {{fullName}}, your membership expires on {{expiryDate}}. Renew online via Razorpay anytime.</p>',
    textBody: 'Hi {{fullName}}, your Rudra Gym membership expires tomorrow ({{expiryDate}}).',
  },
  {
    key: 'renewal_confirmed',
    name: 'Renewal Confirmation',
    subject: 'Membership Renewed — Rudra Gym',
    htmlBody:
      '<h2>Renewal Confirmed</h2><p>Hi {{fullName}}, your membership has been extended to {{expiryDate}}.</p>',
    textBody: 'Hi {{fullName}}, your Rudra Gym membership is renewed until {{expiryDate}}.',
  },
  {
    key: 'password_reset',
    name: 'Password Reset',
    subject: 'Reset Your Rudra Gym Password',
    htmlBody:
      '<h2>Password Reset</h2><p>Use this link to reset your password (expires in 30 minutes):</p><p><a href="{{resetUrl}}">{{resetUrl}}</a></p>',
    textBody: 'Reset your password (expires in 30 min): {{resetUrl}}',
  },
  {
    key: 'announcement',
    name: 'Admin Announcement',
    subject: '{{title}} — Rudra Gym',
    htmlBody: '<h2>{{title}}</h2><p>{{message}}</p>',
    textBody: '{{title}}\n\n{{message}}',
  },
];

async function main() {
  const adminEmail = (process.env.SEED_SUPER_ADMIN_EMAIL || 'admin@rudragym.local').toLowerCase();
  const adminPhone = process.env.SEED_SUPER_ADMIN_PHONE || '9384722040';
  const adminPassword = process.env.SEED_SUPER_ADMIN_PASSWORD || 'ChangeMeImmediately#2026';
  const adminName = process.env.SEED_SUPER_ADMIN_NAME || 'Coach Ajay';

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      fullName: adminName,
      email: adminEmail,
      phone: adminPhone,
      role: Role.SUPER_ADMIN,
      passwordHash,
      isActive: true,
    },
  });

  // Seed default 5 membership plans (prices editable only by Super Admin)
  for (const plan of DEFAULT_PLANS) {
    await prisma.membershipPlan.upsert({
      where: { slug: plan.slug },
      update: {},
      create: plan,
    });
  }

  // Seed Head Coach Ajay trainer record (zero fabricated credentials/awards)
  const existingAjay = await prisma.trainerProfile.findFirst({ where: { isHeadCoach: true } });
  if (!existingAjay) {
    await prisma.trainerProfile.create({
      data: {
        userId: superAdmin.id,
        name: 'Coach Ajay',
        role: 'Head Coach',
        specialty: 'Strength Training, Lifting Mechanics & Conditioning',
        bio: 'Leading daily floor coaching and member guidance at Rudra Gym, Somarasampettai, Trichy. Focused on safe technique, steady progression, and disciplined routines.',
        imageUrl: '/images/coach-training.jpg',
        isHeadCoach: true,
        active: true,
        displayOrder: 1,
      },
    });
  }

  // Seed email templates
  for (const tpl of DEFAULT_EMAIL_TEMPLATES) {
    await prisma.emailTemplate.upsert({
      where: { key: tpl.key },
      update: {},
      create: {
        ...tpl,
        updatedById: superAdmin.id,
      },
    });
  }

  // Seed published & draft website config
  await prisma.websiteConfig.upsert({
    where: { id: 'published' },
    update: {},
    create: {
      id: 'published',
      status: 'PUBLISHED',
      configJson: DEFAULT_SITE_CONFIG,
      updatedById: superAdmin.id,
      publishedAt: new Date(),
    },
  });

  await prisma.websiteConfig.upsert({
    where: { id: 'draft' },
    update: {},
    create: {
      id: 'draft',
      status: 'DRAFT',
      configJson: DEFAULT_SITE_CONFIG,
      updatedById: superAdmin.id,
    },
  });

  const existingVersion = await prisma.websiteConfigVersion.findFirst({
    where: { versionNumber: 1 },
  });
  if (!existingVersion) {
    await prisma.websiteConfigVersion.create({
      data: {
        versionNumber: 1,
        configJson: DEFAULT_SITE_CONFIG,
        note: 'Initial default published theme and layout',
        createdById: superAdmin.id,
      },
    });
  }

  console.log('Seed completed cleanly. Super Admin email:', adminEmail);
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
