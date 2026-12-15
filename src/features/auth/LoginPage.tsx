import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/AuthContext';
import { KloudspotLogo } from '@/features/auth/KloudspotLogo';
import { ApiError } from '@/services/apiClient';

interface LocationState {
  from?: { pathname?: string };
}

export function LoginPage() {
  const { isAuthenticated, login, logoutReason, clearLogoutReason } = useAuth();
  const location = useLocation();
  const state = location.state as LocationState | null;
  const redirectTarget =
    state?.from?.pathname && state.from.pathname !== '/login'
      ? state.from.pathname
      : '/overview';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const sessionNotice =
    logoutReason === 'expired' || logoutReason === 'unauthorized'
      ? 'Your session has expired. Please sign in again.'
      : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearLogoutReason();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setErrorMessage('Invalid email or password. Please try again.');
        } else {
          setErrorMessage(err.message || 'Unable to sign in. Please try again.');
        }
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to connect to the server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#102022]">
      {/* Architectural dark-tinted backdrop matching Figma login frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_25%_35%,rgba(38,166,154,0.22),transparent_55%),linear-gradient(135deg,#0d1b1d_0%,#162d30_50%,#0b1517_100%)]"
      />
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <g stroke="#80cbc4" strokeWidth="1" fill="none">
          <path d="M0 160 L540 160 L540 900" />
          <path d="M180 0 L180 740 L900 740" />
          <path d="M540 360 L1440 360" />
          <path d="M960 0 L960 900" />
          <rect x="60" y="210" width="420" height="240" rx="4" />
          <rect x="60" y="490" width="220" height="190" rx="4" />
        </g>
      </svg>

      <main className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center gap-10 px-6 py-12 lg:flex-row lg:justify-between lg:px-12">
        {/* Left Hero Copy */}
        <div className="max-w-lg text-center lg:text-left">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-[42px]">
            Welcome to the
            <br />
            Crowd Management System
          </h1>
          <p className="mt-4 max-w-md text-sm text-teal-100/75 sm:text-base">
            Monitor live occupancy, historical trends, demographics, and visitor entry-exit activity across your venues.
          </p>
        </div>

        {/* Right Login Card */}
        <section
          aria-label="Sign in"
          className="w-full max-w-[400px] overflow-hidden rounded-xl bg-white shadow-2xl"
        >
          {/* Dark teal geometric header banner */}
          <div className="relative flex h-24 items-center justify-center overflow-hidden bg-gradient-to-r from-[#132a2a] to-[#1c4242] text-white">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
              viewBox="0 0 400 100"
              preserveAspectRatio="none"
            >
              <g stroke="#4db6ac" strokeWidth="1" fill="none">
                <polygon points="0,100 70,25 145,100" />
                <polygon points="260,0 340,75 400,15" />
                <line x1="70" y1="25" x2="260" y2="0" />
              </g>
            </svg>
            <KloudspotLogo className="relative z-10 text-white" />
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5 px-7 py-7">
            {(errorMessage || sessionNotice) && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{errorMessage ?? sessionNotice}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-email">
                Log In <span className="text-red-500">*</span>
              </Label>
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">
                Password <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 focus:outline-none"
                  tabIndex={0}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                'Login'
              )}
            </Button>
          </form>
        </section>
      </main>
    </div>
  );
}
