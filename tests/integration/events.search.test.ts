import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUserToken } from '../helpers/auth';
import { createEvent, insertStartedEvent } from '../helpers/events';

/** Reads the matched event names, so assertions stay readable. */
function names(res: { body: { events?: { name: string }[] } }): string[] {
  return (res.body.events ?? []).map((event) => event.name).sort();
}

// Events, step 9 (RED): GET /api/events/search filters by name, venue, category,
// date range and price range, and combines them.
describe('GET /api/events/search', () => {
  const app = createApp();
  let userToken: string;

  beforeAll(async () => {
    const adminToken = await createAdminToken();
    userToken = await createUserToken();

    await createEvent(app, adminToken, {
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      startsAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
      ticketPrice: 10,
    });
    await createEvent(app, adminToken, {
      name: 'Tech Conference',
      venue: 'Grand Theatre',
      category: 'conference',
      startsAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      ticketPrice: 50,
    });
    await createEvent(app, adminToken, {
      name: 'Cricket Final',
      venue: 'Open Grounds',
      category: 'sports',
      startsAt: new Date(Date.now() + 10 * 86_400_000).toISOString(),
      ticketPrice: 100,
    });
    // The underscore matters: it is a LIKE wildcard and must be treated literally.
    await createEvent(app, adminToken, {
      name: 'Sound_Check Live',
      venue: 'City Arena',
      category: 'concert',
      startsAt: new Date(Date.now() + 15 * 86_400_000).toISOString(),
      ticketPrice: 25,
    });
    await insertStartedEvent();
  });

  const search = (query: string, token = userToken) =>
    request(app).get(`/api/events/search${query}`).set('Authorization', `Bearer ${token}`);

  describe('by name', () => {
    it('matches part of a name, ignoring case', async () => {
      const res = await search('?name=rock');

      expect(res.status).toBe(200);
      expect(names(res)).toEqual(['Rock Night']);
    });

    it('treats an underscore in the term as a literal character', async () => {
      const res = await search('?name=_');

      // Unescaped, "%_%" would match every name with at least one character.
      expect(names(res)).toEqual(['Sound_Check Live']);
    });

    it('treats a percent sign in the term as a literal character', async () => {
      const res = await search('?name=%25');

      // Unescaped, "%%%" would match everything.
      expect(names(res)).toEqual([]);
    });
  });

  it('matches part of a venue, ignoring case', async () => {
    const res = await search('?venue=arena');

    expect(names(res)).toEqual(['Rock Night', 'Sound_Check Live']);
  });

  it('matches a category exactly', async () => {
    const res = await search('?category=sports');

    expect(names(res)).toEqual(['Cricket Final']);
  });

  it('filters by date range', async () => {
    const from = new Date(Date.now() + 4 * 86_400_000).toISOString();
    const to = new Date(Date.now() + 11 * 86_400_000).toISOString();

    const res = await search(`?from=${from}&to=${to}`);

    expect(names(res)).toEqual(['Cricket Final', 'Tech Conference']);
  });

  it('filters by price range, inclusive of the bounds', async () => {
    const res = await search('?minPrice=25&maxPrice=50');

    expect(names(res)).toEqual(['Sound_Check Live', 'Tech Conference']);
  });

  it('combines filters', async () => {
    const res = await search('?category=concert&venue=arena&maxPrice=20');

    expect(names(res)).toEqual(['Rock Night']);
  });

  it('returns an empty list when nothing matches', async () => {
    const res = await search('?name=nothing-matches-this');

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });

  describe('events in the past', () => {
    it('leaves them out by default', async () => {
      const res = await search('?venue=Old');

      expect(names(res)).toEqual([]);
    });

    it('includes them when asked, so an admin can find one to correct', async () => {
      const res = await search('?venue=Old&includePast=true');

      expect(names(res)).toEqual(['Last Night']);
    });
  });

  describe('invalid filters', () => {
    it.each([
      ['a from later than to', '?from=2027-02-01T00:00:00Z&to=2027-01-01T00:00:00Z'],
      ['a minPrice above maxPrice', '?minPrice=100&maxPrice=10'],
      ['an unknown category', '?category=festival'],
      ['an unparseable from', '?from=next-friday'],
      ['a negative minPrice', '?minPrice=-5'],
      ['a non-numeric maxPrice', '?maxPrice=cheap'],
    ])('returns 400 for %s', async (_label, query) => {
      const res = await search(query);

      expect(res.status).toBe(400);
    });
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/events/search?name=rock');

    expect(res.status).toBe(401);
  });
});
