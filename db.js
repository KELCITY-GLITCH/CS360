const Database = require("better-sqlite3");
const config = require("./config");

const db = new Database(config.DB_PATH);

// --- 1. Schema ---
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS workout_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    notes TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS session_muscle_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    muscle_group TEXT NOT NULL,
    exercises TEXT,
    FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE
  );

  -- Speed up the lookups the app does most: a user's sessions by date,
  -- and the muscle groups belonging to a session
  CREATE INDEX IF NOT EXISTS idx_sessions_user_date
    ON workout_sessions(user_id, date);
  CREATE INDEX IF NOT EXISTS idx_muscle_groups_session
    ON session_muscle_groups(session_id);
`);

// --- 2. Seed data (only runs when the database has no users yet) ---
function seedIfEmpty() {
  const userCount = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
  if (userCount > 0) return;

  const insertUser = db.prepare("INSERT INTO users (name, email) VALUES (?, ?)");
  const userId = insertUser.run("Test User", "test@example.com").lastInsertRowid;

  const insertSession = db.prepare(
    "INSERT INTO workout_sessions (user_id, date, notes) VALUES (?, ?, ?)"
  );
  const insertMuscleGroup = db.prepare(
    "INSERT INTO session_muscle_groups (session_id, muscle_group, exercises) VALUES (?, ?, ?)"
  );

  // Fake sessions over the last 10 days
  const seedSessions = [
    { daysAgo: 1, muscles: ["chest", "triceps"] },
    { daysAgo: 3, muscles: ["back", "biceps"] },
    { daysAgo: 5, muscles: ["legs"] },
    { daysAgo: 8, muscles: ["shoulders", "core"] },
  ];

  seedSessions.forEach((s) => {
    const date = new Date();
    date.setDate(date.getDate() - s.daysAgo);
    const dateStr = date.toISOString().split("T")[0];

    const sessionId = insertSession.run(userId, dateStr, null).lastInsertRowid;
    s.muscles.forEach((m) => {
      insertMuscleGroup.run(sessionId, m, JSON.stringify([]));
    });
  });
}

seedIfEmpty();

// --- 3. Core logic ---

// Turns "days since last trained" into a status label
function getStatus(daysSince) {
  if (daysSince < config.RECOVERING_UNDER_DAYS) return "recovering";
  if (daysSince >= config.NEEDS_ATTENTION_AT_DAYS) return "needs attention";
  return "ok";
}

// Days since each muscle group was last trained, plus its status
function getMuscleGroupGaps(userId) {
  const rows = db
    .prepare(
      `
    SELECT
      smg.muscle_group,
      MAX(ws.date) AS last_trained
    FROM session_muscle_groups smg
    JOIN workout_sessions ws ON ws.id = smg.session_id
    WHERE ws.user_id = ?
    GROUP BY smg.muscle_group
  `
    )
    .all(userId);

  const today = new Date();

  return rows.map((row) => {
    const lastDate = new Date(row.last_trained);
    const daysSince = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));
    return {
      muscle_group: row.muscle_group,
      last_trained: row.last_trained,
      days_since: daysSince,
      status: getStatus(daysSince),
    };
  });
}

module.exports = { db, getMuscleGroupGaps, getStatus };