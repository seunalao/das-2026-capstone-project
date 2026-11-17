import { DomainError } from "../domain/errors.js";

export async function readJsonBody(req) {
  const chunks = [];
  let totalSize = 0;

  for await (const chunk of req) {
    totalSize += chunk.length;

    if (totalSize > 1_000_000) {
      throw new DomainError("PAYLOAD_TOO_LARGE", "Request body is too large.");
    }

    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new DomainError(
      "INVALID_JSON",
      "Request body must contain valid JSON.",
    );
  }
}
