import {
  ArrowRight,
  Award,
  CheckCircle2,
  Dumbbell,
  MapPin,
  Phone,
  Shield,
  Star,
  Trophy,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from '../context/useSiteConfig';
import type { HomeSectionId } from '../types/site';

export function HomePage() {
  const { config } = useSiteConfig();

  const orderedSections = [...config.homeSections]
    .filter((section) => section.enabled)
    .sort((a, b) => a.order - b.order);

  const publishedAchievements = [...config.achievements]
    .filter((item) => item.published)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const approvedReviews = config.reviews.filter((review) => review.approved);

  const renderSection = (sectionId: HomeSectionId) => {
    switch (sectionId) {
      case 'hero':
        return (
          <section
            key="hero"
            className="relative isolate flex min-h-[calc(100svh-4rem)] items-center overflow-hidden border-b border-[var(--color-border)]"
          >
            <img
              src={config.hero.heroImageUrl}
              alt="Rudra Gym strength training floor in Trichy"
              width={1600}
              height={900}
              className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
            />
            <div
              className="absolute inset-0 -z-10 bg-gradient-to-r from-[#090C12] via-[#090C12]/85 to-[#090C12]/45"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 -z-10 bg-gradient-to-t from-[#090C12] via-transparent to-transparent"
              aria-hidden="true"
            />

            <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
              <div className="max-w-2xl space-y-6">
                <p className="animate-enter inline-flex items-center gap-2 rounded-full border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-3.5 py-1.5 text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{config.hero.eyebrow}</span>
                </p>

                <h1 className="animate-enter font-display text-5xl font-extrabold tracking-tight text-white uppercase sm:text-6xl lg:text-7xl">
                  {config.hero.headline}
                </h1>

                <p className="animate-enter max-w-xl text-base text-slate-300 sm:text-lg">
                  {config.hero.subheadline}
                </p>

                <div className="animate-enter flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={config.hero.primaryCtaPath}
                    className="btn-press inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-base font-bold text-slate-950 hover:bg-[var(--color-primary-hover)]"
                  >
                    <span>{config.hero.primaryCtaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to={config.hero.secondaryCtaPath}
                    className="btn-press inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-base font-semibold text-white backdrop-blur-xs hover:bg-white/10"
                  >
                    <span>{config.hero.secondaryCtaLabel}</span>
                  </Link>
                </div>

                <dl className="grid grid-cols-2 gap-3 pt-6 sm:grid-cols-4">
                  {config.hero.stats.map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-4 py-3 backdrop-blur-xs"
                    >
                      <dt className="text-xs font-medium tracking-wider text-[var(--color-muted)] uppercase">
                        {stat.label}
                      </dt>
                      <dd className="font-display tabular-nums mt-1 text-xl font-bold text-white">
                        {stat.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </section>
        );

      case 'highlights':
        return (
          <section key="highlights" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold tracking-widest text-[var(--color-primary)] uppercase">
                  Why Train Here
                </p>
                <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
                  Built for Consistent Strength &amp; Conditioning
                </h2>
              </div>
              <Link
                to="/about"
                className="btn-press inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] hover:underline"
              >
                <span>Explore our Trichy facility</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {config.about.pillars.map((pillar, index) => (
                <article
                  key={pillar.title}
                  className="card-interactive rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
                    {index === 0 ? (
                      <Dumbbell className="h-5 w-5" aria-hidden="true" />
                    ) : index === 1 ? (
                      <Award className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Shield className="h-5 w-5" aria-hidden="true" />
                    )}
                  </div>
                  <h3 className="font-display mt-4 text-2xl font-bold uppercase">{pillar.title}</h3>
                  <p className="mt-2 text-sm text-[var(--color-muted)]">{pillar.description}</p>
                </article>
              ))}
            </div>
          </section>
        );

      case 'plansPreview':
        return (
          <section
            key="plansPreview"
            className="border-y border-[var(--color-border)] bg-[var(--color-surface)]/50"
          >
            <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <p className="text-xs font-semibold tracking-widest text-[var(--color-primary)] uppercase">
                    Membership Durations
                  </p>
                  <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
                    1, 2, 3, 6 &amp; 12-Month Plans
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted)]">
                    All plan rates are managed directly by the Rudra Gym Super Admin and verified on
                    the server through Razorpay upon online checkout.
                  </p>
                </div>
                <Link
                  to="/plans"
                  className="btn-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2 text-sm font-semibold text-white hover:border-[var(--color-primary)]"
                >
                  <span>Compare All 5 Plans</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {config.plans
                  .filter((p) => p.active)
                  .map((plan) => (
                    <article
                      key={plan.id}
                      className={`card-interactive flex flex-col justify-between rounded-2xl border p-5 ${
                        plan.popular
                          ? 'border-[var(--color-primary)] bg-[var(--color-surface-elevated)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-2xl font-bold uppercase">{plan.label}</h3>
                          {plan.popular && (
                            <span className="rounded-full bg-[var(--color-primary)]/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-secondary)] uppercase">
                              Popular
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs text-[var(--color-muted)]">{plan.tagline}</p>

                        <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/60 px-3 py-2.5">
                          <p className="tabular-nums font-display text-xl font-bold text-white">
                            {plan.priceInr !== null
                              ? `₹${plan.priceInr.toLocaleString('en-IN')}`
                              : plan.priceNote}
                          </p>
                        </div>

                        <ul className="mt-4 space-y-2 text-xs text-slate-300">
                          {plan.features.map((feature) => (
                            <li key={feature} className="flex items-start gap-2">
                              <CheckCircle2
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]"
                                aria-hidden="true"
                              />
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        to="/plans"
                        className="btn-press mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-white/10 px-3 py-2 text-xs font-bold tracking-wide text-white uppercase hover:bg-[var(--color-primary)] hover:text-slate-950"
                      >
                        View Details
                      </Link>
                    </article>
                  ))}
              </div>
            </div>
          </section>
        );

      case 'coachSpotlight': {
        const headCoach = config.trainers.find((t) => t.isHeadCoach) ?? config.trainers[0];
        if (!headCoach) return null;
        return (
          <section key="coachSpotlight" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                  <img
                    src={headCoach.imageUrl}
                    alt={`${headCoach.name} training at Rudra Gym`}
                    width={800}
                    height={600}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>
              <div className="space-y-4 lg:col-span-7">
                <p className="text-xs font-semibold tracking-widest text-[var(--color-primary)] uppercase">
                  Personal Coaching
                </p>
                <h2 className="font-display text-3xl font-bold uppercase sm:text-4xl">
                  Train Under {headCoach.name}
                </h2>
                <p className="text-sm font-medium text-[var(--color-secondary)]">
                  {headCoach.role} • {headCoach.specialty}
                </p>
                <p className="text-base text-[var(--color-muted)]">{headCoach.bio}</p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    to="/trainers"
                    className="btn-press inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-[var(--color-primary-hover)]"
                  >
                    <span>Meet Our Trainers</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/achievements"
                    className="btn-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
                  >
                    <Trophy className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>Coach Achievements</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'achievementsPreview':
        return (
          <section
            key="achievementsPreview"
            className="border-t border-[var(--color-border)] bg-[var(--color-surface)]/40"
          >
            <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-semibold tracking-widest text-[var(--color-primary)] uppercase">
                    Verified Record
                  </p>
                  <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
                    Coach Ajay Achievements
                  </h2>
                </div>
                <Link
                  to="/achievements"
                  className="btn-press inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] hover:underline"
                >
                  <span>View Achievements Page</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              {publishedAchievements.length > 0 ? (
                <div className="mt-8 grid gap-5 md:grid-cols-3">
                  {publishedAchievements.slice(0, 3).map((item) => (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                    >
                      <p className="text-xs font-semibold text-[var(--color-primary)] uppercase">
                        {item.category}
                      </p>
                      <h3 className="font-display mt-1 text-2xl font-bold uppercase">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-white">{item.awardOrMedal}</p>
                      <p className="mt-2 text-xs text-[var(--color-muted)]">{item.description}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <Trophy
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="font-display text-xl font-bold uppercase">
                          Admin-Published Achievements Section Ready
                        </h3>
                        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
                          No awards or competition records are fabricated here. When the Super Admin
                          publishes Coach Ajay&apos;s verified competition titles, photos, and
                          certificates, they appear here automatically.
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/achievements"
                      className="btn-press inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-white hover:bg-white/5"
                    >
                      Open Showcase
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </section>
        );

      case 'reviewsPreview':
        return (
          <section key="reviewsPreview" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold tracking-widest text-[var(--color-primary)] uppercase">
                  Member Feedback
                </p>
                <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
                  Reviews &amp; Ratings
                </h2>
              </div>
              <Link
                to="/reviews"
                className="btn-press inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] hover:underline"
              >
                <span>See All Reviews</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {approvedReviews.length > 0 ? (
              <div className="mt-8 grid gap-5 md:grid-cols-3">
                {approvedReviews.slice(0, 3).map((review) => (
                  <article
                    key={review.id}
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                  >
                    <p className="text-sm font-bold text-white">{review.memberName}</p>
                    <p className="mt-2 text-sm text-[var(--color-muted)]">{review.comment}</p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Star
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-display text-xl font-bold uppercase">
                        Verified Member Reviews Only
                      </h3>
                      <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
                        We never display synthetic testimonials. Registered Rudra Gym members can
                        submit ratings from their dashboard after joining.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/login"
                    className="btn-press inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-white hover:bg-white/5"
                  >
                    Member Login
                  </Link>
                </div>
              </div>
            )}
          </section>
        );

      case 'ctaBanner':
        return (
          <section key="ctaBanner" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-[var(--color-primary)]/35 bg-gradient-to-br from-[var(--color-surface-elevated)] to-[var(--color-surface)] p-8 sm:p-12">
              <div className="grid items-center gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-8">
                  <p className="text-xs font-semibold tracking-widest text-[var(--color-primary)] uppercase">
                    Visit Rudra Gym Today
                  </p>
                  <h2 className="font-display text-3xl font-bold uppercase sm:text-4xl">
                    Ready to Start Training in Somarasampettai?
                  </h2>
                  <p className="text-sm text-[var(--color-muted)] sm:text-base">
                    {config.contact.address}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
                  <a
                    href={`tel:${config.contact.phones[0]}`}
                    className="btn-press tabular-nums inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-5 py-3 text-sm font-semibold text-white hover:border-[var(--color-primary)]"
                  >
                    <Phone className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>Call {config.contact.phones[0]}</span>
                  </a>
                  <Link
                    to="/register"
                    className="btn-press inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-slate-950 hover:bg-[var(--color-primary-hover)]"
                  >
                    <span>Register Now</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        );
    }
  };

  return <div>{orderedSections.map((section) => renderSection(section.id))}</div>;
}
