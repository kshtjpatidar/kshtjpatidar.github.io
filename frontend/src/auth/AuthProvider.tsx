import { createContext, useContext, useState, type ReactNode } from 'react';
import { apiClient } from '../api/client';
import type { User } from '../types/api';

interface AuthState {
  token: string | null;
  user: User | null;
}

interface AuthContextValue extends AuthState {
  login(credentials: { email: string; password: string }): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return Number.isSafeInteger(candidate.id)
    && typeof candidate.name === 'string'
    && typeof candidate.email === 'string'
    && (candidate.role === 'user' || candidate.role === 'admin');
}

function clearStoredAuth(): void {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

function readStoredAuth(): AuthState {
  const token = localStorage.getItem('token');
  const serializedUser = localStorage.getItem('user');
  if (!token || !serializedUser) {
    if (token || serializedUser) {
      clearStoredAuth();
    }
    return { token: null, user: null };
  }

  try {
    const user: unknown = JSON.parse(serializedUser);
    if (!isUser(user)) {
      clearStoredAuth();
      return { token: null, user: null };
    }
    return { token, user };
  } catch {
    clearStoredAuth();
    return { token: null, user: null };
  }
}

/** Provides login state and persists the active bearer session. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(readStoredAuth);

  async function login(credentials: { email: string; password: string }): Promise<void> {
    const response = await apiClient.post<{ token: string; user: User }>('/api/auth/login', credentials);
    // localStorage exposes the token to XSS, but keeps this scaffold simple; httpOnly cookies are a safer future option.
    localStorage.setItem('token', response.token);
    localStorage.setItem('user', JSON.stringify(response.user));
    setAuth({ token: response.token, user: response.user });
  }

  function logout(): void {
    clearStoredAuth();
    setAuth({ token: null, user: null });
  }

  return (
    <AuthContext.Provider value={{ ...auth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Returns the active auth context or throws when used outside its provider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
