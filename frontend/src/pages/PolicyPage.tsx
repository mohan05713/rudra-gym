import { Link } from 'react-router-dom';
import { PageHeader } from '../components/common/PageHeader';
import { useSiteConfig } from '../context/useSiteConfig';
import type { SitePolicies } from '../types/site';

const POLICY_LINKS: { kind: keyof SitePolicies; label: string; path: string }[] = [
  { kind: 'terms', label: 'Terms & Conditions', path: '/terms' },
  { kind: 'privacy', label: 'Privacy Policy', path: '/privacy' },
  { kind: 'refund', label: 'Refund & Cancellation', path: '/refund' },
];

/**
 * Public policy page (terms / privacy / refund). Content is edited by
 * the Super Admin in Website Builder > Policies and published through
 * the site config; the body is plain text rendered as paragraphs —
 * never injected as HTML.
 */
export function PolicyPage({ kind }: { kind: keyof SitePolicies }) {
  const { config } = useSiteConfig();
  const policy = config.policies[kind];
  const paragraphs = policy.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div>
      <PageHeader eyebrow={config.brandName} title={policy.title} description="" />
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="space-y-4 text-sm leading-relaxed text-[var(--color-muted)] sm:text-base">
          {paragraphs.map((paragraph, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>
        <nav aria-label="Policies" className="mt-10 flex flex-wrap gap-3 border-t border-[var(--color-border)] pt-6">
          {POLICY_LINKS.filter((link) => link.kind !== kind).map((link) => (
            <Link
              key={link.kind}
              to={link.path}
              className="btn-press inline-flex min-h-10 items-center rounded-xl border border-[var(--color-border)] px-4 py-2 text-xs font-semibold text-[var(--color-secondary)] hover:bg-white/5"
            >
              {link.label}
            </Link>
          ))}
          <Link
            to="/contact"
            className="btn-press inline-flex min-h-10 items-center rounded-xl border border-[var(--color-border)] px-4 py-2 text-xs font-semibold text-[var(--color-secondary)] hover:bg-white/5"
          >
            Contact the Gym
          </Link>
        </nav>
      </section>
    </div>
  );
}
