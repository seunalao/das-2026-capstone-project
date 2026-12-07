export function createIpRateLimiter({
  windowMs = 60 * 1000,
  maxRequests = 10,
} = {}) {
  const requests = new Map();

  return {
    allow(req) {
      const ip = req.socket.remoteAddress || "unknown";
      const now = Date.now();

      const record = requests.get(ip);

      if (!record || now - record.startedAt >= windowMs) {
        requests.set(ip, {
          startedAt: now,
          count: 1,
        });

        return true;
      }

      if (record.count >= maxRequests) {
        return false;
      }

      record.count += 1;
      return true;
    },
  };
}
