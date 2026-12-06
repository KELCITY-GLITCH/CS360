// Central place for settings, so values are never 
// hard-coded in other files

// Real values come from a .env file (not committed);
//defaults work for local use 

try{
    process.loadEnvFile(); // reads .env from the folder 
    // you run the server in
} catch {
    // No .env file found: fall back to the defaults below
}

module.exports = {
    PORT: Number(process.env.PORT) || 3000,
    DB_PATH: process.env.DB_PATH || "gym.db",

    // Status thresholds, measured indays since a muscle group was last trained
    RECOVERING_UNDER_DAYS: 2,
    NEEDS_ATTENTION_AT_DAYS: 6,
};

