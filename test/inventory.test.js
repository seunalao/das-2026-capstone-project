import test from "node:test";
import assert from "node:assert/strict";

import {
  createStore,
  createEvent,
  addTier,
  bookTickets,
  cancelBooking,
} from "../src/domain/inventory.js";

test("event can be created successfully", () => {
  const store = createStore();

  const event = createEvent(store, {
    title: "Lagos Tech Conference",
    city: "Lagos",
    venue: "Eko Hotel",
    date: "2027-05-20",
    organizerId: "organizer-001",
  });

  assert.equal(event.title, "Lagos Tech Conference");
  assert.equal(event.status, "draft");
});

test("booking reduces available tickets", () => {
  const store = createStore();

  const event = createEvent(store, {
    title: "Tech Conference",
    city: "Lagos",
    venue: "Eko Hotel",
    date: "2027-05-20",
    organizerId: "organizer-001",
  });

  const tier = addTier(store, event.id, {
    name: "Regular",
    priceCents: 500000,
    capacity: 10,
  });

  bookTickets(store, tier.id, "attendee-001", 3);

  assert.equal(tier.available, 7);
});

test("cancelling a booking restores ticket availability", () => {
  const store = createStore();

  const event = createEvent(store, {
    title: "Tech Conference",
    city: "Lagos",
    venue: "Eko Hotel",
    date: "2027-05-20",
    organizerId: "organizer-001",
  });

  const tier = addTier(store, event.id, {
    name: "Regular",
    priceCents: 500000,
    capacity: 10,
  });

  const booking = bookTickets(store, tier.id, "attendee-001", 3);

  cancelBooking(store, booking.reference);

  assert.equal(tier.available, 10);
  assert.equal(booking.status, "cancelled");
});

test("booking is rejected when tickets are sold out", () => {
  const store = createStore();

  const event = createEvent(store, {
    title: "Tech Conference",
    city: "Lagos",
    venue: "Eko Hotel",
    date: "2027-05-20",
    organizerId: "organizer-001",
  });

  const tier = addTier(store, event.id, {
    name: "Regular",
    priceCents: 500000,
    capacity: 2,
  });

  bookTickets(store, tier.id, "attendee-001", 2);

  assert.throws(() => bookTickets(store, tier.id, "attendee-002", 1), {
    code: "SOLD_OUT",
  });

  assert.equal(tier.available, 0);
});

test("booking rejects invalid quantities", () => {
  const store = createStore();

  const event = createEvent(store, {
    title: "Tech Conference",
    city: "Lagos",
    venue: "Eko Hotel",
    date: "2027-05-20",
    organizerId: "organizer-001",
  });

  const tier = addTier(store, event.id, {
    name: "Regular",
    priceCents: 500000,
    capacity: 10,
  });

  assert.throws(() => bookTickets(store, tier.id, "attendee-001", 0), {
    code: "VALIDATION",
  });
});
