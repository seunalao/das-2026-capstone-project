import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { createAppServer } from "../src/http/server.js";
import { createSqliteRepository } from "../src/repositories/sqliteRepository.js";
import { createAuthService } from "../src/services/authService.js";
import { hashPassword } from "../src/services/passwordService.js";
import { createAuthToken } from "../src/services/tokenService.js";
import { config } from "../src/config.js";

async function createTestUsers() {
  const repository = createSqliteRepository();
  const authService = createAuthService(repository, config.authSecret);
  const uniqueId = randomUUID();

  // Create two attendee accounts.
  const attendee1 = await authService.signup({
    name: "Test Attendee One",
    email: `attendee-one-${uniqueId}@example.com`,
    password: "SecurePass123",
  });

  const attendee2 = await authService.signup({
    name: "Test Attendee Two",
    email: `attendee-two-${uniqueId}@example.com`,
    password: "SecurePass123",
  });

  // Create two organizer accounts.
  const { passwordHash, passwordSalt } = await hashPassword("OrganizerPass123");

  const organizer1 = repository.createUser({
    name: "Test Organizer One",
    email: `organizer-one-${uniqueId}@example.com`,
    passwordHash,
    passwordSalt,
    role: "organizer",
  });

  const organizer2 = repository.createUser({
    name: "Test Organizer Two",
    email: `organizer-two-${uniqueId}@example.com`,
    passwordHash,
    passwordSalt,
    role: "organizer",
  });

  return {
    attendeeToken: attendee1.token,
    secondAttendeeToken: attendee2.token,
    organizerToken: createAuthToken(organizer1, config.authSecret),
    secondOrganizerToken: createAuthToken(organizer2, config.authSecret),
  };
}

async function startTestServer(t) {
  const server = createAppServer();

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  t.after(() => server.close());

  const address = server.address();

  return `http://127.0.0.1:${address.port}`;
}

test("API can create an event, add tickets and process a booking", async (t) => {
  const baseUrl = await startTestServer(t);
  const users = await createTestUsers();

  // 1. Create an event as an organizer.
  const eventResponse = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.organizerToken}`,
    },
    body: JSON.stringify({
      title: "Lagos Tech Conference",
      city: "Lagos",
      venue: "Eko Hotel",
      date: "2027-05-20",
    }),
  });

  assert.equal(eventResponse.status, 201);

  const { event } = await eventResponse.json();
  assert.ok(event.id);

  // 2. Retrieve the event.
  const getEventResponse = await fetch(`${baseUrl}/api/events/${event.id}`);

  assert.equal(getEventResponse.status, 200);

  // 3. Add a ticket tier as the organizer.
  const tierResponse = await fetch(`${baseUrl}/api/events/${event.id}/tiers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.organizerToken}`,
    },
    body: JSON.stringify({
      name: "Regular",
      priceCents: 500000,
      capacity: 50,
    }),
  });

  assert.equal(tierResponse.status, 201);

  const { tier } = await tierResponse.json();
  assert.ok(tier.id);

  // 4. Book tickets as an attendee.
  const bookingResponse = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.attendeeToken}`,
    },
    body: JSON.stringify({
      tierId: tier.id,
      attendeeId: "attacker-supplied-id",
      quantity: 2,
    }),
  });

  assert.equal(bookingResponse.status, 201);

  const { booking } = await bookingResponse.json();
  assert.ok(booking.reference);

  // 5. Retrieve the booking as its owner.
  const getBookingResponse = await fetch(
    `${baseUrl}/api/bookings/${booking.reference}`,
    {
      headers: {
        Authorization: `Bearer ${users.attendeeToken}`,
      },
    },
  );

  assert.equal(getBookingResponse.status, 200);

  // 6. Cancel the booking as its owner.
  const cancelResponse = await fetch(
    `${baseUrl}/api/bookings/${booking.reference}/cancel`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${users.attendeeToken}`,
      },
    },
  );

  assert.equal(cancelResponse.status, 200);
});

test("API rejects invalid JSON", async (t) => {
  const baseUrl = await startTestServer(t);
  const users = await createTestUsers();

  const response = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.organizerToken}`,
    },
    body: "{invalid json}",
  });

  assert.equal(response.status, 400);
});

test("API returns 404 for an event that does not exist", async (t) => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/events/nonexistent-event`);

  assert.equal(response.status, 404);
});

test("unauthenticated users cannot create events", async (t) => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: "Unauthorized Event",
      city: "Lagos",
      venue: "Eko Hotel",
      date: "2027-05-20",
    }),
  });

  assert.equal(response.status, 401);
});

test("attendees cannot create events", async (t) => {
  const baseUrl = await startTestServer(t);
  const users = await createTestUsers();

  const response = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.attendeeToken}`,
    },
    body: JSON.stringify({
      title: "Attendee Event",
      city: "Lagos",
      venue: "Eko Hotel",
      date: "2027-05-20",
    }),
  });

  assert.equal(response.status, 403);
});

test("organizers cannot create bookings", async (t) => {
  const baseUrl = await startTestServer(t);
  const users = await createTestUsers();

  const response = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.organizerToken}`,
    },
    body: JSON.stringify({
      tierId: "some-ticket-tier",
      quantity: 1,
    }),
  });

  assert.equal(response.status, 403);
});

test("attendees cannot access another attendee's booking", async (t) => {
  const baseUrl = await startTestServer(t);
  const users = await createTestUsers();

  // Create an event.
  const eventResponse = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.organizerToken}`,
    },
    body: JSON.stringify({
      title: "Privacy Test Event",
      city: "Lagos",
      venue: "Eko Hotel",
      date: "2027-05-20",
    }),
  });

  const { event } = await eventResponse.json();

  // Create a ticket tier.
  const tierResponse = await fetch(`${baseUrl}/api/events/${event.id}/tiers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.organizerToken}`,
    },
    body: JSON.stringify({
      name: "Regular",
      priceCents: 500000,
      capacity: 20,
    }),
  });

  const { tier } = await tierResponse.json();

  // Attendee One books a ticket.
  const bookingResponse = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.attendeeToken}`,
    },
    body: JSON.stringify({
      tierId: tier.id,
      quantity: 1,
    }),
  });

  const { booking } = await bookingResponse.json();

  // Attendee Two attempts to access Attendee One's booking.
  const unauthorizedResponse = await fetch(
    `${baseUrl}/api/bookings/${booking.reference}`,
    {
      headers: {
        Authorization: `Bearer ${users.secondAttendeeToken}`,
      },
    },
  );

  assert.equal(unauthorizedResponse.status, 403);
});

test("organizers cannot manage another organizer's events", async (t) => {
  const baseUrl = await startTestServer(t);
  const users = await createTestUsers();

  // Organizer One creates an event.
  const eventResponse = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.organizerToken}`,
    },
    body: JSON.stringify({
      title: "Organizer Ownership Test",
      city: "Lagos",
      venue: "Eko Hotel",
      date: "2027-05-20",
    }),
  });

  assert.equal(eventResponse.status, 201);

  const { event } = await eventResponse.json();

  // Organizer Two attempts to add a ticket tier.
  const tierResponse = await fetch(`${baseUrl}/api/events/${event.id}/tiers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${users.secondOrganizerToken}`,
    },
    body: JSON.stringify({
      name: "Regular",
      priceCents: 500000,
      capacity: 20,
    }),
  });

  assert.equal(tierResponse.status, 403);
});
