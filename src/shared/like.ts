/**
 * Escapes the wildcards in a LIKE/ILIKE search term.
 *
 * Without this, a user searching for "_" or "%" would match far more than they
 * asked for: "%_%" matches every name with at least one character. Queries pair
 * this with an explicit ESCAPE '\' clause.
 */
export function escapeLikeTerm(term: string): string {
  return term.replace(/[\\%_]/g, (character) => `\\${character}`);
}
