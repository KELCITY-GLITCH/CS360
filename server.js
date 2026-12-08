const express = require("express");
const path = require("path");
const config = require("./config");
const { getMuscleGroupGaps, getRecentSessions, userExists, createSession } = require("./db");
const { parseUserId, validateSession } = require("./validate");
const { requestLogger, notFound, errorHandler } = require("./middleware");

const app = express();
app.use(requestLogger);
app.use(express.json());

// Serve the frontend page at http://localhost:3000
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// GET /api/gaps/1  ->  days since each muscle group was trained
app.get("/api/gaps/:userId", (req, res) => {
  const userId = parseUserId(req.params.userId);
  if (userId === null) {
    return res.status(400).json({ error: "userId must be a positive whole number" });
  }
  res.json(getMuscleGroupGaps(userId));
});

// GET /api/sessions/1  ->  recent workouts with their muscle groups
app.get("/api/sessions/:userId", (req, res) => {
  const userId = parseUserId(req.params.userId);
  if (userId === null) {
    return res.status(400).json({ error: "userId must be a positive whole number" });
  }
  res.json(getRecentSessions(userId));
});

// POST /api/sessions  ->  log a new workout
// Body example: { "user_id": 1, "date": "2026-10-27", "notes": "Push day", "muscle_groups": ["chest", "triceps"] }
app.post("/api/sessions", (req, res) => {
  const { errors, value } = validateSession(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: "Validation failed", details: errors });
  }
  if (!userExists(value.userId)) {
    return res.status(404).json({ error: "User not found" });
  }

  const id = createSession(value);
  res.status(201).json({
    id,
    user_id: value.userId,
    date: value.date,
    notes: value.notes,
    muscle_groups: value.muscleGroups,
  });
});

// These two must come last: unknown routes, then any error thrown above
app.use(notFound);
app.use(errorHandler);

// Only start listening when run directly (node server.js), so tests can import the app
if (require.main === module) {
  app.listen(config.PORT, () => {
    console.log(`Server running at http://localhost:${config.PORT}`);
  });
}

module.exports = app;





