import test from "node:test";
import assert from "node:assert/strict";

import { createMemoryRepository } from "../src/repositories/memoryRepository.js";
import { createBookingService } from "../src/services/bookingService.js";
import { createEvent, addTier } from "../src/domain/inventory.js";

test("booking service creates and retrieves a booking", () => {
  const repository = createMemoryRepository();
  const store = repository.getStore();

  const service = createBookingService(store);

  const event = createEvent(store, {
    title: "Lagos Tech Conference",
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

  const booking = service.book(tier.id, "attendee-001", 2);

  assert.equal(service.findByReference(booking.reference).id, booking.id);
});

test("booking service cancels a booking", () => {
  const repository = createMemoryRepository();
  const store = repository.getStore();

  const service = createBookingService(store);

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

  const booking = service.book(tier.id, "attendee-001", 2);

  service.cancel(booking.reference);

  assert.equal(booking.status, "cancelled");
  assert.equal(tier.available, 10);
});
