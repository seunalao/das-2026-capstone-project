import test from "node:test";
import assert from "node:assert/strict";
import { createSqliteRepository } from "../src/repositories/sqliteRepository.js";

const repository = createSqliteRepository();

function createTestEvent() {
  return repository.createEvent({
    title: "Test Tech Conference",
    city: "Lagos",
    venue: "Eko Hotel",
    date: "2027-05-20",
    organizerId: "organizer-test",
  });
}

test("SQLite creates and retrieves an event", () => {
  const event = createTestEvent();

  const retrieved = repository.getEvent(event.id);

  assert.equal(retrieved.title, "Test Tech Conference");
  assert.equal(retrieved.city, "Lagos");
});

test("SQLite saves ticket bookings and reduces availability", () => {
  const event = createTestEvent();

  const tier = repository.addTier(event.id, {
    name: "Regular",
    priceCents: 500000,
    capacity: 10,
  });

  const booking = repository.bookTickets(tier.id, "attendee-test", 3);

  assert.equal(booking.quantity, 3);
  assert.equal(booking.status, "confirmed");

  const retrieved = repository.getEvent(event.id);

  assert.equal(retrieved.tiers[0].available, 7);
});

test("SQLite prevents ticket overselling", () => {
  const event = createTestEvent();

  const tier = repository.addTier(event.id, {
    name: "VIP",
    priceCents: 1000000,
    capacity: 2,
  });

  repository.bookTickets(tier.id, "attendee-one", 2);

  assert.throws(() => repository.bookTickets(tier.id, "attendee-two", 1), {
    code: "SOLD_OUT",
  });

  const retrieved = repository.getEvent(event.id);

  assert.equal(retrieved.tiers[0].available, 0);
});

test("SQLite cancellation restores ticket availability", () => {
  const event = createTestEvent();

  const tier = repository.addTier(event.id, {
    name: "Early Bird",
    priceCents: 300000,
    capacity: 5,
  });

  const booking = repository.bookTickets(tier.id, "attendee-cancel", 2);

  const cancelled = repository.cancelBooking(booking.reference);

  assert.equal(cancelled.status, "cancelled");

  const retrieved = repository.getEvent(event.id);

  assert.equal(retrieved.tiers[0].available, 5);
});
