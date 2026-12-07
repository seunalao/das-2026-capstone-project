import { readJsonBody } from "../http/body.js";
import { DomainError } from "../domain/errors.js";
import { authenticateRequest, requireRole } from "../http/auth.js";

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
  });

  res.end(JSON.stringify(data));
}

function getErrorStatus(error) {
  if (error.code === "NOT_FOUND") return 404;
  if (error.code === "SOLD_OUT") return 409;
  if (error.code === "INVALID_TRANSITION") return 409;
  if (error.code === "PAYLOAD_TOO_LARGE") return 413;
  if (error.code === "EMAIL_EXISTS") return 409;
  if (error.code === "INVALID_CREDENTIALS") return 401;
  if (error.code === "UNAUTHORIZED") return 401;
  if (error.code === "FORBIDDEN") return 403;
  if (error.code === "PAYMENT_DECLINED") return 402;
  if (error.code === "BOOKING_EXPIRED") return 409;
  if (error.code === "REFUND_FAILED") return 502;
  if (error.code === "EVENT_STARTED") return 409;
  if (error.code === "DUPLICATE") return 409;
  if (error.code === "WRONG_EVENT") return 409;
  if (error.code === "INVALID") return 400;

  if (error instanceof DomainError) return 400;

  return 500;
}

export async function handleApiRequest(
  req,
  res,
  {
    eventService,
    bookingService,
    waitlistService,
    authService,
    checkinService,
    authSecret,
    loginRateLimiter,
    checkinRateLimiter,
  },
) {
  const url = new URL(req.url, "http://localhost");
  const path = url.pathname;

  function getAuthenticatedUser() {
    return authenticateRequest(req, authSecret);
  }

  if (!path.startsWith("/api/")) {
    return false;
  }

  try {
    // POST /api/auth/signup
    if (req.method === "POST" && path === "/api/auth/signup") {
      const body = await readJsonBody(req);
      const result = await authService.signup(body);

      sendJson(res, 201, result);
      return true;
    }

    // POST /api/auth/login
    if (req.method === "POST" && path === "/api/auth/login") {
      if (loginRateLimiter && !loginRateLimiter.allow(req)) {
        sendJson(res, 429, {
          error: "RATE_LIMITED",
          message: "Too many login attempts. Please try again later.",
        });

        return true;
      }

      const body = await readJsonBody(req);
      const result = await authService.login(body);

      sendJson(res, 200, result);
      return true;
    }

    // GET /api/events
    if (req.method === "GET" && path === "/api/events") {
      const result = eventService.list({
        query: url.searchParams.get("query") || "",
        city: url.searchParams.get("city") || "",
        fromDate: url.searchParams.get("fromDate") || "",
        toDate: url.searchParams.get("toDate") || "",
        sortBy: url.searchParams.get("sortBy") || "date",
        page: Number(url.searchParams.get("page") || 1),
        limit: Number(url.searchParams.get("limit") || 10),
      });

      sendJson(res, 200, result);
      return true;
    }

    // POST /api/events
    if (req.method === "POST" && path === "/api/events") {
      const user = getAuthenticatedUser();
      requireRole(user, ["organizer"]);

      const body = await readJsonBody(req);

      const event = eventService.create({
        ...body,
        organizerId: user.id,
      });

      sendJson(res, 201, { event });
      return true;
    }

    // GET /api/events/:id
    const eventMatch = path.match(/^\/api\/events\/([^/]+)$/);

    if (req.method === "GET" && eventMatch) {
      const event = eventService.getById(decodeURIComponent(eventMatch[1]));

      sendJson(res, 200, { event });
      return true;
    }

    // POST /api/events/:id/tiers
    const tierMatch = path.match(/^\/api\/events\/([^/]+)\/tiers$/);

    if (req.method === "POST" && tierMatch) {
      const user = getAuthenticatedUser();
      requireRole(user, ["organizer"]);

      const eventId = decodeURIComponent(tierMatch[1]);
      const event = eventService.getById(eventId);

      if (event.organizerId !== user.id) {
        throw new DomainError(
          "FORBIDDEN",
          "You can only manage ticket tiers for your own events.",
        );
      }

      const body = await readJsonBody(req);
      const tier = eventService.addTicketTier(eventId, body);

      sendJson(res, 201, { tier });
      return true;
    }

    // POST /api/bookings
    if (req.method === "POST" && path === "/api/bookings") {
      const user = getAuthenticatedUser();
      requireRole(user, ["attendee"]);

      const body = await readJsonBody(req);

      const booking = bookingService.book(body.tierId, user.id, body.quantity);

      sendJson(res, 201, { booking });
      return true;
    }

    // GET /api/waitlist/offers
    if (req.method === "GET" && path === "/api/waitlist/offers") {
      const user = getAuthenticatedUser();
      requireRole(user, ["attendee"]);

      const offers = waitlistService.getActiveOffers(user.id);

      sendJson(res, 200, { offers });
      return true;
    }

    // POST /api/bookings/:reference/pay
    const payMatch = path.match(/^\/api\/bookings\/([^/]+)\/pay$/);

    if (req.method === "POST" && payMatch) {
      const user = getAuthenticatedUser();
      requireRole(user, ["attendee"]);

      const reference = decodeURIComponent(payMatch[1]);

      const existingBooking = bookingService.findByReference(reference);

      if (!existingBooking) {
        throw new DomainError("NOT_FOUND", "Booking not found.");
      }

      if (existingBooking.attendee_id !== user.id) {
        throw new DomainError(
          "FORBIDDEN",
          "You can only pay for your own bookings.",
        );
      }

      const body = await readJsonBody(req);

      const booking = await bookingService.pay(reference, {
        simulateDecline: body.simulateDecline === true,
      });

      sendJson(res, 200, { booking });
      return true;
    }

    // POST /api/checkin
    if (req.method === "POST" && path === "/api/checkin") {
      const user = getAuthenticatedUser();
      requireRole(user, ["staff"]);

      if (checkinRateLimiter && !checkinRateLimiter.allow(req)) {
        sendJson(res, 429, {
          error: "RATE_LIMITED",
          message: "Too many check-in attempts. Please try again later.",
        });

        return true;
      }

      const body = await readJsonBody(req);

      if (
        typeof body.eventId !== "string" ||
        !body.eventId.trim() ||
        typeof body.qrToken !== "string" ||
        !body.qrToken.trim()
      ) {
        throw new DomainError(
          "INVALID",
          "An event ID and QR token are required.",
        );
      }

      const result = checkinService.checkIn(body.qrToken, body.eventId);

      sendJson(res, 200, {
        message: "Ticket checked in successfully.",
        checkIn: result,
      });

      return true;
    }

    // GET /api/bookings/:reference
    const bookingMatch = path.match(/^\/api\/bookings\/([^/]+)$/);

    if (req.method === "GET" && bookingMatch) {
      const user = getAuthenticatedUser();
      requireRole(user, ["attendee", "staff"]);

      const booking = bookingService.findByReference(
        decodeURIComponent(bookingMatch[1]),
      );

      if (!booking) {
        throw new DomainError("NOT_FOUND", "Booking not found.");
      }

      if (user.role === "attendee" && booking.attendee_id !== user.id) {
        throw new DomainError(
          "FORBIDDEN",
          "You can only access your own bookings.",
        );
      }

      sendJson(res, 200, { booking });
      return true;
    }

    // POST /api/bookings/:reference/cancel
    const cancelMatch = path.match(/^\/api\/bookings\/([^/]+)\/cancel$/);

    if (req.method === "POST" && cancelMatch) {
      const user = getAuthenticatedUser();
      requireRole(user, ["attendee", "staff"]);

      const reference = decodeURIComponent(cancelMatch[1]);

      const existingBooking = bookingService.findByReference(reference);

      if (!existingBooking) {
        throw new DomainError("NOT_FOUND", "Booking not found.");
      }

      if (user.role === "attendee" && existingBooking.attendee_id !== user.id) {
        throw new DomainError(
          "FORBIDDEN",
          "You can only cancel your own bookings.",
        );
      }

      const booking = await bookingService.cancel(reference);

      sendJson(res, 200, { booking });
      return true;
    }

    // Unknown API route
    sendJson(res, 404, {
      error: "NOT_FOUND",
      message: "API route not found.",
    });

    return true;
  } catch (error) {
    sendJson(res, getErrorStatus(error), {
      error: error.code || "INTERNAL_ERROR",
      message: error.message || "An unexpected error occurred.",
    });

    return true;
  }
}
