import { DomainError } from "./errors.js";

export function searchEvents(
  events,
  { query = "", city = "", fromDate = "", toDate = "" } = {},
) {
  const searchTerm = query.trim().toLowerCase();
  const searchCity = city.trim().toLowerCase();

  return events.filter((event) => {
    const matchesQuery =
      !searchTerm ||
      event.title.toLowerCase().includes(searchTerm) ||
      event.city.toLowerCase().includes(searchTerm) ||
      event.venue.toLowerCase().includes(searchTerm);

    const matchesCity = !searchCity || event.city.toLowerCase() === searchCity;

    const eventDate = new Date(event.date);

    const matchesFromDate = !fromDate || eventDate >= new Date(fromDate);

    const matchesToDate =
      !toDate || eventDate < new Date(new Date(toDate).getTime() + 86400000);

    return matchesQuery && matchesCity && matchesFromDate && matchesToDate;
  });
}

export function sortEvents(events, sortBy = "date") {
  const sorted = [...events];

  switch (sortBy) {
    case "date":
      return sorted.sort((a, b) => new Date(a.date) - new Date(b.date));

    case "title":
      return sorted.sort((a, b) => a.title.localeCompare(b.title));

    case "price":
      return sorted.sort((a, b) => {
        const priceA = a.priceCents ?? Infinity;
        const priceB = b.priceCents ?? Infinity;
        return priceA - priceB;
      });

    default:
      throw new DomainError(
        "INVALID_SORT",
        `Unsupported sort option: ${sortBy}`,
      );
  }
}
