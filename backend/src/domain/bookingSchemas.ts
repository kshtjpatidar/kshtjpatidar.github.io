import { z } from 'zod';

export const createBookingSchema = z.object({
  tickets: z.number()
    .int()
    .min(1)
    .refine(Number.isSafeInteger, 'Tickets must be a safe integer.'),
}).strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
