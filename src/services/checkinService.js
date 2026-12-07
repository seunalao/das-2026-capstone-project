import { DomainError } from "../domain/errors.js";

export function createCheckinService(repository, qrTokenService) {
  return {
    checkIn(token, eventId) {
      const payload = qrTokenService.verify(token);

      if (!payload) {
        throw new DomainError("INVALID", "QR code is invalid.");
      }

      const result = repository.checkInBooking(
        payload.bookingReference,
        eventId,
      );

      if (result.success) {
        return result;
      }

      if (result.reason === "DUPLICATE") {
        throw new DomainError(
          "DUPLICATE",
          `Ticket was already checked in at ${result.checkedInAt}.`,
        );
      }

      if (result.reason === "WRONG_EVENT") {
        throw new DomainError(
          "WRONG_EVENT",
          "This ticket belongs to a different event.",
        );
      }

      if (result.reason === "NOT_FOUND") {
        throw new DomainError("INVALID", "QR code is invalid.");
      }

      throw new DomainError(
        "INVALID",
        "This ticket is cancelled, refunded, or not paid.",
      );
    },
  };
}
