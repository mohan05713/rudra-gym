import type { SiteConfig } from '../types/site';

export const defaultSiteConfig: SiteConfig = {
  brandName: 'Rudra Gym',
  tagline: 'Disciplined Strength & Personal Coaching in Trichy',
  logoText: 'RUDRA GYM',
  theme: {
    primary: '#F97316',
    primaryHover: '#EA580C',
    secondary: '#FB923C',
    accent: '#22C55E',
    background: '#090C12',
    surface: '#111622',
    surfaceElevated: '#171E2E',
    text: '#F8FAFC',
    muted: '#94A3B8',
    border: 'rgba(255, 255, 255, 0.1)',
    headingFont: "'Barlow Condensed', system-ui, -apple-system, sans-serif",
    bodyFont: "'Barlow', system-ui, -apple-system, sans-serif",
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
  plans: [
    {
      id: 'plan-1m',
      durationMonths: 1,
      label: '1 Month',
      tagline: 'Flexible monthly access to get started',
      priceInr: null,
      priceNote: 'Admin-managed pricing',
      features: [
        'Full gym floor & free-weight access',
        'Member dashboard with BMI & weight log',
        'Verified digital payment receipt',
      ],
      active: true,
    },
    {
      id: 'plan-2m',
      durationMonths: 2,
      label: '2 Months',
      tagline: 'Build a steady 8-week training habit',
      priceInr: null,
      priceNote: 'Admin-managed pricing',
      features: [
        'Full gym floor & free-weight access',
        'BMI history & body-fat estimate tracking',
        'Expiry reminders before renewal',
      ],
      active: true,
    },
    {
      id: 'plan-3m',
      durationMonths: 3,
      label: '3 Months',
      tagline: 'Quarterly commitment for measurable progress',
      priceInr: null,
      priceNote: 'Admin-managed pricing',
      popular: true,
      features: [
        'Full gym floor & conditioning zone access',
        'BMI, height/weight & body-fat tracking',
        'Online Razorpay renewal & receipt history',
      ],
      active: true,
    },
    {
      id: 'plan-6m',
      durationMonths: 6,
      label: '6 Months',
      tagline: 'Half-year consistency with sustained momentum',
      priceInr: null,
      priceNote: 'Admin-managed pricing',
      features: [
        'Uninterrupted 6-month membership access',
        'Private medical profile & safety notes',
        'Automated 7-day & 1-day expiry alerts',
      ],
      active: true,
    },
    {
      id: 'plan-12m',
      durationMonths: 12,
      label: '1 Year',
      tagline: 'Full-year dedication to strength and longevity',
      priceInr: null,
      priceNote: 'Admin-managed pricing',
      features: [
        '12 months continuous gym floor access',
        'Complete fitness metric & payment archive',
        'Direct support via Coach Ajay & front desk',
      ],
      active: true,
    },
  ],
  trainers: [
    {
      id: 'trainer-ajay',
      name: 'Coach Ajay',
      role: 'Head Coach',
      specialty: 'Strength Training, Lifting Mechanics & Conditioning',
      bio: 'Leading daily floor coaching and member guidance at Rudra Gym, Somarasampettai, Trichy. Focused on safe technique, steady progression, and disciplined routines.',
      imageUrl: '/images/coach-training.jpg',
      isHeadCoach: true,
    },
  ],
  // Kept empty until Super Admin publishes verified records in Phase 13 (never fabricated)
  achievements: [],
  // Kept empty until verified members submit & approve reviews in Phase 16 (never fabricated)
  reviews: [],
  footerNote:
    'Rudra Gym — First Floor, HDFC Bank, Somarasampettai, Vayalur Road, Trichy, Tamil Nadu, India.',
};
