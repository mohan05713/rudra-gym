import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { defaultSiteConfig } from '../data/siteConfig';
import { apiRequest } from '../services/api';
import { safeExternalUrl } from '../utils/links';
import type {
  CoachAchievement,
  MemberReview,
  MembershipPlan,
  SiteConfig,
  TrainerProfile,
} from '../types/site';
import { SiteConfigContext } from './useSiteConfig';

interface PublicSiteResponse {
  config: Partial<SiteConfig> | null;
  plans?: MembershipPlan[];
  trainers?: TrainerProfile[];
  achievements?: Array<
    Omit<CoachAchievement, 'date'> & { eventDate?: string; date?: string }
  >;
  reviews?: MemberReview[];
}

export function mergeSiteConfig(base: SiteConfig, patch?: Partial<SiteConfig> | null): SiteConfig {
  if (!patch) return base;
  return {
    ...base,
    ...patch,
    theme: { ...base.theme, ...(patch.theme ?? {}) },
    motion: { ...base.motion, ...(patch.motion ?? {}) },
    contact: {
      ...base.contact,
      ...(patch.contact ?? {}),
      hours: { ...base.contact.hours, ...(patch.contact?.hours ?? {}) },
    },
    socialLinks: { ...base.socialLinks, ...(patch.socialLinks ?? {}) },
    hero: { ...base.hero, ...(patch.hero ?? {}) },
    about: { ...base.about, ...(patch.about ?? {}) },
    homeCopy: { ...base.homeCopy, ...(patch.homeCopy ?? {}) },
    lineStyles: { ...(base.lineStyles ?? {}), ...(patch.lineStyles ?? {}) },
    footer: { ...base.footer, ...(patch.footer ?? {}) },
    // Offers: an explicit array (even empty) replaces the default, so the
    // admin can remove every offer. Policies merge per-document.
    offers: Array.isArray(patch.offers) ? patch.offers : base.offers,
    policies: {
      terms: { ...base.policies.terms, ...(patch.policies?.terms ?? {}) },
      privacy: { ...base.policies.privacy, ...(patch.policies?.privacy ?? {}) },
      refund: { ...base.policies.refund, ...(patch.policies?.refund ?? {}) },
    },
    navigation: patch.navigation && patch.navigation.length > 0 ? patch.navigation : base.navigation,
    homeSections:
      patch.homeSections && patch.homeSections.length > 0 ? patch.homeSections : base.homeSections,
  };
}

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(defaultSiteConfig);

  useEffect(() => {
    let active = true;
    apiRequest<PublicSiteResponse>('/public/site-config')
      .then((res) => {
        if (!active) return;
        setConfig((prev) => {
          const merged = mergeSiteConfig(prev, res.config);
          return {
            ...merged,
            plans: Array.isArray(res.plans) ? res.plans : prev.plans,
            trainers: Array.isArray(res.trainers) ? res.trainers : prev.trainers,
            achievements: res.achievements
              ? res.achievements.map((a) => ({
                  ...a,
                  date: a.date ?? (a.eventDate ? a.eventDate.slice(0, 10) : ''),
                }))
              : prev.achievements,
            reviews: res.reviews ?? prev.reviews,
          };
        });
      })
      .catch(() => {
        // Standalone frontend fallback
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const { theme, motion } = config;
    root.style.setProperty('--color-primary', theme.primary);
    root.style.setProperty('--color-primary-hover', theme.primaryHover);
    root.style.setProperty('--color-on-primary', theme.onPrimary || '#FFFFFF');
    root.style.setProperty('--color-secondary', theme.secondary);
    root.style.setProperty('--color-accent', theme.accent);
    root.style.setProperty('--color-bg', theme.background);
    root.style.setProperty('--color-surface', theme.surface);
    root.style.setProperty('--color-surface-elevated', theme.surfaceElevated);
    root.style.setProperty('--color-text', theme.text);
    root.style.setProperty('--color-muted', theme.muted);
    root.style.setProperty('--color-border', theme.border);
    root.style.setProperty('--font-heading', theme.headingFont);
    root.style.setProperty('--font-body', theme.bodyFont);
    root.style.setProperty('--font-size-base', `${theme.baseFontSize || 16}px`);
    root.style.setProperty('--heading-tracking', theme.headingTracking || '-0.02em');

    // Apply live animation settings
    const speedMs = motion.speed === 'fast' ? '160ms' : motion.speed === 'relaxed' ? '420ms' : '280ms';
    root.style.setProperty('--motion-duration', speedMs);
    root.style.setProperty('--motion-press-scale', motion.pressFeedback ? '0.97' : '1');
    root.dataset.motion = motion.enabled ? 'on' : 'none';
    root.dataset.entrance = motion.entrance;
    root.dataset.hoverLift = motion.hoverLift ? 'true' : 'false';
    root.dataset.smoothScroll = motion.smoothScroll ? 'true' : 'false';

    // Sync browser tab title & favicon
    document.title = `${config.brandName} | ${config.tagline}`;
    const faviconUrl = safeExternalUrl(config.faviconUrl);
    if (faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = faviconUrl;
    }
  }, [config]);

  return (
    <SiteConfigContext.Provider value={{ config, setConfig }}>
      {children}
    </SiteConfigContext.Provider>
  );
}
