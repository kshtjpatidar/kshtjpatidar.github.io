import type { ReactNode } from 'react';

type BadgeTone = 'success' | 'muted' | 'danger' | 'accent';

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
}

const tones: Record<BadgeTone, string> = {
  success: 'border-success/40 bg-success/10 text-success',
  muted: 'border-line bg-ink text-muted',
  danger: 'border-coral/40 bg-coral/10 text-coral',
  accent: 'border-gold/40 bg-gold/10 text-gold',
};

/** Displays a compact status label using the shared Stagepass tokens. */
export function Badge({ children, tone = 'muted' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}
