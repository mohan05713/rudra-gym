import { Component } from 'react';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Last-resort boundary so a render crash shows a recovery screen, not a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Render error:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[var(--color-bg)] px-4 text-center">
        <h1 className="font-display text-3xl font-bold uppercase">Something went wrong</h1>
        <p className="max-w-md text-sm text-[var(--color-muted)]">
          The page hit an unexpected error. Reloading usually fixes it — your account and payments
          are safe on the server.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-press inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
        >
          Reload page
        </button>
      </div>
    );
  }
}
