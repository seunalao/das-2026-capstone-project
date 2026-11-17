import {
  bookTickets,
  cancelBooking,
  findBookingByReference,
} from "../domain/inventory.js";

export function createBookingService(store) {
  return {
    book(tierId, attendeeId, quantity) {
      return bookTickets(store, tierId, attendeeId, quantity);
    },

    cancel(reference) {
      return cancelBooking(store, reference);
    },

    findByReference(reference) {
      return findBookingByReference(store, reference);
    },
  };
}
