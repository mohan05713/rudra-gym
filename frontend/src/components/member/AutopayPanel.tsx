import { CalendarClock, RefreshCcw, Repeat, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useSiteConfig } from '../../context/useSiteConfig';
import { apiRequest } from '../../services/api';
import { loadRazorpayScript } from '../../services/razorpay';
import type { AuthUser } from '../../types/auth';
import type { MembershipPlan } from '../../types/site';

interface AutopayStatus {
  subscriptionId: string;
  status: string;
  planId: string | null;
  planLabel: string | null;
  shortUrl: string | null;
  currentStart: string | null;
  currentEnd: string | null;
  chargeAt: string | null;
  paidCount: number;
  remainingCount: number;
}

const ACTIVE_STATUSES = new Set(['created', 'authenticated', 'active', 'pending', 'halted', 'paused']);

// Backend is source of truth: GET /payments/subscriptions returns the
// member's current mandate (cross-device). localStorage only caches the id
// as a fallback for older backends. Status is ownership-checked server-side.
function storageKey(userId: string) {
  return `rudra_autopay_subscription_${userId}`;
}

function readStoredId(userId: string): string | null {
  try {
    return localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
}

function storeId(userId: string, subscriptionId: string | null) {
  try {
    if (subscriptionId) localStorage.setItem(storageKey(userId), subscriptionId);
    else localStorage.removeItem(storageKey(userId));
  } catch {
    // Storage unavailable; status simply will not persist across reloads.
  }
}

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-IN');
}

interface AutopayPanelProps {
  user: AuthUser;
  plans: MembershipPlan[];
  /** Called after autopay authorisation/cancellation so membership data reloads. */
  onChanged?: () => void;
}

/**
 * Razorpay Autopay (Subscriptions): subscribe per plan, show live status,
 * cancel at cycle end. Membership activates on the backend when the first
 * charge is confirmed (subscription.charged webhook), not on authorisation.
 */
