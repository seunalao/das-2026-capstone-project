import { listEvents } from "../api.js";
import { el, formatPrice } from "../ui.js";

const searchInput = document.querySelector("#search");
const citySelect = document.querySelector("#city");
const maxPriceInput = document.querySelector("#max-price");
const sortSelect = document.querySelector("#sort");

const eventsList = document.querySelector("#events-list");
const resultsCount = document.querySelector("#results-count");

let searchTimeout;

function formatDate(date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

function renderEvent(event) {
  const card = el("article", { className: "event-card" }, [
    el("h3", {}, event.title),
    el("p", {}, `📍 ${event.venue}, ${event.city}`),
    el("p", {}, `📅 ${formatDate(event.date)}`),
    el(
      "p",
      { className: "event-price" },
      event.priceCents !== undefined
        ? `From ${formatPrice(event.priceCents)}`
        : "Ticket prices available on event page",
    ),
    el(
      "a",
      {
        href: `event.html?id=${encodeURIComponent(event.id)}`,
      },
      "View Event",
    ),
  ]);

  return card;
}

function populateCities(events) {
  const currentCity = citySelect.value;

  const cities = [...new Set(events.map((event) => event.city))].sort();

  citySelect.replaceChildren(
    el("option", { value: "" }, "All cities"),
    ...cities.map((city) => el("option", { value: city }, city)),
  );

  citySelect.value = cities.includes(currentCity) ? currentCity : "";
}

async function loadEvents() {
  eventsList.replaceChildren(el("p", {}, "Loading events..."));

  const filters = {
    query: searchInput.value.trim(),
    city: citySelect.value,
    sortBy: sortSelect.value,
    page: 1,
    limit: 100,
  };

  try {
    const result = await listEvents(filters);
    const events = result.data;

    populateCities(events);

    eventsList.replaceChildren();

    resultsCount.textContent = `${result.pagination.totalItems} event(s) found`;

    if (events.length === 0) {
      eventsList.appendChild(
        el("p", {}, "No events found. Try changing your search."),
      );
      return;
    }

    for (const event of events) {
      eventsList.appendChild(renderEvent(event));
    }
  } catch (error) {
    eventsList.replaceChildren(
      el("p", {}, `Unable to load events: ${error.message}`),
    );
  }
}

function handleSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(loadEvents, 250);
}

searchInput.addEventListener("input", handleSearch);
citySelect.addEventListener("change", loadEvents);
sortSelect.addEventListener("change", loadEvents);

// The backend does not yet support max-price filtering.
if (maxPriceInput) {
  maxPriceInput.disabled = true;
  maxPriceInput.placeholder = "Price filter coming soon";
}

loadEvents();
