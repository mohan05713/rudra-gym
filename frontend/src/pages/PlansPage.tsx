import { CheckCircle2, CreditCard, Repeat, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BmiCalculator } from '../components/common/BmiCalculator';
import { GymHours } from '../components/common/GymHours';
import { OffersSection } from '../components/common/OffersSection';
import { PageHeader } from '../components/common/PageHeader';
import { useSiteConfig } from '../context/useSiteConfig';
import { whatsappUrl } from '../utils/links';

export function PlansPage() {
  const { config } = useSiteConfig();
  const activePlans = config.plans.filter((p) => p.active);
  // Offer math from real admin-set prices only (nothing invented): per-month
  // cost and savings versus paying the shortest plan repeatedly.
  const priced = activePlans.filter((p) => p.priceInr !== null && p.priceInr > 0);
  const shortest = priced.length
    ? priced.reduce((a, b) => (b.durationMonths < a.durationMonths ? b : a))
    : null;
  const bestValueId = priced.length
    ? priced.reduce((a, b) =>
        (b.priceInr as number) / b.durationMonths < (a.priceInr as number) / a.durationMonths
          ? b
          : a,
      ).id
    : null;

  return (
    <div>
      <PageHeader
        eyebrow="Membership Plans"
        title="Choose Your Training Duration"
        description="Rudra Gym offers 1, 2, 3, 6, and 12-month memberships. Plan fees and active availability are controlled exclusively by the Super Admin and verified via Razorpay."
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {activePlans.length === 0 && (
          <p className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
            Membership plans are being updated. Please{' '}
            <Link to="/contact" className="font-semibold text-[var(--color-primary)] hover:underline">
              contact us
            </Link>{' '}
            for current fees.
          </p>
        )}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {activePlans.map((plan) => {
            const perMonth =
              plan.priceInr !== null && plan.durationMonths > 1
                ? Math.round(plan.priceInr / plan.durationMonths)
                : null;
            const savingsPct =
              shortest && plan.priceInr !== null && plan.id !== shortest.id
                ? Math.round(
                    (1 -
                      plan.priceInr / plan.durationMonths /
                        ((shortest.priceInr as number) / shortest.durationMonths)) *
                      100,
                  )
                : null;
            const wa = whatsappUrl(
              config.contact.whatsappNumber,
              `Hello Coach Ajay, please share the current fee for the ${plan.label} membership plan at Rudra Gym.`,
            );
            return (
              <article
                key={plan.id}
                className={`card-interactive flex flex-col justify-between rounded-2xl border p-6 ${
                  plan.popular
                    ? 'border-[var(--color-primary)] bg-[var(--color-surface-elevated)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-3xl font-bold uppercase">{plan.label}</h2>
                    <span className="flex flex-col items-end gap-1">
                      {plan.popular && (
                        <span className="rounded-full bg-[var(--color-primary)] px-3 py-1 text-xs font-bold text-[var(--color-on-primary)] uppercase">
                          Most Chosen
                        </span>
                      )}
                      {plan.id === bestValueId && priced.length > 1 && (
                        <span className="rounded-full bg-[var(--color-accent)] px-3 py-1 text-xs font-bold text-slate-950 uppercase">
                          Best Value
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[var(--color-muted)]">{plan.tagline}</p>

                  <div className="mt-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/70 p-4">
                    <p className="text-xs font-medium tracking-wider text-[var(--color-muted)] uppercase">
                      Membership Fee
                    </p>
                    <p className="font-display tabular-nums mt-1 text-2xl font-bold text-white">
                      {plan.priceInr !== null
                        ? `₹${plan.priceInr.toLocaleString('en-IN')}`
                        : plan.priceNote}
                    </p>
                    {perMonth !== null && (
                      <p className="tabular-nums mt-1 text-xs text-[var(--color-muted)]">
                        ≈ ₹{perMonth.toLocaleString('en-IN')}/month
                        {savingsPct !== null && savingsPct > 0 && (
                          <span className="font-semibold text-[var(--color-accent)]">
                            {' '}
                            · Save {savingsPct}% vs {shortest?.label}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <ul className="mt-5 space-y-2.5 text-sm text-slate-200">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
                          aria-hidden="true"
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <Link
                    to={`/register?plan=${encodeURIComponent(plan.id)}`}
                    className="btn-press inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                  >
                    Register &amp; Select {plan.label}
                  </Link>
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-press inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-white/5"
                    >
                      Ask Fee on WhatsApp
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <OffersSection />

        <div className="mt-12 grid gap-5 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--color-primary)]/50 bg-[var(--color-primary)]/10 p-6 sm:p-8">
            <div>
              <h2 className="font-display text-3xl font-bold uppercase">Try Before You Join</h2>
              <p className="mt-2 text-sm text-slate-300">
                Book a free trial session, meet Coach Ajay, and see the training floor before
                choosing a plan. Send a trial request and our team will confirm a time with you.
              </p>
              <p className="tabular-nums mt-3 text-xs text-[var(--color-muted)]">
                <GymHours />
              </p>
            </div>
            <Link
              to="/contact?intent=free-trial"
              className="btn-press mt-5 inline-flex min-h-11 items-center justify-center self-start rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
            >
              Book a Free Trial
            </Link>
          </div>
          <BmiCalculator />
        </div>

        <div className="mt-12 flex flex-col justify-between gap-4 rounded-2xl border border-[var(--color-primary)]/50 bg-[var(--color-primary)]/10 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="font-display inline-flex items-center gap-2 text-3xl font-bold uppercase">
              <Repeat className="h-6 w-6 text-[var(--color-primary)]" aria-hidden="true" />
              Autopay Renewals
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Never miss a renewal: authorise Razorpay Autopay once from your member dashboard and
              your chosen plan renews automatically each cycle at the plan price. Cancel anytime —
              your paid period stays active until expiry.
            </p>
          </div>
          <Link
            to="/dashboard?tab=membership"
            className="btn-press inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
          >
            Set Up Autopay
          </Link>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="flex items-center gap-2.5 text-base font-semibold text-white">
              <CreditCard className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Razorpay Payment Verification</span>
            </div>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Online purchases and renewals are processed via Razorpay. Memberships are activated or
              extended only after cryptographic signature verification on our backend server—never
              from client-side input alone.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="flex items-center gap-2.5 text-base font-semibold text-white">
              <ShieldCheck className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
              <span>Clear Renewal Terms</span>
            </div>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Members receive automated expiry reminders 7, 3, and 1 day before expiration, full
              payment history, and downloadable digital receipts inside the member portal.{' '}
              <Link to="/refund" className="font-semibold text-[var(--color-secondary)] hover:underline">
                Read the refund &amp; cancellation policy
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
