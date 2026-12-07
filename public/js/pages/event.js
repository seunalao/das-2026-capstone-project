import {
  getEvent,
  createBooking,
  payBooking,
  joinWaitlist,
  acceptWaitlistOffer,
  getActiveWaitlistOffers,
} from "../api.js";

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

function saveBookingReference(reference) {
  const savedReferences = JSON.parse(
    localStorage.getItem("event_ticketing_booking_refs") || "[]",
  );

  savedReferences.push(reference);

  localStorage.setItem(
    "event_ticketing_booking_refs",
    JSON.stringify([...new Set(savedReferences)]),
  );
}

function showPaymentSection(tier, booking) {
  checkoutSection.hidden = false;

  const payButton = el("button", { type: "button" }, "Pay Now");

  const simulateDeclineButton = el(
    "button",
    { type: "button" },
    "Simulate Declined Payment (Test)",
  );

  const paymentMessage = el(
    "p",
    {},
    "Your booking is pending payment. Complete payment to confirm your tickets.",
  );

  async function processPayment(simulateDecline = false) {
    payButton.disabled = true;
    simulateDeclineButton.disabled = true;
    paymentMessage.textContent = "Processing payment...";

    try {
      const paidBooking = await payBooking(booking.reference, simulateDecline);

      booking = paidBooking;

      paymentMessage.textContent =
        "Payment successful! Your booking is confirmed.";

      const summaryItems = [
        el("h2", {}, "Payment Successful!"),
        el("p", {}, `Event: ${currentEvent.title}`),
        el("p", {}, `Ticket: ${tier.name}`),
        el("p", {}, `Quantity: ${booking.quantity}`),
        el("p", {}, `Booking reference: ${booking.reference}`),
        paymentMessage,
      ];

      if (booking.qrCodeDataUrl) {
        const qrImage = el("img", {
          src: booking.qrCodeDataUrl,
          alt: "Signed QR code for your event ticket",
          width: "240",
          height: "240",
        });

        summaryItems.push(
          el("h3", {}, "Your Ticket QR Code"),
          el(
            "p",
            {},
            "Present this QR code at the event entrance for check-in.",
          ),
          qrImage,
          el("p", {}, "Keep your QR code safe. It is your ticket for entry."),
        );
      } else {
        summaryItems.push(
          el(
            "p",
            {},
            "Your booking is confirmed. Your QR code is unavailable at the moment.",
          ),
        );
      }

      summaryItems.push(el("a", { href: "tickets.html" }, "View My Tickets"));

      bookingSummary.replaceChildren(...summaryItems);
    } catch (error) {
      paymentMessage.textContent = `Payment unsuccessful: ${error.message} You can try again.`;

      payButton.disabled = false;
      simulateDeclineButton.disabled = false;
    }
  }

  payButton.addEventListener("click", () => processPayment(false));

  simulateDeclineButton.addEventListener("click", () => processPayment(true));

  const summaryItems = [
    el("h2", {}, "Booking Created"),
    el("p", {}, `Event: ${currentEvent.title}`),
    el("p", {}, `Ticket: ${tier.name}`),
    el("p", {}, `Quantity: ${booking.quantity}`),
    el("p", {}, `Booking reference: ${booking.reference}`),
  ];

  if (Number.isInteger(tier.priceCents)) {
    summaryItems.push(
      el("p", {}, `Price per ticket: ${formatPrice(tier.priceCents)}`),
    );
  }

  summaryItems.push(paymentMessage, payButton, simulateDeclineButton);

  bookingSummary.replaceChildren(...summaryItems);

  checkoutSection.scrollIntoView({ behavior: "smooth" });
}

async function handleBooking(tier, quantity, button) {
  button.disabled = true;
  button.textContent = "Creating booking...";

  try {
    const booking = await createBooking(tier.id, quantity);

    saveBookingReference(booking.reference);

    showPaymentSection(tier, booking);
  } catch (error) {
    alert(error.message);
    button.disabled = false;
    button.textContent = "Book Tickets";
  }
}

