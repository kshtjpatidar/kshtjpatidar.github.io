import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../../src/auth/AuthProvider';
import { RegisterForm } from '../../../src/features/auth/RegisterForm';
import type { User } from '../../../src/types/api';

const user: User = {
  id: 8,
  name: 'Grace Hopper',
  email: 'grace@example.com',
  role: 'user',
};
const fetcher = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderRegisterForm() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterForm />} />
          <Route path="/events" element={<h1>Events dashboard</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  fetcher.mockReset();
  vi.stubGlobal('fetch', fetcher);
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('RegisterForm', () => {
  it('shows inline errors for a missing name, invalid email, and short password', async () => {
    const userActions = userEvent.setup();
    renderRegisterForm();
    await userActions.type(screen.getByLabelText(/email/i), 'not-an-email');
    await userActions.type(screen.getByLabelText(/password/i), 'short');
    await userActions.click(screen.getByRole('button', { name: /create account|register/i }));

    expect(await screen.findByText(/name.*required/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8/i)).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('registers, logs in automatically, and navigates to events', async () => {
    const userActions = userEvent.setup();
    fetcher
      .mockResolvedValueOnce(jsonResponse({ user }, 201))
      .mockResolvedValueOnce(jsonResponse({ token: 'new-user-token', user }));
    renderRegisterForm();
    await userActions.type(screen.getByLabelText(/name/i), user.name);
    await userActions.type(screen.getByLabelText(/email/i), user.email);
    await userActions.type(screen.getByLabelText(/password/i), 'correct-horse-battery');
    await userActions.click(screen.getByRole('button', { name: /create account|register/i }));

    expect(await screen.findByRole('heading', { name: 'Events dashboard' })).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem('token')).toBe('new-user-token');
  });

  it('shows EMAIL_TAKEN beside the email field', async () => {
    const userActions = userEvent.setup();
    fetcher.mockResolvedValue(jsonResponse({
      error: { code: 'EMAIL_TAKEN', message: 'An account already uses this email.' },
    }, 409));
    renderRegisterForm();
    await userActions.type(screen.getByLabelText(/name/i), user.name);
    const email = screen.getByLabelText(/email/i);
    await userActions.type(email, user.email);
    await userActions.type(screen.getByLabelText(/password/i), 'correct-horse-battery');
    await userActions.click(screen.getByRole('button', { name: /create account|register/i }));

    expect(await screen.findByText('An account already uses this email.')).toBeInTheDocument();
    expect(email).toHaveAccessibleDescription('An account already uses this email.');
  });
});
