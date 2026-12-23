import { Dialog } from '@base-ui/react/dialog';
import {
  Activity,
  Apple,
  Bell,
  Camera,
  CreditCard,
  FileHeart,
  LogOut,
  Printer,
  ShieldCheck,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { AutopayPanel } from '../components/member/AutopayPanel';
import { MemberPlansPanel } from '../components/member/MemberPlansPanel';
import { VerificationPanel } from '../components/member/VerificationPanel';
import { useAuth } from '../context/useAuth';
import { useSiteConfig } from '../context/useSiteConfig';
import { apiRequest } from '../services/api';
import { loadRazorpayScript } from '../services/razorpay';
import type { BodyMetricEntry, MedicalRecordData } from '../types/auth';
import type { MembershipPlan } from '../types/site';

type MemberTab =
  | 'overview'
  | 'profile'
  | 'metrics'
  | 'membership'
  | 'plans'
  | 'payments'
  | 'medical'
  | 'reviews'
  | 'notifications';

interface SubscriptionRecord {
  id: string;
  status: string;
  startDate: string;
  expiryDate: string;
  source: string;
  plan: MembershipPlan;
}

interface PaymentRecord {
  id: string;
  amountInr: number;
  status: string;
  receiptNumber: string;
  paymentMethod: string;
  paidAt: string | null;
  createdAt: string;
  plan: { label: string; durationMonths: number };
}

interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface ReviewRecord {
  id: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

const EMPTY_MEDICAL: MedicalRecordData = {
  conditions: '',
  injuries: '',
  medications: '',
  allergies: '',
  limitations: '',
  restrictions: '',
  emergencyName: '',
  emergencyPhone: '',
  notes: '',
  consentAccepted: false,
  consentAt: null,
  updatedAt: null,
};

export function MemberDashboard() {
  const { user, logout, refreshUser } = useAuth();
  const { config } = useSiteConfig();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const preselectedPlanId = searchParams.get('plan');
  const [activeTab, setActiveTab] = useState<MemberTab>(
    requestedTab &&
      ['overview', 'profile', 'metrics', 'membership', 'plans', 'payments', 'medical', 'reviews', 'notifications'].includes(
        requestedTab,
      )
      ? (requestedTab as MemberTab)
      : 'overview',
  );
  const [payingPlanId, setPayingPlanId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [metrics, setMetrics] = useState<BodyMetricEntry[]>([]);
  const [medical, setMedical] = useState<MedicalRecordData>(EMPTY_MEDICAL);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRecord | null>(null);

  // Profile form
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [dob, setDob] = useState(user?.dateOfBirth ?? '');
  const [address, setAddress] = useState(user?.address ?? '');

  // Metrics form (BMI calculator)
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [metricNotes, setMetricNotes] = useState('');

  // Review form
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [subRes, payRes, metRes, medRes, revRes, notRes] = await Promise.allSettled([
        apiRequest<{ subscriptions: SubscriptionRecord[] }>('/member/memberships'),
        apiRequest<{ payments: PaymentRecord[] }>('/member/payments'),
        apiRequest<{ metrics: BodyMetricEntry[] }>('/member/metrics'),
        apiRequest<{ medical: MedicalRecordData }>('/member/medical'),
        apiRequest<{ reviews: ReviewRecord[] }>('/member/reviews'),
        apiRequest<{ notifications: NotificationRecord[] }>('/member/notifications'),
      ]);
      if (subRes.status === 'fulfilled') setSubscriptions(subRes.value.subscriptions ?? []);
      if (payRes.status === 'fulfilled') setPayments(payRes.value.payments ?? []);
      if (metRes.status === 'fulfilled') setMetrics(metRes.value.metrics ?? []);
      if (medRes.status === 'fulfilled' && medRes.value.medical) setMedical(medRes.value.medical);
      if (revRes.status === 'fulfilled') setReviews(revRes.value.reviews ?? []);
      if (notRes.status === 'fulfilled') setNotifications(notRes.value.notifications ?? []);
      const failed = [subRes, payRes, metRes, medRes, revRes, notRes].filter(
        (r) => r.status === 'rejected',
      );
      if (failed.length === 6) {
        const first = failed[0] as PromiseRejectedResult;
        toast.error(
          first.reason instanceof Error
            ? first.reason.message
            : 'Failed to load member dashboard data.',
        );
      } else if (failed.length > 0) {
        toast.error('Some dashboard sections could not be loaded. Please refresh to retry.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone);
      setDob(user.dateOfBirth ?? '');
      setAddress(user.address ?? '');
    }
  }, [user]);

  const activeSub = subscriptions.find((s) => s.status === 'ACTIVE') ?? subscriptions[0] ?? null;
  const latestMetric = metrics[0] ?? null;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const liveBmiPreview = (() => {
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!h || !w || h <= 0 || w <= 0) return null;
    const bmi = Math.round((w / ((h / 100) * (h / 100))) * 10) / 10;
    const cat =
      bmi < 18.5
        ? 'Underweight'
        : bmi < 25
          ? 'Normal weight'
          : bmi < 30
            ? 'Overweight'
            : 'Obese';
    return { bmi, cat };
  })();

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const normalizedPhone = phone.replace(/[\s-]/g, '');
    if (!/^\+?[0-9]{8,15}$/.test(normalizedPhone)) {
      toast.error('Enter a valid phone number (digits only, optional +).');
      return;
    }
    try {
      await apiRequest('/member/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: normalizedPhone,
          dateOfBirth: dob || null,
          address: address.trim() || null,
        }),
      });
      await refreshUser();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      await apiRequest('/member/avatar', { method: 'POST', body: formData });
      await refreshUser();
      toast.success('Profile picture updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Avatar upload failed.');
    }
  };

  const handleAddMetric = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/member/metrics', {
        method: 'POST',
        body: JSON.stringify({
          heightCm: Number(heightCm),
          weightKg: Number(weightKg),
          bodyFatEstimate: bodyFat ? Number(bodyFat) : null,
          notes: metricNotes.trim() || null,
        }),
      });
      setHeightCm('');
      setWeightKg('');
      setBodyFat('');
      setMetricNotes('');
      toast.success('Height, weight & BMI logged.');
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save body metric.');
    }
  };

  const handleDeleteMetric = async (id: string) => {
    try {
      await apiRequest(`/member/metrics/${id}`, { method: 'DELETE' });
      toast.success('Metric removed.');
      setMetrics((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete metric.');
    }
  };

  const handleSaveMedical = async (e: FormEvent) => {
    e.preventDefault();
    if (!medical.consentAccepted) {
      toast.error('Please accept the medical declaration & privacy consent.');
      return;
    }
    try {
      await apiRequest('/member/medical', {
        method: 'PUT',
        body: JSON.stringify(medical),
      });
      toast.success('Private medical information encrypted and saved.');
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save medical record.');
    }
  };

  const handlePurchasePlan = async (planId: string) => {
    if (payingPlanId) return; // prevent duplicate orders from double-clicks
    setPayingPlanId(planId);
    try {
      const order = await apiRequest<{
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
        planLabel: string;
      }>('/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      });

      if (!order.orderId || !order.keyId || !order.amount || !order.currency) {
        toast.error('Payment could not be started. Please contact the gym front desk.');
        setPayingPlanId(null);
        return;
      }

      const ok = await loadRazorpayScript();
      if (!ok || !window.Razorpay) {
        toast.error('Could not load Razorpay Checkout. Check your connection and try again.');
        setPayingPlanId(null);
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: config.brandName,
        description: `${order.planLabel} Membership`,
        order_id: order.orderId,
        prefill: {
          name: user?.fullName,
          email: user?.email,
          contact: user?.phone,
        },
        theme: { color: config.theme.primary },
        modal: {
          ondismiss: () => {
            setPayingPlanId(null);
            toast.info('Payment cancelled. No amount was charged.');
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await apiRequest('/payments/verify', {
              method: 'POST',
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            toast.success('Payment verified! Membership activated.');
            loadData();
          } catch (verifyErr) {
            toast.error(
              verifyErr instanceof Error
                ? `Payment received but verification failed: ${verifyErr.message} Please contact the front desk with your payment ID.`
                : 'Server payment verification failed. Please contact the front desk.',
            );
          } finally {
            setPayingPlanId(null);
          }
        },
      });
      rzp.on('payment.failed', () => {
        setPayingPlanId(null);
        toast.error('Payment failed. No amount was charged — please try again.');
      });
      rzp.open();
    } catch (err) {
      setPayingPlanId(null);
      toast.error(err instanceof Error ? err.message : 'Could not initiate payment.');
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/member/reviews', {
        method: 'POST',
        body: JSON.stringify({ rating, comment: reviewComment.trim() }),
      });
      setReviewComment('');
      toast.success('Review submitted for admin approval.');
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit review.');
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await apiRequest(`/member/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const chartData = [...metrics]
    .reverse()
    .map((m) => ({
      date: m.recordedAt.slice(5, 10),
      bmi: m.bmi,
      weightKg: m.weightKg,
    }));

  const tabs: { id: MemberTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'metrics', label: 'BMI & Tracking', icon: Activity },
    { id: 'membership', label: 'Membership', icon: CreditCard },
    { id: 'plans', label: 'Workout & Diet', icon: Apple },
    { id: 'payments', label: 'Receipts', icon: Printer },
    { id: 'medical', label: 'Medical Info', icon: FileHeart },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'notifications', label: `Alerts${unreadCount ? ` (${unreadCount})` : ''}`, icon: Bell },
  ];

  return (
    <div className="min-h-dvh bg-[var(--color-bg)] text-[var(--color-text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/" className="font-display text-2xl font-bold tracking-tight uppercase">
              {config.logoText}
            </Link>
            <span className="hidden rounded-full bg-[var(--color-primary)]/15 px-2.5 py-0.5 text-xs font-semibold text-[var(--color-secondary)] sm:inline">
              Member Portal
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-[var(--color-muted)] sm:inline">
              {user?.fullName}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/5"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        <aside className="lg:col-span-3">
          <nav
            aria-label="Member dashboard sections"
            className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 lg:flex-col"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`btn-press flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-sm font-medium ${
                    activeTab === tab.id
                      ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold'
                      : 'text-[var(--color-muted)] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6 lg:col-span-9">
          {user && <VerificationPanel user={user} onVerified={refreshUser} />}
          {loading ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center text-sm text-[var(--color-muted)]">
              Loading your dashboard...
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                      <p className="text-xs font-medium tracking-wider text-[var(--color-muted)] uppercase">
                        Membership Status
                      </p>
                      <p className="font-display mt-1 text-3xl font-bold uppercase text-white">
                        {activeSub ? activeSub.status : 'No Active Plan'}
                      </p>
                      {activeSub && (
                        <p className="tabular-nums mt-1 text-xs text-[var(--color-muted)]">
                          Expires: {activeSub.expiryDate.slice(0, 10)}
                        </p>
                      )}
                    </div>
                    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                      <p className="text-xs font-medium tracking-wider text-[var(--color-muted)] uppercase">
                        Latest BMI
                      </p>
                      <p className="font-display tabular-nums mt-1 text-3xl font-bold text-white">
                        {latestMetric ? latestMetric.bmi : '—'}
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-accent)]">
                        {latestMetric ? latestMetric.bmiCategory : 'Log height & weight'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                      <p className="text-xs font-medium tracking-wider text-[var(--color-muted)] uppercase">
                        Latest Weight
                      </p>
                      <p className="font-display tabular-nums mt-1 text-3xl font-bold text-white">
                        {latestMetric ? `${latestMetric.weightKg} kg` : '—'}
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-muted)]">
                        Body fat: {latestMetric?.bodyFatEstimate ? `${latestMetric.bodyFatEstimate}%` : 'Not logged'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                    <h2 className="font-display text-2xl font-bold uppercase">Quick Actions</h2>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveTab('metrics')}
                        className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)]"
                      >
                        Log Weight &amp; BMI
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('membership')}
                        className="btn-press min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-white hover:bg-white/5"
                      >
                        Buy / Renew Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('plans')}
                        className="btn-press min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-white hover:bg-white/5"
                      >
                        My Workout &amp; Diet Plans
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('medical')}
                        className="btn-press min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-white hover:bg-white/5"
                      >
                        Update Private Medical Info
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'profile' && (
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h2 className="font-display text-2xl font-bold uppercase">Personal Profile</h2>
                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    {user?.profileImageUrl ? (
                      <img
                        src={user.profileImageUrl}
                        alt={user.fullName}
                        className="h-20 w-20 rounded-2xl object-cover border border-[var(--color-border)]"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--color-surface-elevated)] text-2xl font-bold text-[var(--color-primary)]">
                        {user?.fullName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <label className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2 text-xs font-semibold text-white hover:border-[var(--color-primary)]">
                      <Camera className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>Upload Profile Picture</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarUpload} />
                    </label>
                  </div>

                  <form onSubmit={handleSaveProfile} className="mt-6 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-white">Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-white">Phone</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-white">Email (Read-only)</label>
                      <input
                        type="email"
                        disabled
                        value={user?.email ?? ''}
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/50 px-3.5 py-2 text-[var(--color-muted)]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-white">Date of Birth</label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-white">Address</label>
                      <textarea
                        rows={2}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-6 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
                      >
                        Save Profile
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {activeTab === 'metrics' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleAddMetric}
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
                  >
                    <h2 className="font-display text-2xl font-bold uppercase">
                      BMI Calculator &amp; Body Tracking
                    </h2>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">
                      Track height, weight, BMI category, and optional body-fat estimate.
                    </p>
                    <div className="mt-5 grid gap-4 sm:grid-cols-4">
                      <div>
                        <label className="block text-xs font-medium text-white uppercase">Height (cm)</label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          min="50"
                          max="260"
                          value={heightCm}
                          onChange={(e) => setHeightCm(e.target.value)}
                          placeholder="175"
                          className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-white uppercase">Weight (kg)</label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          min="20"
                          max="350"
                          value={weightKg}
                          onChange={(e) => setWeightKg(e.target.value)}
                          placeholder="72"
                          className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-white uppercase">
                          Body Fat % (opt)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="2"
                          max="70"
                          value={bodyFat}
                          onChange={(e) => setBodyFat(e.target.value)}
                          placeholder="18.5"
                          className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-white"
                        />
                      </div>
                      <div className="flex flex-col justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2">
                        <span className="text-[11px] text-[var(--color-muted)] uppercase">
                          Live BMI
                        </span>
                        <span className="font-display tabular-nums text-xl font-bold text-[var(--color-primary)]">
                          {liveBmiPreview ? `${liveBmiPreview.bmi} (${liveBmiPreview.cat})` : '—'}
                        </span>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <input
                        type="text"
                        value={metricNotes}
                        onChange={(e) => setMetricNotes(e.target.value)}
                        placeholder="Optional note (e.g. morning weigh-in)"
                        className="min-h-11 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-sm text-white"
                      />
                      <button
                        type="submit"
                        className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 py-2 text-sm font-bold text-[var(--color-on-primary)]"
                      >
                        Log Measurement
                      </button>
                    </div>
                  </form>

                  {chartData.length > 1 && (
                    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                      <h3 className="font-display text-xl font-bold uppercase">BMI &amp; Weight Trend</h3>
                      <div className="mt-4 h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={chartData}>
                            <CartesianGrid stroke="rgba(255,255,255,0.08)" />
                            <XAxis dataKey="date" stroke="#94A3B8" fontSize={12} />
                            <YAxis stroke="#94A3B8" fontSize={12} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#0B101A',
                                border: '1px solid rgba(148,163,184,0.2)',
                                borderRadius: '12px',
                              }}
                            />
                            <Line type="monotone" dataKey="weightKg" name="Weight (kg)" stroke="#3B82F6" strokeWidth={2} />
                            <Line type="monotone" dataKey="bmi" name="BMI" stroke="#38BDF8" strokeWidth={2} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                    <table className="w-full min-w-[600px] text-left text-sm">
                      <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)] uppercase">
                        <tr>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3">Height</th>
                          <th className="px-4 py-3">Weight</th>
                          <th className="px-4 py-3">BMI</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3">Body Fat</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {metrics.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-8 text-center text-[var(--color-muted)]">
                              No measurements logged yet.
                            </td>
                          </tr>
                        ) : (
                          metrics.map((m) => (
                            <tr key={m.id}>
                              <td className="tabular-nums px-4 py-3">{m.recordedAt.slice(0, 10)}</td>
                              <td className="tabular-nums px-4 py-3">{m.heightCm} cm</td>
                              <td className="tabular-nums px-4 py-3">{m.weightKg} kg</td>
                              <td className="tabular-nums px-4 py-3 font-bold text-white">{m.bmi}</td>
                              <td className="px-4 py-3">{m.bmiCategory}</td>
                              <td className="tabular-nums px-4 py-3">
                                {m.bodyFatEstimate ? `${m.bodyFatEstimate}%` : '—'}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  aria-label="Delete metric"
                                  onClick={() => handleDeleteMetric(m.id)}
                                  className="cursor-pointer rounded-lg p-1.5 text-[var(--color-muted)] hover:text-red-400"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'membership' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                    <h2 className="font-display text-2xl font-bold uppercase">
                      Membership Status &amp; Renewal
                    </h2>
                    {activeSub ? (
                      <div className="mt-4 grid gap-4 sm:grid-cols-4">
                        <div>
                          <p className="text-xs text-[var(--color-muted)] uppercase">Plan</p>
                          <p className="font-bold text-white">{activeSub.plan.label}</p>
                        </div>
                        <div>
                          <p className="text-xs text-[var(--color-muted)] uppercase">Status</p>
                          <p className="font-bold text-[var(--color-accent)]">{activeSub.status}</p>
                        </div>
                        <div>
                          <p className="text-xs text-[var(--color-muted)] uppercase">Start Date</p>
                          <p className="tabular-nums text-white">{activeSub.startDate.slice(0, 10)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-[var(--color-muted)] uppercase">Expiry Date</p>
                          <p className="tabular-nums text-white">{activeSub.expiryDate.slice(0, 10)}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-[var(--color-muted)]">
                        You do not have an active membership yet. Select a plan below to pay via Razorpay.
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {config.plans
                      .filter((p) => p.active)
                      .map((plan) => (
                        <article
                          key={plan.id}
                          className={`flex flex-col justify-between rounded-2xl border bg-[var(--color-surface)] p-5 ${
                            plan.id === preselectedPlanId
                              ? 'border-[var(--color-primary)]'
                              : 'border-[var(--color-border)]'
                          }`}
                        >
                          <div>
                            <h3 className="font-display text-2xl font-bold uppercase">{plan.label}</h3>
                            <p className="mt-1 text-xs text-[var(--color-muted)]">{plan.tagline}</p>
                            <p className="font-display tabular-nums mt-4 text-3xl font-bold text-[var(--color-primary)]">
                              {plan.priceInr !== null
                                ? `₹${plan.priceInr.toLocaleString('en-IN')}`
                                : 'Backend Pricing'}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={payingPlanId !== null}
                            onClick={() => handlePurchasePlan(plan.id)}
                            className="btn-press mt-5 min-h-11 w-full cursor-pointer rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {payingPlanId === plan.id
                              ? 'Opening secure checkout…'
                              : activeSub
                                ? `Renew ${plan.label}`
                                : `Buy ${plan.label}`}
                          </button>
                        </article>
                      ))}
                  </div>

                  {user && (
                    <AutopayPanel user={user} plans={config.plans} onChanged={loadData} />
                  )}
                </div>
              )}

              {activeTab === 'plans' && <MemberPlansPanel />}

              {activeTab === 'payments' && (
                <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)] uppercase">
                      <tr>
                        <th className="px-4 py-3">Receipt</th>
                        <th className="px-4 py-3">Plan</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {payments.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-muted)]">
                            No payments recorded yet.
                          </td>
                        </tr>
                      ) : (
                        payments.map((p) => (
                          <tr key={p.id}>
                            <td className="tabular-nums px-4 py-3 font-semibold text-white">
                              {p.receiptNumber}
                            </td>
                            <td className="px-4 py-3">{p.plan.label}</td>
                            <td className="tabular-nums px-4 py-3">₹{p.amountInr.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3">{p.status}</td>
                            <td className="tabular-nums px-4 py-3">
                              {(p.paidAt ?? p.createdAt).slice(0, 10)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedReceipt(p)}
                                className="cursor-pointer rounded-lg border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-white hover:border-[var(--color-primary)]"
                              >
                                View Receipt
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'medical' && (
                <form
                  onSubmit={handleSaveMedical}
                  className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
                >
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
                    <strong>Privacy &amp; Safety Notice:</strong> Your medical information is
                    encrypted at rest with AES-256-GCM. Trainers and staff cannot access it by
                    default, and all access is audit-logged. This form does{' '}
                    <strong>not</strong> provide automated medical clearance.
                  </div>

                  <h2 className="font-display text-2xl font-bold uppercase">
                    Private Medical Information
                  </h2>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      ['conditions', 'Existing Medical Conditions'],
                      ['injuries', 'Previous Injuries'],
                      ['medications', 'Current Medications (Optional)'],
                      ['allergies', 'Allergies'],
                      ['limitations', 'Physical Limitations'],
                      ['restrictions', 'Exercise Restrictions'],
                    ].map(([key, label]) => (
                      <div key={key}>
                        <label className="block text-xs font-medium text-white uppercase">{label}</label>
                        <textarea
                          rows={2}
                          value={String(medical[key as keyof MedicalRecordData] ?? '')}
                          onChange={(e) =>
                            setMedical((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="mt-1.5 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-white"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-white uppercase">
                        Emergency Contact Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={medical.emergencyName}
                        onChange={(e) =>
                          setMedical((prev) => ({ ...prev, emergencyName: e.target.value }))
                        }
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-white uppercase">
                        Emergency Contact Phone *
                      </label>
                      <input
                        type="tel"
                        required
                        value={medical.emergencyPhone}
                        onChange={(e) =>
                          setMedical((prev) => ({ ...prev, emergencyPhone: e.target.value }))
                        }
                        className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-white uppercase">
                      Additional Medical Notes
                    </label>
                    <textarea
                      rows={3}
                      value={medical.notes}
                      onChange={(e) => setMedical((prev) => ({ ...prev, notes: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-sm text-white"
                    />
                  </div>

                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--color-muted)]">
                    <input
                      type="checkbox"
                      checked={medical.consentAccepted}
                      onChange={(e) =>
                        setMedical((prev) => ({ ...prev, consentAccepted: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span>
                      I declare that the information provided is accurate to my knowledge and
                      consent to its encrypted private storage solely for authorized safety use.
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-6 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
                  >
                    Encrypt &amp; Save Medical Record
                  </button>
                </form>
              )}

              {activeTab === 'reviews' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSubmitReview}
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
                  >
                    <h2 className="font-display text-2xl font-bold uppercase">
                      Share Your Rudra Gym Review
                    </h2>
                    <div className="mt-4 flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className={`btn-press h-10 w-10 cursor-pointer rounded-xl border ${
                            rating >= star
                              ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/20 text-[var(--color-primary)]'
                              : 'border-[var(--color-border)] text-[var(--color-muted)]'
                          }`}
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star className={`mx-auto h-4 w-4 ${rating >= star ? 'fill-current' : ''}`} />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      required
                      minLength={10}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Write your genuine experience at Rudra Gym..."
                      className="mt-4 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white"
                    />
                    <button
                      type="submit"
                      className="btn-press mt-4 min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 py-2 text-sm font-bold text-[var(--color-on-primary)]"
                    >
                      Submit Review
                    </button>
                  </form>

                  <div className="space-y-3">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[var(--color-primary)]">
                            {rev.rating} / 5 Stars
                          </span>
                          <span className={rev.approved ? 'text-[var(--color-accent)]' : 'text-amber-400'}>
                            {rev.approved ? 'Published' : 'Pending Admin Moderation'}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-200">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="space-y-3">
                  {notifications.length === 0 ? (
                    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`flex items-start justify-between gap-4 rounded-2xl border p-4 ${
                          n.isRead
                            ? 'border-[var(--color-border)] bg-[var(--color-surface)]'
                            : 'border-[var(--color-primary)]/40 bg-[var(--color-surface-elevated)]'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-white">{n.title}</p>
                          <p className="mt-1 text-sm text-[var(--color-muted)]">{n.message}</p>
                          <p className="tabular-nums mt-1 text-xs text-slate-500">
                            {n.createdAt.slice(0, 10)}
                          </p>
                        </div>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(n.id)}
                            className="shrink-0 cursor-pointer rounded-lg border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-white"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Receipt Modal */}
      <Dialog.Root
        open={Boolean(selectedReceipt)}
        onOpenChange={(open) => {
          if (!open) setSelectedReceipt(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            {selectedReceipt && (
              <div>
                <div className="flex items-start justify-between">
                  <Dialog.Title className="font-display text-2xl font-bold uppercase">
                    Payment Receipt
                  </Dialog.Title>
                  <Dialog.Close className="cursor-pointer rounded-lg border border-[var(--color-border)] p-1.5 text-white">
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>
                <dl className="mt-4 space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Receipt No</dt>
                    <dd className="tabular-nums font-bold text-white">{selectedReceipt.receiptNumber}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Gym</dt>
                    <dd className="text-white">{config.brandName}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Plan</dt>
                    <dd className="text-white">{selectedReceipt.plan.label}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Amount</dt>
                    <dd className="tabular-nums font-bold text-[var(--color-accent)]">
                      ₹{selectedReceipt.amountInr.toLocaleString('en-IN')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Status</dt>
                    <dd className="text-white">{selectedReceipt.status}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Method</dt>
                    <dd className="text-white">{selectedReceipt.paymentMethod}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-press mt-4 inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print / Save PDF Receipt</span>
                </button>
              </div>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
