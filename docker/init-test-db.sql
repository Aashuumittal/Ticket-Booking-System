-- Runs once when the Postgres container is first created (see docker-compose.yml).
-- Creates the separate database used by the test suite, so tests never touch
-- the development database.
CREATE DATABASE ticket_booking_test OWNER ticket;
