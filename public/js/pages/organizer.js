import { createEvent, addTicketTier } from "../api.js";
import { getUser, isLoggedIn, clearSession } from "../session.js";

const eventForm = document.querySelector("#event-form");
const tierForm = document.querySelector("#tier-form");

const eventMessage = document.querySelector("#event-message");
const tierMessage = document.querySelector("#tier-message");

const createEventButton = document.querySelector("#create-event-button");
const addTierButton = document.querySelector("#add-tier-button");
const logoutButton = document.querySelector("#logout-button");

if (!isLoggedIn() || getUser()?.role !== "organizer") {
  window.location.href = "login.html";
}

eventForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  createEventButton.disabled = true;
  eventMessage.textContent = "Creating event...";

  try {
    const eventData = {
      title: document.querySelector("#title").value.trim(),
      city: document.querySelector("#city").value.trim(),
      venue: document.querySelector("#venue").value.trim(),
      date: new Date(document.querySelector("#date").value).toISOString(),
    };

    const createdEvent = await createEvent(eventData);

    eventMessage.textContent = `Event created successfully. Event ID: ${createdEvent.id}`;

    document.querySelector("#event-id").value = createdEvent.id;

    eventForm.reset();
  } catch (error) {
    eventMessage.textContent = error.message;
  } finally {
    createEventButton.disabled = false;
  }
});

tierForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  addTierButton.disabled = true;
  tierMessage.textContent = "Adding ticket tier...";

  try {
    const eventId = document.querySelector("#event-id").value.trim();

    const tierData = {
      name: document.querySelector("#tier-name").value.trim(),
      priceCents: Math.round(
        Number(document.querySelector("#price").value) * 100,
      ),
      capacity: Number(document.querySelector("#capacity").value),
    };

    const tier = await addTicketTier(eventId, tierData);

    tierMessage.textContent = `${tier.name} added successfully. ${tier.available} tickets available.`;

    tierForm.reset();
  } catch (error) {
    tierMessage.textContent = error.message;
  } finally {
    addTierButton.disabled = false;
  }
});

logoutButton.addEventListener("click", () => {
  clearSession();
  window.location.href = "index.html";
});
