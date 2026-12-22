import { Dialog } from '@base-ui/react/dialog';
import clsx from 'clsx';
import { Dumbbell, Menu, Phone, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { useSiteConfig } from '../../context/useSiteConfig';

export function Navbar() {
  const { config } = useSiteConfig();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = config.navigation.filter((item) => item.visible);
  const dashboardPath = user?.role === 'MEMBER' ? '/dashboard' : '/admin';

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="btn-press flex min-h-11 items-center gap-2.5 rounded-lg px-1 text-[var(--color-text)]"
          aria-label={`${config.brandName} Home`}
        >
          {config.logoImageUrl ? (
            <img
              src={config.logoImageUrl}
              alt={config.brandName}
              className="h-9 w-9 shrink-0 rounded-lg border border-[var(--color-border)] object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)]">
              <Dumbbell className="h-5 w-5" aria-hidden="true" />
            </span>
          )}
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl font-bold tracking-tight uppercase">
              {config.logoText}
            </span>
            {config.logoSubtext && (
              <span className="text-[11px] font-medium tracking-wider text-[var(--color-muted)] uppercase">
                {config.logoSubtext}
              </span>
            )}
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {visibleNav.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                clsx(
                  'btn-press rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap',
                  isActive
                    ? 'bg-[var(--color-primary)]/15 text-[var(--color-secondary)]'
                    : 'text-[var(--color-muted)] hover:bg-white/5 hover:text-[var(--color-text)]',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          {config.showNavPhone && config.contact.phones[0] && (
            <a
              href={`tel:${config.contact.phones[0]}`}
              className="btn-press tabular-nums inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-muted)] hover:border-[var(--color-secondary)] hover:text-[var(--color-text)]"
            >
              <Phone className="h-4 w-4 text-[var(--color-secondary)]" aria-hidden="true" />
              <span>{config.contact.phones[0]}</span>
            </a>
          )}
          {user ? (
            <Link
              to={dashboardPath}
              className="btn-press inline-flex min-h-10 items-center rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
            >
              {user.role === 'MEMBER' ? 'My Dashboard' : 'Admin Portal'}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="btn-press inline-flex min-h-10 items-center rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-white/5"
              >
                {config.navLoginLabel}
              </Link>
              <Link
                to="/register"
                className="btn-press inline-flex min-h-10 items-center rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
              >
                {config.navJoinLabel}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <Dialog.Trigger
            aria-label="Open navigation menu"
            className="btn-press inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Dialog.Trigger>

          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
            <Dialog.Popup
              aria-label="Mobile Navigation"
              className="fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-full max-w-xs flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-2xl transition-transform duration-250 ease-[var(--ease-drawer)] data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full"
            >
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
                <Dialog.Title className="font-display text-xl font-bold tracking-tight uppercase">
                  {config.logoText}
                </Dialog.Title>
                <Dialog.Close
                  aria-label="Close navigation menu"
                  className="btn-press inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-border)] text-[var(--color-text)] hover:bg-white/5"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </Dialog.Close>
              </div>

              <nav aria-label="Mobile links" className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto">
                {visibleNav.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      clsx(
                        'btn-press flex min-h-11 items-center rounded-lg px-3.5 py-2.5 text-base font-medium',
                        isActive
                          ? 'bg-[var(--color-primary)]/15 text-[var(--color-secondary)]'
                          : 'text-[var(--color-text)] hover:bg-white/5',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--color-border)] pt-4">
                {user ? (
                  <Link
                    to={dashboardPath}
                    onClick={() => setMobileOpen(false)}
                    className="btn-press col-span-2 flex min-h-11 items-center justify-center rounded-lg bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)]"
                  >
                    {user.role === 'MEMBER' ? 'My Dashboard' : 'Admin Portal'}
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="btn-press flex min-h-11 items-center justify-center rounded-lg border border-[var(--color-border)] text-sm font-semibold text-[var(--color-text)]"
                    >
                      {config.navLoginLabel}
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="btn-press flex min-h-11 items-center justify-center rounded-lg bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)]"
                    >
                      {config.navJoinLabel}
                    </Link>
                  </>
                )}
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </header>
  );
}
