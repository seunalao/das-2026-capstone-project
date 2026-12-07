import { getToken } from "./session.js";

const API_BASE_URL = "/api";

async function request(endpoint, options = {}) {
  const token = getToken();

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Something went wrong.");
  }

  return result;
}

// Authentication

export async function signup(userData) {
  return request("/auth/signup", {
    method: "POST",
    body: JSON.stringify(userData),
  });
}

export async function login(credentials) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

// Events

export async function listEvents(filters = {}) {
  const params = new URLSearchParams();

  if (filters.query) params.set("query", filters.query);
  if (filters.city) params.set("city", filters.city);
  if (filters.fromDate) params.set("fromDate", filters.fromDate);
  if (filters.toDate) params.set("toDate", filters.toDate);

  params.set("sortBy", filters.sortBy || "date");
  params.set("page", filters.page || 1);
  params.set("limit", filters.limit || 10);

  return request(`/events?${params.toString()}`);
}

export async function getEvent(id) {
  const result = await request(`/events/${encodeURIComponent(id)}`);
  return result.event;
}

export async function createEvent(eventData) {
  const result = await request("/events", {
    method: "POST",
    body: JSON.stringify(eventData),
  });

  return result.event;
}

export async function addTicketTier(eventId, tierData) {
  const result = await request(`/events/${encodeURIComponent(eventId)}/tiers`, {
    method: "POST",
    body: JSON.stringify(tierData),
  });

  return result.tier;
}

// Bookings

export async function createBooking(tierId, quantity) {
  const result = await request("/bookings", {
    method: "POST",
    body: JSON.stringify({ tierId, quantity }),
  });

  return result.booking;
}

export async function payBooking(reference, simulateDecline = false) {
  const result = await request(
    `/bookings/${encodeURIComponent(reference)}/pay`,
    {
      method: "POST",
      body: JSON.stringify({ simulateDecline }),
    },
  );

  return result.booking;
}

export async function getBooking(reference) {
  const result = await request(`/bookings/${encodeURIComponent(reference)}`);
  return result.booking;
}

export async function cancelBooking(reference) {
  const result = await request(
    `/bookings/${encodeURIComponent(reference)}/cancel`,
    { method: "POST" },
  );

  return result.booking;
}

// Waitlist

export async function joinWaitlist(tierId, quantity) {
  const result = await request("/waitlist", {
    method: "POST",
    body: JSON.stringify({ tierId, quantity }),
  });

  return result.entry;
}

export async function acceptWaitlistOffer(offerId) {
  const result = await request(
    `/waitlist/${encodeURIComponent(offerId)}/accept`,
    { method: "POST" },
  );

  return result.booking;
}

export async function getActiveWaitlistOffers() {
  const result = await request("/waitlist/offers");
  return result.offers;
}

// Staff check-in

export async function checkInTicket(eventId, qrToken) {
  return request("/checkin", {
    method: "POST",
    body: JSON.stringify({ eventId, qrToken }),
  });
}
