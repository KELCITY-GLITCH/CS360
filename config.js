// Central place for settings, so values are never hard-coded in other files.
// Real values come from a .env file (not committed); defaults work for local use.
try {
  process.loadEnvFile(); // reads .env from the folder you run the server in
} catch {
  // No .env file found: fall back to the defaults below
}

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  DB_PATH: process.env.DB_PATH || "gym.db",

  // Status thresholds, measured in days since a muscle group was last trained
  RECOVERING_UNDER_DAYS: 2,
  NEEDS_ATTENTION_AT_DAYS: 6,

  // Input rules used by the validation layer
  MUSCLE_GROUPS: ["chest", "back", "shoulders", "biceps", "triceps", "legs", "core"],
  MAX_NOTES_LENGTH: 200,

  // How many recent workouts the sessions endpoint returns
  SESSIONS_LIMIT: 20,

  // Request logging is switched off while running tests to keep the output clean
  LOG_REQUESTS: process.env.NODE_ENV !== "test",
};

