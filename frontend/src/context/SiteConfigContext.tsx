import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { defaultSiteConfig } from '../data/siteConfig';
import { apiRequest } from '../services/api';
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

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(defaultSiteConfig);

  // Sync live published config & records from backend when available
  useEffect(() => {
    let active = true;
    apiRequest<PublicSiteResponse>('/public/site-config')
      .then((res) => {
        if (!active) return;
        setConfig((prev) => ({
          ...prev,
          ...(res.config ?? {}),
          theme: { ...prev.theme, ...(res.config?.theme ?? {}) },
          contact: { ...prev.contact, ...(res.config?.contact ?? {}) },
          hero: { ...prev.hero, ...(res.config?.hero ?? {}) },
          about: { ...prev.about, ...(res.config?.about ?? {}) },
          plans: res.plans && res.plans.length > 0 ? res.plans : prev.plans,
          trainers: res.trainers && res.trainers.length > 0 ? res.trainers : prev.trainers,
          achievements: res.achievements
            ? res.achievements.map((a) => ({
                ...a,
                date: a.date ?? (a.eventDate ? a.eventDate.slice(0, 10) : ''),
              }))
            : prev.achievements,
          reviews: res.reviews ?? prev.reviews,
        }));
      })
      .catch(() => {
        // Backend offline in standalone frontend mode — safely keep defaultSiteConfig
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const { theme } = config;
    root.style.setProperty('--color-primary', theme.primary);
    root.style.setProperty('--color-primary-hover', theme.primaryHover);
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
  }, [config]);

  return (
    <SiteConfigContext.Provider value={{ config, setConfig }}>
      {children}
    </SiteConfigContext.Provider>
  );
}
