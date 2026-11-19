import test from "node:test";
import assert from "node:assert/strict";

import {
  createAuthToken,
  verifyAuthToken,
} from "../src/services/tokenService.js";

const SECRET = "my-development-secret-key-at-least-32-characters";

const user = {
  id: "user-123",
  role: "attendee",
};

test("creates and verifies a valid token", () => {
  const token = createAuthToken(user, SECRET);

  const payload = verifyAuthToken(token, SECRET);

  assert.equal(payload.sub, user.id);
  assert.equal(payload.role, user.role);
});

test("rejects a token with an invalid signature", () => {
  const token = createAuthToken(user, SECRET);

  const result = verifyAuthToken(
    token,
    "another-development-secret-key-at-least-32-characters",
  );

  assert.equal(result, null);
});

test("rejects an expired token", async () => {
  const token = createAuthToken(user, SECRET, 1);

  await new Promise((resolve) => setTimeout(resolve, 1100));

  const result = verifyAuthToken(token, SECRET);

  assert.equal(result, null);
});

test("rejects invalid user roles", () => {
  assert.throws(() => {
    createAuthToken({ id: "user-123", role: "superadmin" }, SECRET);
  });
});

test("rejects weak authentication secrets", () => {
  assert.throws(() => {
    createAuthToken(user, "weak-secret");
  });
});
