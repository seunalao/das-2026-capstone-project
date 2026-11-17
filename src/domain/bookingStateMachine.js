import { DomainError } from "./errors.js";

const transitions = {
  pending: ["confirmed", "cancelled", "expired"],
  confirmed: ["cancelled"],
  cancelled: [],
  expired: [],
};

export function transitionBooking(booking, nextStatus) {
  const allowedTransitions = transitions[booking.status];

  if (!allowedTransitions) {
    throw new DomainError(
      "INVALID_STATE",
      `Unknown booking status: ${booking.status}`,
    );
  }

  if (!allowedTransitions.includes(nextStatus)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Cannot change booking from ${booking.status} to ${nextStatus}`,
    );
  }

  booking.status = nextStatus;
  booking.updatedAt = new Date().toISOString();

  return booking;
}
