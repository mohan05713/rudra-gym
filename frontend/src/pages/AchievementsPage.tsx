import { Dialog } from '@base-ui/react/dialog';
import { Award, Calendar, ExternalLink, Search, Trophy, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/common/PageHeader';
import { useSiteConfig } from '../context/useSiteConfig';
import type { CoachAchievement } from '../types/site';
import { safeExternalUrl } from '../utils/links';

export function AchievementsPage() {
  const { config } = useSiteConfig();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeAchievement, setActiveAchievement] = useState<CoachAchievement | null>(null);

  const published = useMemo(
    () =>
      [...config.achievements]
        .filter((item) => item.published)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [config.achievements],
  );

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(published.map((item) => item.category)))],
    [published],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return published.filter((item) => {
      const categoryMatch = selectedCategory === 'All' || item.category === selectedCategory;
      const queryMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.competitionName.toLowerCase().includes(q) ||
        item.awardOrMedal.toLowerCase().includes(q);
      return categoryMatch && queryMatch;
    });
  }, [published, searchQuery, selectedCategory]);

  return (
    <div>
      <PageHeader
        eyebrow="Verified Honors"
        title="Coach Ajay Achievements"
        description="Official competition results, awards, photos, and certificates published directly by the Rudra Gym Super Admin."
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {published.length > 0 ? (
          <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`btn-press min-h-10 cursor-pointer rounded-xl px-4 py-2 text-xs font-bold tracking-wide uppercase ${
                      selectedCategory === category
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                        : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-white'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>

              <label className="relative block w-full sm:max-w-xs">
                <span className="sr-only">Search achievements</span>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search competition or award..."
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] pr-4 pl-10 text-sm text-white placeholder:text-[var(--color-muted)]"
                />
              </label>
            </div>

            {filtered.length > 0 ? (
              <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filtered.map((item) => (
                  <article
                    key={item.id}
                    className="card-interactive flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
                  >
                    {item.photoUrl && (
                      <img
                        src={item.photoUrl}
                        alt={item.title}
                        width={800}
                        height={600}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    )}
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[var(--color-primary)] uppercase">
                            {item.category}
                          </span>
                          <span className="tabular-nums inline-flex items-center gap-1 text-[var(--color-muted)]">
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            {item.date}
                          </span>
                        </div>
                        <h2 className="font-display mt-2 text-2xl font-bold uppercase">
                          {item.title}
                        </h2>
                        <p className="mt-1 text-sm font-medium text-white">
                          {item.competitionName}
                        </p>
                        <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-accent)]">
                          <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{item.awardOrMedal}</span>
                        </p>
                        <p className="mt-3 text-sm text-[var(--color-muted)]">{item.description}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveAchievement(item)}
                        className="btn-press mt-5 inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2 text-xs font-semibold text-white hover:border-[var(--color-primary)]"
                      >
                        <span>Inspect Details &amp; Certificate</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-10 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                <p className="text-base font-semibold text-white">
                  No achievements matched your search filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                  }}
                  className="btn-press mt-4 inline-flex min-h-10 cursor-pointer items-center rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-3xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 sm:p-12">
            <div className="mx-auto max-w-2xl text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
                <Trophy className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="font-display mt-5 text-3xl font-bold uppercase">
                Awaiting Published Records From Super Admin
              </h2>
              <p className="mt-3 text-sm text-[var(--color-muted)] sm:text-base">
                To keep every claim 100% authentic, Rudra Gym never displays invented titles or
                placeholder medals. Once Coach Ajay&apos;s verified competition results, awards,
                photos, and certificates are uploaded and marked &ldquo;Published&rdquo; in the
                Super Admin dashboard, they will render here automatically in display order.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  to="/trainers"
                  className="btn-press inline-flex min-h-11 items-center rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                >
                  Meet Coach Ajay
                </Link>
                <Link
                  to="/contact"
                  className="btn-press inline-flex min-h-11 items-center rounded-xl border border-[var(--color-border)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
                >
                  Visit Rudra Gym
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>

      <Dialog.Root
        open={Boolean(activeAchievement)}
        onOpenChange={(open) => {
          if (!open) setActiveAchievement(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl transition-all duration-200 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0">
            {activeAchievement && (
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-primary)] uppercase">
                      {activeAchievement.category}
                    </p>
                    <Dialog.Title className="font-display mt-1 text-2xl font-bold uppercase">
                      {activeAchievement.title}
                    </Dialog.Title>
                  </div>
                  <Dialog.Close
                    aria-label="Close modal"
                    className="btn-press inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--color-border)] text-white hover:bg-white/5"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Dialog.Close>
                </div>

                {activeAchievement.photoUrl && (
                  <img
                    src={activeAchievement.photoUrl}
                    alt={activeAchievement.title}
                    width={800}
                    height={600}
                    className="mt-4 aspect-[4/3] w-full rounded-xl object-cover"
                  />
                )}

                <dl className="mt-4 grid gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[var(--color-muted)] uppercase">Competition</dt>
                    <dd className="mt-0.5 font-semibold text-white">
                      {activeAchievement.competitionName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--color-muted)] uppercase">Award / Medal</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--color-accent)]">
                      {activeAchievement.awardOrMedal}
                    </dd>
                  </div>
                </dl>

                <p className="mt-4 text-sm text-[var(--color-muted)]">
                  {activeAchievement.description}
                </p>

                {safeExternalUrl(activeAchievement.certificateUrl) && (
                  <a
                    href={safeExternalUrl(activeAchievement.certificateUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-press mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
                  >
                    <span>Open Certificate</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
