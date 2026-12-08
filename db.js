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

// --- 2. Shared helpers and prepared statements ---

// Calendar date as YYYY-MM-DD in the local time zone (not UTC),
// so "today" matches what the user sees on their own clock
function toDateString(date) {
  return date.toLocaleDateString("en-CA");
}

const insertSessionStmt = db.prepare(
  "INSERT INTO workout_sessions (user_id, date, notes) VALUES (?, ?, ?)"
);
const insertMuscleGroupStmt = db.prepare(
  "INSERT INTO session_muscle_groups (session_id, muscle_group, exercises) VALUES (?, ?, ?)"
);

// --- 3. Seed data (only runs when the database has no users yet) ---
function seedIfEmpty() {
  const userCount = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
  if (userCount > 0) return;

  const userId = db
    .prepare("INSERT INTO users (name, email) VALUES (?, ?)")
    .run("Test User", "test@example.com").lastInsertRowid;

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
    const sessionId = insertSessionStmt.run(userId, toDateString(date), null).lastInsertRowid;
    s.muscles.forEach((m) => insertMuscleGroupStmt.run(sessionId, m, JSON.stringify([])));
  });
}

seedIfEmpty();

// --- 4. Core logic ---

// Whole days between a YYYY-MM-DD date and today (compared at local midnight,
// so the result does not change with the time of day)
const MS_PER_DAY = 24 * 60 * 60 * 1000;
function daysSince(dateStr, now = new Date()) {
  const last = new Date(dateStr + "T00:00:00");
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Math.round((today - last) / MS_PER_DAY);
}

// Turns "days since last trained" into a status label
function getStatus(days) {
  if (days < config.RECOVERING_UNDER_DAYS) return "recovering";
  if (days >= config.NEEDS_ATTENTION_AT_DAYS) return "needs attention";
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

  return rows.map((row) => {
    const days = daysSince(row.last_trained);
    return {
      muscle_group: row.muscle_group,
      last_trained: row.last_trained,
      days_since: days,
      status: getStatus(days),
    };
  });
}

// --- 5. Data access used by the API routes ---

function userExists(userId) {
  return db.prepare("SELECT 1 FROM users WHERE id = ?").get(userId) !== undefined;
}

// Most recent workouts first, each with its list of muscle groups
function getRecentSessions(userId) {
  const sessions = db
    .prepare(
      `SELECT id, date, notes
       FROM workout_sessions
       WHERE user_id = ?
       ORDER BY date DESC, id DESC
       LIMIT ?`
    )
    .all(userId, config.SESSIONS_LIMIT);

  const getMuscles = db.prepare(
    "SELECT muscle_group FROM session_muscle_groups WHERE session_id = ?"
  );

  return sessions.map((s) => ({
    ...s,
    muscle_groups: getMuscles.all(s.id).map((m) => m.muscle_group),
  }));
}

// Saves a workout and its muscle groups together.
// Transaction: either the whole workout saves, or nothing does.
const createSession = db.transaction(({ userId, date, notes, muscleGroups }) => {
  const sessionId = insertSessionStmt.run(userId, date, notes).lastInsertRowid;
  muscleGroups.forEach((m) => insertMuscleGroupStmt.run(sessionId, m, JSON.stringify([])));
  return sessionId;
});

module.exports = {
  db,
  daysSince,
  getStatus,
  getMuscleGroupGaps,
  userExists,
  getRecentSessions,
  createSession,
};