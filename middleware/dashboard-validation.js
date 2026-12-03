const mongoose = require("mongoose");
function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function objectId(value, label = "id") {
  if (typeof value !== "string" || !mongoose.isObjectIdOrHexString(value)) {
    throw httpError(400, `${label} must be a MongoDB ObjectId`);
  }
  return value;
}

function bodyFields(body, allowed) {
  if (
    !body ||
    Array.isArray(body) ||
    typeof body !== "object" ||
    !Object.keys(body).length
  ) {
    throw httpError(400, "A non-empty JSON object is required");
  }
  for (const [key, value] of Object.entries(body)) {
    if (!Object.hasOwn(allowed, key))
      throw httpError(400, `Field is not allowed: ${key}`);
    // Reject Mongo operators, nested objects, null, and implicit type coercion.
    const kind = allowed[key];
    const expected = kind === "id" || kind === "date" ? "string" : kind;
    if (typeof value !== expected) {
      throw httpError(400, `Invalid value for ${key}`);
    }
    if (kind === "id") objectId(value, key);
    if (kind === "number" && !Number.isFinite(value)) {
      throw httpError(400, `Invalid number for ${key}`);
    }
    if (kind === "date" && !Number.isFinite(Date.parse(value))) {
      throw httpError(400, `Invalid date for ${key}`);
    }
  }
  return body;
}

function note(value) {
  if (
    typeof value !== "string" ||
    value.trim().length < 5 ||
    value.trim().length > 2000
  ) {
    throw httpError(
      400,
      "A review note between 5 and 2000 characters is required",
    );
  }
  return value.trim();
}

function listOptions(query, { statuses = [], searchFields = [] } = {}) {
  const allowed = ["page", "limit", "status", "search"];
  for (const [key, value] of Object.entries(query)) {
    if (!allowed.includes(key) || typeof value !== "string")
      throw httpError(400, "Invalid query parameters");
  }
  const positiveInteger = (value, fallback, maximum) => {
    if (value === undefined) return fallback;
    if (!/^[1-9]\d*$/.test(value) || Number(value) > maximum) {
      throw httpError(
        400,
        `Pagination must be a positive integer up to ${maximum}`,
      );
    }
    return Number(value);
  };
  const page = positiveInteger(query.page, 1, 100000);
  const limit = positiveInteger(query.limit, 10, 100);
  const filter = {};
  if (query.status && query.status !== "all") {
    if (!statuses.includes(query.status))
      throw httpError(400, "Invalid status filter");
    filter.status = query.status;
  }
  if (query.search !== undefined) {
    if (query.search.length > 100)
      throw httpError(400, "Search must not exceed 100 characters");
    const search = query.search.trim();
    if (search && searchFields.length) {
      const literal = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = searchFields.map((field) => ({
        [field]: new RegExp(literal, "i"),
      }));
    }
  }
  return { page, limit, filter };
}

module.exports = { httpError, objectId, bodyFields, note, listOptions };
