import test from "node:test";
import assert from "node:assert/strict";

import {
  hashPassword,
  verifyPassword,
} from "../src/services/passwordService.js";

test("password is hashed successfully", async () => {
  const result = await hashPassword("SecurePass123");

  assert.ok(result.passwordHash);
  assert.ok(result.passwordSalt);

  assert.notEqual(result.passwordHash, "SecurePass123");
});

test("correct password is verified", async () => {
  const result = await hashPassword("SecurePass123");

  const valid = await verifyPassword(
    "SecurePass123",
    result.passwordHash,
    result.passwordSalt,
  );

  assert.equal(valid, true);
});

test("incorrect password is rejected", async () => {
  const result = await hashPassword("SecurePass123");

  const valid = await verifyPassword(
    "WrongPassword123",
    result.passwordHash,
    result.passwordSalt,
  );

  assert.equal(valid, false);
});

test("password shorter than 8 characters is rejected", async () => {
  await assert.rejects(hashPassword("short"), /at least 8 characters/);
});
