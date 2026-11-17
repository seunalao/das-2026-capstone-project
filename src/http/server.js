import { createServer } from "node:http";

export function createAppServer() {
  return createServer((req, res) => {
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

    res.writeHead(404);

    res.end(
      JSON.stringify({
        error: "NOT_FOUND",
        message: "Route not found",
      }),
    );
  });
}
