const Database = require("better-sqlite3");
const db = new Database("gym.db");

// Schema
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
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS session_muscle_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    muscle_group TEXT NOT NULL,
    exercises TEXT,
    FOREIGN KEY (session_id) REFERENCES workout_sessions(id)
  );
`);

// Seed data (only runs if the table is empty) 
const userCount = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;

if (userCount === 0) {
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

  console.log("Seed data inserted.");
} else {
  console.log("Users already exist — skipping seed.");
}

// Core query: days since each muscle group was last trained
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
      status: daysSince < 2 ? "recovering" : daysSince >= 6 ? "needs attention" : "ok",
    };
  });
}

//  test run
const gaps = getMuscleGroupGaps(1);
console.log("Muscle group gaps for user 1:");
console.table(gaps);

module.exports = { db, getMuscleGroupGaps };