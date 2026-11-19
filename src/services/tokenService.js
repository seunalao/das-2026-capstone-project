import { createHmac, timingSafeEqual } from "node:crypto";

const ALLOWED_ROLES = ["attendee", "organizer", "staff"];

function sign(value, secret) {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

function validateSecret(secret) {
  if (typeof secret !== "string" || secret.length < 32) {
    throw new Error("Authentication secret must be at least 32 characters.");
  }
}

export function createAuthToken(user, secret, expiresInSeconds = 3600) {
  validateSecret(secret);

  if (!user?.id || !ALLOWED_ROLES.includes(user.role)) {
    throw new Error("A valid user ID and role are required.");
  }

  if (!Number.isSafeInteger(expiresInSeconds) || expiresInSeconds < 1) {
    throw new Error("Token expiry must be a positive number.");
  }

  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: "HS256",
    typ: "JWT",
  };

  const payload = {
    sub: user.id,
    role: user.role,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString(
    "base64url",
  );

  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    "base64url",
  );

  const unsignedToken = `${encodedHeader}.${encodedPayload}`;

  const signature = sign(unsignedToken, secret);

  return `${unsignedToken}.${signature}`;
}

export function verifyAuthToken(token, secret) {
  validateSecret(secret);

  try {
    if (typeof token !== "string") return null;

    const parts = token.split(".");

    if (parts.length !== 3) return null;

    const [encodedHeader, encodedPayload, suppliedSignature] = parts;

    if (!encodedHeader || !encodedPayload || !suppliedSignature) {
      return null;
    }

    const unsignedToken = `${encodedHeader}.${encodedPayload}`;

    const expectedSignature = sign(unsignedToken, secret);

    const expectedBuffer = Buffer.from(expectedSignature, "base64url");
    const suppliedBuffer = Buffer.from(suppliedSignature, "base64url");

    if (
      expectedBuffer.length !== suppliedBuffer.length ||
      !timingSafeEqual(expectedBuffer, suppliedBuffer)
    ) {
      return null;
    }

    const header = JSON.parse(
      Buffer.from(encodedHeader, "base64url").toString("utf8"),
    );

    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    );

    if (header.alg !== "HS256" || header.typ !== "JWT") {
      return null;
    }

    if (
      typeof payload.sub !== "string" ||
      !ALLOWED_ROLES.includes(payload.role) ||
      !Number.isInteger(payload.iat) ||
      !Number.isInteger(payload.exp)
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);

    if (payload.exp <= now || payload.iat > now + 60) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
