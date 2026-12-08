process.env.NODE_ENV = "test";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { parseUserId, isRealDate, validateSession } = require("../validate");

describe("parseUserId", () => {
  it("accepts positive whole numbers, as numbers or strings", () => {
    assert.equal(parseUserId(1), 1);
    assert.equal(parseUserId("42"), 42);
  });

  it("rejects zero, negatives, decimals, text and booleans", () => {
    for (const bad of [0, -1, 1.5, "abc", "", "1.5", true, null, undefined]) {
      assert.equal(parseUserId(bad), null, `should reject ${String(bad)}`);
    }
  });
});

describe("isRealDate", () => {
  it("accepts a real date", () => {
    assert.equal(isRealDate("2026-12-07"), true);
  });

  it("rejects impossible dates and wrong formats", () => {
    assert.equal(isRealDate("2026-02-31"), false);
    assert.equal(isRealDate("12/07/2026"), false);
    assert.equal(isRealDate("2026-12-7"), false);
    assert.equal(isRealDate(20261207), false);
  });
});

describe("validateSession", () => {
  const good = { user_id: 1, date: "2026-12-07", muscle_groups: ["chest", "triceps"] };

  it("returns no errors for a valid workout", () => {
    const { errors, value } = validateSession(good);
    assert.deepEqual(errors, []);
    assert.deepEqual(value.muscleGroups, ["chest", "triceps"]);
  });

  it("lowercases and de-duplicates muscle groups", () => {
    const { errors, value } = validateSession({ ...good, muscle_groups: ["Chest", "chest", " CORE "] });
    assert.deepEqual(errors, []);
    assert.deepEqual(value.muscleGroups, ["chest", "core"]);
  });

  it("reports every problem at once", () => {
    const { errors } = validateSession({});
    assert.equal(errors.length, 3);
  });

  it("rejects unknown muscle groups", () => {
    const { errors } = validateSession({ ...good, muscle_groups: ["chest", "wings"] });
    assert.match(errors[0], /unknown muscle group.*wings/);
  });

  it("rejects notes that are too long", () => {
    const { errors } = validateSession({ ...good, notes: "x".repeat(500) });
    assert.match(errors[0], /characters or fewer/);
  });

  it("copes with a missing body", () => {
    assert.ok(validateSession(undefined).errors.length > 0);
  });
});