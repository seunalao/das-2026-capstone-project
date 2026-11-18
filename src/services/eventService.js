import { searchEvents, sortEvents } from "../domain/eventSearch.js";
import { paginate } from "../domain/pagination.js";

export function createEventService(repository) {
  return {
    create(data) {
      return repository.createEvent(data);
    },

    getById(eventId) {
      return repository.getEvent(eventId);
    },

    list(filters = {}) {
      const events = repository.listEvents();
      const filtered = searchEvents(events, filters);
      const sorted = sortEvents(filtered, filters.sortBy || "date");

      return paginate(sorted, filters.page || 1, filters.limit || 10);
    },

    addTicketTier(eventId, data) {
      return repository.addTier(eventId, data);
    },
  };
}
