import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  prompt: string;
  linkText: string;
  linkTo: string;
  children: ReactNode;
}

/** Presents auth forms beside the shared Stagepass brand panel. */
export function AuthLayout({
  eyebrow,
  title,
  description,
  prompt,
  linkText,
  linkTo,
  children,
}: AuthLayoutProps) {
  return (
    <main className="mx-auto grid w-full max-w-7xl gap-6 px-5 py-8 sm:px-8 lg:min-h-[calc(100vh-5rem)] lg:grid-cols-[1fr_0.92fr] lg:gap-10 lg:px-12 lg:py-12">
      <section className="relative flex min-h-56 flex-col justify-between overflow-hidden rounded-4xl border border-line bg-surface p-7 sm:p-10 lg:min-h-[38rem]">
        <div className="stage-orbit absolute -right-20 -top-16 size-88 rounded-full border border-line" aria-hidden="true" />
        <div className="relative z-10 flex items-center gap-3">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span className="font-display text-lg font-semibold tracking-[0.12em] text-paper">STAGEPASS</span>
        </div>
        <div className="relative z-10 mt-12 max-w-lg lg:mt-0">
          <p className="text-xs font-bold tracking-[0.2em] text-gold">{eyebrow}</p>
          <h1 className="mt-5 font-display text-4xl font-medium leading-tight tracking-[-0.04em] text-paper sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-muted sm:text-base sm:leading-7">
            {description}
          </p>
          <div className="mt-8 flex items-center gap-3 text-xs font-semibold tracking-[0.14em] text-muted">
            <span className="size-2 rounded-full bg-success" aria-hidden="true" />
            BUILT FOR THE MOMENTS THAT STAY
          </div>
        </div>
        <p className="relative z-10 mt-10 text-xs tracking-[0.12em] text-muted lg:mt-0">LIVE, CLOSER.</p>
      </section>

      <section className="flex items-center justify-center rounded-4xl border border-line bg-ink px-5 py-10 sm:px-10 lg:px-14">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="text-xs font-bold tracking-[0.2em] text-category-conference">{eyebrow}</p>
            <h2 className="mt-3 font-display text-3xl font-medium text-paper">{title}</h2>
          </div>
          {children}
          <p className="mt-8 text-sm text-muted">
            {prompt}{' '}
            <Link className="inline-flex min-h-10 items-center py-2 font-semibold text-gold underline-offset-4 hover:underline" to={linkTo}>
              {linkText}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