async function handleJoinWaitlist(tier, quantity, button) {
  if (!isLoggedIn()) {
    window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
    return;
  }

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    alert("Choose a valid ticket quantity.");
    return;
  }

  button.disabled = true;
  button.textContent = "Joining waitlist...";

  try {
    await joinWaitlist(tier.id, quantity);

    alert("You have successfully joined the waitlist.");

    button.textContent = "Joined Waitlist";
  } catch (error) {
    alert(error.message);
    button.disabled = false;
    button.textContent = "Join Waitlist";
  }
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
      max: String(soldOut ? 10 : Math.min(10, tier.available)),
      value: "1",
      required: true,
    });

    const button = el(
      "button",
      { type: "button" },
      soldOut ? "Join Waitlist" : "Book Tickets",
    );

    button.addEventListener("click", async () => {
      const quantity = Number(quantityInput.value);

      if (soldOut) {
        await handleJoinWaitlist(tier, quantity, button);
        return;
      }

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 10 ||
        quantity > tier.available
      ) {
        alert("Choose a valid ticket quantity.");
        return;
      }

      if (!isLoggedIn()) {
        window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        return;
      }

      await handleBooking(tier, quantity, button);
    });

    const tierCard = el("div", { className: "ticket-tier" }, [
      el("div", {}, [
        el("h3", {}, tier.name),
        el("p", {}, formatPrice(tier.priceCents)),
        el(
          "p",
          {},
          soldOut
            ? "Sold out — join the waitlist"
            : `${tier.available} tickets remaining`,
        ),
      ]),
      el("div", {}, [el("label", {}, "Quantity"), quantityInput, button]),
    ]);

    ticketTiers.appendChild(tierCard);
  }
}

async function renderActiveWaitlistOffers() {
  if (!isLoggedIn()) return;

  let offers;

  try {
    offers = await getActiveWaitlistOffers();
  } catch (error) {
    console.error("Could not load waitlist offers:", error);
    return;
  }

  const eventOffers = offers.filter(
    (offer) => offer.event_title === currentEvent.title,
  );

  if (eventOffers.length === 0) return;

  const offersSection = el("section", {
    className: "waitlist-offers",
  });

  offersSection.appendChild(el("h2", {}, "Your Active Waitlist Offers"));

  for (const offer of eventOffers) {
    const countdown = el("p", {}, "Checking offer expiry...");

    const acceptButton = el("button", { type: "button" }, "Accept Offer");

    const offerCard = el("div", { className: "waitlist-offer" }, [
      el("h3", {}, offer.tier_name),
      el("p", {}, `Quantity offered: ${offer.quantity}`),
      countdown,
      acceptButton,
    ]);

    const expiryTime = new Date(offer.expires_at).getTime();

    const updateCountdown = () => {
      const remaining = expiryTime - Date.now();

      if (remaining <= 0) {
        countdown.textContent = "This offer has expired.";
        acceptButton.disabled = true;
        return false;
      }

      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);

      countdown.textContent = `Time remaining: ${minutes}m ${seconds}s`;

      return true;
    };

    updateCountdown();

    const countdownInterval = setInterval(() => {
      if (!updateCountdown()) {
        clearInterval(countdownInterval);
      }
    }, 1000);

    acceptButton.addEventListener("click", async () => {
      acceptButton.disabled = true;
      acceptButton.textContent = "Accepting offer...";

      try {
        const booking = await acceptWaitlistOffer(offer.id);

        clearInterval(countdownInterval);

        saveBookingReference(booking.reference);

        const tier = currentEvent.tiers.find(
          (item) => item.id === offer.tier_id,
        );

        showPaymentSection(
          tier || {
            id: offer.tier_id,
            name: offer.tier_name,
            priceCents: null,
          },
          booking,
        );

        offerCard.replaceChildren(
          el("p", {}, "Offer accepted. Complete payment for your booking."),
        );
      } catch (error) {
        countdown.textContent = error.message;
        acceptButton.textContent = "Accept Offer";
        acceptButton.disabled = true;
      }
    });

    offersSection.appendChild(offerCard);
  }

  ticketTiers.appendChild(offersSection);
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

    await renderActiveWaitlistOffers();
  } catch (error) {
    eventDetails.textContent = error.message;
    ticketTiers.replaceChildren();
  }
}

initialiseEventPage();