export function AutopayPanel({ user, plans, onChanged }: AutopayPanelProps) {
  const { config } = useSiteConfig();
  const [status, setStatus] = useState<AutopayStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [subscribingPlanId, setSubscribingPlanId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('');

  const fetchStatus = useCallback(
    async (subscriptionId: string) => {
      const res = await apiRequest<AutopayStatus>(
        `/payments/subscriptions/${encodeURIComponent(subscriptionId)}`,
      );
      setStatus(res);
      return res;
    },
    [],
  );

  useEffect(() => {
    let active = true;
    apiRequest<{ subscription: AutopayStatus | null }>('/payments/subscriptions')
      .then((res) => {
        if (!active) return;
        setStatus(res.subscription);
        storeId(user.id, res.subscription?.subscriptionId ?? null);
      })
      .catch(async (err) => {
        if (!active) return;
        // Older backend without the list endpoint: fall back to cached id.
        const storedId = readStoredId(user.id);
        if (storedId && err && typeof err === 'object' && 'status' in err && err.status === 404) {
          try {
            const res = await apiRequest<AutopayStatus>(
              `/payments/subscriptions/${encodeURIComponent(storedId)}`,
            );
            if (active) setStatus(res);
            return;
          } catch {
            if (active) storeId(user.id, null);
            return;
          }
        }
        setStatusError(
          err instanceof Error ? err.message : 'Could not load your autopay status.',
        );
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  const isActive = status !== null && ACTIVE_STATUSES.has(status.status);
  const activePlans = plans.filter((p) => p.active);
  const chosenPlanId = selectedPlanId || activePlans[0]?.id || '';

  const handleSubscribe = async () => {
    if (!chosenPlanId || subscribingPlanId) return;
    setSubscribingPlanId(chosenPlanId);
    setStatusError(null);
    try {
      const created = await apiRequest<{
        subscriptionId: string;
        shortUrl: string | null;
        keyId: string;
        status: string;
        planLabel: string;
        amountInr: number;
      }>('/payments/subscriptions/create', {
        method: 'POST',
        body: JSON.stringify({ planId: chosenPlanId }),
      });
      if (!created.subscriptionId || !created.keyId) {
        toast.error('Autopay could not be started. Please contact the gym front desk.');
        setSubscribingPlanId(null);
        return;
      }
      // Remember it before checkout opens so status/cancel work even if the
      // member closes the tab mid-authorisation.
      storeId(user.id, created.subscriptionId);

      const ok = await loadRazorpayScript();
      if (!ok || !window.Razorpay) {
        toast.error(
          'Could not load Razorpay Checkout. Check your connection and try again — your autopay setup is saved.',
        );
        setSubscribingPlanId(null);
        void fetchStatus(created.subscriptionId).catch(() => undefined);
        return;
      }

      const rzp = new window.Razorpay({
        key: created.keyId,
        subscription_id: created.subscriptionId,
        name: config.brandName,
        description: `${created.planLabel} Membership — Autopay`,
        prefill: { name: user.fullName, email: user.email, contact: user.phone },
        theme: { color: config.theme.primary },
        modal: {
          ondismiss: () => {
            setSubscribingPlanId(null);
            toast.info('Autopay authorisation cancelled. No amount was charged.');
            void fetchStatus(created.subscriptionId).catch(() => undefined);
          },
        },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_subscription_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await apiRequest<{ message: string; status: string }>(
              '/payments/subscriptions/verify',
              {
                method: 'POST',
                body: JSON.stringify({
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_subscription_id: response.razorpay_subscription_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              },
            );
            toast.success(
              verified.message ||
                'Autopay authorised. Membership activates when the first charge is confirmed.',
            );
            await fetchStatus(created.subscriptionId).catch(() => undefined);
            onChanged?.();
          } catch (verifyErr) {
            toast.error(
              verifyErr instanceof Error
                ? `Autopay authorisation could not be verified: ${verifyErr.message} Please contact the front desk.`
                : 'Autopay verification failed. Please contact the front desk.',
            );
          } finally {
            setSubscribingPlanId(null);
          }
        },
      });
      rzp.on('payment.failed', () => {
        setSubscribingPlanId(null);
        toast.error('Autopay authorisation failed. No amount was charged — please try again.');
      });
      rzp.open();
    } catch (err) {
      setSubscribingPlanId(null);
      toast.error(err instanceof Error ? err.message : 'Could not set up autopay.');
    }
  };

  const handleCancel = async () => {
    if (!status || cancelling) return;
    const confirmed = window.confirm(
      'Cancel autopay? Your current paid membership period stays active until its expiry date, and no further automatic charges will be made.',
    );
    if (!confirmed) return;
    setCancelling(true);
    try {
      const res = await apiRequest<{ message: string; status: string }>(
        '/payments/subscriptions/cancel',
        {
          method: 'POST',
          body: JSON.stringify({ subscriptionId: status.subscriptionId, cancelAtCycleEnd: true }),
        },
      );
      toast.success(res.message || 'Autopay cancelled.');
      await fetchStatus(status.subscriptionId).catch(() =>
        setStatus((prev) => (prev ? { ...prev, status: res.status } : prev)),
      );
      onChanged?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel autopay. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  const handleRefresh = async () => {
    const id = status?.subscriptionId ?? readStoredId(user.id);
    if (!id) return;
    setLoadingStatus(true);
    setStatusError(null);
    try {
      await fetchStatus(id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not load your autopay status.');
    } finally {
      setLoadingStatus(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display inline-flex items-center gap-2 text-2xl font-bold uppercase">
          <Repeat className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
          Autopay Renewals
        </h2>
        {(status || statusError) && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loadingStatus}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/5 disabled:opacity-60"
          >
            <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {loadingStatus ? 'Refreshing…' : 'Refresh status'}
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-[var(--color-muted)]">
        Authorise Razorpay Autopay once and your membership renews automatically each cycle at the
        plan price. You can cancel anytime; your paid period stays active until expiry.
      </p>

      {loadingStatus && !status && (
        <p className="mt-4 text-sm text-[var(--color-muted)]" role="status">
          Loading autopay status…
        </p>
      )}
      {statusError && (
        <p className="mt-4 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
          {statusError}
        </p>
      )}

      {status && (
        <div className="mt-4 grid gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-[var(--color-muted)] uppercase">Autopay status</p>
            <p
              className={`font-bold capitalize ${
                isActive ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)]'
              }`}
            >
              {status.status}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-muted)] uppercase">Plan</p>
            <p className="font-bold text-white">{status.planLabel ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-muted)] uppercase">Next charge</p>
            <p className="tabular-nums inline-flex items-center gap-1 text-white">
              <CalendarClock className="h-3.5 w-3.5 text-[var(--color-muted)]" aria-hidden="true" />
              {formatDate(status.chargeAt) ?? formatDate(status.currentEnd) ?? '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-muted)] uppercase">Charges paid</p>
            <p className="tabular-nums text-white">
              {status.paidCount}
              {status.remainingCount ? ` · ${status.remainingCount} remaining` : ''}
            </p>
          </div>
          {status.status === 'created' && status.shortUrl && (
            <p className="text-xs text-[var(--color-muted)] sm:col-span-2 lg:col-span-4">
              Autopay is set up but not authorised yet.{' '}
              <a
                href={status.shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--color-primary)] hover:underline"
              >
                Complete authorisation with Razorpay
              </a>
            </p>
          )}
        </div>
      )}

      {isActive ? (
        <button
          type="button"
          onClick={handleCancel}
          disabled={cancelling}
          className="btn-press mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-red-500/50 px-4 py-2 text-sm font-bold text-red-300 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <XCircle className="h-4 w-4" aria-hidden="true" />
          {cancelling ? 'Cancelling…' : 'Cancel autopay'}
        </button>
      ) : (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-52 flex-1 sm:max-w-xs">
            <label htmlFor="autopay-plan" className="block text-sm font-medium text-white">
              Autopay plan
            </label>
            <select
              id="autopay-plan"
              value={chosenPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              disabled={activePlans.length === 0}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white disabled:opacity-60"
            >
              {activePlans.length === 0 && <option value="">No plans available</option>}
              {activePlans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.label}
                  {plan.priceInr !== null
                    ? ` — ₹${plan.priceInr.toLocaleString('en-IN')} / ${plan.durationMonths} mo`
                    : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleSubscribe}
            disabled={!chosenPlanId || subscribingPlanId !== null}
            className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {subscribingPlanId ? 'Opening secure checkout…' : 'Subscribe with Autopay'}
          </button>
          {status && !isActive && (
            <p className="w-full text-xs text-[var(--color-muted)]">
              Your previous autopay is {status.status}. You can subscribe again above.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
