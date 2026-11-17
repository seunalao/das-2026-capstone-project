import test from "node:test";
import assert from "node:assert/strict";

import { transitionBooking } from "../src/domain/bookingStateMachine.js";

test("pending booking can be confirmed", () => {
  const booking = { status: "pending" };

  transitionBooking(booking, "confirmed");

  assert.equal(booking.status, "confirmed");
});

test("confirmed booking can be cancelled", () => {
  const booking = { status: "confirmed" };

  transitionBooking(booking, "cancelled");

  assert.equal(booking.status, "cancelled");
});

test("cancelled booking cannot be confirmed again", () => {
  const booking = { status: "cancelled" };

  assert.throws(() => transitionBooking(booking, "confirmed"), {
    code: "INVALID_TRANSITION",
  });
});

test("unknown booking status is rejected", () => {
  const booking = { status: "processing" };

  assert.throws(() => transitionBooking(booking, "confirmed"), {
    code: "INVALID_STATE",
  });
});
