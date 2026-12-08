const config = require("./config");

// Returns the id as a number, or null if it isn't a positive whole number
function parseUserId(value) {
  const looksNumeric =
    typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value));
  if (!looksNumeric) return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// True only for real calendar dates written as YYYY-MM-DD (rejects 2026-02-31)
function isRealDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

// Checks the body of POST /api/sessions on the server, because front-end
// checks can be bypassed. Returns every problem found plus the cleaned values.
function validateSession(body) {
  const errors = [];
  const input = body && typeof body === "object" ? body : {};

  const userId = parseUserId(input.user_id);
  if (userId === null) errors.push("user_id must be a positive whole number");

  if (!isRealDate(input.date)) errors.push("date must be a real date in YYYY-MM-DD format");

  let muscleGroups = [];
  if (!Array.isArray(input.muscle_groups) || input.muscle_groups.length === 0) {
    errors.push("muscle_groups must be a non-empty list");
  } else {
    // Lowercase and remove duplicates so ["Chest", "chest"] is saved once
    muscleGroups = [...new Set(input.muscle_groups.map((m) => String(m).trim().toLowerCase()))];
    const unknown = muscleGroups.filter((m) => !config.MUSCLE_GROUPS.includes(m));
    if (unknown.length > 0) errors.push("unknown muscle group(s): " + unknown.join(", "));
  }

  let notes = null;
  if (input.notes !== undefined && input.notes !== null && input.notes !== "") {
    if (typeof input.notes !== "string") {
      errors.push("notes must be text");
    } else if (input.notes.length > config.MAX_NOTES_LENGTH) {
      errors.push("notes must be " + config.MAX_NOTES_LENGTH + " characters or fewer");
    } else {
      notes = input.notes.trim();
    }
  }

  return { errors, value: { userId, date: input.date, notes, muscleGroups } };
}

module.exports = { parseUserId, isRealDate, validateSession };