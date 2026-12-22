import { ShieldCheck, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/common/PageHeader';
import { useSiteConfig } from '../context/useSiteConfig';

export function ReviewsPage() {
  const { config } = useSiteConfig();
  const [minRating, setMinRating] = useState<number>(0);

  const approved = useMemo(
    () => config.reviews.filter((review) => review.approved),
    [config.reviews],
  );

  const filtered = useMemo(
    () => approved.filter((review) => review.rating >= minRating),
    [approved, minRating],
  );

  const averageRating = useMemo(() => {
    if (approved.length === 0) return null;
    const sum = approved.reduce((acc, item) => acc + item.rating, 0);
    return (sum / approved.length).toFixed(1);
  }, [approved]);

  return (
    <div>
      <PageHeader
        eyebrow="Authentic Feedback"
        title="Member Reviews & Ratings"
        description="Honest ratings submitted by registered Rudra Gym members through their authenticated member dashboard."
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {approved.length > 0 ? (
          <>
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[var(--color-muted)] uppercase">
                  Overall Member Rating
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display tabular-nums text-4xl font-bold text-white">
                    {averageRating}
                  </span>
                  <span className="tabular-nums text-sm text-[var(--color-muted)]">
                    / 5.0 ({approved.length} {approved.length === 1 ? 'review' : 'reviews'})
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by star rating">
                {[0, 5, 4, 3].map((stars) => (
                  <button
                    key={stars}
                    type="button"
                    onClick={() => setMinRating(stars)}
                    className={`btn-press min-h-10 cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold uppercase ${
                      minRating === stars
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                        : 'border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-muted)] hover:text-white'
                    }`}
                  >
                    {stars === 0 ? 'All Ratings' : `${stars}+ Stars`}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((review) => (
                <article
                  key={review.id}
                  className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1" aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`h-4 w-4 ${
                            idx < review.rating
                              ? 'fill-[var(--color-primary)] text-[var(--color-primary)]'
                              : 'text-slate-700'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    {review.verifiedMember && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-accent)]">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Verified Member
                      </span>
                    )}
                  </div>
                  <p className="mt-4 text-sm text-slate-200">{review.comment}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-[var(--color-muted)]">
                    <span className="font-semibold text-white">{review.memberName}</span>
                    <span className="tabular-nums">{review.createdAt}</span>
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="rounded-3xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 sm:p-12">
            <div className="mx-auto max-w-2xl text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
                <Star className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="font-display mt-5 text-3xl font-bold uppercase">
                No Verified Reviews Published Yet
              </h2>
              <p className="mt-3 text-sm text-[var(--color-muted)] sm:text-base">
                Rudra Gym does not fabricate client testimonials. Once members register, sign in,
                and submit feedback from their Member Dashboard (moderated by administration), real
                star ratings and reviews appear here.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  to="/login"
                  className="btn-press inline-flex min-h-11 items-center rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                >
                  Login to Submit Review
                </Link>
                <Link
                  to="/register"
                  className="btn-press inline-flex min-h-11 items-center rounded-xl border border-[var(--color-border)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
                >
                  Create Member Account
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
