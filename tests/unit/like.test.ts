import { escapeLikeTerm } from '../../src/shared/like';

describe('escapeLikeTerm', () => {
  it.each([
    ['plain text', 'Summer Concert', 'Summer Concert'],
    ['an underscore', 'Sound_Check', 'Sound\\_Check'],
    ['a percent sign', '50% off', '50\\% off'],
    ['a backslash', 'a\\b', 'a\\\\b'],
    ['several wildcards', '%_%', '\\%\\_\\%'],
  ])('escapes %s', (_label, term, expected) => {
    expect(escapeLikeTerm(term)).toBe(expected);
  });

  it('leaves a term that needs no escaping untouched', () => {
    expect(escapeLikeTerm('arena')).toBe('arena');
  });
});
