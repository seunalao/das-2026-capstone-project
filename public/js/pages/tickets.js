import { getBooking, cancelBooking } from "../api.js";
import { getUser, isLoggedIn, clearSession } from "../session.js";
import { el } from "../ui.js";

const ticketsList = document.querySelector("#tickets-list");
const ticketsMessage = document.querySelector("#tickets-message");
const logoutButton = document.querySelector("#logout-button");

function getSavedReferences() {
  return JSON.parse(
    localStorage.getItem("event_ticketing_booking_refs") || "[]",
  );
}

function saveReferences(references) {
  localStorage.setItem(
    "event_ticketing_booking_refs",
    JSON.stringify(references),
  );
}

function getBookingField(booking, camelCase, snakeCase) {
  return booking[camelCase] ?? booking[snakeCase];
}

function renderBooking(booking) {
  const reference = booking.reference;
  const quantity = booking.quantity;
  const status = booking.status;

  const card = el("article", { className: "ticket-card" }, [
    el("h3", {}, `Booking: ${reference}`),
    el("p", {}, `Quantity: ${quantity}`),
    el("p", {}, `Status: ${status}`),
  ]);

  if (status === "confirmed") {
    const cancelButton = el("button", { type: "button" }, "Cancel Booking");

    cancelButton.addEventListener("click", async () => {
      const confirmed = window.confirm(
        "Are you sure you want to cancel this booking?",
      );

      if (!confirmed) return;

      cancelButton.disabled = true;
      cancelButton.textContent = "Cancelling...";

      try {
        await cancelBooking(reference);

        ticketsMessage.textContent = "Booking cancelled successfully.";

        await loadBookings();
      } catch (error) {
        ticketsMessage.textContent = error.message;
        cancelButton.disabled = false;
        cancelButton.textContent = "Cancel Booking";
      }
    });

    card.appendChild(cancelButton);
  }

  return card;
}

async function loadBookings() {
  ticketsList.replaceChildren(el("p", {}, "Loading your bookings..."));

  const references = getSavedReferences();

  if (references.length === 0) {
    ticketsList.replaceChildren(
      el("p", {}, "You don't have any saved bookings yet."),
    );
    return;
  }

  const bookings = [];

  for (const reference of references) {
    try {
      const booking = await getBooking(reference);
      bookings.push(booking);
    } catch (error) {
      console.error(`Could not retrieve booking ${reference}:`, error.message);
    }
  }

  ticketsList.replaceChildren();

  if (bookings.length === 0) {
    ticketsList.appendChild(el("p", {}, "No accessible bookings were found."));
    return;
  }

  for (const booking of bookings) {
    ticketsList.appendChild(renderBooking(booking));
  }
}

if (!isLoggedIn() || getUser()?.role !== "attendee") {
  window.location.href = "login.html";
} else {
  loadBookings();
}

logoutButton.addEventListener("click", () => {
  clearSession();
  window.location.href = "index.html";
});
