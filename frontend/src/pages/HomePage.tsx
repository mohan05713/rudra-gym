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
  const copy = config.homeCopy;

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
              alt={`${config.brandName} strength training floor`}
              width={1600}
              height={900}
              className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
            />
            <div
              className="absolute inset-0 -z-10"
              style={{
                background: `linear-gradient(90deg, ${config.theme.background} 0%, ${config.theme.background}DD 52%, ${config.theme.background}70 100%)`,
              }}
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 -z-10"
              style={{
                background: `linear-gradient(0deg, ${config.theme.background} 0%, transparent 55%)`,
              }}
              aria-hidden="true"
            />

            <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
              <div className="max-w-2xl space-y-6">
                <p className="animate-enter inline-flex items-center gap-2 rounded-full border border-[var(--color-primary)]/50 bg-[var(--color-primary)]/15 px-3.5 py-1.5 text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{config.hero.eyebrow}</span>
                </p>

                <h1 className="animate-enter font-display text-5xl font-extrabold tracking-tight text-[var(--color-text)] uppercase sm:text-6xl lg:text-7xl">
                  {config.hero.headline}
                </h1>

                <p className="animate-enter max-w-xl text-base text-[var(--color-muted)] sm:text-lg">
                  {config.hero.subheadline}
                </p>

                <div className="animate-enter flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={config.hero.primaryCtaPath}
                    className="btn-press inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-base font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                  >
                    <span>{config.hero.primaryCtaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to={config.hero.secondaryCtaPath}
                    className="btn-press inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-white/5 px-6 py-3 text-base font-semibold text-[var(--color-text)] backdrop-blur-xs hover:bg-white/10"
                  >
                    <span>{config.hero.secondaryCtaLabel}</span>
                  </Link>
                </div>

                <dl className="grid grid-cols-2 gap-3 pt-6 sm:grid-cols-4">
                  {config.hero.stats.map((stat, idx) => (
                    <div
                      key={`${stat.label}-${idx}`}
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/85 px-4 py-3 backdrop-blur-xs"
                    >
                      <dt className="text-xs font-medium tracking-wider text-[var(--color-muted)] uppercase">
                        {stat.label}
                      </dt>
                      <dd className="font-display tabular-nums mt-1 text-xl font-bold text-[var(--color-text)]">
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
                <p className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
                  {copy.highlightsEyebrow}
                </p>
                <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
                  {copy.highlightsHeadline}
                </h2>
              </div>
              <Link
                to="/about"
                className="btn-press inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
              >
                <span>{copy.highlightsLinkLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {config.about.pillars.map((pillar, index) => (
                <article
                  key={`${pillar.title}-${index}`}
                  className="card-interactive rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-secondary)]">
                    {index % 3 === 0 ? (
                      <Dumbbell className="h-5 w-5" aria-hidden="true" />
                    ) : index % 3 === 1 ? (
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
                  <p className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
                    {copy.plansEyebrow}
                  </p>
                  <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
                    {copy.plansHeadline}
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted)]">
                    {copy.plansSubheadline}
                  </p>
                </div>
                <Link
                  to="/plans"
                  className="btn-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-secondary)]"
                >
                  <span>{copy.plansCtaLabel}</span>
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

                        <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/70 px-3 py-2.5">
                          <p className="tabular-nums font-display text-xl font-bold text-[var(--color-text)]">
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
                        className="btn-press mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-white/10 px-3 py-2 text-xs font-bold tracking-wide text-[var(--color-text)] uppercase hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)]"
                      >
                        {copy.plansCardButtonLabel}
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
                    alt={`${headCoach.name} training at ${config.brandName}`}
                    width={800}
                    height={600}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>
              <div className="space-y-4 lg:col-span-7">
                <p className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
                  {copy.coachEyebrow}
                </p>
                <h2 className="font-display text-3xl font-bold uppercase sm:text-4xl">
                  {copy.coachHeadlinePrefix} {headCoach.name}
                </h2>
                <p className="text-sm font-medium text-[var(--color-accent)]">
                  {headCoach.role} • {headCoach.specialty}
                </p>
                <p className="text-base text-[var(--color-muted)]">{headCoach.bio}</p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    to="/trainers"
                    className="btn-press inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                  >
                    <span>{copy.coachPrimaryCta}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/achievements"
                    className="btn-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
                  >
                    <Trophy className="h-4 w-4 text-[var(--color-secondary)]" aria-hidden="true" />
                    <span>{copy.coachSecondaryCta}</span>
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
                  <p className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
                    {copy.achievementsEyebrow}
                  </p>
                  <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
                    {copy.achievementsHeadline}
                  </h2>
                </div>
                <Link
                  to="/achievements"
                  className="btn-press inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                >
                  <span>{copy.achievementsLinkLabel}</span>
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
                      <p className="text-xs font-semibold text-[var(--color-secondary)] uppercase">
                        {item.category}
                      </p>
                      <h3 className="font-display mt-1 text-2xl font-bold uppercase">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-[var(--color-text)]">{item.awardOrMedal}</p>
                      <p className="mt-2 text-xs text-[var(--color-muted)]">{item.description}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <Trophy
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-secondary)]"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="font-display text-xl font-bold uppercase">
                          {copy.achievementsEmptyTitle}
                        </h3>
                        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
                          {copy.achievementsEmptyText}
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/achievements"
                      className="btn-press inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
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
                <p className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
                  {copy.reviewsEyebrow}
                </p>
                <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
                  {copy.reviewsHeadline}
                </h2>
              </div>
              <Link
                to="/reviews"
                className="btn-press inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
              >
                <span>{copy.reviewsLinkLabel}</span>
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
                    <p className="text-sm font-bold text-[var(--color-text)]">{review.memberName}</p>
                    <p className="mt-2 text-sm text-[var(--color-muted)]">{review.comment}</p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Star
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-secondary)]"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-display text-xl font-bold uppercase">
                        {copy.reviewsEmptyTitle}
                      </h3>
                      <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
                        {copy.reviewsEmptyText}
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/login"
                    className="btn-press inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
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
            <div className="rounded-3xl border border-[var(--color-primary)]/40 bg-gradient-to-br from-[var(--color-surface-elevated)] to-[var(--color-surface)] p-8 sm:p-12">
              <div className="grid items-center gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-8">
                  <p className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
                    {copy.ctaEyebrow}
                  </p>
                  <h2 className="font-display text-3xl font-bold uppercase sm:text-4xl">
                    {copy.ctaHeadline}
                  </h2>
                  <p className="text-sm text-[var(--color-muted)] sm:text-base">
                    {copy.ctaSubtext || config.contact.address}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
                  <a
                    href={`tel:${config.contact.phones[0]}`}
                    className="btn-press tabular-nums inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-5 py-3 text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-secondary)]"
                  >
                    <Phone className="h-4 w-4 text-[var(--color-secondary)]" aria-hidden="true" />
                    <span>
                      {copy.ctaCallPrefix} {config.contact.phones[0]}
                    </span>
                  </a>
                  <Link
                    to="/register"
                    className="btn-press inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                  >
                    <span>{copy.ctaRegisterLabel}</span>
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
