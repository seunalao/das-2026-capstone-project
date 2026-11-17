import test from "node:test";
import assert from "node:assert/strict";

import { paginate } from "../src/domain/pagination.js";

const items = Array.from({ length: 25 }, (_, index) => `Event ${index + 1}`);

test("returns the first page of results", () => {
  const result = paginate(items, 1, 10);

  assert.equal(result.data.length, 10);
  assert.equal(result.data[0], "Event 1");
  assert.equal(result.pagination.totalPages, 3);
});

test("returns the second page of results", () => {
  const result = paginate(items, 2, 10);

  assert.equal(result.data[0], "Event 11");
  assert.equal(result.data.length, 10);
});

test("rejects invalid pagination parameters", () => {
  assert.throws(() => paginate(items, 0, 10), { code: "INVALID_PAGINATION" });

  assert.throws(() => paginate(items, 1, 150), { code: "INVALID_PAGINATION" });
});
