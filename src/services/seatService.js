import { DomainError } from "../domain/errors.js";

export function createSeatService(repository) {
  return {
    getAvailableSeats(tierId) {
      const tier = repository.getTicketTier(tierId);

      if (!tier) {
        throw new DomainError("NOT_FOUND", "Ticket tier not found.");
      }

      return tier.available;
    },

    releaseSeats(tierId, quantity) {
      if (!Number.isInteger(quantity) || quantity < 1) {
        throw new DomainError("VALIDATION", "Invalid seat quantity.");
      }

      return repository.releaseSeats(tierId, quantity);
    },
  };
}
