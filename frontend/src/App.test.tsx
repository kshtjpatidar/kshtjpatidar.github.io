import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './auth/AuthProvider';
import App from './App';
import type { Event, User } from './types/api';

const admin: User = {
  id: 1,
  name: 'Administrator',
  email: 'admin@example.test',
  role: 'admin',
};

const event: Event = {
  id: 41,
  code: 'NOVA-2027',
  name: 'Nova Lights Live',
  venue: 'The Glasshouse',
  category: 'concert',
  startsAt: '2030-02-14T19:30:00.000Z',
  price: 7900,
  seatsAvailable: 240,
  createdAt: '2029-01-01T12:00:00.000Z',
  updatedAt: '2029-01-01T12:00:00.000Z',
};

const fetcher = vi.fn<typeof fetch>();

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderLandingPage() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/']}>
        <App />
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

describe('Stagepass landing page', () => {
  it('offers event discovery links to signed-out visitors without requesting protected events', () => {
    renderLandingPage();

    expect(screen.getByRole('heading', { level: 1, name: /your next live moment starts here/i }))
      .toBeInTheDocument();
    expect(screen.getByRole('link', { name: /explore events/i }))
      .toHaveAttribute('href', '/events');
    expect(screen.getByText(/sign in to see upcoming events/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /log in to discover events/i }))
      .toHaveAttribute('href', '/login');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows event previews to signed-in visitors and links to the full event list', async () => {
    localStorage.setItem('token', 'signed-token');
    localStorage.setItem('user', JSON.stringify(admin));
    fetcher.mockResolvedValue(jsonResponse({ events: [event] }));

    renderLandingPage();

    expect(await screen.findByRole('heading', { level: 2, name: event.name })).toBeInTheDocument();
    expect(screen.getByText(event.venue)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view all events/i })).toHaveAttribute('href', '/events');
    expect(fetcher).toHaveBeenCalledWith('/api/events', expect.objectContaining({
      headers: expect.any(Headers),
    }));
    expect(screen.queryByRole('button', { name: 'Book' })).not.toBeInTheDocument();
  });

  it('shows an empty state to signed-in visitors when there are no upcoming events', async () => {
    localStorage.setItem('token', 'signed-token');
    localStorage.setItem('user', JSON.stringify(admin));
    fetcher.mockResolvedValue(jsonResponse({ events: [] }));

    renderLandingPage();

    expect(await screen.findByText(/no upcoming events yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /add an event/i })).toHaveAttribute('href', '/admin');
  });
});
