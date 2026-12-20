import { Dumbbell, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from '../../context/useSiteConfig';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  const { config } = useSiteConfig();

  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-primary)] text-slate-950">
                <Dumbbell className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-2xl font-bold tracking-tight uppercase">
                {config.brandName}
              </span>
            </Link>
            <p className="text-sm text-[var(--color-muted)]">{config.tagline}</p>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Head Coach: {config.contact.coachName}</span>
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide uppercase">Explore</h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--color-muted)]">
              {config.navigation
                .filter((item) => item.visible)
                .map((item) => (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      className="inline-flex min-h-9 items-center transition-colors duration-150 hover:text-[var(--color-primary)]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>

          {/* Member Portal */}
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide uppercase">
              Member Portal
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--color-muted)]">
              <li>
                <Link
                  to="/login"
                  className="inline-flex min-h-9 items-center transition-colors duration-150 hover:text-[var(--color-primary)]"
                >
                  Member Login
                </Link>
              </li>
              <li>
                <Link
                  to="/register"
                  className="inline-flex min-h-9 items-center transition-colors duration-150 hover:text-[var(--color-primary)]"
                >
                  New Member Registration
                </Link>
              </li>
              <li>
                <Link
                  to="/plans"
                  className="inline-flex min-h-9 items-center transition-colors duration-150 hover:text-[var(--color-primary)]"
                >
                  Membership Plans (1–12 Months)
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold tracking-wide uppercase">
              Visit &amp; Contact
            </h2>
            <div className="flex items-start gap-2.5 text-sm text-[var(--color-muted)]">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              <span>{config.contact.address}</span>
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              {config.contact.phones.map((phone) => (
                <a
                  key={phone}
                  href={`tel:${phone}`}
                  className="tabular-nums inline-flex items-center gap-2 text-[var(--color-text)] transition-colors duration-150 hover:text-[var(--color-primary)]"
                >
                  <Phone className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>{phone}</span>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--color-border)] pt-6 text-xs text-[var(--color-muted)] sm:flex-row sm:items-center">
          <p>{config.footerNote}</p>
          <p className="tabular-nums">&copy; {CURRENT_YEAR} {config.brandName}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
