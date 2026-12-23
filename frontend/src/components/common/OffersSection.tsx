import { BadgePercent } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from '../../context/useSiteConfig';
import type { GymOffer } from '../../types/site';
import { safeExternalUrl } from '../../utils/links';

/** Mirror of the backend isOfferLive window check (utils/siteConfig.ts). */
function isOfferLive(offer: GymOffer, today: string): boolean {
  if (!offer.active) return false;
  if (offer.validFrom && today < offer.validFrom) return false;
  if (offer.validUntil && today > offer.validUntil) return false;
  return true;
}

/**
 * Admin-managed offers (Website Builder > Offers). Renders nothing when
 * there is no live offer, so the section never shows stale promotions.
 */
export function OffersSection() {
  const { config } = useSiteConfig();
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const offers = [...(config.offers ?? [])]
    .filter((offer) => isOfferLive(offer, today))
    .sort((a, b) => a.displayOrder - b.displayOrder);
  if (offers.length === 0) return null;

  return (
    <section aria-label="Current offers" className="mt-12">
      <h2 className="font-display inline-flex items-center gap-2 text-3xl font-bold uppercase">
        <BadgePercent className="h-6 w-6 text-[var(--color-primary)]" aria-hidden="true" />
        Current Offers
      </h2>
      <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {offers.map((offer) => {
          const external = offer.ctaPath.startsWith('https://')
            ? safeExternalUrl(offer.ctaPath)
            : null;
          const internal = offer.ctaPath.startsWith('/') ? offer.ctaPath : null;
          return (
            <article
              key={offer.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--color-accent)]/50 bg-[var(--color-surface)] p-6"
            >
              <div>
                {offer.badge && (
                  <span className="rounded-full bg-[var(--color-accent)] px-3 py-1 text-xs font-bold text-slate-950 uppercase">
                    {offer.badge}
                  </span>
                )}
                <h3 className="font-display mt-3 text-2xl font-bold uppercase">{offer.title}</h3>
                {offer.description && (
                  <p className="mt-2 text-sm text-[var(--color-muted)]">{offer.description}</p>
                )}
                {offer.validUntil && (
                  <p className="tabular-nums mt-2 text-xs text-[var(--color-muted)]">
                    Valid until {offer.validUntil}
                  </p>
                )}
              </div>
              {offer.ctaLabel && (internal || external) && (
                <div className="mt-5">
                  {internal ? (
                    <Link
                      to={internal}
                      className="btn-press inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                    >
                      {offer.ctaLabel}
                    </Link>
                  ) : (
                    <a
                      href={external ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-press inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                    >
                      {offer.ctaLabel}
                    </a>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
