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
          <div className="space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              {config.logoImageUrl ? (
                <img
                  src={config.logoImageUrl}
                  alt={config.brandName}
                  className="h-9 w-9 rounded-lg border border-[var(--color-border)] object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)]">
                  <Dumbbell className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <span className="font-display text-2xl font-bold tracking-tight uppercase">
                {config.brandName}
              </span>
            </Link>
            <p className="text-sm text-[var(--color-muted)]">{config.tagline}</p>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Head Coach: {config.contact.coachName}</span>
            </p>
            {(config.socialLinks.instagram ||
              config.socialLinks.youtube ||
              config.socialLinks.facebook) && (
              <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold text-[var(--color-secondary)]">
                {config.socialLinks.instagram && (
                  <a href={config.socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    Instagram
                  </a>
                )}
                {config.socialLinks.youtube && (
                  <a href={config.socialLinks.youtube} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    YouTube
                  </a>
                )}
                {config.socialLinks.facebook && (
                  <a href={config.socialLinks.facebook} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    Facebook
                  </a>
                )}
              </div>
            )}
          </div>

          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide uppercase">
              {config.footer.exploreHeading}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--color-muted)]">
              {config.navigation
                .filter((item) => item.visible)
                .map((item) => (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      className="inline-flex min-h-9 items-center transition-colors duration-150 hover:text-[var(--color-secondary)]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>

          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide uppercase">
              {config.footer.portalHeading}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--color-muted)]">
              <li>
                <Link
                  to="/login"
                  className="inline-flex min-h-9 items-center transition-colors duration-150 hover:text-[var(--color-secondary)]"
                >
                  Member Login
                </Link>
              </li>
              <li>
                <Link
                  to="/register"
                  className="inline-flex min-h-9 items-center transition-colors duration-150 hover:text-[var(--color-secondary)]"
                >
                  New Member Registration
                </Link>
              </li>
              <li>
                <Link
                  to="/plans"
                  className="inline-flex min-h-9 items-center transition-colors duration-150 hover:text-[var(--color-secondary)]"
                >
                  Membership Plans (1–12 Months)
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold tracking-wide uppercase">
              {config.footer.contactHeading}
            </h2>
            <div className="flex items-start gap-2.5 text-sm text-[var(--color-muted)]">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-secondary)]"
                aria-hidden="true"
              />
              <span>{config.contact.address}</span>
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              {config.contact.phones
                .filter(Boolean)
                .map((phone) => (
                  <a
                    key={phone}
                    href={`tel:${phone}`}
                    className="tabular-nums inline-flex items-center gap-2 text-[var(--color-text)] transition-colors duration-150 hover:text-[var(--color-secondary)]"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[var(--color-secondary)]" aria-hidden="true" />
                    <span>{phone}</span>
                  </a>
                ))}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--color-border)] pt-6 text-xs text-[var(--color-muted)] sm:flex-row sm:items-center">
          <p>{config.footer.note || config.footerNote}</p>
          <p className="tabular-nums">
            &copy; {CURRENT_YEAR} {config.brandName}. {config.footer.copyrightText}
          </p>
        </div>
      </div>
    </footer>
  );
}
