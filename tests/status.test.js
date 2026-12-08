process.env.NODE_ENV = "test";
process.env.DB_PATH = ":memory:"; // throwaway in-memory database, never touches gym.db

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { getStatus, daysSince } = require("../db");

describe("getStatus", () => {
  it("is recovering for 0 and 1 days", () => {
    assert.equal(getStatus(0), "recovering");
    assert.equal(getStatus(1), "recovering");
  });

  it("is ok between the two thresholds", () => {
    assert.equal(getStatus(2), "ok");
    assert.equal(getStatus(5), "ok");
  });

  it("needs attention from 6 days onward", () => {
    assert.equal(getStatus(6), "needs attention");
    assert.equal(getStatus(30), "needs attention");
  });
});

describe("daysSince", () => {
  it("counts whole days regardless of the time of day", () => {
    assert.equal(daysSince("2026-12-01", new Date("2026-12-08T00:05:00")), 7);
    assert.equal(daysSince("2026-12-01", new Date("2026-12-08T23:55:00")), 7);
  });

  it("is 0 for today", () => {
    assert.equal(daysSince("2026-12-08", new Date("2026-12-08T18:00:00")), 0);
  });

  it("stays correct across a daylight saving change", () => {
    assert.equal(daysSince("2026-11-01", new Date("2026-11-03T12:00:00")), 2);
  });
});