import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

import { now, setTime, resetClock } from "../src/lib/clock.js";

afterEach(() => {
  resetClock();
});

test("clock returns the current time by default", () => {
  const result = now();

  assert.ok(result instanceof Date);
  assert.ok(!Number.isNaN(result.getTime()));
});

test("clock returns the manually controlled time", () => {
  setTime("2026-12-01T12:00:00.000Z");

  assert.equal(now().toISOString(), "2026-12-01T12:00:00.000Z");
});

test("clock rejects an invalid date", () => {
  assert.throws(
    () => setTime("not-a-valid-date"),
    /Invalid date supplied to the clock/,
  );
});

test("clock resets to the real current time", () => {
  setTime("2026-12-01T12:00:00.000Z");
  resetClock();

  assert.notEqual(now().toISOString(), "2026-12-01T12:00:00.000Z");
});
