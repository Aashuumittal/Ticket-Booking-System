/**
 * Money conversion between the API boundary and storage.
 *
 * The API speaks ordinary decimal amounts (1500, 19.99) because that is what
 * the spec describes and what a frontend form produces. PostgreSQL stores
 * integer cents, so totals are always exact and never drift.
 */

const CENTS_PER_UNIT = 100;

/**
 * Converts a decimal amount to integer cents.
 * Rounds rather than truncates: 19.99 * 100 is 1998.9999999999998 in
 * floating point, and truncating would store 1998.
 */
export function toCents(amount: number): number {
  return Math.round(amount * CENTS_PER_UNIT);
}

/** Converts integer cents back to a decimal amount for API responses. */
export function fromCents(cents: number): number {
  return cents / CENTS_PER_UNIT;
}

/**
 * True when the amount is no more precise than cents.
 * Amounts like 19.999 are rejected rather than silently rounded, so the price
 * stored is always exactly the price the client sent.
 */
export function hasAtMostTwoDecimals(amount: number): boolean {
  const text = amount.toString();
  // Exponential notation (1e-7) means far more precision than cents.
  if (text.includes('e') || text.includes('E')) {
    return false;
  }
  return (text.split('.')[1] ?? '').length <= 2;
}
