import { Clock, Phone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GymHours } from '../components/common/GymHours';
import { PageHeader } from '../components/common/PageHeader';
import { useSiteConfig } from '../context/useSiteConfig';

export function TrainersPage() {
  const { config } = useSiteConfig();

  return (
    <div>
      <PageHeader
        eyebrow="Coaching Team"
        title="Personal Trainers"
        description="Meet the coaching leadership at Rudra Gym. Trainer profiles are managed dynamically from the administration portal without fabricated credentials."
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
          <p className="tabular-nums inline-flex items-center gap-2 text-sm text-[var(--color-muted)]">
            <Clock className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <span>
              <GymHours />
            </span>
          </p>
          <Link
            to="/contact?intent=free-trial"
            className="btn-press inline-flex min-h-10 items-center rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
          >
            Book a Free Trial
          </Link>
        </div>
        {config.trainers.filter((t) => t.active !== false).length === 0 && (
          <p className="text-sm text-[var(--color-muted)]">
            Trainer profiles are being updated. Please contact us for coaching details.
          </p>
        )}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {config.trainers
            .filter((trainer) => trainer.active !== false)
            .map((trainer) => (
            <article
              key={trainer.id}
              className="card-interactive overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
            >
              <img
                src={trainer.imageUrl}
                alt={`${trainer.name} — ${trainer.role}`}
                width={800}
                height={600}
                className="aspect-[4/3] w-full object-cover"
              />
              <div className="p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold uppercase">{trainer.name}</h2>
                  {trainer.isHeadCoach && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary)]/15 px-2.5 py-1 text-xs font-semibold text-[var(--color-secondary)]">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Head Coach</span>
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-medium text-[var(--color-primary)]">
                  {trainer.specialty}
                </p>
                <p className="mt-3 text-sm text-[var(--color-muted)]">{trainer.bio}</p>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Link
                    to="/contact"
                    className="btn-press inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                  >
                    Enquire About Coaching
                  </Link>
                  {config.contact.phones[0] && (
                  <a
                    href={`tel:${config.contact.phones[0]}`}
                    className="btn-press tabular-nums inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/5"
                  >
                    <Phone className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>{config.contact.phones[0]}</span>
                  </a>
                  )}
                </div>
              </div>
            </article>
            ))}
        </div>
      </section>
    </div>
  );
}
