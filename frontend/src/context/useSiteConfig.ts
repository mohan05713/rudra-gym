import { createContext, useContext } from 'react';
import type { SiteConfig } from '../types/site';

export interface SiteConfigContextValue {
  config: SiteConfig;
  setConfig: React.Dispatch<React.SetStateAction<SiteConfig>>;
}

export const SiteConfigContext = createContext<SiteConfigContextValue | null>(null);

export function useSiteConfig() {
  const ctx = useContext(SiteConfigContext);
  if (!ctx) {
    throw new Error('useSiteConfig must be used inside SiteConfigProvider');
  }
  return ctx;
}
