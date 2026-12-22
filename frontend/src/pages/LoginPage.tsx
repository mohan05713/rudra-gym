import { Dialog } from '@base-ui/react/dialog';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../context/useAuth';
import { apiRequest } from '../services/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetOpen, setResetOpen] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error('Please enter your email/phone and password.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), password);
      toast.success(`Welcome back, ${user.fullName}!`);
      if (user.role === 'MEMBER') navigate('/dashboard');
      else navigate('/admin');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      toast.error('Enter your registered email address.');
      return;
    }
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      toast.success(res.message);
      setResetEmail('');
      setResetOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-14rem)] max-w-7xl items-center justify-center px-4 py-14 sm:px-6 lg:px-8">
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xl sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-bold uppercase">Account Login</h1>
            <p className="text-xs text-[var(--color-muted)]">
              Members, Trainers, Managers &amp; Super Admin
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-id" className="block text-sm font-medium text-white">
              Email or Phone Number
            </label>
            <input
              id="login-id"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="member@example.com or 9384722040"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium text-white">
                Password
              </label>
              <Dialog.Root open={resetOpen} onOpenChange={setResetOpen}>
                <Dialog.Trigger className="cursor-pointer text-xs font-medium text-[var(--color-primary)] hover:underline">
                  Forgot password?
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
                  <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl transition-all duration-200 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0">
                    <div className="flex items-center justify-between">
                      <Dialog.Title className="font-display text-2xl font-bold uppercase">
                        Reset Password
                      </Dialog.Title>
                      <Dialog.Close
                        aria-label="Close"
                        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--color-border)] text-white"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Dialog.Close>
                    </div>
                    <p className="mt-2 text-sm text-[var(--color-muted)]">
                      Enter your registered email address to receive a secure password reset link.
                    </p>
                    <form onSubmit={handleReset} className="mt-4 space-y-4">
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white"
                      />
                      <button
                        type="submit"
                        className="btn-press inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
                      >
                        Send Reset Link
                      </button>
                    </form>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </div>

            <div className="relative mt-1.5">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] pr-12 pl-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-1.5 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--color-muted)] hover:text-white"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-press inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-3 text-xs text-[var(--color-muted)]">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
            aria-hidden="true"
          />
          <span>
            Role-based access is verified on the Express backend before routing to your Member,
            Trainer, Manager, or Super Admin dashboard.
          </span>
        </div>

        <p className="mt-5 text-center text-sm text-[var(--color-muted)]">
          New to Rudra Gym?{' '}
          <Link to="/register" className="font-semibold text-[var(--color-primary)] hover:underline">
            Register as a Member
          </Link>
        </p>
      </div>
    </section>
  );
}
