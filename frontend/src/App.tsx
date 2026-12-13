import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider';
import { AdminRoute, ProtectedRoute } from './auth/ProtectedRoute';
import { LoginForm } from './features/auth/LoginForm';
import { RegisterForm } from './features/auth/RegisterForm';
import { EventsPage } from './features/events/EventsPage';
import { AdminConsole } from './features/admin/AdminConsole';
import { MyBookingsPage } from './features/bookings/MyBookingsPage';
import { Button } from './components/Button';
import { EventCard } from './features/events/EventCard';
import { useEvents } from './features/events/useEvents';

function SiteNavigation() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-ink/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-8 lg:px-12">
        <Link to="/" className="flex items-center gap-3" aria-label="Stagepass home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span className="flex flex-col gap-1">
            <span className="font-display text-lg font-semibold tracking-[0.12em]">STAGEPASS</span>
            <span className="text-[0.6rem] font-semibold tracking-[0.24em] text-muted">LIVE, CLOSER</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="order-3 flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted sm:order-none sm:w-auto sm:gap-x-7">
          <Link className="inline-flex min-h-10 items-center whitespace-nowrap transition-colors hover:text-paper" to="/#discover">Discover</Link>
          <Link className="inline-flex min-h-10 items-center whitespace-nowrap transition-colors hover:text-paper" to="/#events">What’s next</Link>
          {user && <Link className="inline-flex min-h-10 items-center whitespace-nowrap transition-colors hover:text-paper" to="/events">My tickets</Link>}
          {user && <Link className="inline-flex min-h-10 items-center whitespace-nowrap transition-colors hover:text-paper" to="/bookings">My bookings</Link>}
          {user?.role === 'admin' && <Link className="inline-flex min-h-10 items-center whitespace-nowrap transition-colors hover:text-paper" to="/admin">Admin</Link>}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden min-w-0 max-w-48 break-words text-sm text-muted md:inline">{user.name}</span>
              <Button variant="secondary" onClick={logout} className="px-4 py-2.5">
                Log out
              </Button>
            </>
          ) : (
            <>
              <Link className="inline-flex min-h-11 items-center rounded-full px-3 py-2 text-sm font-semibold text-paper transition-colors hover:text-gold" to="/login">
                Log in
              </Link>
              <Link className="inline-flex min-h-11 items-center rounded-full bg-gold px-4 py-2.5 text-sm font-bold text-ink transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold" to="/register">
                Join Stagepass
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function LandingPage() {
  const { user } = useAuth();
  const { events, loading, error, refetch } = useEvents({}, Boolean(user));
  const now = new Date();

  return (
    <>
      <main>
        <section
          id="discover"
          className="mx-auto grid w-full max-w-7xl items-center gap-14 px-6 pb-20 pt-10 sm:px-10 md:pb-28 md:pt-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16 lg:px-12"
        >
          <div className="max-w-2xl">
            <p className="mb-7 flex items-center gap-3 text-xs font-semibold tracking-[0.2em] text-gold">
              <span className="size-2 rounded-full bg-success shadow-[0_0_18px_var(--color-success)]" />
              LIVE EVENT DISCOVERY
            </p>
            <h1
              aria-label="Your next live moment starts here."
              className="font-display text-5xl font-medium leading-[1.06] tracking-[-0.045em] text-paper sm:text-6xl lg:text-7xl"
            >
              Your next live
              <br />
              <span className="italic text-gold">moment</span> starts here.
            </h1>
            <p className="mt-7 max-w-lg text-base leading-7 text-muted sm:text-lg sm:leading-8">
              Find the music, stories, and shared nights that make a city feel like yours.
              One good plan starts with being there.
            </p>
            <Link
              to="/events"
              className="mt-9 inline-flex min-h-11 items-center gap-3 rounded-full bg-gold px-6 py-4 text-sm font-bold text-ink shadow-[0_10px_35px_color-mix(in_srgb,var(--color-gold)_18%,transparent)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
            >
              Explore events <span aria-hidden="true">↗</span>
            </Link>
            <div className="mt-12 flex max-w-md items-start gap-4 border-t border-line pt-6">
              <span className="mt-1 h-10 w-px shrink-0 bg-coral" aria-hidden="true" />
              <p className="text-sm leading-6 text-muted">
                Thoughtful discovery for the moments that sound better live.
              </p>
            </div>
          </div>

          <div className="stage-panel relative flex min-h-108 flex-col justify-between overflow-hidden rounded-4xl border border-line p-7 sm:min-h-136 sm:p-10">
            <div className="stage-orbit absolute -right-20 -top-16 size-88 rounded-full border border-line sm:-right-12 sm:-top-12 sm:size-112" aria-hidden="true" />
            <div className="stage-orbit absolute -right-4 top-0 size-56 rounded-full border border-line sm:right-2 sm:top-4 sm:size-76" aria-hidden="true" />
            <div className="stage-light absolute right-[18%] top-[14%] size-40 rounded-full" aria-hidden="true" />
            <div className="stage-floor absolute inset-x-0 bottom-0 h-32" aria-hidden="true" />

            <div className="relative z-10 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-[0.22em] text-muted">STAGEPASS / DISCOVER</span>
              <span className="rounded-full border border-line bg-ink/60 px-3 py-1.5 text-[0.65rem] font-semibold tracking-[0.16em] text-category-conference">
                MADE FOR LIVE
              </span>
            </div>

            <div className="relative z-10 max-w-sm pb-1">
              <p className="mb-4 text-xs font-bold tracking-[0.2em] text-category-concert">THE CITY IS YOURS</p>
              <h2 className="font-display text-4xl font-medium leading-tight tracking-[-0.035em] text-paper sm:text-5xl">
                Find the sound
                <br />
                that feels like you.
              </h2>
              <p className="mt-5 max-w-xs text-sm leading-6 text-muted">
                From first note to final encore, your next favorite memory is out there.
              </p>
              <div className="mt-8 flex flex-wrap gap-2" aria-label="Event categories">
                <span className="rounded-full border border-line bg-ink/55 px-3 py-2 text-xs font-medium text-category-concert">Concerts</span>
                <span className="rounded-full border border-line bg-ink/55 px-3 py-2 text-xs font-medium text-category-conference">Talks</span>
                <span className="rounded-full border border-line bg-ink/55 px-3 py-2 text-xs font-medium text-category-sports">Sports</span>
                <span className="rounded-full border border-line bg-ink/55 px-3 py-2 text-xs font-medium text-category-theatre">Theatre</span>
              </div>
            </div>
          </div>
        </section>

        <section id="events" className="border-t border-line bg-surface/55">
          <div className="mx-auto w-full max-w-7xl px-6 py-14 sm:px-10 md:py-20 lg:px-12">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-3 text-xs font-bold tracking-[0.2em] text-category-sports">UP NEXT</p>
                <h2 className="font-display text-3xl font-medium tracking-[-0.03em] text-paper sm:text-4xl">
                  Upcoming events
                </h2>
              </div>
              {user && !loading && !error && events.length > 0 && (
                <p className="text-sm text-muted">
                  Showing {Math.min(events.length, 3)} of {events.length} events
                </p>
              )}
            </div>

            {!user ? (
              <div className="rounded-3xl border border-line bg-surface px-6 py-10 text-center">
                <p className="text-sm leading-6 text-muted">Sign in to see upcoming events and reserve your seat.</p>
                <Link
                  to="/login"
                  className="mt-5 inline-flex min-h-11 items-center rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
                >
                  Log in to discover events
                </Link>
              </div>
            ) : loading ? (
              <div role="status" aria-label="Loading event previews" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="min-h-64 animate-pulse rounded-3xl border border-line bg-surface p-6" aria-hidden="true">
                    <div className="h-3 w-24 rounded bg-line" />
                    <div className="mt-8 h-6 w-3/4 rounded bg-line" />
                    <div className="mt-4 h-4 w-1/2 rounded bg-line" />
                    <div className="mt-10 border-t border-dashed border-line pt-6">
                      <div className="h-5 w-20 rounded bg-line" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div role="alert" className="rounded-3xl border border-line bg-surface px-6 py-10 text-center">
                <p className="font-display text-2xl text-paper">Events could not load</p>
                <p className="mt-3 text-sm text-muted">{error}</p>
                <Button className="mt-6" onClick={refetch}>Try again</Button>
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-3xl border border-line bg-surface px-6 py-10 text-center">
                <h3 className="font-display text-2xl text-paper">No upcoming events yet</h3>
                <p className="mt-3 text-sm text-muted">Check back soon to see what’s happening around you.</p>
                {user.role === 'admin' && (
                  <Link
                    to="/admin"
                    className="mt-5 inline-flex min-h-11 items-center rounded-full border border-line px-5 py-3 text-sm font-semibold text-paper transition hover:border-gold hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
                  >
                    Add an event
                  </Link>
                )}
              </div>
            ) : (
              <>
                <div aria-label="Featured upcoming events" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {events.slice(0, 3).map((event) => (
                    <EventCard key={event.id} event={event} now={now} />
                  ))}
                </div>
                <div className="mt-8 text-center">
                  <Link
                    to="/events"
                    className="inline-flex min-h-11 items-center rounded-full border border-line px-5 py-3 text-sm font-semibold text-paper transition hover:border-gold hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
                  >
                    View all events
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-6 py-7 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-10 lg:px-12">
        <span className="font-semibold tracking-[0.16em] text-paper">STAGEPASS</span>
        <span>Made for the nights that stay with you.</span>
      </footer>
    </>
  );
}


function NotFoundPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center">
      <p className="text-xs font-bold tracking-[0.2em] text-coral">PAGE NOT FOUND</p>
      <h1 className="mt-4 font-display text-4xl text-paper">This page isn’t on the lineup.</h1>
      <Link className="mt-7 inline-flex min-h-11 items-center rounded-full bg-gold px-5 py-3 font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold" to="/">
        Back to Stagepass
      </Link>
    </main>
  );
}

/** Renders Stagepass pages inside the router and shared role-aware navigation. */
const routeTitles: Record<string, string> = {
  '/': 'Stagepass — Find your next live moment',
  '/login': 'Log in — Stagepass',
  '/register': 'Create an account — Stagepass',
  '/events': 'Discover events — Stagepass',
  '/bookings': 'My bookings — Stagepass',
  '/admin': 'Event administration — Stagepass',
};

export default function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    const route = pathname.replace(/\/+$/, '') || '/';
    document.title = routeTitles[route] ?? 'Page not found — Stagepass';
  }, [pathname]);

  return (
    <div id="top" className="min-h-screen overflow-x-clip bg-ink text-paper">
      <SiteNavigation />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginForm />} />
        <Route path="/register" element={<RegisterForm />} />
        <Route path="/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
        <Route path="/bookings" element={<ProtectedRoute><MyBookingsPage /></ProtectedRoute>} />
        <Route path="/admin" element={<AdminRoute><AdminConsole /></AdminRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
  );
}
