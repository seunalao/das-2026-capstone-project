export function createWaitlistService(repository) {
  return {
    join(tierId, attendeeId, quantity) {
      return repository.joinWaitlist(tierId, attendeeId, quantity);
    },

    accept(offerId, attendeeId) {
      return repository.acceptWaitlistOffer(offerId, attendeeId);
    },

    getActiveOffers(attendeeId) {
      return repository.getActiveWaitlistOffers(attendeeId);
    },

    offerAvailableSeats(tierId) {
      return repository.createWaitlistOffer(tierId);
    },

    expireOffers(now = new Date()) {
      return repository.expireWaitlistOffers(now);
    },
  };
}
