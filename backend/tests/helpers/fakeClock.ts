import type { Clock } from '../../src/utils/clock.js';

/** Provides controllable time for deterministic tests. */
export class FakeClock implements Clock {
  private currentTime: Date;

  constructor(startTime: Date) {
    this.currentTime = new Date(startTime.getTime());
  }

  /** Returns a copy of the current fake time. */
  now(): Date {
    return new Date(this.currentTime.getTime());
  }

  /** Sets the fake time. */
  set(date: Date): void {
    this.currentTime = new Date(date.getTime());
  }

  /** Moves the fake time forward or backward by a duration in milliseconds. */
  advance(milliseconds: number): void {
    this.currentTime = new Date(this.currentTime.getTime() + milliseconds);
  }
}
