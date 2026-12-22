import { CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/common/PageHeader';
import { useSiteConfig } from '../context/useSiteConfig';

export function PlansPage() {
  const { config } = useSiteConfig();

  return (
    <div>
      <PageHeader
        eyebrow="Membership Plans"
        title="Choose Your Training Duration"
        description="Rudra Gym offers 1, 2, 3, 6, and 12-month memberships. Plan fees and active availability are controlled exclusively by the Super Admin and verified via Razorpay."
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {config.plans
            .filter((p) => p.active)
            .map((plan) => (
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
                    {plan.popular && (
                      <span className="rounded-full bg-[var(--color-primary)] px-3 py-1 text-xs font-bold text-[var(--color-on-primary)] uppercase">
                        Most Chosen
                      </span>
                    )}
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
                    to={`/register?plan=${plan.id}`}
                    className="btn-press inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                  >
                    Register &amp; Select {plan.label}
                  </Link>
                  <a
                    href={`https://wa.me/${config.contact.whatsappNumber}?text=${encodeURIComponent(
                      `Hello Coach Ajay, please share the current fee for the ${plan.label} membership plan at Rudra Gym.`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-press inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-white/5"
                  >
                    Ask Fee on WhatsApp
                  </a>
                </div>
              </article>
            ))}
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
              Members receive automated expiry reminders 7 days and 1 day before expiration, full
              payment history, and downloadable digital receipts inside the member portal.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
