import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminRoute } from '../../../src/auth/ProtectedRoute';
import { AuthProvider } from '../../../src/auth/AuthProvider';
import { AdminConsole } from '../../../src/features/admin/AdminConsole';
import type { Event, User } from '../../../src/types/api';

const admin: User = { id: 1, name: 'Admin User', email: 'admin@example.com', role: 'admin' };
const regularUser: User = { id: 7, name: 'Ada Lovelace', email: 'ada@example.com', role: 'user' };
const event: Event = {
  id: 41,
  code: 'NIGHT-41',
  name: 'A Night Live',
  venue: 'North Arena',
  category: 'concert',
  startsAt: '2035-06-01T19:00:00.000Z',
  price: 1250,
  seatsAvailable: 10,
  createdAt: '2034-01-01T12:00:00.000Z',
  updatedAt: '2034-01-01T12:00:00.000Z',
};
const fetcher = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderAdmin(user: User = admin) {
  localStorage.setItem('token', `${user.role}-token`);
  localStorage.setItem('user', JSON.stringify(user));
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={<AdminRoute><AdminConsole /></AdminRoute>}
          />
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

describe('AdminConsole', () => {
  it('is restricted to admins by AdminRoute', () => {
    renderAdmin(regularUser);

    expect(screen.getByRole('heading', { name: /forbidden/i })).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows Edit, Delete, and Add seats actions for each event', async () => {
    fetcher.mockResolvedValue(jsonResponse({ events: [event] }));
    renderAdmin();

    expect(await screen.findByText('A Night Live')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add seats/i })).toBeInTheDocument();
  });

  it('asks for delete confirmation and removes the event after success', async () => {
    const user = userEvent.setup();
    fetcher
      .mockResolvedValueOnce(jsonResponse({ events: [event] }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    renderAdmin();
    await user.click(await screen.findByRole('button', { name: /delete/i }));

    expect(screen.getByRole('dialog')).toHaveTextContent('A Night Live');
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => expect(screen.queryByText('A Night Live')).not.toBeInTheDocument());
    expect(fetcher).toHaveBeenLastCalledWith(
      `/api/events/${event.id}`,
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('shows EVENT_HAS_BOOKINGS server text and keeps the event row', async () => {
    const user = userEvent.setup();
    fetcher
      .mockResolvedValueOnce(jsonResponse({ events: [event] }))
      .mockResolvedValueOnce(jsonResponse({
        error: { code: 'EVENT_HAS_BOOKINGS', message: 'Events with bookings cannot be deleted.' },
      }, 409));
    renderAdmin();
    await user.click(await screen.findByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Events with bookings cannot be deleted.');
    expect(screen.getByText('A Night Live')).toBeInTheDocument();
  });

  it('updates the event row after adding seats', async () => {
    const user = userEvent.setup();
    const updatedEvent = { ...event, seatsAvailable: 15 };
    fetcher
      .mockResolvedValueOnce(jsonResponse({ events: [event] }))
      .mockResolvedValueOnce(jsonResponse({ event: updatedEvent }));
    renderAdmin();
    await user.click(await screen.findByRole('button', { name: /add seats/i }));
    await user.type(screen.getByLabelText(/seats to add/i), '5');
    await user.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => expect(screen.getByText(/15\s+seats/i)).toBeInTheDocument());
    expect(fetcher).toHaveBeenLastCalledWith(
      `/api/events/${event.id}/add-seats`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ seats: 5 }) }),
    );
  });
});
