import { DomainError } from "./errors.js";

export function validateEmail(email) {
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new DomainError(
      "INVALID_EMAIL",
      "A valid email address is required.",
    );
  }

  return email.trim().toLowerCase();
}

export function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    throw new DomainError(
      "INVALID_PASSWORD",
      "Password must contain at least 8 characters.",
    );
  }

  return true;
}

export function validateQuantity(quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw new DomainError(
      "INVALID_QUANTITY",
      "Quantity must be between 1 and 10.",
    );
  }

  return true;
}
