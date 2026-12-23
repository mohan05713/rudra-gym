import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PublicLayout } from './components/layout/PublicLayout';
import { AuthProvider } from './context/AuthContext';
import { SiteConfigProvider } from './context/SiteConfigContext';

// Route-level code splitting: the dashboards pull in recharts / dnd-kit, which
// public visitors should not have to download.
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const PlansPage = lazy(() => import('./pages/PlansPage').then((m) => ({ default: m.PlansPage })));
const TrainersPage = lazy(() =>
  import('./pages/TrainersPage').then((m) => ({ default: m.TrainersPage })),
);
const AchievementsPage = lazy(() =>
  import('./pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage })),
);
const ReviewsPage = lazy(() =>
  import('./pages/ReviewsPage').then((m) => ({ default: m.ReviewsPage })),
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const PolicyPage = lazy(() =>
  import('./pages/PolicyPage').then((m) => ({ default: m.PolicyPage })),
);
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const MemberDashboard = lazy(() =>
  import('./pages/MemberDashboard').then((m) => ({ default: m.MemberDashboard })),
);
const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PageFallback() {
  return (
    <div
      className="flex min-h-[50dvh] items-center justify-center text-sm text-[var(--color-muted)]"
      role="status"
    >
      Loading…
    </div>
  );
}

function NotFoundPage() {
  return (
    <section className="mx-auto flex min-h-[50dvh] max-w-7xl flex-col items-center justify-center gap-4 px-4 py-14 text-center">
      <h1 className="font-display text-5xl font-bold uppercase">Page not found</h1>
      <p className="text-sm text-[var(--color-muted)]">
        That page doesn&apos;t exist. Head back home or check our membership plans.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="btn-press inline-flex min-h-11 items-center rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
        >
          Go home
        </Link>
        <Link
          to="/plans"
          className="btn-press inline-flex min-h-11 items-center rounded-xl border border-[var(--color-border)] px-5 py-2.5 text-sm font-semibold"
        >
          View plans
        </Link>
      </div>
    </section>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <SiteConfigProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Suspense fallback={<PageFallback />}>
              <Routes>
                {/* Public Website Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/plans" element={<PlansPage />} />
                  <Route path="/trainers" element={<TrainersPage />} />
                  <Route path="/achievements" element={<AchievementsPage />} />
                  <Route path="/reviews" element={<ReviewsPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/terms" element={<PolicyPage kind="terms" />} />
                  <Route path="/privacy" element={<PolicyPage kind="privacy" />} />
                  <Route path="/refund" element={<PolicyPage kind="refund" />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>

                {/* Protected Member Portal */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <MemberDashboard />
                    </ProtectedRoute>
                  }
                />

                {/* Protected Staff / Admin / Super Admin Portal */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'MANAGER', 'TRAINER']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Suspense>
            <Toaster theme="dark" richColors position="bottom-right" />
          </BrowserRouter>
        </AuthProvider>
      </SiteConfigProvider>
    </ErrorBoundary>
  );
}

export default App;
