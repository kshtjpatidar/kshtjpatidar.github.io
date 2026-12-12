import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../api/client';
import { AuthLayout } from '../../components/AuthLayout';
import { Button } from '../../components/Button';
import { useAuth } from '../../auth/AuthProvider';
import type { User } from '../../types/api';

interface RegisterErrors {
  name?: string;
  email?: string;
  password?: string;
}

/** Registers a user, starts their session, and navigates to events. */
export function RegisterForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [serverError, setServerError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const nextErrors: RegisterErrors = {};
    if (!name.trim()) {
      nextErrors.name = 'Name is required.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }
    setErrors(nextErrors);
    setServerError('');
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setPending(true);
    try {
      await apiClient.post<{ user: User }>('/api/auth/register', {
        name: name.trim(),
        email: email.trim(),
        password,
      });
      await login({ email: email.trim(), password });
      navigate('/events', { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
        setErrors((current) => ({ ...current, email: error.message }));
      } else {
        setServerError(error instanceof ApiError ? error.message : 'Unable to create your account right now.');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="JOIN THE CROWD"
      title="Make room for a new favorite night."
      description="Create your account to find events and keep every booking in one place."
      prompt="Already have an account?"
      linkText="Log in"
      linkTo="/login"
    >
      <form noValidate onSubmit={(event) => { void submit(event); }} className="space-y-5">
        <div>
          <label htmlFor="register-name" className="mb-2 block text-sm font-semibold text-paper">Name</label>
          <input
            autoComplete="name"
            autoFocus
            id="register-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'register-name-error' : undefined}
            className="w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-paper outline-none transition focus-visible:ring-2 focus-visible:ring-gold"
          />
          {errors.name && <p id="register-name-error" className="mt-2 text-sm text-coral">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="register-email" className="mb-2 block text-sm font-semibold text-paper">Email</label>
          <input
            autoComplete="email"
            id="register-email"
            inputMode="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            className="w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-paper outline-none transition focus-visible:ring-2 focus-visible:ring-gold"
          />
          {errors.email && <p id="register-email-error" className="mt-2 text-sm text-coral">{errors.email}</p>}
        </div>
        <div>
          <label htmlFor="register-password" className="mb-2 block text-sm font-semibold text-paper">Password</label>
          <input
            autoComplete="new-password"
            id="register-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'register-password-error' : undefined}
            className="w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-paper outline-none transition focus-visible:ring-2 focus-visible:ring-gold"
          />
          {errors.password && <p id="register-password-error" className="mt-2 text-sm text-coral">{errors.password}</p>}
        </div>
        {serverError && <p role="alert" className="text-sm text-coral">{serverError}</p>}
        <Button type="submit" disabled={pending} className="w-full py-4 disabled:cursor-wait disabled:opacity-60">
          {pending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  );
}
