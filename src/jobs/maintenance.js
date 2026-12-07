export function createMaintenanceJob(repository) {
  return {
    run(now = new Date()) {
      // Expire unpaid bookings and release their reserved seats.
      const expiredBookings = repository.expirePendingBookings(now);

      // Expire waitlist offers and pass released seats to the next person.
      const expiredOffers = repository.expireWaitlistOffers(now);

      return {
        expiredBookings,
        expiredOffers,
      };
    },
  };
}
