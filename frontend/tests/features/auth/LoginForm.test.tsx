import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../../src/auth/AuthProvider';
import { LoginForm } from '../../../src/features/auth/LoginForm';
import type { User } from '../../../src/types/api';

const user: User = {
  id: 7,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  role: 'user',
};
const fetcher = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderLoginForm() {
  return render(
    <AuthProvider>
      <MemoryRouter>
        <LoginForm />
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

describe('LoginForm', () => {
  it('shows inline errors for an empty email and password', async () => {
    const userActions = userEvent.setup();
    renderLoginForm();

    await userActions.click(screen.getByRole('button', { name: /log in|sign in/i }));

    expect(await screen.findByText(/email.*required/i)).toBeInTheDocument();
    expect(screen.getByText(/password.*required/i)).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows an inline error for an invalid email', async () => {
    const userActions = userEvent.setup();
    renderLoginForm();
    await userActions.type(screen.getByLabelText(/email/i), 'not-an-email');
    await userActions.type(screen.getByLabelText(/password/i), 'some-password');
    await userActions.click(screen.getByRole('button', { name: /log in|sign in/i }));

    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows the server message after a 401 response', async () => {
    const userActions = userEvent.setup();
    fetcher.mockResolvedValue(jsonResponse({
      error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    }, 401));
    renderLoginForm();
    await userActions.type(screen.getByLabelText(/email/i), user.email);
    await userActions.type(screen.getByLabelText(/password/i), 'wrong-password');
    await userActions.click(screen.getByRole('button', { name: /log in|sign in/i }));

    expect(await screen.findByText('Email or password is incorrect.')).toBeInTheDocument();
  });

  it('disables submit while the login request is pending', async () => {
    const userActions = userEvent.setup();
    let finishRequest: ((response: Response) => void) | undefined;
    fetcher.mockImplementation(() => new Promise((resolve) => {
      finishRequest = resolve;
    }));
    renderLoginForm();
    await userActions.type(screen.getByLabelText(/email/i), user.email);
    await userActions.type(screen.getByLabelText(/password/i), 'correct-horse-battery');
    const submit = screen.getByRole('button', { name: /log in|sign in/i });

    await userActions.click(submit);
    expect(submit).toBeDisabled();
    if (!finishRequest) {
      throw new Error('Expected the login request to be pending.');
    }
    finishRequest(jsonResponse({ token: 'signed-token', user }));

    await waitFor(() => expect(submit).not.toBeDisabled());
  });
});
