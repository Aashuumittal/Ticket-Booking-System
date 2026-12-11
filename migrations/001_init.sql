-- 001_init.sql
-- Initial schema for the Event Ticket Booking System.
--
-- Business rules enforced here (database level):
--   * Unique event codes, unique emails (case-insensitive)
--   * Seat counts never negative and never above capacity
--   * Ticket count is at least 1
--   * Booking totals are consistent with the stored unit price
--   * Bookings cannot be cancelled without a cancellation timestamp (and vice versa)
--   * Events referenced by bookings cannot be deleted (ON DELETE RESTRICT)
--
-- Business rules enforced in the application layer (not expressible as simple constraints):
--   * Past-start events cannot be created (400) or booked (409)
--   * Only the booking owner can cancel (403)
--   * Only admins can manage events and seats

CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- provides gen_random_uuid()

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          CITEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL DEFAULT 'user'
                 CHECK (role IN ('user', 'admin')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- events
-- Money is stored as integer cents to avoid floating-point errors.
-- seats_available is the lock point for concurrent bookings.
-- ---------------------------------------------------------------------------
CREATE TABLE events (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_code           TEXT NOT NULL UNIQUE,
  name                 TEXT NOT NULL CHECK (length(trim(name)) > 0),
  venue                TEXT NOT NULL CHECK (length(trim(venue)) > 0),
  category             TEXT NOT NULL
                       CHECK (category IN ('concert', 'conference', 'sports', 'theatre')),
  starts_at            TIMESTAMPTZ NOT NULL,
  ticket_price_cents   INTEGER NOT NULL CHECK (ticket_price_cents >= 0),
  seats_total          INTEGER NOT NULL CHECK (seats_total >= 0),
  seats_available      INTEGER NOT NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (seats_available >= 0),
  CHECK (seats_available <= seats_total)
);

CREATE INDEX events_starts_at_idx ON events (starts_at);
CREATE INDEX events_category_idx  ON events (category);

-- ---------------------------------------------------------------------------
-- bookings
-- unit_price_cents is a snapshot taken at booking time, so later price edits
-- never change past totals.
-- ON DELETE RESTRICT: an event with bookings cannot be deleted. The API checks
-- this first and returns 409; the constraint is the safety net.
-- ---------------------------------------------------------------------------
CREATE TABLE bookings (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users(id)  ON DELETE RESTRICT,
  event_id            UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tickets             INTEGER NOT NULL CHECK (tickets >= 1),
  unit_price_cents    INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  total_cents         INTEGER NOT NULL,
  status              TEXT NOT NULL DEFAULT 'confirmed'
                      CHECK (status IN ('confirmed', 'cancelled')),
  booked_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at        TIMESTAMPTZ,
  CHECK (total_cents = unit_price_cents * tickets),
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

CREATE INDEX bookings_user_id_idx  ON bookings (user_id);
CREATE INDEX bookings_event_id_idx ON bookings (event_id);
