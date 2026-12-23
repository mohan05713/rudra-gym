import {
  ArrowRight,
  Award,
  BadgeCheck,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Dumbbell,
  HeartPulse,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Shield,
  Star,
  Trophy,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { BmiCalculator } from '../components/common/BmiCalculator';
import { ClassSchedule } from '../components/common/ClassSchedule';
import { gymHoursText } from '../components/common/GymHours';
import { Reveal } from '../components/common/Reveal';
import { useSiteConfig } from '../context/useSiteConfig';
import type { HomeSectionId, LineTextStyle } from '../types/site';
import { safeExternalUrl, whatsappUrl } from '../utils/links';

function toCss(style?: LineTextStyle): CSSProperties | undefined {
  if (!style) return undefined;
  const css: CSSProperties = {};
  if (style.color) css.color = style.color;
  if (style.fontFamily) css.fontFamily = style.fontFamily;
  if (style.fontSizePx) css.fontSize = `${style.fontSizePx}px`;
  return Object.keys(css).length > 0 ? css : undefined;
}

/** "2026-12-23" -> "23 Dec 2026"; returns '' for anything unparseable. */
function formatDate(value: string | undefined): string {
  if (!value) return '';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

const SECTION_IDS: Record<HomeSectionId, string> = {
  hero: 'home-hero',
  highlights: 'home-highlights',
  plansPreview: 'home-plans',
  coachSpotlight: 'home-trainers',
  achievementsPreview: 'home-achievements',
  reviewsPreview: 'home-reviews',
  ctaBanner: 'home-join',
};

export function HomePage() {
  const { config } = useSiteConfig();
  const copy = config.homeCopy;
  const ls = config.lineStyles ?? {};

  const orderedSections = [...config.homeSections]
    .filter((section) => section.enabled)
    .sort((a, b) => a.order - b.order);

  const publishedAchievements = [...config.achievements]
    .filter((item) => item.published)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const approvedReviews = config.reviews.filter((review) => review.approved);
  const activePlans = config.plans.filter((plan) => plan.active);
  const activeTrainers = config.trainers.filter((trainer) => trainer.active !== false);
  const phones = config.contact.phones.filter((phone) => phone.trim().length > 0);
  const waUrl = whatsappUrl(config.contact.whatsappNumber, config.contact.whatsappPrefill);
  const mapsUrl = safeExternalUrl(config.contact.mapsQueryUrl);
  const hoursText = gymHoursText(config.contact.hours);

  // Offer math from real admin-set prices only (same rules as the Plans page):
  // per-month cost and savings versus repeating the shortest priced plan.
  const pricedPlans = activePlans.filter((p) => p.priceInr !== null && p.priceInr > 0);
  const shortestPlan = pricedPlans.length
    ? pricedPlans.reduce((a, b) => (b.durationMonths < a.durationMonths ? b : a))
    : null;
  const bestValueId = pricedPlans.length
    ? pricedPlans.reduce((a, b) =>
        (b.priceInr as number) / b.durationMonths < (a.priceInr as number) / a.durationMonths
          ? b
          : a,
      ).id
    : null;

  // Ticker items come only from site config / live plan data — nothing invented.
  const tickerItems = [
    config.brandName,
    config.contact.city,
    config.contact.hours.weekdays,
    config.contact.coachName ? `Head Coach ${config.contact.coachName}` : '',
    ...activePlans.map((plan) => `${plan.label} plan`),
  ].filter((item, index, all) => item.trim().length > 0 && all.indexOf(item) === index);

  const heroIndex = orderedSections.findIndex((section) => section.id === 'hero');
  const nextSection = heroIndex >= 0 ? orderedSections[heroIndex + 1] : undefined;

  // Real member features of this site (dashboard, schedule, reminders) —
  // described as tools, not as gym results or claims.
  const memberTools = [
    {
      icon: HeartPulse,
      title: 'BMI & body-metric tracking',
      text: 'Log weight and body metrics and follow your BMI history in your member dashboard.',
      to: '#bmi-calculator',
      linkLabel: 'Try the BMI calculator',
    },
    {
      icon: ClipboardList,
      title: 'Workout & diet plans',
      text: 'Plans assigned by the coaching staff appear in your dashboard, ready for each session.',
      to: '/register',
      linkLabel: 'Create your account',
    },
    {
      icon: CalendarDays,
      title: 'Weekly class schedule',
      text: 'See group session timings for the week, with today highlighted.',
      to: '#class-schedule',
      linkLabel: 'View this week',
    },
    {
      icon: BellRing,
      title: 'Renewal reminders & receipts',
      text: 'Expiry reminders before your plan ends, with verified payment receipts on record.',
      to: '/plans',
      linkLabel: 'See membership plans',
    },
  ];

  const renderSection = (sectionId: HomeSectionId) => {
    switch (sectionId) {
      case 'hero':
        return (
          <div key="hero">
            <section
              id={SECTION_IDS.hero}
              className="relative isolate flex min-h-[calc(100svh-4rem)] scroll-mt-20 items-center overflow-hidden border-b border-[var(--color-border)]"
            >
              {config.hero.heroImageUrl && (
                <img
                  src={config.hero.heroImageUrl}
                  alt={`${config.brandName} strength training floor`}
                  width={1600}
                  height={900}
                  fetchPriority="high"
                  decoding="async"
                  className="hero-drift absolute inset-0 -z-20 h-full w-full object-cover object-center"
                />
              )}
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
                  <p
                    style={toCss(ls.heroEyebrow)}
                    className="animate-enter inline-flex items-center gap-2 rounded-full border border-[var(--color-primary)]/50 bg-[var(--color-primary)]/15 px-3.5 py-1.5 text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{config.hero.eyebrow}</span>
                  </p>

                  <h1
                    style={{ ...toCss(ls.heroHeadline), animationDelay: '70ms' }}
                    className="animate-enter font-display text-5xl font-extrabold tracking-tight text-[var(--color-text)] uppercase sm:text-6xl lg:text-7xl"
                  >
                    {config.hero.headline}
                  </h1>

                  <p
                    style={{ ...toCss(ls.heroSubheadline), animationDelay: '140ms' }}
                    className="animate-enter max-w-xl text-base text-[var(--color-muted)] sm:text-lg"
                  >
                    {config.hero.subheadline}
                  </p>

                  <div
                    style={{ animationDelay: '210ms' }}
                    className="animate-enter flex flex-wrap items-center gap-3 pt-1"
                  >
                    <Link
                      to={config.hero.primaryCtaPath}
                      style={{
                        ...(ls.heroPrimaryBtnBg ? { backgroundColor: ls.heroPrimaryBtnBg } : {}),
                        ...(ls.heroPrimaryBtnText ? { color: ls.heroPrimaryBtnText } : {}),
                      }}
                      className="btn-press group inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-base font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                    >
                      <span>{config.hero.primaryCtaLabel}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                    <Link
                      to={config.hero.secondaryCtaPath}
                      style={{
                        ...(ls.heroSecondaryBtnBg
                          ? { backgroundColor: ls.heroSecondaryBtnBg }
                          : {}),
                        ...(ls.heroSecondaryBtnText ? { color: ls.heroSecondaryBtnText } : {}),
                      }}
                      className="btn-press inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-white/5 px-6 py-3 text-base font-semibold text-[var(--color-text)] backdrop-blur-xs hover:bg-white/10"
                    >
                      <span>{config.hero.secondaryCtaLabel}</span>
                    </Link>
                    <Link
                      to="/contact?intent=free-trial"
                      className="btn-press inline-flex min-h-12 items-center px-2 py-3 text-sm font-semibold text-[var(--color-secondary)] underline-offset-4 hover:underline"
                    >
                      or book a free trial
                    </Link>
                  </div>

                  {hoursText && (
                    <p
                      style={{ animationDelay: '280ms' }}
                      className="animate-enter flex items-center gap-2 text-sm text-[var(--color-muted)]"
                    >
                      <Clock
                        className="h-4 w-4 shrink-0 text-[var(--color-secondary)]"
                        aria-hidden="true"
                      />
                      <span>{hoursText}</span>
                    </p>
                  )}

                  {config.hero.stats.length > 0 && (
                    <dl
                      style={{ animationDelay: '350ms' }}
                      className="animate-enter grid grid-cols-2 gap-3 pt-4 sm:grid-cols-4"
                    >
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
                  )}
                </div>
              </div>

              {nextSection && (
                <a
                  href={`#${SECTION_IDS[nextSection.id]}`}
                  aria-label="Scroll to next section"
                  className="btn-press absolute bottom-5 left-1/2 hidden -translate-x-1/2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/70 p-2 text-[var(--color-muted)] backdrop-blur-xs hover:text-[var(--color-text)] sm:block"
                >
                  <ChevronDown className="scroll-cue h-5 w-5" aria-hidden="true" />
                </a>
              )}
            </section>

            {tickerItems.length >= 3 && (
              <div
                className="ticker overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-surface)]/60 py-3"
                aria-label={`${config.brandName} at a glance`}
              >
                <div className="ticker-track flex w-max items-center">
                  {[false, true].map((duplicate) => (
                    <ul
                      key={duplicate ? 'copy' : 'original'}
                      aria-hidden={duplicate || undefined}
                      className="flex items-center"
                    >
                      {tickerItems.map((item) => (
                        <li
                          key={item}
                          className="flex items-center gap-6 pr-6 text-xs font-semibold tracking-widest whitespace-nowrap text-[var(--color-muted)] uppercase"
                        >
                          <span>{item}</span>
                          <Dumbbell
                            className="h-3.5 w-3.5 text-[var(--color-secondary)]"
                            aria-hidden="true"
                          />
                        </li>
                      ))}
                    </ul>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'highlights':
        return (
          <section
            key="highlights"
            id={SECTION_IDS.highlights}
            className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
          >
            <Reveal>
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <p
                    style={toCss(ls.highlightsEyebrow)}
                    className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase"
                  >
                    {copy.highlightsEyebrow}
                  </p>
                  <h2
                    style={toCss(ls.highlightsHeadline)}
                    className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl"
                  >
                    {copy.highlightsHeadline}
                  </h2>
                </div>
                <Link
                  to="/about"
                  className="btn-press group inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                >
                  <span>{copy.highlightsLinkLabel}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </Reveal>

            {(config.about.description || config.about.facilityImageUrl) && (
              <div className="mt-8 grid items-center gap-8 lg:grid-cols-12">
                {config.about.facilityImageUrl && (
                  <Reveal className="lg:col-span-5">
                    <div className="group overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                      <img
                        src={config.about.facilityImageUrl}
                        alt={`Inside ${config.brandName}`}
                        width={900}
                        height={675}
                        loading="lazy"
                        decoding="async"
                        className="img-zoom aspect-[4/3] w-full object-cover"
                      />
                    </div>
                  </Reveal>
                )}
                <Reveal delayMs={90} className={config.about.facilityImageUrl ? 'lg:col-span-7' : 'lg:col-span-12'}>
                  <div className="space-y-4">
                    {config.about.title && (
                      <h3 className="font-display text-2xl font-bold uppercase sm:text-3xl">
                        {config.about.title}
                      </h3>
                    )}
                    {config.about.description && (
                      <p className="text-base text-[var(--color-muted)]">
                        {config.about.description}
                      </p>
                    )}
                    {config.about.mission && (
                      <p className="border-l-2 border-[var(--color-primary)] pl-4 text-sm text-[var(--color-muted)]">
                        {config.about.mission}
                      </p>
                    )}
                    {config.contact.address && (
                      <p className="flex items-start gap-2 text-sm text-[var(--color-muted)]">
                        <MapPin
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-secondary)]"
                          aria-hidden="true"
                        />
                        <span>{config.contact.address}</span>
                      </p>
                    )}
                  </div>
                </Reveal>
              </div>
            )}

            {config.about.pillars.length > 0 && (
              <div className="mt-8 grid gap-5 md:grid-cols-3">
                {config.about.pillars.map((pillar, index) => (
                  <Reveal key={`${pillar.title}-${index}`} delayMs={index * 80} className="h-full">
                    <article className="card-interactive h-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-secondary)]">
                        {index % 3 === 0 ? (
                          <Dumbbell className="h-5 w-5" aria-hidden="true" />
                        ) : index % 3 === 1 ? (
                          <Award className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Shield className="h-5 w-5" aria-hidden="true" />
                        )}
                      </div>
                      <h3 className="font-display mt-4 text-2xl font-bold uppercase">
                        {pillar.title}
                      </h3>
                      <p className="mt-2 text-sm text-[var(--color-muted)]">{pillar.description}</p>
                    </article>
                  </Reveal>
                ))}
              </div>
            )}

            <Reveal delayMs={60}>
              <h3 className="font-display mt-12 text-2xl font-bold uppercase">
                Your membership, tracked online
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
                Members get a private dashboard on this site — no paper cards, no guessing your
                renewal date.
              </p>
            </Reveal>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {memberTools.map((tool, index) => (
                <Reveal key={tool.title} delayMs={index * 70} className="h-full">
                  <article className="card-interactive flex h-full flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                    <tool.icon
                      className="h-6 w-6 text-[var(--color-secondary)]"
                      aria-hidden="true"
                    />
                    <h4 className="font-display mt-3 text-xl font-bold uppercase">{tool.title}</h4>
                    <p className="mt-1.5 flex-1 text-sm text-[var(--color-muted)]">{tool.text}</p>
                    {tool.to.startsWith('#') ? (
                      <a
                        href={tool.to}
                        className="btn-press group mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                      >
                        <span>{tool.linkLabel}</span>
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <Link
                        to={tool.to}
                        className="btn-press group mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                      >
                        <span>{tool.linkLabel}</span>
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    )}
                  </article>
                </Reveal>
              ))}
            </div>
          </section>
        );

      case 'plansPreview':
        return (
          <section
            key="plansPreview"
            id={SECTION_IDS.plansPreview}
            className="scroll-mt-20 border-y border-[var(--color-border)] bg-[var(--color-surface)]/50"
          >
            <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
              <Reveal>
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                  <div>
                    <p
                      style={toCss(ls.plansEyebrow)}
                      className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase"
                    >
                      {copy.plansEyebrow}
                    </p>
                    <h2
                      style={toCss(ls.plansHeadline)}
                      className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl"
                    >
                      {copy.plansHeadline}
                    </h2>
                    <p
                      style={toCss(ls.plansSubheadline)}
                      className="mt-2 max-w-2xl text-sm text-[var(--color-muted)]"
                    >
                      {copy.plansSubheadline}
                    </p>
                  </div>
                  <Link
                    to="/plans"
                    className="btn-press group inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-secondary)]"
                  >
                    <span>{copy.plansCtaLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </Reveal>

              {activePlans.length === 0 ? (
                <Reveal>
                  <p className="mt-8 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)] sm:p-8">
                    Membership plans are being updated. Please{' '}
                    <Link
                      to="/contact"
                      className="font-semibold text-[var(--color-secondary)] hover:underline"
                    >
                      contact us
                    </Link>{' '}
                    for current durations and fees.
                  </p>
                </Reveal>
              ) : (
                <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {activePlans.map((plan, index) => {
                    const perMonth =
                      plan.priceInr !== null && plan.durationMonths > 1
                        ? Math.round(plan.priceInr / plan.durationMonths)
                        : null;
                    const savingsPct =
                      shortestPlan && plan.priceInr !== null && plan.id !== shortestPlan.id
                        ? Math.round(
                            (1 -
                              plan.priceInr /
                                plan.durationMonths /
                                ((shortestPlan.priceInr as number) /
                                  shortestPlan.durationMonths)) *
                              100,
                          )
                        : null;
                    return (
                      <Reveal key={plan.id} delayMs={Math.min(index, 4) * 70} className="h-full">
                        <article
                          className={`card-interactive flex h-full flex-col justify-between rounded-2xl border p-5 ${
                            plan.popular
                              ? 'border-[var(--color-primary)] bg-[var(--color-surface-elevated)] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.85)] ring-1 ring-[var(--color-primary)]/60'
                              : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-display text-2xl font-bold uppercase">
                                {plan.label}
                              </h3>
                              <span className="flex flex-col items-end gap-1">
                                {plan.popular && (
                                  <span className="rounded-full bg-[var(--color-primary)]/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-secondary)] uppercase">
                                    Popular
                                  </span>
                                )}
                                {plan.id === bestValueId && pricedPlans.length > 1 && (
                                  <span className="rounded-full bg-[var(--color-accent)] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-slate-950 uppercase">
                                    Best Value
                                  </span>
                                )}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                              {plan.tagline}
                            </p>

                            <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/70 px-3 py-2.5">
                              <p className="text-[11px] font-medium tracking-wider text-[var(--color-muted)] uppercase">
                                Membership fee
                              </p>
                              <p className="tabular-nums font-display mt-0.5 text-xl font-bold text-[var(--color-text)]">
                                {plan.priceInr !== null
                                  ? `₹${plan.priceInr.toLocaleString('en-IN')}`
                                  : plan.priceNote}
                              </p>
                              {perMonth !== null && (
                                <p className="tabular-nums mt-1 text-xs text-[var(--color-muted)]">
                                  ≈ ₹{perMonth.toLocaleString('en-IN')}/month
                                  {savingsPct !== null && savingsPct > 0 && shortestPlan && (
                                    <span className="font-semibold text-[var(--color-accent)]">
                                      {' '}
                                      · Save {savingsPct}% vs {shortestPlan.label}
                                    </span>
                                  )}
                                </p>
                              )}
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
                      </Reveal>
                    );
                  })}
                </div>
              )}

              <Reveal delayMs={60}>
                <p className="mt-6 text-sm text-[var(--color-muted)]">
                  Not sure which duration fits you?{' '}
                  <Link
                    to="/contact?intent=free-trial"
                    className="font-semibold text-[var(--color-secondary)] underline-offset-4 hover:underline"
                  >
                    Book a free trial session
                  </Link>{' '}
                  first, then decide.
                </p>
              </Reveal>
            </div>
          </section>
        );

      case 'coachSpotlight': {
        const headCoach =
          activeTrainers.find((trainer) => trainer.isHeadCoach) ?? activeTrainers[0];
        const otherTrainers = activeTrainers
          .filter((trainer) => trainer.id !== headCoach?.id)
          .slice(0, 6);

        if (!headCoach) {
          return (
            <section
              key="coachSpotlight"
              id={SECTION_IDS.coachSpotlight}
              className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
            >
              <Reveal>
                <p
                  style={toCss(ls.coachEyebrow)}
                  className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase"
                >
                  {copy.coachEyebrow}
                </p>
                <div className="mt-4 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                  <h2 className="font-display text-2xl font-bold uppercase">
                    Trainer profiles coming soon
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted)]">
                    Coach profiles are being updated. Visit the gym or contact us to meet the
                    coaching team in person.
                  </p>
                  <Link
                    to="/contact"
                    className="btn-press mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
                  >
                    Contact the gym
                  </Link>
                </div>
              </Reveal>
            </section>
          );
        }

        const specialties = headCoach.specialty
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item.length > 0);

        return (
          <section
            key="coachSpotlight"
            id={SECTION_IDS.coachSpotlight}
            className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
          >
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <Reveal className="lg:col-span-5">
                <div className="group overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                  {headCoach.imageUrl ? (
                    <img
                      src={headCoach.imageUrl}
                      alt={`${headCoach.name} training at ${config.brandName}`}
                      width={800}
                      height={600}
                      loading="lazy"
                      decoding="async"
                      className="img-zoom aspect-[4/3] w-full object-cover"
                    />
                  ) : (
                    <div
                      className="flex aspect-[4/3] w-full items-center justify-center bg-[var(--color-surface-elevated)]"
                      aria-hidden="true"
                    >
                      <Dumbbell className="h-12 w-12 text-[var(--color-secondary)]" />
                    </div>
                  )}
                </div>
              </Reveal>
              <Reveal delayMs={90} className="lg:col-span-7">
                <div className="space-y-4">
                  <p
                    style={toCss(ls.coachEyebrow)}
                    className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase"
                  >
                    {copy.coachEyebrow}
                  </p>
                  <h2
                    style={toCss(ls.coachHeadline)}
                    className="font-display text-3xl font-bold uppercase sm:text-4xl"
                  >
                    {copy.coachHeadlinePrefix} {headCoach.name}
                  </h2>
                  <p className="text-sm font-medium text-[var(--color-accent)]">
                    {headCoach.role}
                  </p>
                  {specialties.length > 0 && (
                    <ul className="flex flex-wrap gap-2" aria-label="Specialties">
                      {specialties.map((specialty) => (
                        <li
                          key={specialty}
                          className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-medium text-[var(--color-muted)]"
                        >
                          {specialty}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-base text-[var(--color-muted)]">{headCoach.bio}</p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <Link
                      to="/trainers"
                      className="btn-press group inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                    >
                      <span>{copy.coachPrimaryCta}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                    <Link
                      to="/achievements"
                      className="btn-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
                    >
                      <Trophy
                        className="h-4 w-4 text-[var(--color-secondary)]"
                        aria-hidden="true"
                      />
                      <span>{copy.coachSecondaryCta}</span>
                    </Link>
                  </div>
                </div>
              </Reveal>
            </div>

            {otherTrainers.length > 0 && (
              <>
                <Reveal>
                  <h3 className="font-display mt-12 text-2xl font-bold uppercase">
                    Also coaching at {config.brandName}
                  </h3>
                </Reveal>
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {otherTrainers.map((trainer, index) => (
                    <Reveal key={trainer.id} delayMs={index * 70} className="h-full">
                      <article className="card-interactive group h-full overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                        {trainer.imageUrl ? (
                          <img
                            src={trainer.imageUrl}
                            alt={`${trainer.name} at ${config.brandName}`}
                            width={800}
                            height={600}
                            loading="lazy"
                            decoding="async"
                            className="img-zoom aspect-[4/3] w-full object-cover"
                          />
                        ) : (
                          <div
                            className="flex aspect-[4/3] w-full items-center justify-center bg-[var(--color-surface-elevated)]"
                            aria-hidden="true"
                          >
                            <Dumbbell className="h-10 w-10 text-[var(--color-secondary)]" />
                          </div>
                        )}
                        <div className="p-5">
                          <h4 className="font-display text-2xl font-bold uppercase">
                            {trainer.name}
                          </h4>
                          <p className="mt-0.5 text-sm font-medium text-[var(--color-accent)]">
                            {trainer.role}
                          </p>
                          {trainer.specialty && (
                            <p className="mt-1 text-xs font-medium tracking-wide text-[var(--color-secondary)] uppercase">
                              {trainer.specialty}
                            </p>
                          )}
                          {trainer.bio && (
                            <p className="mt-2 line-clamp-3 text-sm text-[var(--color-muted)]">
                              {trainer.bio}
                            </p>
                          )}
                        </div>
                      </article>
                    </Reveal>
                  ))}
                </div>
              </>
            )}
          </section>
        );
      }

      case 'achievementsPreview':
        return (
          <section
            key="achievementsPreview"
            id={SECTION_IDS.achievementsPreview}
            className="scroll-mt-20 border-t border-[var(--color-border)] bg-[var(--color-surface)]/40"
          >
            <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
              <Reveal>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <p
                      style={toCss(ls.achievementsEyebrow)}
                      className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase"
                    >
                      {copy.achievementsEyebrow}
                    </p>
                    <h2
                      style={toCss(ls.achievementsHeadline)}
                      className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl"
                    >
                      {copy.achievementsHeadline}
                    </h2>
                  </div>
                  <Link
                    to="/achievements"
                    className="btn-press group inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                  >
                    <span>{copy.achievementsLinkLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </Reveal>

              {publishedAchievements.length > 0 ? (
                <div className="mt-8 grid gap-5 md:grid-cols-3">
                  {publishedAchievements.slice(0, 3).map((item, index) => {
                    const photoUrl = safeExternalUrl(item.photoUrl);
                    const certificateUrl = safeExternalUrl(item.certificateUrl);
                    const dateLabel = formatDate(item.date);
                    return (
                      <Reveal key={item.id} delayMs={index * 80} className="h-full">
                        <article className="card-interactive group h-full overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                          {photoUrl && (
                            <img
                              src={photoUrl}
                              alt={item.title}
                              width={800}
                              height={500}
                              loading="lazy"
                              decoding="async"
                              className="img-zoom aspect-[16/10] w-full object-cover"
                            />
                          )}
                          <div className="p-5">
                            <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-[var(--color-secondary)] uppercase">
                              <span>{item.category}</span>
                              {dateLabel && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <time dateTime={item.date.slice(0, 10)}>{dateLabel}</time>
                                </>
                              )}
                            </p>
                            <h3 className="font-display mt-1 text-2xl font-bold uppercase">
                              {item.title}
                            </h3>
                            <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                              {item.awardOrMedal}
                            </p>
                            {item.competitionName && (
                              <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                                {item.competitionName}
                              </p>
                            )}
                            {item.description && (
                              <p className="mt-2 text-sm text-[var(--color-muted)]">
                                {item.description}
                              </p>
                            )}
                            {certificateUrl && (
                              <a
                                href={certificateUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-press mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                              >
                                <Award className="h-4 w-4" aria-hidden="true" />
                                View certificate
                              </a>
                            )}
                          </div>
                        </article>
                      </Reveal>
                    );
                  })}
                </div>
              ) : (
                <Reveal>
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
                </Reveal>
              )}
            </div>
          </section>
        );

      case 'reviewsPreview':
        return (
          <section
            key="reviewsPreview"
            id={SECTION_IDS.reviewsPreview}
            className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
          >
            <Reveal>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p
                    style={toCss(ls.reviewsEyebrow)}
                    className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase"
                  >
                    {copy.reviewsEyebrow}
                  </p>
                  <h2
                    style={toCss(ls.reviewsHeadline)}
                    className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl"
                  >
                    {copy.reviewsHeadline}
                  </h2>
                </div>
                <Link
                  to="/reviews"
                  className="btn-press group inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                >
                  <span>{copy.reviewsLinkLabel}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </Reveal>

            {approvedReviews.length > 0 ? (
              <div className="mt-8 grid gap-5 md:grid-cols-3">
                {approvedReviews.slice(0, 3).map((review, index) => {
                  const rating = Math.min(5, Math.max(0, Math.round(review.rating)));
                  const dateLabel = formatDate(review.createdAt);
                  return (
                    <Reveal key={review.id} delayMs={index * 80} className="h-full">
                      <article className="card-interactive flex h-full flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                        <p
                          className="flex items-center gap-0.5"
                          role="img"
                          aria-label={`Rated ${rating} out of 5`}
                        >
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              aria-hidden="true"
                              className={`h-4 w-4 ${
                                star <= rating
                                  ? 'fill-current text-[var(--color-secondary)]'
                                  : 'text-[var(--color-muted)]'
                              }`}
                            />
                          ))}
                        </p>
                        <blockquote className="mt-3 flex-1 text-sm text-[var(--color-muted)]">
                          {review.comment}
                        </blockquote>
                        <footer className="mt-4 border-t border-[var(--color-border)] pt-3">
                          <p className="text-sm font-bold text-[var(--color-text)]">
                            {review.memberName}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-muted)]">
                            {review.verifiedMember && (
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--color-accent)]">
                                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                Verified member
                              </span>
                            )}
                            {dateLabel && (
                              <time dateTime={review.createdAt.slice(0, 10)}>{dateLabel}</time>
                            )}
                          </p>
                        </footer>
                      </article>
                    </Reveal>
                  );
                })}
              </div>
            ) : (
              <Reveal>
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
              </Reveal>
            )}
          </section>
        );

      case 'ctaBanner':
        return (
          <section
            key="ctaBanner"
            id={SECTION_IDS.ctaBanner}
            className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-20 sm:px-6 lg:px-8"
          >
            <Reveal>
              <div className="relative overflow-hidden rounded-3xl border border-[var(--color-primary)]/40 bg-gradient-to-br from-[var(--color-surface-elevated)] to-[var(--color-surface)] p-8 sm:p-12">
                <div
                  className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[var(--color-primary)]/20 blur-3xl"
                  aria-hidden="true"
                />
                <div className="relative grid items-center gap-6 lg:grid-cols-12">
                  <div className="space-y-3 lg:col-span-8">
                    <p
                      style={toCss(ls.ctaEyebrow)}
                      className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase"
                    >
                      {copy.ctaEyebrow}
                    </p>
                    <h2
                      style={toCss(ls.ctaHeadline)}
                      className="font-display text-3xl font-bold uppercase sm:text-4xl"
                    >
                      {copy.ctaHeadline}
                    </h2>
                    <p
                      style={toCss(ls.ctaSubtext)}
                      className="text-sm text-[var(--color-muted)] sm:text-base"
                    >
                      {copy.ctaSubtext || config.contact.address}
                    </p>
                    {hoursText && (
                      <p className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
                        <Clock
                          className="h-4 w-4 shrink-0 text-[var(--color-secondary)]"
                          aria-hidden="true"
                        />
                        <span>{hoursText}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
                    {phones[0] && (
                      <a
                        href={telHref(phones[0])}
                        className="btn-press tabular-nums inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-5 py-3 text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-secondary)]"
                      >
                        <Phone
                          className="h-4 w-4 text-[var(--color-secondary)]"
                          aria-hidden="true"
                        />
                        <span>
                          {copy.ctaCallPrefix} {phones[0]}
                        </span>
                      </a>
                    )}
                    <Link
                      to="/register"
                      className="btn-press group inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                    >
                      <span>{copy.ctaRegisterLabel}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                    <Link
                      to="/contact?intent=free-trial"
                      className="btn-press inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--color-primary)]/60 px-6 py-3 text-sm font-semibold text-[var(--color-secondary)] hover:bg-[var(--color-primary)]/10"
                    >
                      Book a Free Trial
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </section>
        );
    }
  };

  // Supplementary blocks anchored just before the closing CTA (or at the end
  // if the admin disabled it), mirroring how the class schedule was placed.
  // They use only existing routes/components/data, so stored site config in
  // the database needs no new section ids for them to appear.
  const socialLinks = (
    [
      { label: 'Instagram', url: safeExternalUrl(config.socialLinks.instagram) },
      { label: 'YouTube', url: safeExternalUrl(config.socialLinks.youtube) },
      { label: 'Facebook', url: safeExternalUrl(config.socialLinks.facebook) },
    ] as const
  ).filter((link) => link.url);

  const trialSteps = [
    {
      title: 'Book your trial',
      text: 'Pick a date on the free-trial form — it takes a minute, no payment needed.',
    },
    {
      title: 'Visit the gym',
      text: config.contact.address
        ? `Come to ${config.contact.address}`
        : 'Come in during gym hours and meet the coaching team.',
    },
    {
      title: 'Train, then decide',
      text: 'Try a session, see the floor and equipment, and choose a plan only if it fits you.',
    },
  ];

  const supplementary = (
    <>
      <div id="class-schedule" className="scroll-mt-20">
        <Reveal>
          <ClassSchedule />
        </Reveal>
      </div>

      <section
        aria-label="BMI calculator and free trial"
        className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
      >
        <Reveal>
          <p className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
            Start where you are
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
            Check Your BMI, Try a Session
          </h2>
        </Reveal>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <div id="bmi-calculator" className="scroll-mt-24">
              <BmiCalculator />
            </div>
          </Reveal>
          <Reveal delayMs={90} className="lg:col-span-5">
            <article className="rounded-2xl border border-[var(--color-primary)]/40 bg-gradient-to-br from-[var(--color-surface-elevated)] to-[var(--color-surface)] p-6 sm:p-8">
              <h3 className="font-display text-2xl font-bold uppercase">Your first visit</h3>
              <ol className="mt-5 space-y-5">
                {trialSteps.map((step, index) => (
                  <li key={step.title} className="flex gap-4">
                    <span
                      className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)]/15 text-lg font-bold text-[var(--color-secondary)]"
                      aria-hidden="true"
                    >
                      {index + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-[var(--color-text)]">{step.title}</p>
                      <p className="mt-0.5 text-sm text-[var(--color-muted)]">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/contact?intent=free-trial"
                  className="btn-press group inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                >
                  <span>Book a Free Trial</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
                  >
                    <MessageCircle
                      className="h-4 w-4 text-[var(--color-secondary)]"
                      aria-hidden="true"
                    />
                    {config.contact.whatsappLabel || 'WhatsApp us'}
                  </a>
                )}
              </div>
              {hoursText && (
                <p className="mt-5 flex items-center gap-2 text-sm text-[var(--color-muted)]">
                  <Clock
                    className="h-4 w-4 shrink-0 text-[var(--color-secondary)]"
                    aria-hidden="true"
                  />
                  <span>{hoursText}</span>
                </p>
              )}
            </article>
          </Reveal>
        </div>
      </section>

      {(config.contact.address || phones.length > 0 || hoursText) && (
        <section
          aria-label="Visit and contact"
          className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
        >
          <Reveal>
            <p className="text-xs font-semibold tracking-widest text-[var(--color-secondary)] uppercase">
              Visit &amp; contact
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold uppercase sm:text-4xl">
              Find Us in {config.contact.city || 'Town'}
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {config.contact.address && (
              <Reveal className="h-full">
                <article className="card-interactive flex h-full flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <MapPin className="h-6 w-6 text-[var(--color-secondary)]" aria-hidden="true" />
                  <h3 className="font-display mt-3 text-xl font-bold uppercase">The gym</h3>
                  <address className="mt-1.5 flex-1 text-sm text-[var(--color-muted)] not-italic">
                    {config.contact.address}
                  </address>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-press inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
                      >
                        <Navigation
                          className="h-4 w-4 text-[var(--color-secondary)]"
                          aria-hidden="true"
                        />
                        Get directions
                      </a>
                    )}
                    <Link
                      to="/contact"
                      className="btn-press inline-flex min-h-10 items-center rounded-xl px-3 py-2 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                    >
                      Contact page
                    </Link>
                  </div>
                </article>
              </Reveal>
            )}

            {hoursText && (
              <Reveal delayMs={70} className="h-full">
                <article className="card-interactive flex h-full flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <Clock className="h-6 w-6 text-[var(--color-secondary)]" aria-hidden="true" />
                  <h3 className="font-display mt-3 text-xl font-bold uppercase">Gym hours</h3>
                  <div className="mt-1.5 flex-1 space-y-1.5 text-sm text-[var(--color-muted)]">
                    {[
                      config.contact.hours.weekdays,
                      config.contact.hours.saturday,
                      config.contact.hours.sunday,
                      config.contact.hours.note,
                    ]
                      .map((part) => part?.trim())
                      .filter(Boolean)
                      .map((part) => (
                        <p key={part}>{part}</p>
                      ))}
                  </div>
                  <a
                    href="#class-schedule"
                    className="btn-press group mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                  >
                    <span>See class timings</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </a>
                </article>
              </Reveal>
            )}

            {(phones.length > 0 || waUrl || socialLinks.length > 0) && (
              <Reveal delayMs={140} className="h-full">
                <article className="card-interactive flex h-full flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <Phone className="h-6 w-6 text-[var(--color-secondary)]" aria-hidden="true" />
                  <h3 className="font-display mt-3 text-xl font-bold uppercase">Talk to us</h3>
                  <ul className="mt-1.5 flex-1 space-y-1.5 text-sm">
                    {phones.map((phone) => (
                      <li key={phone}>
                        <a
                          href={telHref(phone)}
                          className="tabular-nums font-medium text-[var(--color-muted)] underline-offset-4 hover:text-[var(--color-text)] hover:underline"
                        >
                          {phone}
                        </a>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-press inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
                      >
                        <MessageCircle
                          className="h-4 w-4 text-[var(--color-secondary)]"
                          aria-hidden="true"
                        />
                        {config.contact.whatsappLabel || 'WhatsApp us'}
                      </a>
                    )}
                    {socialLinks.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-press inline-flex min-h-10 items-center rounded-xl px-3 py-2 text-sm font-semibold text-[var(--color-secondary)] hover:underline"
                      >
                        {link.label}
                      </a>
                    ))}
                  </div>
                </article>
              </Reveal>
            )}
          </div>
        </section>
      )}
    </>
  );

  const hasCtaBanner = orderedSections.some((section) => section.id === 'ctaBanner');
  return (
    <div>
      {orderedSections.map((section) =>
        section.id === 'ctaBanner' ? (
          <div key="supplementary-and-cta">
            {supplementary}
            {renderSection(section.id)}
          </div>
        ) : (
          renderSection(section.id)
        ),
      )}
      {!hasCtaBanner && supplementary}
    </div>
  );
}
