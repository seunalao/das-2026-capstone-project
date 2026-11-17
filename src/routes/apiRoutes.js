import { readJsonBody } from "../http/body.js";
import { DomainError } from "../domain/errors.js";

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
  if (error instanceof DomainError) return 400;

  return 500;
}

export async function handleApiRequest(
  req,
  res,
  { eventService, bookingService },
) {
  const url = new URL(req.url, "http://localhost");
  const path = url.pathname;

  if (!path.startsWith("/api/")) {
    return false;
  }

  try {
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
      const body = await readJsonBody(req);
      const event = eventService.create(body);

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
      const body = await readJsonBody(req);
      const tier = eventService.addTicketTier(
        decodeURIComponent(tierMatch[1]),
        body,
      );

      sendJson(res, 201, { tier });
      return true;
    }

    // POST /api/bookings
    if (req.method === "POST" && path === "/api/bookings") {
      const body = await readJsonBody(req);

      const booking = bookingService.book(
        body.tierId,
        body.attendeeId,
        body.quantity,
      );

      sendJson(res, 201, { booking });
      return true;
    }

    // GET /api/bookings/:reference
    const bookingMatch = path.match(/^\/api\/bookings\/([^/]+)$/);

    if (req.method === "GET" && bookingMatch) {
      const booking = bookingService.findByReference(
        decodeURIComponent(bookingMatch[1]),
      );

      if (!booking) {
        throw new DomainError("NOT_FOUND", "Booking not found.");
      }

      sendJson(res, 200, { booking });
      return true;
    }

    // POST /api/bookings/:reference/cancel
    const cancelMatch = path.match(/^\/api\/bookings\/([^/]+)\/cancel$/);

    if (req.method === "POST" && cancelMatch) {
      const booking = bookingService.cancel(decodeURIComponent(cancelMatch[1]));

      sendJson(res, 200, { booking });
      return true;
    }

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
