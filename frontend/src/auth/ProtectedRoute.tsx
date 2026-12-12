import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';

/** Restricts a route to authenticated users and preserves the intended location. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}

/** Restricts a route to admins and shows a forbidden state to regular users. */
export function AdminRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (user.role !== 'admin') {
    return (
      <main className="mx-auto max-w-3xl px-6 py-24 text-center">
        <p className="text-xs font-bold tracking-[0.2em] text-coral">ACCESS RESTRICTED</p>
        <h1 className="mt-4 font-display text-4xl text-paper">Forbidden</h1>
        <p className="mt-4 text-muted">This area is reserved for event administrators.</p>
      </main>
    );
  }
  return <>{children}</>;
}
