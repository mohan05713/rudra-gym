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
}

export interface TrainerProfile {
  id: string;
  name: string;
  role: string;
  specialty: string;
  bio: string;
  imageUrl: string;
  isHeadCoach?: boolean;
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

export interface SiteConfig {
  brandName: string;
  tagline: string;
  logoText: string;
  theme: ThemeTokens;
  contact: {
    address: string;
    city: string;
    phones: string[];
    whatsappNumber: string;
    whatsappPrefill: string;
    coachName: string;
    hours: {
      weekdays: string;
      sunday: string;
    };
    mapsQueryUrl: string;
  };
  socialLinks: {
    instagram?: string;
    youtube?: string;
    facebook?: string;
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
    facilityImageUrl: string;
    pillars: { title: string; description: string }[];
  };
  homeSections: HomeSectionConfig[];
  plans: MembershipPlan[];
  trainers: TrainerProfile[];
  achievements: CoachAchievement[];
  reviews: MemberReview[];
  footerNote: string;
}
