const express = require("express");
const path = require("path");
const config = require("./config");
const { db, getMuscleGroupGaps } = require("./db");

const app = express();
app.use(express.json());

// Serve the frontend page at http://localhost:3000
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// GET /api/gaps/1  ->  days since each muscle group was trained
app.get("/api/gaps/:userId", (req, res) => {
  const gaps = getMuscleGroupGaps(Number(req.params.userId));
  res.json(gaps);
});

// GET /api/sessions/1  ->  recent workouts with their muscle groups
app.get("/api/sessions/:userId", (req, res) => {
  const sessions = db
    .prepare(
      `SELECT id, date, notes
       FROM workout_sessions
       WHERE user_id = ?
       ORDER BY date DESC
       LIMIT 20`
    )
    .all(Number(req.params.userId));

  const getMuscles = db.prepare(
    "SELECT muscle_group FROM session_muscle_groups WHERE session_id = ?"
  );

  const result = sessions.map((s) => ({
    ...s,
    muscle_groups: getMuscles.all(s.id).map((m) => m.muscle_group),
  }));

  res.json(result);
});

// POST /api/sessions  ->  log a new workout
// Body example: { "user_id": 1, "date": "2026-10-27", "notes": "Push day", "muscle_groups": ["chest", "triceps"] }
app.post("/api/sessions", (req, res) => {
  const { user_id, date, notes, muscle_groups } = req.body;

  if (!user_id || !date || !Array.isArray(muscle_groups) || muscle_groups.length === 0) {
    return res
      .status(400)
      .json({ error: "user_id, date, and a non-empty muscle_groups array are required" });
  }

  const insertSession = db.prepare(
    "INSERT INTO workout_sessions (user_id, date, notes) VALUES (?, ?, ?)"
  );
  const insertMuscle = db.prepare(
    "INSERT INTO session_muscle_groups (session_id, muscle_group, exercises) VALUES (?, ?, ?)"
  );

  // Transaction: either the whole workout saves, or nothing does
  const saveWorkout = db.transaction(() => {
    const sessionId = insertSession.run(user_id, date, notes || null).lastInsertRowid;
    muscle_groups.forEach((m) => insertMuscle.run(sessionId, m.toLowerCase(), JSON.stringify([])));
    return sessionId;
  });

  const sessionId = saveWorkout();
  res.status(201).json({ id: sessionId, user_id, date, notes, muscle_groups });
});

app.listen(config.PORT, () => {
  console.log(`Server running at http://localhost:${config.PORT}`);
});






