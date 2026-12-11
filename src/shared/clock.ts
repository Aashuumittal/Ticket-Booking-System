/**
 * The current time, behind an interface.
 *
 * Time-dependent rules ("no events in the past", "the event has already
 * started") are easier to test when the clock can be replaced, so services
 * take a Clock instead of calling new Date() themselves.
 */
export interface Clock {
  now(): Date;
}

/** The real clock, used in production. */
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

/** A clock fixed at one instant, for tests. */
export class FixedClock implements Clock {
  constructor(private readonly instant: Date) {}

  now(): Date {
    return this.instant;
  }
}
