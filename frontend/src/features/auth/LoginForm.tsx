import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { AuthLayout } from '../../components/AuthLayout';
import { Button } from '../../components/Button';
import { useAuth } from '../../auth/AuthProvider';

interface LoginErrors {
  email?: string;
  password?: string;
}

interface LoginLocationState {
  from?: { pathname?: string };
}

/** Validates credentials and starts a session through the auth provider. */
export function LoginForm() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginErrors>({});
  const [serverError, setServerError] = useState('');
  const [pending, setPending] = useState(false);
  const locationState = location.state as LoginLocationState | null;

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const nextErrors: LoginErrors = {};
    if (!email.trim()) {
      nextErrors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }
    setErrors(nextErrors);
    setServerError('');
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setPending(true);
    try {
      await login({ email: email.trim(), password });
      navigate(locationState?.from?.pathname ?? '/events', { replace: true });
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Unable to sign in right now.');
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="WELCOME BACK"
      title="Pick up where the music left off."
      description="Sign in to keep your plans, tickets, and favorite live moments together."
      prompt="New to Stagepass?"
      linkText="Create an account"
      linkTo="/register"
    >
      <form noValidate onSubmit={(event) => { void submit(event); }} className="space-y-5">
        <div>
          <label htmlFor="login-email" className="mb-2 block text-sm font-semibold text-paper">Email</label>
          <input
            autoComplete="email"
            autoFocus
            id="login-email"
            inputMode="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            className="w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-paper outline-none transition focus-visible:ring-2 focus-visible:ring-gold"
          />
          {errors.email && <p id="login-email-error" className="mt-2 text-sm text-coral">{errors.email}</p>}
        </div>
        <div>
          <label htmlFor="login-password" className="mb-2 block text-sm font-semibold text-paper">Password</label>
          <input
            autoComplete="current-password"
            id="login-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            className="w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-paper outline-none transition focus-visible:ring-2 focus-visible:ring-gold"
          />
          {errors.password && <p id="login-password-error" className="mt-2 text-sm text-coral">{errors.password}</p>}
        </div>
        {serverError && <p role="alert" className="text-sm text-coral">{serverError}</p>}
        <Button type="submit" disabled={pending} className="w-full py-4 disabled:cursor-wait disabled:opacity-60">
          {pending ? 'Signing in…' : 'Log in'}
        </Button>
      </form>
    </AuthLayout>
  );
}
