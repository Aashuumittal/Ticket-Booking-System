import { escapeLikeTerm } from '../../shared/like';

/** The filters the list and search endpoints share, already in integer cents. */
export interface EventQuery {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  includePast: boolean;
  limit: number;
  offset: number;
}

/**
 * Builds the WHERE clause for an event query.
 *
 * Every value goes in as a bound parameter, never interpolated into the SQL.
 * Adding a filter means adding one branch here, which keeps the main query
 * untouched as filters grow.
 */
export function buildEventFilters(
  query: EventQuery,
  now: Date
): { where: string; params: unknown[] } {
  const clauses: string[] = [];
  const params: unknown[] = [];

  /** Adds one clause and its parameter, numbering the placeholder for it. */
  const add = (toClause: (placeholder: string) => string, value: unknown): void => {
    params.push(value);
    clauses.push(toClause(`$${params.length}`));
  };

  // An event that has already started cannot be booked, so it is hidden unless
  // asked for; an admin may still need to find one to correct it.
  if (!query.includePast) {
    add((p) => `starts_at > ${p}`, now);
  }
  if (query.name !== undefined) {
    add((p) => `name ILIKE '%' || ${p} || '%' ESCAPE '\\'`, escapeLikeTerm(query.name));
  }
  if (query.venue !== undefined) {
    add((p) => `venue ILIKE '%' || ${p} || '%' ESCAPE '\\'`, escapeLikeTerm(query.venue));
  }
  if (query.category !== undefined) {
    add((p) => `category = ${p}`, query.category);
  }
  if (query.from !== undefined) {
    add((p) => `starts_at >= ${p}`, query.from);
  }
  if (query.to !== undefined) {
    add((p) => `starts_at <= ${p}`, query.to);
  }
  // Price bounds are inclusive.
  if (query.minPriceCents !== undefined) {
    add((p) => `ticket_price_cents >= ${p}`, query.minPriceCents);
  }
  if (query.maxPriceCents !== undefined) {
    add((p) => `ticket_price_cents <= ${p}`, query.maxPriceCents);
  }

  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}
