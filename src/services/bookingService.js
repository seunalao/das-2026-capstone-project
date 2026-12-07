import {
  bookTickets,
  cancelBooking,
  findBookingByReference,
} from "../domain/inventory.js";

import { DomainError } from "../domain/errors.js";
import { calculateRefund } from "../domain/refundPolicy.js";
import { createMockPaymentGateway } from "../lib/mockPaymentGateway.js";
import QRCode from "qrcode";

export function createBookingService(
  repositoryOrStore,
  paymentGateway = createMockPaymentGateway(),
  qrTokenService = null,
) {
  const isSqliteRepository =
    typeof repositoryOrStore.bookTickets === "function";

  return {
    book(tierId, attendeeId, quantity) {
      if (isSqliteRepository) {
        return repositoryOrStore.bookTickets(tierId, attendeeId, quantity);
      }

      return bookTickets(repositoryOrStore, tierId, attendeeId, quantity);
    },

    async pay(reference, { simulateDecline = false } = {}) {
      if (!isSqliteRepository) {
        throw new DomainError(
          "INVALID_STATE",
          "Payment requires the SQLite repository.",
        );
      }

      const booking = repositoryOrStore.findBookingByReference(reference);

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

      const amountCents = repositoryOrStore.getBookingAmountCents(reference);

      const payment = await paymentGateway.charge({
        amountCents,
        simulateDecline,
      });

      if (!payment.success) {
        throw new DomainError(
          "PAYMENT_DECLINED",
          payment.message || "Payment was declined.",
        );
      }

      const confirmedBooking = repositoryOrStore.confirmPayment(
        reference,
        payment.transactionId,
      );

      if (!qrTokenService) {
        return confirmedBooking;
      }

      const qrToken = qrTokenService.sign(reference);

      const qrCodeDataUrl = await QRCode.toDataURL(qrToken, {
        errorCorrectionLevel: "M",
        width: 300,
        margin: 2,
      });

      return {
        ...confirmedBooking,
        qrToken,
        qrCodeDataUrl,
      };
    },

    async cancel(reference) {
      if (!isSqliteRepository) {
        return cancelBooking(repositoryOrStore, reference);
      }

      const booking = repositoryOrStore.findBookingByReference(reference);

      if (!booking) {
        throw new DomainError("NOT_FOUND", "Booking not found.");
      }

      if (booking.status === "pending") {
        return repositoryOrStore.cancelBooking(reference);
      }

      if (booking.status !== "confirmed") {
        throw new DomainError(
          "INVALID_STATE",
          "This booking cannot be cancelled.",
        );
      }

      const details = repositoryOrStore.getBookingRefundDetails(reference);

      const refundAmountCents = calculateRefund({
        amountCents: details.amountCents,
        startsAt: details.startsAt,
        now: new Date(),
      });

      if (refundAmountCents > 0) {
        const refund = await paymentGateway.refund({
          amountCents: refundAmountCents,
        });

        if (!refund.success) {
          throw new DomainError(
            "REFUND_FAILED",
            refund.message || "The refund could not be processed.",
          );
        }
      }

      return repositoryOrStore.cancelBooking(reference, {
        refundAmountCents,
      });
    },

    findByReference(reference) {
      if (isSqliteRepository) {
        return repositoryOrStore.findBookingByReference(reference);
      }

      return findBookingByReference(repositoryOrStore, reference);
    },
  };
}
