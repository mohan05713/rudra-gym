import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  /** Stagger delay in ms, applied as transition-delay. Keep small (<= 240). */
  delayMs?: number;
  className?: string;
}

/**
 * Scroll-reveal wrapper: fades/slides content in once when it enters the
 * viewport. Transform/opacity only, no animation library.
 *
 * Accessibility / safety:
 * - prefers-reduced-motion (or no IntersectionObserver) => visible immediately.
 * - CSS also forces `.reveal` visible under reduced-motion, when the admin
 *   motion setting is off (html[data-motion='none']), and when printing, so
 *   content can never stay hidden if the observer never fires.
 */
export function Reveal({ children, delayMs = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (!('IntersectionObserver' in window)) return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      // Fire slightly before the element is fully on screen; threshold 0 so
      // tall blocks (schedule, BMI) reveal as soon as their top edge shows.
      { rootMargin: '0px 0px -8% 0px', threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  const style: CSSProperties | undefined =
    delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined;

  return (
    <div
      ref={ref}
      style={style}
      className={`reveal${visible ? ' is-visible' : ''}${className ? ` ${className}` : ''}`}
    >
      {children}
    </div>
  );
}
