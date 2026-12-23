import { BadgeCheck, Eye, EyeOff, ShieldAlert, UserPlus } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { VerificationPanel } from '../components/member/VerificationPanel';
import { useAuth } from '../context/useAuth';
import type { AuthUser } from '../types/auth';
import { useSiteConfig } from '../context/useSiteConfig';

const TODAY = new Date().toISOString().slice(0, 10);

export function RegisterPage() {
  const { config } = useSiteConfig();
  const { register, user, refreshUser } = useAuth();
  const [registeredUser, setRegisteredUser] = useState<AuthUser | null>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedPlanId = searchParams.get('plan') ?? '';

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [selectedPlan, setSelectedPlan] = useState(preselectedPlanId);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !email.trim() || !dateOfBirth || !password) {
      toast.error('Please complete all required member registration fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error('Please enter a valid email address.');
      return;
    }
    const normalizedPhone = phone.replace(/[\s-]/g, '');
    if (!/^\+?[0-9]{8,15}$/.test(normalizedPhone)) {
      toast.error('Please enter a valid phone number (digits only, optional +).');
      return;
    }
    if (new Date(dateOfBirth) >= new Date()) {
      toast.error('Date of birth must be in the past.');
      return;
    }
    if (password.length < 8 || password.length > 72) {
      toast.error('Password must be between 8 and 72 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      toast.error('Please confirm the gym terms to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: normalizedPhone,
        dateOfBirth,
        password,
      });
      toast.success('Welcome to Rudra Gym! Your member account has been created.');
      // Stay on a success screen so the member can verify email/WhatsApp
      // right away instead of discovering it later on the dashboard.
      setRegisteredUser(created);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (registeredUser) {
    const currentUser = user ?? registeredUser;
    return (
      <section className="mx-auto flex min-h-[calc(100dvh-14rem)] max-w-7xl items-center justify-center px-4 py-14 sm:px-6 lg:px-8">
        <div className="w-full max-w-xl space-y-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xl sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <BadgeCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-3xl font-bold uppercase">Account Created</h1>
              <p className="text-xs text-[var(--color-muted)]">
                Welcome to Rudra Gym, {currentUser.fullName}. We have emailed a verification link
                to {currentUser.email} — verify your email and WhatsApp number below, or do it
                later from your dashboard.
              </p>
            </div>
          </div>
          <VerificationPanel user={currentUser} onVerified={refreshUser} />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                navigate(
                  selectedPlan
                    ? `/dashboard?tab=membership&plan=${encodeURIComponent(selectedPlan)}`
                    : '/dashboard',
                )
              }
              className="btn-press inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
            >
              {selectedPlan ? 'Continue to Membership Plans' : 'Go to My Dashboard'}
            </button>
            <Link
              to="/plans"
              className="btn-press inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-semibold text-white hover:bg-white/5"
            >
              View Plans
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-14rem)] max-w-7xl items-center justify-center px-4 py-14 sm:px-6 lg:px-8">
      <div className="w-full max-w-xl rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xl sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-bold uppercase">Member Registration</h1>
            <p className="text-xs text-[var(--color-muted)]">
              Create your Rudra Gym member account
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-white">
                Full Name <span className="text-[var(--color-primary)]">*</span>
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-sm font-medium text-white">
                Phone Number <span className="text-[var(--color-primary)]">*</span>
              </label>
              <input
                id="reg-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                maxLength={15}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-white">
                Email Address <span className="text-[var(--color-primary)]">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                maxLength={150}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
              />
            </div>

            <div>
              <label htmlFor="reg-dob" className="block text-sm font-medium text-white">
                Date of Birth <span className="text-[var(--color-primary)]">*</span>
              </label>
              <input
                id="reg-dob"
                type="date"
                required
                max={TODAY}
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-plan" className="block text-sm font-medium text-white">
              Preferred Membership Duration (Optional)
            </label>
            <select
              id="reg-plan"
              value={selectedPlan}
              onChange={(e) => setSelectedPlan(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white"
            >
              <option value="">Decide inside dashboard after login</option>
              {config.plans
                .filter((p) => p.active)
                .map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.label}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-white">
                Password <span className="text-[var(--color-primary)]">*</span>
              </label>
              <div className="relative mt-1.5">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] pr-12 pl-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-1.5 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--color-muted)] hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-medium text-white">
                Confirm Password <span className="text-[var(--color-primary)]">*</span>
              </label>
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--color-muted)]">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
            />
            <span>
              I agree to the{' '}
              <Link to="/terms" target="_blank" className="font-semibold text-[var(--color-secondary)] hover:underline">
                Terms &amp; Conditions
              </Link>
              ,{' '}
              <Link to="/privacy" target="_blank" className="font-semibold text-[var(--color-secondary)] hover:underline">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link to="/refund" target="_blank" className="font-semibold text-[var(--color-secondary)] hover:underline">
                Refund Policy
              </Link>{' '}
              and register as a Rudra Gym Member. Medical information entered later remains
              strictly private and does not serve as automated medical clearance.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="btn-press inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Creating Account...' : 'Create Member Account'}</span>
          </button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-3 text-xs text-[var(--color-muted)]">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]"
            aria-hidden="true"
          />
          <span>
            Public registration creates standard <strong>Member</strong> accounts only. Super Admin
            and staff roles can never be registered publicly.
          </span>
        </div>

        <p className="mt-5 text-center text-sm text-[var(--color-muted)]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[var(--color-primary)] hover:underline">
            Sign in here
          </Link>
        </p>
      </div>
    </section>
  );
}
