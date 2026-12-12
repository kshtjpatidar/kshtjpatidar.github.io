/** Provides the current time to application services. */
export interface Clock {
  /** Returns the current time. */
  now(): Date;
}

/** Reads time from the system clock. */
export class SystemClock implements Clock {
  /** Returns the current system time. */
  now(): Date {
    return new Date();
  }
}
