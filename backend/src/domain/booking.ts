export interface BookingRecord {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPriceMinor: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  cancelledAt: string | null;
}

export interface BookingEventSummary {
  id: number;
  code: string;
  name: string;
  venue: string;
  startsAt: string;
}

export interface BookingWithEvent extends BookingRecord {
  event: BookingEventSummary;
}
