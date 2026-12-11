import { fromCents, hasAtMostTwoDecimals, toCents } from '../../src/shared/money';

describe('money conversion', () => {
  describe('toCents', () => {
    it.each([
      [1500, 150000],
      [19.99, 1999],
      [0.01, 1],
      [0, 0],
      [24.5, 2450],
    ])('converts %s to %s cents', (amount, cents) => {
      expect(toCents(amount)).toBe(cents);
    });

    it('rounds rather than truncating', () => {
      // 19.99 * 100 is 1998.9999999999998, so truncating would give 1998.
      expect(19.99 * 100).not.toBe(1999);
      expect(toCents(19.99)).toBe(1999);
    });
  });

  it('survives a round trip', () => {
    for (const amount of [0, 0.01, 19.99, 24.5, 1500, 99999.99]) {
      expect(fromCents(toCents(amount))).toBe(amount);
    }
  });

  describe('hasAtMostTwoDecimals', () => {
    it.each([1500, 19.99, 0.1, 0, 0.01])('accepts %s', (amount) => {
      expect(hasAtMostTwoDecimals(amount)).toBe(true);
    });

    it.each([19.999, 0.001, 1.00001])('rejects %s', (amount) => {
      expect(hasAtMostTwoDecimals(amount)).toBe(false);
    });

    it('rejects an amount written in exponential notation', () => {
      // 1e-7 stringifies as "1e-7", which has no visible decimal part but is
      // far finer than cents.
      expect(1e-7.toString()).toContain('e');
      expect(hasAtMostTwoDecimals(1e-7)).toBe(false);
    });
  });
});
