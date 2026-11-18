import { createServer } from "node:http";
import { createSqliteRepository } from "../repositories/sqliteRepository.js";
import { createEventService } from "../services/eventService.js";
import { createBookingService } from "../services/bookingService.js";
import { handleApiRequest } from "../routes/apiRoutes.js";

export function createAppServer() {
  const repository = createSqliteRepository();

  const eventService = createEventService(repository);
  const bookingService = createBookingService(repository);

  return createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");

    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200);
      res.end(
        JSON.stringify({
          status: "ok",
          message: "Event Ticketing API is running",
        }),
      );
      return;
    }

    const handled = await handleApiRequest(req, res, {
      eventService,
      bookingService,
    });

    if (!handled) {
      res.writeHead(404);
      res.end(
        JSON.stringify({
          error: "NOT_FOUND",
          message: "Route not found",
        }),
      );
    }
  });
}
