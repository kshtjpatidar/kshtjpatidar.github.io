export type UserRole = 'user' | 'admin';

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface Event {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  price: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  cancelledAt: string | null;
}

export interface BookingWithEvent extends Booking {
  canCancel: boolean;
  event: Pick<Event, 'id' | 'code' | 'name' | 'venue' | 'startsAt'>;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
