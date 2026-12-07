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

  // Retrieve one ticket tier.
  function getTicketTier(tierId) {
    const tier = db
      .prepare("SELECT * FROM ticket_tiers WHERE id = ?")
      .get(tierId);

    return tier ? mapTier(tier) : undefined;
  }

  // Release previously reserved seats safely.
  function releaseSeats(tierId, quantity) {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new DomainError("VALIDATION", "Invalid seat quantity.");
    }

    const result = db
      .prepare(
        `
      UPDATE ticket_tiers
      SET available = available + ?
      WHERE id = ?
        AND available + ? <= capacity
    `,
      )
      .run(quantity, tierId, quantity);

    if (result.changes !== 1) {
      throw new DomainError(
        "INVALID_STATE",
        "Seats could not be released. Check the ticket tier and available capacity.",
      );
    }

    return getTicketTier(tierId);
  }

  // Add an attendee to a sold-out ticket tier's waitlist.
  function joinWaitlist(tierId, attendeeId, quantity) {
    if (
      !attendeeId?.trim() ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 10
    ) {
      throw new DomainError("VALIDATION", "Invalid waitlist details.");
    }

    const join = db.transaction(() => {
      const tier = db
        .prepare("SELECT * FROM ticket_tiers WHERE id = ?")
        .get(tierId);

      if (!tier) {
        throw new DomainError("NOT_FOUND", "Ticket tier not found.");
      }

      if (tier.available > 0) {
        throw new DomainError(
          "NOT_SOLD_OUT",
          "Tickets are still available. Book directly instead.",
        );
      }

      const existing = db
        .prepare(
          `
        SELECT id FROM waitlist_entries
        WHERE tier_id = ?
          AND attendee_id = ?
          AND status IN ('waiting', 'offered')
      `,
        )
        .get(tierId, attendeeId.trim());

      if (existing) {
        throw new DomainError(
          "ALREADY_ON_WAITLIST",
          "You are already on this ticket tier's waitlist.",
        );
      }

      const entry = {
        id: newId(),
        tierId,
        attendeeId: attendeeId.trim(),
        quantity,
        status: "waiting",
        createdAt: new Date().toISOString(),
      };

      db.prepare(
        `
        INSERT INTO waitlist_entries (
          id, tier_id, attendee_id, quantity, status, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      ).run(
        entry.id,
        entry.tierId,
        entry.attendeeId,
        entry.quantity,
        entry.status,
        entry.createdAt,
      );

      return entry;
    });

    return join.immediate();
  }

  // Find the next attendee waiting for a ticket tier.
  function getNextWaitlistEntry(tierId) {
    return (
      db
        .prepare(
          `
          SELECT *
          FROM waitlist_entries
          WHERE tier_id = ?
            AND status = 'waiting'
          ORDER BY created_at ASC, rowid ASC
          LIMIT 1
          `,
        )
        .get(tierId) || undefined
    );
  }

  // Get active waitlist offers belonging to an attendee.
  function getActiveWaitlistOffers(attendeeId) {
    return db
      .prepare(
        `
        SELECT
          wo.*,
          tt.name AS tier_name,
          e.title AS event_title
        FROM waitlist_offers wo
        JOIN ticket_tiers tt ON tt.id = wo.tier_id
        JOIN events e ON e.id = tt.event_id
        WHERE wo.attendee_id = ?
          AND wo.status = 'offered'
          AND wo.expires_at > ?
        ORDER BY wo.offered_at ASC
      `,
      )
      .all(attendeeId, new Date().toISOString());
  }

  // Offer available seats to the next person on the waitlist.
  function createWaitlistOffer(tierId, offerDurationMs = 10 * 60 * 1000) {
    const createOffer = db.transaction(() => {
      const activeOffer = db
        .prepare(
          `
        SELECT id FROM waitlist_offers
        WHERE tier_id = ? AND status = 'offered'
          AND expires_at > ?
      `,
        )
        .get(tierId, new Date().toISOString());

      if (activeOffer) {
        return undefined;
      }

      const entry = getNextWaitlistEntry(tierId);

      if (!entry) {
        return undefined;
      }

      const tier = db
        .prepare(
          `
        SELECT * FROM ticket_tiers WHERE id = ?
      `,
        )
        .get(tierId);

      if (!tier || tier.available < entry.quantity) {
        return undefined;
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + offerDurationMs);

      // Reserve the seats while the attendee considers the offer.
      const reservation = db
        .prepare(
          `
        UPDATE ticket_tiers
        SET available = available - ?
        WHERE id = ? AND available >= ?
      `,
        )
        .run(entry.quantity, tierId, entry.quantity);

      if (reservation.changes !== 1) {
        return undefined;
      }

      const offer = {
        id: newId(),
        waitlistEntryId: entry.id,
        tierId,
        attendeeId: entry.attendee_id,
        quantity: entry.quantity,
        status: "offered",
        offeredAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
      };

      db.prepare(
        `
        INSERT INTO waitlist_offers (
          id, waitlist_entry_id, tier_id, attendee_id,
          quantity, status, offered_at, expires_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        offer.id,
        offer.waitlistEntryId,
        offer.tierId,
        offer.attendeeId,
        offer.quantity,
        offer.status,
        offer.offeredAt,
        offer.expiresAt,
      );

      db.prepare(
        `
        UPDATE waitlist_entries
        SET status = 'offered'
        WHERE id = ? AND status = 'waiting'
      `,
      ).run(entry.id);

      return offer;
    });

    return createOffer.immediate();
  }

  // Accept a waitlist offer and create a pending booking.
  function acceptWaitlistOffer(offerId, attendeeId) {
    const accept = db.transaction(() => {
      const offer = db
        .prepare(
          `
        SELECT * FROM waitlist_offers
        WHERE id = ?
      `,
        )
        .get(offerId);

      if (!offer) {
        throw new DomainError("NOT_FOUND", "Waitlist offer not found.");
      }

      if (offer.attendee_id !== attendeeId) {
        throw new DomainError(
          "FORBIDDEN",
          "This offer belongs to another attendee.",
        );
      }

      if (offer.status !== "offered") {
        throw new DomainError(
          "INVALID_TRANSITION",
          "This offer has already been processed.",
        );
      }

      if (new Date(offer.expires_at).getTime() <= Date.now()) {
        throw new DomainError(
          "OFFER_EXPIRED",
          "This waitlist offer has expired.",
        );
      }

      const createdAt = new Date();
      const expiresAt = new Date(createdAt.getTime() + 15 * 60 * 1000);

      const booking = {
        id: newId(),
        reference: newReference(),
        tierId: offer.tier_id,
        attendeeId: offer.attendee_id,
        quantity: offer.quantity,
        status: "pending",
        createdAt: createdAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
      };

      // The offer already reserved these seats.
      // Do not reduce ticket availability again.
      db.prepare(
        `
        INSERT INTO bookings (
          id, reference, tier_id, attendee_id,
          quantity, status, created_at, expires_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        booking.id,
        booking.reference,
        booking.tierId,
        booking.attendeeId,
        booking.quantity,
        booking.status,
        booking.createdAt,
        booking.expiresAt,
      );

      const updated = db
        .prepare(
          `
        UPDATE waitlist_offers
        SET status = 'accepted'
        WHERE id = ? AND status = 'offered'
      `,
        )
        .run(offerId);

      if (updated.changes !== 1) {
        throw new DomainError(
          "INVALID_TRANSITION",
          "This offer has already been processed.",
        );
      }

      db.prepare(
        `
        UPDATE waitlist_entries
        SET status = 'fulfilled'
        WHERE id = ? AND status = 'offered'
      `,
      ).run(offer.waitlist_entry_id);

      return booking;
    });

    return accept.immediate();
  }

  // Expire timed-out offers and release their reserved seats.
  function expireWaitlistOffers(now = new Date()) {
    const expire = db.transaction(() => {
      const expiredOffers = db
        .prepare(
          `
        SELECT *
        FROM waitlist_offers
        WHERE status = 'offered'
          AND expires_at <= ?
      `,
        )
        .all(now.toISOString());

      const affectedTierIds = new Set();

      for (const offer of expiredOffers) {
        const update = db
          .prepare(
            `
          UPDATE waitlist_offers
          SET status = 'expired'
          WHERE id = ? AND status = 'offered'
        `,
          )
          .run(offer.id);

        if (update.changes !== 1) {
          continue;
        }

        db.prepare(
          `
          UPDATE waitlist_entries
          SET status = 'expired'
          WHERE id = ? AND status = 'offered'
        `,
        ).run(offer.waitlist_entry_id);

        db.prepare(
          `
          UPDATE ticket_tiers
          SET available = available + ?
          WHERE id = ?
            AND available + ? <= capacity
        `,
        ).run(offer.quantity, offer.tier_id, offer.quantity);

        affectedTierIds.add(offer.tier_id);
      }

      return [...affectedTierIds];
    });

    const affectedTierIds = expire.immediate();

    // Pass released seats to the next eligible attendee.
    const newOffers = [];

    for (const tierId of affectedTierIds) {
      const offer = createWaitlistOffer(tierId);

      if (offer) {
        newOffers.push(offer);
      }
    }

    return newOffers;
  }

  // Expire unpaid bookings and release their reserved seats.
  function expirePendingBookings(now = new Date()) {
    const expire = db.transaction(() => {
      const expiredBookings = db
        .prepare(
          `
          SELECT *
          FROM bookings
          WHERE status = 'pending'
            AND expires_at IS NOT NULL
            AND expires_at <= ?
        `,
        )
        .all(now.toISOString());

      const affectedTierIds = new Set();
      const expired = [];

      for (const booking of expiredBookings) {
        // Compare-and-set prevents releasing seats twice.
        const update = db
          .prepare(
            `
            UPDATE bookings
            SET status = 'expired'
            WHERE id = ?
              AND status = 'pending'
              AND expires_at <= ?
          `,
          )
          .run(booking.id, now.toISOString());

        if (update.changes !== 1) {
          continue;
        }

        const release = db
          .prepare(
            `
            UPDATE ticket_tiers
            SET available = available + ?
            WHERE id = ?
              AND available + ? <= capacity
          `,
          )
          .run(booking.quantity, booking.tier_id, booking.quantity);

        if (release.changes !== 1) {
          throw new DomainError(
            "INVALID_STATE",
            "Could not release seats for an expired booking.",
          );
        }

        affectedTierIds.add(booking.tier_id);

        expired.push({
          ...booking,
          status: "expired",
        });
      }

      return {
        expired,
        affectedTierIds: [...affectedTierIds],
      };
    });

    const result = expire.immediate();

    // Offer released seats to the next eligible waitlisted attendee.
    const newOffers = [];

    for (const tierId of result.affectedTierIds) {
      const offer = createWaitlistOffer(tierId);

      if (offer) {
        newOffers.push(offer);
      }
    }

    return {
      expiredBookings: result.expired,
      newOffers,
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
      const createdAt = new Date();
      const expiresAt = new Date(createdAt.getTime() + 15 * 60 * 1000);

      const booking = {
        id: newId(),
        reference: newReference(),
        tierId,
        attendeeId: attendeeId.trim(),
        quantity,
        status: "pending",
        createdAt: createdAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
      };
      db.prepare(
        `
  INSERT INTO bookings (
    id, reference, tier_id, attendee_id,
    quantity, status, created_at, expires_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`,
      ).run(
        booking.id,
        booking.reference,
        booking.tierId,
        booking.attendeeId,
        booking.quantity,
        booking.status,
        booking.createdAt,
        booking.expiresAt,
      );

      return booking;
    });

    return book.immediate();
  }

  // Get the total amount due for a booking.
  function getBookingAmountCents(reference) {
    const result = db
      .prepare(
        `
      SELECT b.quantity, t.price_cents
      FROM bookings b
      JOIN ticket_tiers t ON t.id = b.tier_id
      WHERE b.reference = ?
    `,
      )
      .get(reference);

    if (!result) {
      throw new DomainError("NOT_FOUND", "Booking not found.");
    }

    return result.quantity * result.price_cents;
  }

  // Get the booking amount and event date for refund calculation.
  function getBookingRefundDetails(reference) {
    const result = db
      .prepare(
        `
      SELECT
        b.reference,
        b.status,
        b.quantity,
        b.paid_at,
        t.price_cents,
        e.date AS starts_at
      FROM bookings b
      JOIN ticket_tiers t ON t.id = b.tier_id
      JOIN events e ON e.id = t.event_id
      WHERE b.reference = ?
    `,
      )
      .get(reference);

    if (!result) {
      throw new DomainError("NOT_FOUND", "Booking not found.");
    }

    return {
      reference: result.reference,
      status: result.status,
      quantity: result.quantity,
      paidAt: result.paid_at,
      amountCents: result.quantity * result.price_cents,
      startsAt: result.starts_at,
    };
  }

  // Atomically check in a confirmed, paid booking exactly once.
  function checkInBooking(reference, eventId) {
    const checkedInAt = new Date().toISOString();

    const result = db
      .prepare(
        `
      UPDATE bookings
      SET checked_in_at = ?
      WHERE reference = ?
        AND status = 'confirmed'
        AND checked_in_at IS NULL
        AND refund_amount_cents = 0
        AND EXISTS (
          SELECT 1
          FROM ticket_tiers tt
          WHERE tt.id = bookings.tier_id
            AND tt.event_id = ?
        )
    `,
      )
      .run(checkedInAt, reference, eventId);

    if (result.changes === 1) {
      return {
        success: true,
        checkedInAt,
      };
    }

    const booking = db
      .prepare(
        `
      SELECT
        b.reference,
        b.status,
        b.checked_in_at,
        b.refund_amount_cents,
        tt.event_id
      FROM bookings b
      JOIN ticket_tiers tt ON tt.id = b.tier_id
      WHERE b.reference = ?
    `,
      )
      .get(reference);

    if (!booking) {
      return { success: false, reason: "NOT_FOUND" };
    }

    if (booking.event_id !== eventId) {
      return { success: false, reason: "WRONG_EVENT" };
    }

    if (booking.status !== "confirmed" || booking.refund_amount_cents > 0) {
      return { success: false, reason: "INVALID" };
    }

    if (booking.checked_in_at) {
      return {
        success: false,
        reason: "DUPLICATE",
        checkedInAt: booking.checked_in_at,
      };
    }

    return { success: false, reason: "INVALID" };
  }

  // Confirm a booking after successful payment.
  function confirmPayment(reference, transactionId) {
    const confirm = db.transaction(() => {
      const booking = findBookingByReference(reference);

      if (!booking) {
        throw new DomainError("NOT_FOUND", "Booking not found.");
      }

      if (booking.status === "expired") {
        throw new DomainError("BOOKING_EXPIRED", "This booking has expired.");
      }

      if (booking.status !== "pending") {
        throw new DomainError(
          "INVALID_TRANSITION",
          "This booking cannot be paid for.",
        );
      }

      const result = db
        .prepare(
          `
        UPDATE bookings
        SET status = 'confirmed',
            paid_at = ?,
            payment_transaction_id = ?
        WHERE reference = ? AND status = 'pending'
      `,
        )
        .run(new Date().toISOString(), transactionId, reference);

      if (result.changes !== 1) {
        throw new DomainError(
          "INVALID_TRANSITION",
          "This booking has already been processed.",
        );
      }

      return findBookingByReference(reference);
    });

    return confirm.immediate();
  }

  // Find booking by reference
  function findBookingByReference(reference) {
    return (
      db.prepare("SELECT * FROM bookings WHERE reference = ?").get(reference) ||
      undefined
    );
  }

  // Cancel a pending or confirmed booking and restore tickets exactly once.
  function cancelBooking(reference, { refundAmountCents = 0 } = {}) {
    const cancel = db.transaction(() => {
      const booking = findBookingByReference(reference);

      if (!booking) {
        throw new DomainError("NOT_FOUND", "Booking not found.");
      }

      if (!["pending", "confirmed"].includes(booking.status)) {
        throw new DomainError(
          "INVALID_STATE",
          "This booking cannot be cancelled.",
        );
      }

      if (!Number.isSafeInteger(refundAmountCents) || refundAmountCents < 0) {
        throw new DomainError("VALIDATION", "Invalid refund amount.");
      }

      // A pending booking has not been paid, so it cannot receive a refund.
      if (booking.status === "pending" && refundAmountCents !== 0) {
        throw new DomainError(
          "INVALID_STATE",
          "An unpaid booking cannot receive a refund.",
        );
      }

      const cancelledAt = new Date().toISOString();

      const update = db
        .prepare(
          `
        UPDATE bookings
        SET status = 'cancelled',
            refund_amount_cents = ?,
            refunded_at = ?
        WHERE reference = ?
          AND status = ?
      `,
        )
        .run(
          refundAmountCents,
          refundAmountCents > 0 ? cancelledAt : null,
          reference,
          booking.status,
        );

      // If another request already cancelled this booking,
      // do not release its tickets again.
      if (update.changes !== 1) {
        throw new DomainError(
          "INVALID_STATE",
          "This booking has already been processed.",
        );
      }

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
        refund_amount_cents: refundAmountCents,
        refunded_at: refundAmountCents > 0 ? cancelledAt : null,
        cancelledAt,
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
    getBookingAmountCents,
    confirmPayment,
    findBookingByReference,
    cancelBooking,
    createUser,
    findUserByEmail,
    findUserById,
    getTicketTier,
    releaseSeats,
    joinWaitlist,
    getNextWaitlistEntry,
    createWaitlistOffer,
    acceptWaitlistOffer,
    expireWaitlistOffers,
    expirePendingBookings,
    getActiveWaitlistOffers,
    checkInBooking,
  };
}
