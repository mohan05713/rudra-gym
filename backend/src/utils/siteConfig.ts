import { z } from 'zod';

/**
 * Validation for the admin-edited WebsiteConfig JSON (draft + publish).
 *
 * Previously the draft endpoint accepted any JSON object, so a compromised
 * or careless Super Admin session could publish javascript: URLs, giant
 * payloads, or malformed sections that break the public site. This schema
 * is the server-side contract for everything the Website Builder edits:
 * unknown keys are stripped (plans/trainers/reviews live in their own
 * tables and are merged in by the public endpoint), strings are bounded,
 * and URLs must be https:// or same-origin paths.
 */

const shortText = z.string().trim().max(200);
const mediumText = z.string().trim().max(600);
const longText = z.string().trim().max(4000);
// Policy bodies are plain text (paragraphs separated by blank lines),
// rendered as text nodes on the public site — never as HTML.
const policyText = z.string().trim().max(20000);

const safeUrlOrEmpty = z
  .string()
  .trim()
  .max(600)
  .refine(
    (v) => v === '' || v.startsWith('/') || v.startsWith('https://'),
    'URL must be an https:// URL or a site path',
  );

const ctaPath = z
  .string()
  .trim()
  .max(600)
  .refine(
    (v) => v.startsWith('/') || v.startsWith('https://'),
    'Link must be a site path (e.g. /plans) or an https:// URL',
  );

const colorValue = z
  .string()
  .trim()
  .max(60)
  .refine(
    (v) =>
      /^#[0-9a-fA-F]{3,8}$/.test(v) ||
      /^rgba?\(\s*[\d.,\s%]+\)$/.test(v) ||
      /^[a-zA-Z]{3,30}$/.test(v),
    'Colour must be a hex, rgb()/rgba() or named colour',
  );

const lineStyle = z
  .object({
    color: colorValue.optional(),
    fontFamily: z.string().trim().max(160).optional(),
    fontSizePx: z.number().min(8).max(120).optional(),
  })
  .strip();

const policyDoc = z
  .object({
    title: shortText,
    body: policyText,
  })
  .strip();

const dateOnly = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Date must be YYYY-MM-DD');

export const gymOfferSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    title: z.string().trim().min(2).max(140),
    description: mediumText.default(''),
    badge: shortText.default(''),
    ctaLabel: shortText.default(''),
    ctaPath: ctaPath.default('/plans'),
    active: z.boolean().default(true),
    validFrom: dateOnly.default(''),
    validUntil: dateOnly.default(''),
    displayOrder: z.number().int().min(0).max(999).default(0),
  })
  .strip()
  .refine((o) => !o.validFrom || !o.validUntil || o.validFrom <= o.validUntil, {
    message: 'Offer validFrom must be on or before validUntil',
  });

export type GymOffer = z.infer<typeof gymOfferSchema>;

/** An offer is public only when active and inside its (optional) window. */
export function isOfferLive(
  offer: Pick<GymOffer, 'active' | 'validFrom' | 'validUntil'>,
  today: string,
): boolean {
  if (!offer.active) return false;
  if (offer.validFrom && today < offer.validFrom) return false;
  if (offer.validUntil && today > offer.validUntil) return false;
  return true;
}

