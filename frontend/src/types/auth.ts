export type UserRole = 'SUPER_ADMIN' | 'MANAGER' | 'TRAINER' | 'MEMBER';

export interface AuthUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string | null;
  address: string | null;
  profileImageUrl: string | null;
  isActive: boolean;
  /** ISO timestamp when the email was verified, or null if not yet verified. */
  emailVerifiedAt?: string | null;
  /** ISO timestamp when the phone was verified via WhatsApp OTP, or null. */
  phoneVerifiedAt?: string | null;
  /** Legacy boolean some backend builds return instead of emailVerifiedAt. */
  emailVerified?: boolean;
  phoneVerified?: boolean;
  createdAt?: string;
}

/** True when the account email is verified (accepts both payload shapes). */
export function isEmailVerified(user: AuthUser | null | undefined): boolean {
  return Boolean(user && (user.emailVerifiedAt || user.emailVerified));
}

/** True when the account phone is verified (accepts both payload shapes). */
export function isPhoneVerified(user: AuthUser | null | undefined): boolean {
  return Boolean(user && (user.phoneVerifiedAt || user.phoneVerified));
}

export interface BodyMetricEntry {
  id: string;
  heightCm: number;
  weightKg: number;
  bmi: number;
  bmiCategory: string;
  bodyFatEstimate: number | null;
  notes: string | null;
  recordedAt: string;
}

export interface MedicalRecordData {
  conditions: string;
  injuries: string;
  medications: string;
  allergies: string;
  limitations: string;
  restrictions: string;
  emergencyName: string;
  emergencyPhone: string;
  notes: string;
  consentAccepted: boolean;
  consentAt: string | null;
  updatedAt: string | null;
}

export interface MonthlyFinancialSummary {
  monthKey: string;
  totalRevenue: number;
  monthlyGymRent: number;
  rentSource: 'RECURRING_SETTING' | 'MANUAL_ENTRY' | 'NONE';
  manualRentEntriesIgnoredForDoubleCount: number;
  otherExpenses: number;
  totalExpenses: number;
  netProfit: number;
  categoryTotals: Record<string, number>;
}

export interface PeriodSummary {
  label: string;
  totalRevenue: number;
  monthlyGymRent: number;
  otherExpenses: number;
  totalExpenses: number;
  netProfit: number;
}
