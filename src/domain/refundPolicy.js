import { DomainError } from "./errors.js";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export function calculateRefund({ amountCents, startsAt, now }) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new DomainError("VALIDATION", "Invalid booking amount.");
  }

  const eventTime = new Date(startsAt).getTime();
  const currentTime = new Date(now).getTime();

  if (!Number.isFinite(eventTime) || !Number.isFinite(currentTime)) {
    throw new DomainError("VALIDATION", "Invalid event or current date.");
  }

  if (eventTime <= currentTime) {
    throw new DomainError(
      "EVENT_STARTED",
      "Refunds are not available after an event has started.",
    );
  }

  const timeUntilEvent = eventTime - currentTime;
  const daysUntilEvent = timeUntilEvent / DAY_IN_MILLISECONDS;

  let refundPercentage = 0;

  if (daysUntilEvent >= 7) {
    refundPercentage = 100;
  } else if (daysUntilEvent >= 2) {
    refundPercentage = 50;
  }

  return Math.floor((amountCents * refundPercentage) / 100);
}
