import { randomBytes, randomUUID } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newId() {
  return randomUUID();
}

export function newReference(length = 8) {
  const bytes = randomBytes(length);
  let reference = "";

  for (const byte of bytes) {
    reference += ALPHABET[byte % ALPHABET.length];
  }

  return reference;
}
