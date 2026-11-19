import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { createAuthService } from "../src/services/authService.js";
import { createSqliteRepository } from "../src/repositories/sqliteRepository.js";

const repository = createSqliteRepository();

const authService = createAuthService(
  repository,
  "event-ticketing-test-secret-2026-keep-private",
);

const testEmail = `attendee-${randomUUID()}@example.com`;

test("user can sign up successfully", async () => {
  const result = await authService.signup({
    name: "Test Attendee",
    email: testEmail,
    password: "SecurePass123",
  });

  assert.equal(result.user.name, "Test Attendee");
  assert.equal(result.user.email, testEmail);
  assert.equal(result.user.role, "attendee");
  assert.ok(result.token);
});

test("duplicate email registration is rejected", async () => {
  await assert.rejects(
    () =>
      authService.signup({
        name: "Another Attendee",
        email: testEmail,
        password: "SecurePass123",
      }),
    { code: "EMAIL_EXISTS" },
  );
});

test("user can log in with correct credentials", async () => {
  const result = await authService.login({
    email: testEmail,
    password: "SecurePass123",
  });

  assert.equal(result.user.email, testEmail);
  assert.ok(result.token);
});

test("login rejects an incorrect password", async () => {
  await assert.rejects(
    () =>
      authService.login({
        email: testEmail,
        password: "WrongPassword123",
      }),
    { code: "INVALID_CREDENTIALS" },
  );
});
