import { mockEvents } from "./mockData.js";

const events = structuredClone(mockEvents);
const bookings = new Map();

const HOLD_DURATION = 10 * 60 * 1000;

function delay(data) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(data), 150);
  });
}

export async function listEvents(filters = {}) {
  let results = events.filter((event) => event.status === "published");

  if (filters.q) {
    const query = filters.q.toLowerCase();

    results = results.filter((event) =>
      `${event.title} ${event.venue}`.toLowerCase().includes(query),
    );
  }

  if (filters.city) {
    results = results.filter(
      (event) => event.city.toLowerCase() === filters.city.toLowerCase(),
    );
  }

  if (filters.maxPrice !== undefined && filters.maxPrice !== "") {
    const maxPrice = Number(filters.maxPrice) * 100;

    results = results.filter((event) =>
      event.tiers.some((tier) => tier.price <= maxPrice),
    );
  }

  if (filters.sortBy === "price") {
    results.sort((a, b) => {
      const priceA = Math.min(...a.tiers.map((tier) => tier.price));
      const priceB = Math.min(...b.tiers.map((tier) => tier.price));
      return priceA - priceB;
    });
  } else if (filters.sortBy === "availability") {
    results.sort((a, b) => {
      const availableA = a.tiers.reduce((sum, tier) => sum + tier.available, 0);
      const availableB = b.tiers.reduce((sum, tier) => sum + tier.available, 0);

      return availableB - availableA;
    });
  } else {
    results.sort((a, b) => new Date(a.date) - new Date(b.date));
  }

  return delay(results);
}

export async function getEvent(id) {
  const event = events.find((item) => item.id === id);

  if (!event || event.status !== "published") {
    throw new Error("Event not found");
  }

  return delay(event);
}

export async function createBooking(tierId, attendeeId, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw new Error("Quantity must be between 1 and 10");
  }

  const event = events.find((item) =>
    item.tiers.some((tier) => tier.id === tierId),
  );

  if (!event) {
    throw new Error("Ticket tier not found");
  }

  const tier = event.tiers.find((item) => item.id === tierId);

  if (quantity > tier.available) {
    throw new Error("Not enough tickets available");
  }

  tier.available -= quantity;

  const reference = `MOCK-${crypto.randomUUID()}`;

  const booking = {
    reference,
    tierId,
    attendeeId,
    quantity,
    amount: tier.price * quantity,
    status: "pending",
    expiresAt: Date.now() + HOLD_DURATION,
  };

  bookings.set(reference, booking);

  return delay({ ...booking });
}

export async function pay(reference, card) {
  const booking = bookings.get(reference);

  if (!booking) {
    throw new Error("Booking not found");
  }

  if (booking.status !== "pending") {
    throw new Error("Booking cannot be paid for");
  }

  if (Date.now() >= booking.expiresAt) {
    booking.status = "expired";

    const event = events.find((item) =>
      item.tiers.some((tier) => tier.id === booking.tierId),
    );

    const tier = event.tiers.find((item) => item.id === booking.tierId);

    tier.available += booking.quantity;

    throw new Error("Booking has expired");
  }

  if (card.number === "4000000000000002") {
    throw new Error("PAYMENT_DECLINED");
  }

  booking.status = "paid";

  return delay({
    reference: booking.reference,
    status: booking.status,
    amount: booking.amount,
  });
}
