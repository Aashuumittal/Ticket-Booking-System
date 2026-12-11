import { dayEndIso, dayStartIso, formatMoney, hasStarted } from './format';

describe('format helpers', () => {
  describe('hasStarted', () => {
    it('is true for a time in the past', () => {
      expect(hasStarted(new Date(Date.now() - 60_000).toISOString())).toBe(true);
    });

    it('is false for a time in the future', () => {
      expect(hasStarted(new Date(Date.now() + 60_000).toISOString())).toBe(false);
    });
  });

  describe('date filter boundaries', () => {
    it('turns a date into the start and end of that day', () => {
      const start = new Date(dayStartIso('2027-03-15') as string);
      const end = new Date(dayEndIso('2027-03-15') as string);

      // Read back in local time, because that is the day the reader picked.
      expect(start.getHours()).toBe(0);
      expect(start.getMinutes()).toBe(0);
      expect(end.getHours()).toBe(23);
      expect(end.getMinutes()).toBe(59);
      expect(start.getTime()).toBeLessThan(end.getTime());
    });

    it('returns undefined for an empty date, so the filter is left out', () => {
      expect(dayStartIso('')).toBeUndefined();
      expect(dayEndIso('')).toBeUndefined();
    });
  });

  it('formats money with no stray decimals on whole amounts', () => {
    expect(formatMoney(1500)).toMatch(/1,500/);
    expect(formatMoney(19.99)).toMatch(/19\.99/);
  });
});
