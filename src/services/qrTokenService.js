import { createHmac, timingSafeEqual } from "node:crypto";

export function createQrTokenService(secret) {
  if (!secret || secret.length < 32) {
    throw new Error("QR_SECRET must contain at least 32 characters.");
  }

  function sign(reference) {
    if (typeof reference !== "string" || !reference.trim()) {
      throw new Error("A valid booking reference is required.");
    }

    const payload = {
      bookingReference: reference,
      issuedAt: Date.now(),
    };

    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      "base64url",
    );

    const signature = createHmac("sha256", secret)
      .update(encodedPayload)
      .digest("base64url");

    return `${encodedPayload}.${signature}`;
  }

  function verify(token) {
    if (typeof token !== "string") {
      return null;
    }

    const parts = token.split(".");

    if (parts.length !== 2) {
      return null;
    }

    const [encodedPayload, suppliedSignature] = parts;

    if (!encodedPayload || !suppliedSignature) {
      return null;
    }

    const expectedSignature = createHmac("sha256", secret)
      .update(encodedPayload)
      .digest();

    let actualSignature;

    try {
      actualSignature = Buffer.from(suppliedSignature, "base64url");
    } catch {
      return null;
    }

    if (
      actualSignature.length !== expectedSignature.length ||
      !timingSafeEqual(actualSignature, expectedSignature)
    ) {
      return null;
    }

    try {
      const payload = JSON.parse(
        Buffer.from(encodedPayload, "base64url").toString("utf8"),
      );

      if (
        typeof payload.bookingReference !== "string" ||
        !payload.bookingReference ||
        !Number.isSafeInteger(payload.issuedAt) ||
        payload.issuedAt <= 0
      ) {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }

  return { sign, verify };
}
