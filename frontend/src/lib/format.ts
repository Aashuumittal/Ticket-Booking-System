/**
 * Display formatting.
 *
 * The API stores a plain amount with no currency attached, so the currency
 * shown here is a frontend setting (VITE_CURRENCY / VITE_LOCALE).
 */
const LOCALE = import.meta.env.VITE_LOCALE ?? 'en-IN';
const CURRENCY = import.meta.env.VITE_CURRENCY ?? 'INR';

const money = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatMoney(amount: number): string {
  return money.format(amount);
}

const dateTime = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

const dateOnly = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatDate(iso: string): string {
  return dateOnly.format(new Date(iso));
}

/** True when the event has started, so booking is closed. */
export function hasStarted(startsAt: string): boolean {
  return new Date(startsAt).getTime() <= Date.now();
}

/**
 * Converts an ISO timestamp into the value a datetime-local input expects,
 * which is local time with no zone and no seconds.
 */
export function toDateTimeLocal(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/** Turns a datetime-local value back into a full ISO timestamp. */
export function fromDateTimeLocal(value: string): string {
  return new Date(value).toISOString();
}

/**
 * Turns a date input value (YYYY-MM-DD) into the ISO timestamp the API wants.
 * The boundaries follow the reader's own day, not UTC, which is what someone
 * picking "12 December" means.
 */
export function dayStartIso(date: string): string | undefined {
  return date ? new Date(`${date}T00:00:00`).toISOString() : undefined;
}

export function dayEndIso(date: string): string | undefined {
  return date ? new Date(`${date}T23:59:59.999`).toISOString() : undefined;
}
