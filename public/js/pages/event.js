import { getEvent, createBooking, pay } from "../api.js";
import { el, formatPrice } from "../ui.js";

const eventDetails = document.querySelector("#event-details");
const ticketTiers = document.querySelector("#ticket-tiers");
const checkoutSection = document.querySelector("#checkout-section");
const bookingSummary = document.querySelector("#booking-summary");
const paymentForm = document.querySelector("#payment-form");
const paymentMessage = document.querySelector("#payment-message");
const countdown = document.querySelector("#countdown");

let currentEvent;
let activeBooking;
let countdownInterval;

function formatDate(date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(date));
}

function showEventDetails(event) {
  eventDetails.replaceChildren(
    el("h1", {}, event.title),
    el("p", {}, event.description),
    el("p", {}, `📍 ${event.venue}, ${event.city}`),
    el("p", {}, `📅 ${formatDate(event.date)}`),
  );
}

function renderTicketTiers(event) {
  ticketTiers.replaceChildren();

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

    const quantityLabel = el("label", {}, "Quantity");
    const quantityId = `quantity-${tier.id}`;
    quantityInput.id = quantityId;
    quantityLabel.htmlFor = quantityId;

    const button = el(
      "button",
      {
        type: "button",
        disabled: soldOut,
      },
      soldOut ? "Sold Out" : "Book Tickets",
    );

    button.addEventListener("click", async () => {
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
        const booking = await createBooking(
          tier.id,
          "guest-attendee",
          quantity,
        );

        activeBooking = booking;

        showCheckout(tier, booking);
      } catch (error) {
        alert(error.message);
        button.disabled = false;
        button.textContent = "Book Tickets";
      }
    });

    const tierCard = el("div", { className: "ticket-tier" }, [
      el("div", {}, [
        el("h3", {}, tier.name),
        el("p", {}, formatPrice(tier.price)),
        el(
          "p",
          {},
          soldOut ? "Sold out" : `${tier.available} tickets remaining`,
        ),
      ]),
      el("div", {}, [quantityLabel, quantityInput, button]),
    ]);

    ticketTiers.appendChild(tierCard);
  }
}

function startCountdown(expiresAt) {
  clearInterval(countdownInterval);

  function updateCountdown() {
    const remaining = expiresAt - Date.now();

    if (remaining <= 0) {
      clearInterval(countdownInterval);
      countdown.textContent = "Your booking has expired.";
      paymentForm.querySelector("button").disabled = true;
      return;
    }

    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);

    countdown.textContent = `Your tickets are held for ${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  updateCountdown();
  countdownInterval = setInterval(updateCountdown, 1000);
}

function showCheckout(tier, booking) {
  checkoutSection.hidden = false;

  bookingSummary.replaceChildren(
    el("p", {}, `Ticket: ${tier.name}`),
    el("p", {}, `Quantity: ${booking.quantity}`),
    el("p", {}, `Total: ${formatPrice(booking.amount)}`),
    el("p", {}, `Booking reference: ${booking.reference}`),
  );

  paymentMessage.textContent = "";

  startCountdown(booking.expiresAt);

  checkoutSection.scrollIntoView({
    behavior: "smooth",
  });
}

paymentForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!activeBooking) return;

  const attendeeName = document.querySelector("#attendee-name").value.trim();
  const attendeeEmail = document.querySelector("#attendee-email").value.trim();
  const cardNumber = document.querySelector("#card-number").value.trim();

  if (!attendeeName || !attendeeEmail || !cardNumber) {
    paymentMessage.textContent = "Please complete all payment details.";
    return;
  }

  const payButton = document.querySelector("#pay-button");

  payButton.disabled = true;
  payButton.textContent = "Processing payment...";

  try {
    const result = await pay(activeBooking.reference, {
      number: cardNumber,
    });

    paymentMessage.textContent = `Payment successful! Your booking reference is ${result.reference}.`;

    paymentMessage.style.color = "green";

    clearInterval(countdownInterval);
    paymentForm.reset();
  } catch (error) {
    paymentMessage.textContent =
      error.message === "PAYMENT_DECLINED"
        ? "Your card was declined. Please try another card."
        : error.message;

    paymentMessage.style.color = "red";
  } finally {
    payButton.disabled = false;
    payButton.textContent = "Pay Now";
  }
});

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
