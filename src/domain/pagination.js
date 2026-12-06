import { DomainError } from "./errors.js";

export function paginate(items, page = 1, limit = 10) {
  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    throw new DomainError(
      "INVALID_PAGINATION",
      "Page must be positive and limit must be between 1 and 100.",
    );
  }

  const start = (page - 1) * limit;

  return {
    data: items.slice(start, start + limit),
    pagination: {
      page,
      limit,
      totalItems: items.length,
      totalPages: Math.ceil(items.length / limit),
    },
  };
}



