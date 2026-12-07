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
  assert.equal(booking.status, "pending");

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

test("SQLite cannot release seats twice when a booking is cancelled twice", () => {
  const event = createTestEvent();

  const tier = repository.addTier(event.id, {
    name: "Cancellation Test",
    priceCents: 200000,
    capacity: 5,
  });

  const booking = repository.bookTickets(tier.id, "attendee-double-cancel", 2);

  repository.cancelBooking(booking.reference);

  assert.throws(() => repository.cancelBooking(booking.reference), {
    code: "INVALID_STATE",
  });

  const retrieved = repository.getEvent(event.id);

  assert.equal(retrieved.tiers[0].available, 5);
});

test("SQLite creates waitlist offers in FIFO order and reserves seats", () => {
  const event = createTestEvent();

  const tier = repository.addTier(event.id, {
    name: "Sold Out Tier",
    priceCents: 500000,
    capacity: 1,
  });

  const originalBooking = repository.bookTickets(
    tier.id,
    "original-attendee",
    1,
  );

  repository.joinWaitlist(tier.id, "first-attendee", 1);
  repository.joinWaitlist(tier.id, "second-attendee", 1);

  repository.cancelBooking(originalBooking.reference);

  const offer = repository.createWaitlistOffer(tier.id);

  assert.equal(offer.attendeeId, "first-attendee");
  assert.equal(offer.status, "offered");

  const retrieved = repository.getEvent(event.id);

  // The offered seat is held and cannot be booked by someone else.
  assert.equal(retrieved.tiers[0].available, 0);
});

test("SQLite passes an expired waitlist offer to the next attendee", () => {
  const event = createTestEvent();

  const tier = repository.addTier(event.id, {
    name: "Waitlist Expiry Tier",
    priceCents: 500000,
    capacity: 1,
  });

  const originalBooking = repository.bookTickets(
    tier.id,
    "original-attendee",
    1,
  );

  repository.joinWaitlist(tier.id, "first-attendee", 1);
  repository.joinWaitlist(tier.id, "second-attendee", 1);

  repository.cancelBooking(originalBooking.reference);

  const firstOffer = repository.createWaitlistOffer(tier.id);

  assert.equal(firstOffer.attendeeId, "first-attendee");

  const future = new Date(Date.now() + 11 * 60 * 1000);
  const newOffers = repository.expireWaitlistOffers(future);

  const nextOffer = newOffers.find((offer) => offer.tierId === tier.id);

  assert.ok(nextOffer);
  assert.equal(nextOffer.attendeeId, "second-attendee");
  assert.equal(nextOffer.status, "offered");

  const retrieved = repository.getEvent(event.id);

  assert.equal(retrieved.tiers[0].available, 0);
});

test("SQLite expires unpaid bookings and releases their seats", () => {
  const event = createTestEvent();

  const tier = repository.addTier(event.id, {
    name: "Unpaid Booking Tier",
    priceCents: 300000,
    capacity: 5,
  });

  const booking = repository.bookTickets(tier.id, "attendee-unpaid", 2);

  const future = new Date(Date.now() + 16 * 60 * 1000);
  const result = repository.expirePendingBookings(future);

  const expiredBooking = result.expiredBookings.find(
    (item) => item.reference === booking.reference,
  );

  assert.ok(expiredBooking);
  assert.equal(expiredBooking.status, "expired");
  const retrieved = repository.getEvent(event.id);

  assert.equal(retrieved.tiers[0].available, 5);
});
