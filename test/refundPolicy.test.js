import test from "node:test";
import assert from "node:assert/strict";

import { calculateRefund } from "../src/domain/refundPolicy.js";

const now = "2026-12-01T12:00:00.000Z";
const amountCents = 10001;

function eventAfter(days, hours = 0) {
  const date = new Date(now);
  date.setTime(
    date.getTime() + days * 24 * 60 * 60 * 1000 + hours * 60 * 60 * 1000,
  );
  return date.toISOString();
}

test("refund is 100% exactly seven days before the event", () => {
  assert.equal(
    calculateRefund({
      amountCents,
      startsAt: eventAfter(7),
      now,
    }),
    10001,
  );
});

test("refund is 50% less than seven days before the event", () => {
  assert.equal(
    calculateRefund({
      amountCents,
      startsAt: eventAfter(6, 23),
      now,
    }),
    5000,
  );
});

test("refund is 50% exactly two days before the event", () => {
  assert.equal(
    calculateRefund({
      amountCents,
      startsAt: eventAfter(2),
      now,
    }),
    5000,
  );
});

test("refund is zero less than two days before the event", () => {
  assert.equal(
    calculateRefund({
      amountCents,
      startsAt: eventAfter(1, 23),
      now,
    }),
    0,
  );
});

test("refund is rejected after the event has started", () => {
  assert.throws(
    () =>
      calculateRefund({
        amountCents,
        startsAt: "2026-12-01T11:59:00.000Z",
        now,
      }),
    { code: "EVENT_STARTED" },
  );
});
