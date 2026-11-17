import { DomainError } from "./errors.js";
import { newId, newReference } from "./ids.js";
import { Queue } from "./waitlistQueue.js";

// Create the in-memory data store
export function createStore() {
  return {
    events: new Map(),
    tiers: new Map(),
    bookings: new Map(),
    bookingsByReference: new Map(),
    waitlists: new Map(),
  };
}

// Create an event
export function createEvent(store, { title, city, venue, date, organizerId }) {
  if (
    !title?.trim() ||
    !city?.trim() ||
    !venue?.trim() ||
    !date ||
    !organizerId?.trim() ||
    Number.isNaN(Date.parse(date))
  ) {
    throw new DomainError("VALIDATION", "All event details must be valid.");
  }

  const event = {
    id: newId(),
    title: title.trim(),
    city: city.trim(),
    venue: venue.trim(),
    date,
    organizerId,
    status: "draft",
    tierIds: [],
  };

  store.events.set(event.id, event);

  return event;
}

// Add a ticket tier to an event
export function addTier(store, eventId, { name, priceCents, capacity }) {
  const event = store.events.get(eventId);

  if (!event) {
    throw new DomainError("NOT_FOUND", "Event not found.");
  }

  if (
    !name?.trim() ||
    !Number.isSafeInteger(priceCents) ||
    priceCents < 0 ||
    !Number.isSafeInteger(capacity) ||
    capacity < 1
  ) {
    throw new DomainError("VALIDATION", "Invalid ticket tier details.");
  }

  const tier = {
    id: newId(),
    eventId,
    name: name.trim(),
    priceCents,
    capacity,
    sold: 0,
    get available() {
      return this.capacity - this.sold;
    },
  };

  store.tiers.set(tier.id, tier);
  event.tierIds.push(tier.id);

  return tier;
}

// Book tickets
export function bookTickets(store, tierId, attendeeId, quantity) {
  const tier = store.tiers.get(tierId);

  if (!tier) {
    throw new DomainError("NOT_FOUND", "Ticket tier not found.");
  }

  if (
    !attendeeId?.trim() ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 10
  ) {
    throw new DomainError(
      "VALIDATION",
      "Booking requires a valid attendee and 1–10 tickets.",
    );
  }

  if (tier.available < quantity) {
    throw new DomainError("SOLD_OUT", "Not enough tickets available.");
  }

  const booking = {
    id: newId(),
    reference: newReference(),
    tierId,
    attendeeId,
    quantity,
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };

  tier.sold += quantity;

  store.bookings.set(booking.id, booking);
  store.bookingsByReference.set(booking.reference, booking);

  return booking;
}

// Cancel a booking and release its tickets
export function cancelBooking(store, reference) {
  const booking = findBookingByReference(store, reference);

  if (!booking) {
    throw new DomainError("NOT_FOUND", "Booking not found.");
  }

  if (booking.status === "cancelled") {
    throw new DomainError(
      "INVALID_STATE",
      "This booking has already been cancelled.",
    );
  }

  const tier = store.tiers.get(booking.tierId);

  tier.sold -= booking.quantity;
  booking.status = "cancelled";
  booking.cancelledAt = new Date().toISOString();

  return booking;
}

// Find a booking using its reference code
export function findBookingByReference(store, reference) {
  return store.bookingsByReference.get(reference);
}

// Add an attendee to a tier's waitlist
export function joinWaitlist(store, tierId, attendeeId, quantity = 1) {
  const tier = store.tiers.get(tierId);

  if (!tier) {
    throw new DomainError("NOT_FOUND", "Ticket tier not found.");
  }

  if (
    !attendeeId?.trim() ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 10
  ) {
    throw new DomainError("VALIDATION", "Invalid waitlist details.");
  }

  if (tier.available >= quantity) {
    throw new DomainError(
      "INVALID_STATE",
      "Tickets are currently available. Book directly instead.",
    );
  }

  if (!store.waitlists.has(tierId)) {
    store.waitlists.set(tierId, new Queue());
  }

  const queue = store.waitlists.get(tierId);

  const entry = {
    attendeeId,
    tierId,
    quantity,
    joinedAt: new Date().toISOString(),
  };

  queue.enqueue(entry);

  return {
    ...entry,
    position: queue.size,
  };
}
