import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

const KEY_LENGTH = 64;

export async function hashPassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    throw new Error("Password must contain at least 8 characters.");
  }

  const salt = randomBytes(16).toString("hex");

  const derivedKey = await scryptAsync(password, salt, KEY_LENGTH);

  return {
    passwordHash: derivedKey.toString("hex"),
    passwordSalt: salt,
  };
}

export async function verifyPassword(password, passwordHash, passwordSalt) {
  if (
    typeof password !== "string" ||
    typeof passwordHash !== "string" ||
    typeof passwordSalt !== "string"
  ) {
    return false;
  }

  try {
    const derivedKey = await scryptAsync(password, passwordSalt, KEY_LENGTH);

    const storedHash = Buffer.from(passwordHash, "hex");

    if (storedHash.length !== KEY_LENGTH) {
      return false;
    }

    return timingSafeEqual(derivedKey, storedHash);
  } catch {
    return false;
  }
}
