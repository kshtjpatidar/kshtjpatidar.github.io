import type { ReactNode } from 'react';

type ToastTone = 'success' | 'error';

interface ToastProps {
  children: ReactNode;
  tone?: ToastTone;
  className?: string;
}

/** Announces a success or error message accessibly. */
export function Toast({ children, tone = 'success', className = '' }: ToastProps) {
  const style = tone === 'error'
    ? 'border-coral/40 bg-coral/10 text-coral'
    : 'border-success/40 bg-success/10 text-success';

  return (
    <div
          role={tone === 'error' ? 'alert' : 'status'}
          aria-live={tone === 'error' ? 'assertive' : 'polite'}
          aria-atomic="true"
          className={`rounded-2xl border px-4 py-3 text-sm ${style} ${className}`}
        >
      {children}
    </div>
  );
}
