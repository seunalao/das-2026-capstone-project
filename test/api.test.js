import test from "node:test";
import assert from "node:assert/strict";
import { createAppServer } from "../src/http/server.js";

test("API can create an event, add tickets and process a booking", async (t) => {
  const server = createAppServer();

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  t.after(() => server.close());

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  // 1. Create an event
  const eventResponse = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Lagos Tech Conference",
      city: "Lagos",
      venue: "Eko Hotel",
      date: "2027-05-20",
      organizerId: "organizer-001",
    }),
  });

  assert.equal(eventResponse.status, 201);

  const { event } = await eventResponse.json();
  assert.ok(event.id);

  // 2. Retrieve the event
  const getEventResponse = await fetch(`${baseUrl}/api/events/${event.id}`);

  assert.equal(getEventResponse.status, 200);

  // 3. Add a ticket tier
  const tierResponse = await fetch(`${baseUrl}/api/events/${event.id}/tiers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Regular",
      priceCents: 500000,
      capacity: 50,
    }),
  });

  assert.equal(tierResponse.status, 201);

  const { tier } = await tierResponse.json();
  assert.ok(tier.id);

  // 4. Book a ticket
  const bookingResponse = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tierId: tier.id,
      attendeeId: "attendee-001",
      quantity: 2,
    }),
  });

  assert.equal(bookingResponse.status, 201);

  const { booking } = await bookingResponse.json();
  assert.ok(booking.reference);

  // 5. Retrieve the booking
  const getBookingResponse = await fetch(
    `${baseUrl}/api/bookings/${booking.reference}`,
  );

  assert.equal(getBookingResponse.status, 200);

  // 6. Cancel the booking
  const cancelResponse = await fetch(
    `${baseUrl}/api/bookings/${booking.reference}/cancel`,
    { method: "POST" },
  );

  assert.equal(cancelResponse.status, 200);
});

test("API rejects invalid JSON", async (t) => {
  const server = createAppServer();

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  t.after(() => server.close());

  const address = server.address();

  const response = await fetch(`http://127.0.0.1:${address.port}/api/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{invalid json}",
  });

  assert.equal(response.status, 400);
});

test("API returns 404 for an event that does not exist", async (t) => {
  const server = createAppServer();

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  t.after(() => server.close());

  const address = server.address();

  const response = await fetch(
    `http://127.0.0.1:${address.port}/api/events/nonexistent-event`,
  );

  assert.equal(response.status, 404);
});
