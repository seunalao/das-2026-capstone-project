import { getEvent, createBooking } from "../api.js";
import { isLoggedIn } from "../session.js";
import { el, formatPrice } from "../ui.js";

const eventDetails = document.querySelector("#event-details");
const ticketTiers = document.querySelector("#ticket-tiers");
const checkoutSection = document.querySelector("#checkout-section");
const bookingSummary = document.querySelector("#booking-summary");

let currentEvent;

function formatDate(date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(date));
}

function showEventDetails(event) {
  eventDetails.replaceChildren(
    el("h1", {}, event.title),
    el("p", {}, event.description || "Event details"),
    el("p", {}, `📍 ${event.venue}, ${event.city}`),
    el("p", {}, `📅 ${formatDate(event.date)}`),
  );
}

function renderTicketTiers(event) {
  ticketTiers.replaceChildren();

  if (!event.tiers || event.tiers.length === 0) {
    ticketTiers.appendChild(
      el("p", {}, "No ticket tiers are available for this event yet."),
    );
    return;
  }

  for (const tier of event.tiers) {
    const soldOut = tier.available === 0;

    const quantityInput = el("input", {
      type: "number",
      min: "1",
      max: String(Math.min(10, tier.available)),
      value: "1",
      disabled: soldOut,
      required: true,
    });

    const button = el(
      "button",
      {
        type: "button",
        disabled: soldOut,
      },
      soldOut ? "Sold Out" : "Book Tickets",
    );

    button.addEventListener("click", async () => {
      if (!isLoggedIn()) {
        window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        return;
      }

      const quantity = Number(quantityInput.value);

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 10 ||
        quantity > tier.available
      ) {
        alert("Choose a valid ticket quantity.");
        return;
      }

      button.disabled = true;
      button.textContent = "Creating booking...";

      try {
        const booking = await createBooking(tier.id, quantity);

        const savedReferences = JSON.parse(
          localStorage.getItem("event_ticketing_booking_refs") || "[]",
        );

        savedReferences.push(booking.reference);

        localStorage.setItem(
          "event_ticketing_booking_refs",
          JSON.stringify([...new Set(savedReferences)]),
        );

        showBookingConfirmation(tier, booking);
      } catch (error) {
        alert(error.message);
        button.disabled = false;
        button.textContent = "Book Tickets";
      }
    });

    const tierCard = el("div", { className: "ticket-tier" }, [
      el("div", {}, [
        el("h3", {}, tier.name),
        el("p", {}, formatPrice(tier.priceCents)),
        el(
          "p",
          {},
          soldOut ? "Sold out" : `${tier.available} tickets remaining`,
        ),
      ]),
      el("div", {}, [el("label", {}, "Quantity"), quantityInput, button]),
    ]);

    ticketTiers.appendChild(tierCard);
  }
}

function showBookingConfirmation(tier, booking) {
  checkoutSection.hidden = false;

  bookingSummary.replaceChildren(
    el("h2", {}, "Booking Confirmed!"),
    el("p", {}, `Ticket: ${tier.name}`),
    el("p", {}, `Quantity: ${booking.quantity}`),
    el("p", {}, `Booking reference: ${booking.reference}`),
    el(
      "p",
      {},
      "Your booking has been recorded. Payment processing will be added separately.",
    ),
    el(
      "a",
      {
        href: "tickets.html",
      },
      "View My Tickets",
    ),
  );

  checkoutSection.scrollIntoView({
    behavior: "smooth",
  });
}

async function initialiseEventPage() {
  const params = new URLSearchParams(window.location.search);
  const eventId = params.get("id");

  if (!eventId) {
    eventDetails.textContent = "No event was selected.";
    ticketTiers.replaceChildren();
    return;
  }

  try {
    currentEvent = await getEvent(eventId);

    showEventDetails(currentEvent);
    renderTicketTiers(currentEvent);
  } catch (error) {
    eventDetails.textContent = error.message;
    ticketTiers.replaceChildren();
  }
}

initialiseEventPage();
