import { createEvent, addTier } from "../domain/inventory.js";
import { searchEvents, sortEvents } from "../domain/eventSearch.js";
import { paginate } from "../domain/pagination.js";
import { DomainError } from "../domain/errors.js";

export function createEventService(store) {
  return {
    create(data) {
      return createEvent(store, data);
    },

    getById(eventId) {
      const event = store.events.get(eventId);

      if (!event) {
        throw new DomainError("NOT_FOUND", "Event not found.");
      }

      return event;
    },

    list(filters = {}) {
      const events = [...store.events.values()];

      const filtered = searchEvents(events, filters);
      const sorted = sortEvents(filtered, filters.sortBy || "date");

      return paginate(sorted, filters.page || 1, filters.limit || 10);
    },

    addTicketTier(eventId, data) {
      this.getById(eventId);
      return addTier(store, eventId, data);
    },
  };
}
