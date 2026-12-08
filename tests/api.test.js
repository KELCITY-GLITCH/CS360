process.env.NODE_ENV = "test";
process.env.DB_PATH = ":memory:"; // throwaway in-memory database with the seed data

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../server");
const { db } = require("../db");

let server;
let baseUrl;

before(
  () =>
    new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://localhost:${server.address().port}`;
        resolve();
      });
    })
);

after(
  () =>
    new Promise((resolve) => {
      server.closeAllConnections();
      server.close(resolve);
    })
);

async function request(method, path, body) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const today = new Date().toLocaleDateString("en-CA");

describe("GET /api/gaps/:userId", () => {
  it("returns 200 with a status for each trained muscle group", async () => {
    const { status, body } = await request("GET", "/api/gaps/1");
    assert.equal(status, 200);
    assert.ok(Array.isArray(body) && body.length > 0);
    assert.ok(["recovering", "ok", "needs attention"].includes(body[0].status));
  });

  it("returns 400 for a user id that is not a number", async () => {
    const { status, body } = await request("GET", "/api/gaps/abc");
    assert.equal(status, 400);
    assert.match(body.error, /userId/);
  });
});

describe("POST /api/sessions", () => {
  it("returns 201 and the new workout, and the status updates", async () => {
    const created = await request("POST", "/api/sessions", {
      user_id: 1,
      date: today,
      notes: "API test",
      muscle_groups: ["Shoulders", "core"],
    });
    assert.equal(created.status, 201);
    assert.ok(created.body.id);
    assert.deepEqual(created.body.muscle_groups, ["shoulders", "core"]);

    // Shoulders were seeded as "needs attention"; logging today should flip them
    const gaps = await request("GET", "/api/gaps/1");
    const shoulders = gaps.body.find((g) => g.muscle_group === "shoulders");
    assert.equal(shoulders.status, "recovering");
  });

  it("returns 400 with details when the body is invalid", async () => {
    const { status, body } = await request("POST", "/api/sessions", { user_id: 1 });
    assert.equal(status, 400);
    assert.equal(body.error, "Validation failed");
    assert.ok(body.details.length >= 2);
  });

  it("returns 400 for an unknown muscle group", async () => {
    const { status, body } = await request("POST", "/api/sessions", {
      user_id: 1,
      date: today,
      muscle_groups: ["wings"],
    });
    assert.equal(status, 400);
    assert.match(body.details[0], /wings/);
  });

  it("returns 400 when the body is not valid JSON", async () => {
    const { status, body } = await request("POST", "/api/sessions", "{not json");
    assert.equal(status, 400);
    assert.match(body.error, /not valid JSON/);
  });

  it("returns 404 for a user that does not exist", async () => {
    const { status, body } = await request("POST", "/api/sessions", {
      user_id: 999,
      date: today,
      muscle_groups: ["chest"],
    });
    assert.equal(status, 404);
    assert.equal(body.error, "User not found");
  });
});

describe("unknown routes", () => {
  it("return a JSON 404", async () => {
    const { status, body } = await request("GET", "/api/nope");
    assert.equal(status, 404);
    assert.equal(body.error, "Not found");
  });
});

// Keep this last: it closes the database to force an unexpected failure
describe("unexpected errors", () => {
  it("return a generic 500 and never leak internal details", async () => {
    const realConsoleError = console.error;
    console.error = () => {}; // the server logs the real error; keep test output clean
    db.close();

    const { status, body } = await request("GET", "/api/gaps/1");
    console.error = realConsoleError;

    assert.equal(status, 500);
    assert.deepEqual(body, { error: "Internal server error" });
  });
});