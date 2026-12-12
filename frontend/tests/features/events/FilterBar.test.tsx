import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FilterBar } from '../../../src/features/events/FilterBar';

const emptyFilters = {};

afterEach(() => {
  vi.useRealTimers();
});

describe('FilterBar', () => {
  it('debounces search input by 300ms and emits the filters object', async () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<FilterBar filters={emptyFilters} onChange={onChange} />);

    fireEvent.change(screen.getByRole('searchbox', { name: /search/i }), { target: { value: 'jazz' } });

    expect(onChange).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(299);
    expect(onChange).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(onChange).toHaveBeenLastCalledWith({ search: 'jazz' });
  });

  it('toggles a category chip and emits the selected category', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<FilterBar filters={emptyFilters} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: /concerts/i }));

    expect(onChange).toHaveBeenLastCalledWith({ category: 'concert' });
  });

  it('emits date range and minimum/maximum price filters', () => {
    const onChange = vi.fn();
    render(<FilterBar filters={emptyFilters} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText(/from date/i), { target: { value: '2030-06-01' } });
    fireEvent.change(screen.getByLabelText(/to date/i), { target: { value: '2030-06-30' } });
    fireEvent.change(screen.getByLabelText(/minimum price/i), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText(/maximum price/i), { target: { value: '2500' } });

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
      from: '2030-06-01',
      to: '2030-06-30',
      minPrice: 500,
      maxPrice: 2500,
    }));
  });

  it('clears all active filters', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <FilterBar
        filters={{
          search: 'jazz',
          category: 'concert',
          from: '2030-06-01',
          to: '2030-06-30',
          minPrice: 500,
          maxPrice: 2500,
        }}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /clear all/i }));

    expect(onChange).toHaveBeenLastCalledWith({});
  });

  it('shows an inline error and does not emit a minimum price above the maximum', () => {
    const onChange = vi.fn();
    render(
      <FilterBar filters={{ maxPrice: 100 }} onChange={onChange} />,
    );

    fireEvent.change(screen.getByLabelText(/minimum price/i), { target: { value: '200' } });

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows an inline error and does not emit a start date after the end date', () => {
    const onChange = vi.fn();
    render(
      <FilterBar filters={{ from: '2030-06-01', to: '2030-06-30' }} onChange={onChange} />,
    );

    fireEvent.change(screen.getByLabelText(/from date/i), { target: { value: '2030-07-01' } });

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
