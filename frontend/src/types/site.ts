export type HomeSectionId =
  | 'hero'
  | 'highlights'
  | 'plansPreview'
  | 'coachSpotlight'
  | 'achievementsPreview'
  | 'reviewsPreview'
  | 'ctaBanner';

export interface ThemeTokens {
  primary: string;
  primaryHover: string;
  onPrimary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  muted: string;
  border: string;
  headingFont: string;
  bodyFont: string;
  baseFontSize: number; // e.g., 16
  headingTracking: string; // e.g., -0.02em
}

export interface MotionSettings {
  enabled: boolean;
  speed: 'fast' | 'normal' | 'relaxed';
  entrance: 'fade-up' | 'fade' | 'scale';
  hoverLift: boolean;
  smoothScroll: boolean;
  pressFeedback: boolean;
}

export interface NavItem {
  label: string;
  path: string;
  visible: boolean;
}

export interface MembershipPlan {
  id: string;
  durationMonths: 1 | 2 | 3 | 6 | 12;
  label: string;
  tagline: string;
  priceInr: number | null;
  priceNote: string;
  popular?: boolean;
  features: string[];
  active: boolean;
  displayOrder?: number;
}

export interface TrainerProfile {
  id: string;
  name: string;
  role: string;
  specialty: string;
  bio: string;
  imageUrl: string;
  isHeadCoach?: boolean;
  active?: boolean;
  displayOrder?: number;
}

export interface CoachAchievement {
  id: string;
  title: string;
  competitionName: string;
  category: string;
  awardOrMedal: string;
  date: string;
  description: string;
  photoUrl?: string;
  certificateUrl?: string;
  published: boolean;
  displayOrder: number;
}

export interface MemberReview {
  id: string;
  memberName: string;
  rating: number;
  comment: string;
  createdAt: string;
  verifiedMember: boolean;
  approved: boolean;
}

export interface HomeSectionConfig {
  id: HomeSectionId;
  enabled: boolean;
  order: number;
}

export interface LineTextStyle {
  color?: string;
  fontFamily?: string;
  fontSizePx?: number;
}

export interface HomeLineStyles {
  heroEyebrow?: LineTextStyle;
  heroHeadline?: LineTextStyle;
  heroSubheadline?: LineTextStyle;
  heroPrimaryBtnBg?: string;
  heroPrimaryBtnText?: string;
  heroSecondaryBtnBg?: string;
  heroSecondaryBtnText?: string;
  highlightsEyebrow?: LineTextStyle;
  highlightsHeadline?: LineTextStyle;
  plansEyebrow?: LineTextStyle;
  plansHeadline?: LineTextStyle;
  plansSubheadline?: LineTextStyle;
  coachEyebrow?: LineTextStyle;
  coachHeadline?: LineTextStyle;
  achievementsEyebrow?: LineTextStyle;
  achievementsHeadline?: LineTextStyle;
  reviewsEyebrow?: LineTextStyle;
  reviewsHeadline?: LineTextStyle;
  ctaEyebrow?: LineTextStyle;
  ctaHeadline?: LineTextStyle;
  ctaSubtext?: LineTextStyle;
}

export interface GymOffer {
  id: string;
  title: string;
  description: string;
  badge: string;
  ctaLabel: string;
  ctaPath: string;
  active: boolean;
  /** YYYY-MM-DD, empty = no start bound. */
  validFrom: string;
  /** YYYY-MM-DD, empty = no end bound. */
  validUntil: string;
  displayOrder: number;
}

export interface PolicyDoc {
  title: string;
  /** Plain text; blank lines separate paragraphs. Never rendered as HTML. */
  body: string;
}

export interface SitePolicies {
  terms: PolicyDoc;
  privacy: PolicyDoc;
  refund: PolicyDoc;
}

export interface SiteConfig {
  brandName: string;
  tagline: string;
  logoText: string;
  logoSubtext: string;
  logoImageUrl?: string;
  faviconUrl?: string;
  navLoginLabel: string;
  navJoinLabel: string;
  showNavPhone: boolean;
  theme: ThemeTokens;
  motion: MotionSettings;
  contact: {
    address: string;
    city: string;
    email: string;
    phones: string[];
    whatsappNumber: string;
    whatsappLabel: string;
    whatsappPrefill: string;
    coachName: string;
    hours: {
      weekdays: string;
      saturday?: string;
      sunday: string;
      note?: string;
    };
    mapsQueryUrl: string;
  };
  socialLinks: {
    instagram?: string;
    youtube?: string;
    facebook?: string;
    twitter?: string;
  };
  navigation: NavItem[];
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    primaryCtaLabel: string;
    primaryCtaPath: string;
    secondaryCtaLabel: string;
    secondaryCtaPath: string;
    heroImageUrl: string;
    stats: { label: string; value: string }[];
  };
  about: {
    eyebrow: string;
    title: string;
    description: string;
    mission: string;
    philosophyHeading: string;
    facilityImageUrl: string;
    pillars: { title: string; description: string }[];
  };
  homeCopy: {
    highlightsEyebrow: string;
    highlightsHeadline: string;
    highlightsLinkLabel: string;
    plansEyebrow: string;
    plansHeadline: string;
    plansSubheadline: string;
    plansCtaLabel: string;
    plansCardButtonLabel: string;
    coachEyebrow: string;
    coachHeadlinePrefix: string;
    coachPrimaryCta: string;
    coachSecondaryCta: string;
    achievementsEyebrow: string;
    achievementsHeadline: string;
    achievementsLinkLabel: string;
    achievementsEmptyTitle: string;
    achievementsEmptyText: string;
    reviewsEyebrow: string;
    reviewsHeadline: string;
    reviewsLinkLabel: string;
    reviewsEmptyTitle: string;
    reviewsEmptyText: string;
    ctaEyebrow: string;
    ctaHeadline: string;
    ctaSubtext: string;
    ctaCallPrefix: string;
    ctaRegisterLabel: string;
  };
  lineStyles?: HomeLineStyles;
  footer: {
    exploreHeading: string;
    portalHeading: string;
    contactHeading: string;
    copyrightText: string;
    note: string;
  };
  homeSections: HomeSectionConfig[];
  plans: MembershipPlan[];
  trainers: TrainerProfile[];
  achievements: CoachAchievement[];
  reviews: MemberReview[];
  offers: GymOffer[];
  policies: SitePolicies;
  footerNote: string;
}
