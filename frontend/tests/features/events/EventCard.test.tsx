import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from '../../../src/features/events/EventCard';
import { formatDateTime, formatPrice } from '../../../src/lib/format';
import type { Event } from '../../../src/types/api';

const now = new Date('2030-01-01T12:00:00.000Z');

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 41,
    code: 'NIGHT-41',
    name: 'A Night Live',
    venue: 'North Arena',
    category: 'concert',
    startsAt: '2030-01-02T12:00:00.000Z',
    price: 1250,
    seatsAvailable: 24,
    createdAt: '2029-01-01T12:00:00.000Z',
    updatedAt: '2029-01-01T12:00:00.000Z',
    ...overrides,
  };
}

describe('EventCard', () => {
  it('shows event details, category tint, price, seats, and an enabled Book button', () => {
    render(<EventCard event={makeEvent()} now={now} onBook={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'A Night Live' })).toBeInTheDocument();
    expect(screen.getByText('North Arena')).toBeInTheDocument();
    expect(screen.getByText(/concert/i)).toHaveClass(/text-category-concert/);
    expect(screen.getByText(formatDateTime('2030-01-02T12:00:00.000Z'))).toBeInTheDocument();
    expect(screen.getByText(formatPrice(1250))).toBeInTheDocument();
    expect(screen.getByText(/24\s+seats left/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book' })).toBeEnabled();
  });

  it('shows the Few left hint at 10 seats and removes it above 10', () => {
    const { rerender } = render(
      <EventCard event={makeEvent({ seatsAvailable: 10 })} now={now} onBook={vi.fn()} />,
    );

    expect(screen.getByText(/few left/i)).toBeInTheDocument();

    rerender(<EventCard event={makeEvent({ seatsAvailable: 11 })} now={now} onBook={vi.fn()} />);

    expect(screen.queryByText(/few left/i)).not.toBeInTheDocument();
  });

  it('disables booking and labels sold-out and started events', () => {
    const onBook = vi.fn();
    const { rerender } = render(<EventCard event={makeEvent()} now={now} onBook={onBook} />);
    const bookButton = screen.getByRole('button', { name: 'Book' });
    expect(bookButton).toBeEnabled();

    rerender(
      <EventCard event={makeEvent({ seatsAvailable: 0 })} now={now} onBook={onBook} />,
    );
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();

    rerender(
      <EventCard event={makeEvent({ startsAt: now.toISOString(), seatsAvailable: 4 })} now={now} onBook={onBook} />,
    );
    expect(screen.getByRole('button', { name: 'Started' })).toBeDisabled();
    expect(onBook).not.toHaveBeenCalled();
  });
});
