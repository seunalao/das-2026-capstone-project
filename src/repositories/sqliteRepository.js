import { db } from "../database/index.js";
import { newId, newReference } from "../domain/ids.js";
import { DomainError } from "../domain/errors.js";

export function createSqliteRepository() {
  // Create an event

  // Create a new user
  function createUser({ name, email, passwordHash, passwordSalt, role }) {
    const user = {
      id: newId(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      passwordSalt,
      role,
    };

    db.prepare(
      `
      INSERT INTO users (
        id, name, email, password_hash,
        password_salt, role, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    ).run(
      user.id,
      user.name,
      user.email,
      user.passwordHash,
      user.passwordSalt,
      user.role,
      new Date().toISOString(),
    );

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  // Find a user by email
  function findUserByEmail(email) {
    return (
      db
        .prepare(
          `
      SELECT * FROM users WHERE email = ?
    `,
        )
        .get(email.trim().toLowerCase()) || undefined
    );
  }

  // Find a user by ID
  function findUserById(id) {
    return (
      db
        .prepare(
          `
      SELECT id, name, email, role, created_at
      FROM users WHERE id = ?
    `,
        )
        .get(id) || undefined
    );
  }

  function createEvent({ title, city, venue, date, organizerId }) {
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
      organizerId: organizerId.trim(),
      status: "draft",
    };

    db.prepare(
      `
      INSERT INTO events (
        id, title, city, venue, date, organizer_id, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    ).run(
      event.id,
      event.title,
      event.city,
      event.venue,
      event.date,
      event.organizerId,
      new Date().toISOString(),
    );

    return { ...event, tierIds: [] };
  }

  // Retrieve an event and its ticket tiers
  function getEvent(eventId) {
    const event = db.prepare("SELECT * FROM events WHERE id = ?").get(eventId);

    if (!event) {
      throw new DomainError("NOT_FOUND", "Event not found.");
    }

    const tiers = db
      .prepare("SELECT * FROM ticket_tiers WHERE event_id = ?")
      .all(eventId);

    return {
      id: event.id,
      title: event.title,
      city: event.city,
      venue: event.venue,
      date: event.date,
      organizerId: event.organizer_id,
      status: "draft",
      tierIds: tiers.map((tier) => tier.id),
      tiers: tiers.map(mapTier),
    };
  }

  // Convert a database ticket row into an application object
  function mapTier(row) {
    return {
      id: row.id,
      eventId: row.event_id,
      name: row.name,
      priceCents: row.price_cents,
      capacity: row.capacity,
      sold: row.capacity - row.available,
      available: row.available,
    };
  }

  // Add a ticket tier
  function addTier(eventId, { name, priceCents, capacity }) {
    getEvent(eventId);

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
    };

    db.prepare(
      `
      INSERT INTO ticket_tiers (
        id, event_id, name, price_cents, capacity, available
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `,
    ).run(
      tier.id,
      tier.eventId,
      tier.name,
      tier.priceCents,
      tier.capacity,
      tier.capacity,
    );

    return {
      ...tier,
      sold: 0,
      available: capacity,
    };
  }

  // Book tickets safely using a database transaction
  function bookTickets(tierId, attendeeId, quantity) {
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

    const book = db.transaction(() => {
      const tier = db
        .prepare("SELECT * FROM ticket_tiers WHERE id = ?")
        .get(tierId);

      if (!tier) {
        throw new DomainError("NOT_FOUND", "Ticket tier not found.");
      }

      const update = db
        .prepare(
          `
        UPDATE ticket_tiers
        SET available = available - ?
        WHERE id = ? AND available >= ?
      `,
        )
        .run(quantity, tierId, quantity);

      if (update.changes === 0) {
        throw new DomainError("SOLD_OUT", "Not enough tickets available.");
      }

      const booking = {
        id: newId(),
        reference: newReference(),
        tierId,
        attendeeId: attendeeId.trim(),
        quantity,
        status: "confirmed",
        createdAt: new Date().toISOString(),
      };

      db.prepare(
        `
        INSERT INTO bookings (
          id, reference, tier_id, attendee_id,
          quantity, status, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        booking.id,
        booking.reference,
        booking.tierId,
        booking.attendeeId,
        booking.quantity,
        booking.status,
        booking.createdAt,
      );

      return booking;
    });

    return book.immediate();
  }

  // Find booking by reference
  function findBookingByReference(reference) {
    return (
      db.prepare("SELECT * FROM bookings WHERE reference = ?").get(reference) ||
      undefined
    );
  }

  // Cancel booking and restore tickets atomically
  function cancelBooking(reference) {
    const cancel = db.transaction(() => {
      const booking = findBookingByReference(reference);

      if (!booking) {
        throw new DomainError("NOT_FOUND", "Booking not found.");
      }

      if (booking.status !== "confirmed") {
        throw new DomainError(
          "INVALID_STATE",
          "This booking cannot be cancelled.",
        );
      }

      db.prepare(
        `
        UPDATE bookings
        SET status = 'cancelled'
        WHERE reference = ? AND status = 'confirmed'
      `,
      ).run(reference);

      db.prepare(
        `
        UPDATE ticket_tiers
        SET available = available + ?
        WHERE id = ?
      `,
      ).run(booking.quantity, booking.tier_id);

      return {
        ...booking,
        status: "cancelled",
        cancelledAt: new Date().toISOString(),
      };
    });

    return cancel.immediate();
  }

  // List all events from the database
  function listEvents() {
    const rows = db
      .prepare(
        `
      SELECT
        e.*,
        (
          SELECT MIN(price_cents)
          FROM ticket_tiers
          WHERE event_id = e.id
        ) AS price_cents
      FROM events e
      ORDER BY e.date ASC
    `,
      )
      .all();

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      city: row.city,
      venue: row.venue,
      date: row.date,
      organizerId: row.organizer_id,
      priceCents: row.price_cents ?? undefined,
      status: "draft",
    }));
  }

  return {
    createEvent,
    getEvent,
    listEvents,
    addTier,
    bookTickets,
    findBookingByReference,
    cancelBooking,
    createUser,
    findUserByEmail,
    findUserById,
  };
}