export const websiteConfigSchema = z
  .object({
    brandName: shortText.optional(),
    tagline: mediumText.optional(),
    logoText: shortText.optional(),
    logoSubtext: shortText.optional(),
    logoImageUrl: safeUrlOrEmpty.optional(),
    faviconUrl: safeUrlOrEmpty.optional(),
    navLoginLabel: shortText.optional(),
    navJoinLabel: shortText.optional(),
    showNavPhone: z.boolean().optional(),
    footerNote: mediumText.optional(),
    theme: z
      .object({
        primary: colorValue,
        primaryHover: colorValue,
        onPrimary: colorValue,
        secondary: colorValue,
        accent: colorValue,
        background: colorValue,
        surface: colorValue,
        surfaceElevated: colorValue,
        text: colorValue,
        muted: colorValue,
        border: colorValue,
        headingFont: z.string().trim().max(200),
        bodyFont: z.string().trim().max(200),
        baseFontSize: z.number().min(12).max(22),
        headingTracking: z.string().trim().max(30),
      })
      .strip()
      .partial()
      .optional(),
    motion: z
      .object({
        enabled: z.boolean(),
        speed: z.enum(['fast', 'normal', 'relaxed']),
        entrance: z.enum(['fade-up', 'fade', 'scale']),
        hoverLift: z.boolean(),
        smoothScroll: z.boolean(),
        pressFeedback: z.boolean(),
      })
      .strip()
      .partial()
      .optional(),
    contact: z
      .object({
        address: mediumText,
        city: shortText,
        email: z
          .string()
          .trim()
          .max(150)
          .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Valid email required'),
        phones: z.array(z.string().trim().max(25)).max(4),
        whatsappNumber: z.string().trim().max(25),
        whatsappLabel: shortText,
        whatsappPrefill: mediumText,
        coachName: shortText,
        hours: z
          .object({
            weekdays: shortText,
            saturday: shortText.optional(),
            sunday: shortText,
            note: shortText.optional(),
          })
          .strip(),
        mapsQueryUrl: safeUrlOrEmpty,
      })
      .strip()
      .partial()
      .optional(),
    socialLinks: z
      .object({
        instagram: safeUrlOrEmpty.optional(),
        youtube: safeUrlOrEmpty.optional(),
        facebook: safeUrlOrEmpty.optional(),
        twitter: safeUrlOrEmpty.optional(),
      })
      .strip()
      .optional(),
    navigation: z
      .array(
        z
          .object({
            label: shortText,
            path: ctaPath,
            visible: z.boolean(),
          })
          .strip(),
      )
      .max(15)
      .optional(),
    hero: z
      .object({
        eyebrow: shortText,
        headline: mediumText,
        subheadline: longText,
        primaryCtaLabel: shortText,
        primaryCtaPath: ctaPath,
        secondaryCtaLabel: shortText,
        secondaryCtaPath: ctaPath,
        heroImageUrl: safeUrlOrEmpty,
        stats: z
          .array(z.object({ label: shortText, value: shortText }).strip())
          .max(8),
      })
      .strip()
      .partial()
      .optional(),
    about: z
      .object({
        eyebrow: shortText,
        title: mediumText,
        description: longText,
        mission: longText,
        philosophyHeading: shortText,
        facilityImageUrl: safeUrlOrEmpty,
        pillars: z
          .array(z.object({ title: shortText, description: longText }).strip())
          .max(12),
      })
      .strip()
      .partial()
      .optional(),
    homeCopy: z
      .object({
        highlightsEyebrow: shortText,
        highlightsHeadline: mediumText,
        highlightsLinkLabel: shortText,
        plansEyebrow: shortText,
        plansHeadline: mediumText,
        plansSubheadline: longText,
        plansCtaLabel: shortText,
        plansCardButtonLabel: shortText,
        coachEyebrow: shortText,
        coachHeadlinePrefix: shortText,
        coachPrimaryCta: shortText,
        coachSecondaryCta: shortText,
        achievementsEyebrow: shortText,
        achievementsHeadline: mediumText,
        achievementsLinkLabel: shortText,
        achievementsEmptyTitle: shortText,
        achievementsEmptyText: longText,
        reviewsEyebrow: shortText,
        reviewsHeadline: mediumText,
        reviewsLinkLabel: shortText,
        reviewsEmptyTitle: shortText,
        reviewsEmptyText: longText,
        ctaEyebrow: shortText,
        ctaHeadline: mediumText,
        ctaSubtext: longText,
        ctaCallPrefix: shortText,
        ctaRegisterLabel: shortText,
      })
      .strip()
      .partial()
      .optional(),
    lineStyles: z
      .object({
        heroEyebrow: lineStyle.optional(),
        heroHeadline: lineStyle.optional(),
        heroSubheadline: lineStyle.optional(),
        heroPrimaryBtnBg: colorValue.optional(),
        heroPrimaryBtnText: colorValue.optional(),
        heroSecondaryBtnBg: colorValue.optional(),
        heroSecondaryBtnText: colorValue.optional(),
        highlightsEyebrow: lineStyle.optional(),
        highlightsHeadline: lineStyle.optional(),
        plansEyebrow: lineStyle.optional(),
        plansHeadline: lineStyle.optional(),
        plansSubheadline: lineStyle.optional(),
        coachEyebrow: lineStyle.optional(),
        coachHeadline: lineStyle.optional(),
        achievementsEyebrow: lineStyle.optional(),
        achievementsHeadline: lineStyle.optional(),
        reviewsEyebrow: lineStyle.optional(),
        reviewsHeadline: lineStyle.optional(),
        ctaEyebrow: lineStyle.optional(),
        ctaHeadline: lineStyle.optional(),
        ctaSubtext: lineStyle.optional(),
      })
      .strip()
      .optional(),
    footer: z
      .object({
        exploreHeading: shortText,
        portalHeading: shortText,
        contactHeading: shortText,
        copyrightText: mediumText,
        note: mediumText,
      })
      .strip()
      .partial()
      .optional(),
    homeSections: z
      .array(
        z
          .object({
            id: z.enum([
              'hero',
              'highlights',
              'plansPreview',
              'coachSpotlight',
              'achievementsPreview',
              'reviewsPreview',
              'ctaBanner',
            ]),
            enabled: z.boolean(),
            order: z.number().int().min(0).max(99),
          })
          .strip(),
      )
      .max(10)
      .optional(),
    offers: z.array(gymOfferSchema).max(12).optional(),
    policies: z
      .object({
        terms: policyDoc.optional(),
        privacy: policyDoc.optional(),
        refund: policyDoc.optional(),
      })
      .strip()
      .optional(),
  })
  .strip();

export type WebsiteConfig = z.infer<typeof websiteConfigSchema>;

/** Parse + sanitise an admin-supplied website config; throws ZodError. */
export function parseWebsiteConfig(input: unknown): WebsiteConfig {
  return websiteConfigSchema.parse(input);
}
