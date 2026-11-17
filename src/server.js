import { config } from "./config.js";
import { createAppServer } from "./http/server.js";

const server = createAppServer();

server.listen(config.port, () => {
  console.log(`Event Ticketing API running at http://localhost:${config.port}`);
});
