import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createSqliteRepository } from "../repositories/sqliteRepository.js";
import { createEventService } from "../services/eventService.js";
import { createBookingService } from "../services/bookingService.js";
import { createAuthService } from "../services/authService.js";
import { createWaitlistService } from "../services/waitlistService.js";
import { createQrTokenService } from "../services/qrTokenService.js";
import { createCheckinService } from "../services/checkinService.js";

import { createIpRateLimiter } from "../http/rateLimiter.js";
import { setSecurityHeaders } from "../http/securityHeaders.js";

import { handleApiRequest } from "../routes/apiRoutes.js";
import { createMaintenanceJob } from "../jobs/maintenance.js";
import { config } from "../config.js";

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);

const publicDirectory = path.resolve(currentDirectory, "../../public");

const contentTypes = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

export function createAppServer() {
  const repository = createSqliteRepository();

  const authService = createAuthService(repository, config.authSecret);

  const qrTokenService = createQrTokenService(config.qrSecret);

  const eventService = createEventService(repository);

  const bookingService = createBookingService(
    repository,
    undefined,
    qrTokenService,
  );

  const checkinService = createCheckinService(repository, qrTokenService);

  const waitlistService = createWaitlistService(repository);

  const loginRateLimiter = createIpRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 5,
  });

  const checkinRateLimiter = createIpRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 30,
  });

  const maintenanceJob = createMaintenanceJob(repository);

  const maintenanceInterval = setInterval(() => {
    try {
      const result = maintenanceJob.run();

      if (
        result.expiredBookings.expiredBookings.length > 0 ||
        result.expiredOffers.length > 0
      ) {
        console.log("Maintenance completed:", result);
      }
    } catch (error) {
      console.error("Maintenance job failed:", error);
    }
  }, 60 * 1000);

  maintenanceInterval.unref();

  return createServer(async (req, res) => {
    setSecurityHeaders(res);

    const url = new URL(req.url, "http://localhost");

    // Health check
    if (req.method === "GET" && url.pathname === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
      });

      res.end(
        JSON.stringify({
          status: "ok",
          message: "Event Ticketing API is running",
        }),
      );

      return;
    }

    // API routes
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      res.setHeader("Content-Type", "application/json");

      const handled = await handleApiRequest(req, res, {
        eventService,
        bookingService,
        waitlistService,
        authService,
        checkinService,
        authSecret: config.authSecret,
        loginRateLimiter,
        checkinRateLimiter,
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

      return;
    }

    // Only GET and HEAD are allowed for static files
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, {
        "Content-Type": "text/plain",
      });
      res.end("Method Not Allowed");
      return;
    }

    try {
      let pathname = decodeURIComponent(url.pathname);

      if (pathname === "/") {
        pathname = "/index.html";
      }

      const filePath = path.resolve(publicDirectory, `.${pathname}`);

      if (!filePath.startsWith(publicDirectory + path.sep)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }

      const file = await readFile(filePath);

      const extension = path.extname(filePath);

      const contentType = contentTypes[extension] || "application/octet-stream";

      res.writeHead(200, {
        "Content-Type": `${contentType}; charset=utf-8`,
      });

      if (req.method === "HEAD") {
        res.end();
      } else {
        res.end(file);
      }
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "EISDIR") {
        res.writeHead(404, {
          "Content-Type": "text/plain",
        });
        res.end("File Not Found");
        return;
      }

      console.error("Static file error:", error);

      res.writeHead(500, {
        "Content-Type": "text/plain",
      });
      res.end("Internal Server Error");
    }
  });
}
