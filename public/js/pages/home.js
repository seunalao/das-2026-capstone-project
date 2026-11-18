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
  const available = event.tiers.reduce((sum, tier) => sum + tier.available, 0);

  const lowestPrice = Math.min(...event.tiers.map((tier) => tier.price));

  const card = el("article", { className: "event-card" }, [
    el("h3", {}, event.title),
    el("p", {}, `📍 ${event.venue}, ${event.city}`),
    el("p", {}, `📅 ${formatDate(event.date)}`),
    el("p", {}, event.description),
    el("p", { className: "event-price" }, `From ${formatPrice(lowestPrice)}`),
    el("p", {}, `${available} tickets available`),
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
    q: searchInput.value.trim(),
    city: citySelect.value,
    maxPrice: maxPriceInput.value,
    sortBy: sortSelect.value,
  };

  try {
    const events = await listEvents(filters);

    populateCities(events);

    eventsList.replaceChildren();

    resultsCount.textContent = `${events.length} event${events.length === 1 ? "" : "s"} found`;

    if (events.length === 0) {
      eventsList.appendChild(
        el("p", {}, "No events match your search. Try changing your filters."),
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
maxPriceInput.addEventListener("input", handleSearch);
sortSelect.addEventListener("change", loadEvents);

loadEvents();
