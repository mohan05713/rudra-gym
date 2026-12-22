import { Clock, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/common/PageHeader';
import { useSiteConfig } from '../context/useSiteConfig';

export function AboutPage() {
  const { config } = useSiteConfig();

  return (
    <div>
      <PageHeader
        eyebrow={config.about.eyebrow}
        title={config.about.title}
        description={config.about.description}
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <img
                src={config.about.facilityImageUrl}
                alt="Rudra Gym free weights and functional training floor"
                width={1200}
                height={900}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6">
            <h2 className="font-display text-3xl font-bold uppercase sm:text-4xl">
              {config.about.philosophyHeading}
            </h2>
            <p className="text-base text-[var(--color-muted)]">{config.about.mission}</p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Clock className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>Gym Hours</span>
                </div>
                <p className="mt-2 text-sm text-[var(--color-muted)]">
                  {config.contact.hours.weekdays}
                </p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  {config.contact.hours.sunday}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <ShieldCheck
                    className="h-4 w-4 text-[var(--color-accent)]"
                    aria-hidden="true"
                  />
                  <span>Head Coach</span>
                </div>
                <p className="mt-2 text-sm font-medium text-white">
                  Coach {config.contact.coachName}
                </p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  On-floor guidance &amp; strength coaching
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="flex items-start gap-2.5 text-sm">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-white">Gym Address</p>
                  <p className="mt-1 text-[var(--color-muted)]">{config.contact.address}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-3">
                {config.contact.phones.map((phone) => (
                  <a
                    key={phone}
                    href={`tel:${phone}`}
                    className="btn-press tabular-nums inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-white hover:border-[var(--color-primary)]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>{phone}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {config.about.pillars.map((pillar) => (
            <article
              key={pillar.title}
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
            >
              <h3 className="font-display text-2xl font-bold uppercase">{pillar.title}</h3>
              <p className="mt-2 text-sm text-[var(--color-muted)]">{pillar.description}</p>
            </article>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            to="/plans"
            className="btn-press inline-flex min-h-11 items-center rounded-xl bg-[var(--color-primary)] px-6 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
          >
            View Membership Plans
          </Link>
          <Link
            to="/contact"
            className="btn-press inline-flex min-h-11 items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
          >
            Contact Us
          </Link>
        </div>
      </section>
    </div>
  );
}
