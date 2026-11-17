import {
  createStore,
  createEvent,
  addTier,
  bookTickets,
  cancelBooking,
  joinWaitlist,
} from "../src/domain/inventory.js";

const store = createStore();

console.log("\n=== EVENT TICKETING DEMO ===\n");

// 1. Create an event
const event = createEvent(store, {
  title: "Lagos Tech Conference",
  city: "Lagos",
  venue: "Eko Convention Centre",
  date: "2026-12-15",
  organizerId: "organizer-001",
});

console.log(`Event created: ${event.title}`);

// 2. Add a ticket tier
const tier = addTier(store, event.id, {
  name: "Regular",
  priceCents: 500000,
  capacity: 3,
});

console.log(`Ticket tier: ${tier.name}`);
console.log(`Available tickets: ${tier.available}`);

// 3. Make bookings
const booking1 = bookTickets(store, tier.id, "attendee-001", 2);
const booking2 = bookTickets(store, tier.id, "attendee-002", 1);

console.log("\nTwo bookings completed.");
console.log(`Tickets remaining: ${tier.available}`);

// 4. Try booking when sold out
try {
  bookTickets(store, tier.id, "attendee-003", 1);
} catch (error) {
  console.log(`\nBooking refused: ${error.code}`);
}

// 5. Add two people to the waitlist
joinWaitlist(store, tier.id, "attendee-003");
joinWaitlist(store, tier.id, "attendee-004");

console.log("\nTwo attendees joined the waitlist.");

// 6. Cancel the first booking
cancelBooking(store, booking1.reference);

console.log("\nFirst booking cancelled.");
console.log(`Tickets now available: ${tier.available}`);

// 7. Identify the next person in the queue
const queue = store.waitlists.get(tier.id);
const nextAttendee = queue.dequeue();

console.log(`Next person in the waitlist: ${nextAttendee.attendeeId}`);

console.log("\n=== DEMO COMPLETED ===\n");
