import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../../src/auth/AuthProvider';
import type { User } from '../../src/types/api';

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

function AuthProbe() {
  const { user: currentUser, token, login, logout } = useAuth();

  return (
    <section>
      <output aria-label="current-user">{currentUser?.email ?? 'signed out'}</output>
      <output aria-label="current-token">{token ?? 'none'}</output>
      <button onClick={() => { void login({ email: user.email, password: 'correct-horse-battery' }); }}>
        Log in
      </button>
      <button onClick={logout}>Log out</button>
    </section>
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

describe('AuthProvider', () => {
  it('stores the token and user after login', async () => {
    fetcher.mockResolvedValue(jsonResponse({ token: 'signed-token', user }));
    render(<AuthProvider><AuthProbe /></AuthProvider>);

    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByLabelText('current-user')).toHaveTextContent(user.email);
    expect(screen.getByLabelText('current-token')).toHaveTextContent('signed-token');
    expect(localStorage.getItem('token')).toBe('signed-token');
    expect(localStorage.getItem('user')).toBe(JSON.stringify(user));
  });

  it('clears the user and token on logout', async () => {
    fetcher.mockResolvedValue(jsonResponse({ token: 'signed-token', user }));
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await screen.findByText(user.email);

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(screen.getByLabelText('current-user')).toHaveTextContent('signed out');
    expect(screen.getByLabelText('current-token')).toHaveTextContent('none');
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('restores the authenticated state from localStorage after a remount', () => {
    localStorage.setItem('token', 'persisted-token');
    localStorage.setItem('user', JSON.stringify(user));

    const view = render(<AuthProvider><AuthProbe /></AuthProvider>);
    expect(screen.getByLabelText('current-user')).toHaveTextContent(user.email);
    expect(screen.getByLabelText('current-token')).toHaveTextContent('persisted-token');

    view.unmount();
    render(<AuthProvider><AuthProbe /></AuthProvider>);

    expect(screen.getByLabelText('current-user')).toHaveTextContent(user.email);
    expect(screen.getByLabelText('current-token')).toHaveTextContent('persisted-token');
  });

  it('ignores corrupt persisted auth data', () => {
    localStorage.setItem('token', 'broken-token');
    localStorage.setItem('user', '{not-json');

    render(<AuthProvider><AuthProbe /></AuthProvider>);

    expect(screen.getByLabelText('current-user')).toHaveTextContent('signed out');
    expect(screen.getByLabelText('current-token')).toHaveTextContent('none');
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});
