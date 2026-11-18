import {
  bookTickets,
  cancelBooking,
  findBookingByReference,
} from "../domain/inventory.js";

export function createBookingService(repositoryOrStore) {
  const isSqliteRepository =
    typeof repositoryOrStore.bookTickets === "function";

  return {
    book(tierId, attendeeId, quantity) {
      if (isSqliteRepository) {
        return repositoryOrStore.bookTickets(tierId, attendeeId, quantity);
      }

      return bookTickets(repositoryOrStore, tierId, attendeeId, quantity);
    },

    cancel(reference) {
      if (isSqliteRepository) {
        return repositoryOrStore.cancelBooking(reference);
      }

      return cancelBooking(repositoryOrStore, reference);
    },

    findByReference(reference) {
      if (isSqliteRepository) {
        return repositoryOrStore.findBookingByReference(reference);
      }

      return findBookingByReference(repositoryOrStore, reference);
    },
  };
}
