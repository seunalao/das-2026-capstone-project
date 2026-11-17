import test from "node:test";
import assert from "node:assert/strict";

import { searchEvents, sortEvents } from "../src/domain/eventSearch.js";

const events = [
  {
    title: "Lagos Tech Conference",
    city: "Lagos",
    venue: "Eko Hotel",
    date: "2027-06-20",
    priceCents: 500000,
  },
  {
    title: "Abuja Music Festival",
    city: "Abuja",
    venue: "Central Park",
    date: "2027-05-10",
    priceCents: 300000,
  },
  {
    title: "Lagos Business Summit",
    city: "Lagos",
    venue: "Landmark Centre",
    date: "2027-07-15",
    priceCents: 700000,
  },
];

test("searches events by title", () => {
  const result = searchEvents(events, {
    query: "Tech",
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].title, "Lagos Tech Conference");
});

test("filters events by city", () => {
  const result = searchEvents(events, {
    city: "Lagos",
  });

  assert.equal(result.length, 2);
});

test("filters events by date range", () => {
  const result = searchEvents(events, {
    fromDate: "2027-06-01",
    toDate: "2027-06-30",
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].title, "Lagos Tech Conference");
});

test("sorts events by date", () => {
  const result = sortEvents(events, "date");

  assert.equal(result[0].title, "Abuja Music Festival");
});

test("sorts events by price", () => {
  const result = sortEvents(events, "price");

  assert.equal(result[0].priceCents, 300000);
});

test("rejects unsupported sorting options", () => {
  assert.throws(() => sortEvents(events, "location"), { code: "INVALID_SORT" });
});
