import test from "node:test";
import assert from "node:assert/strict";

import {
  validateEmail,
  validatePassword,
  validateQuantity,
} from "../src/domain/validation.js";

test("valid email is normalised", () => {
  assert.equal(validateEmail("USER@EXAMPLE.COM"), "user@example.com");
});

test("invalid email is rejected", () => {
  assert.throws(() => validateEmail("invalid-email"), {
    code: "INVALID_EMAIL",
  });
});

test("password must contain at least 8 characters", () => {
  assert.equal(validatePassword("password123"), true);

  assert.throws(() => validatePassword("short"), { code: "INVALID_PASSWORD" });
});

test("ticket quantity must be between 1 and 10", () => {
  assert.equal(validateQuantity(5), true);

  assert.throws(() => validateQuantity(0), { code: "INVALID_QUANTITY" });

  assert.throws(() => validateQuantity(11), { code: "INVALID_QUANTITY" });
});
