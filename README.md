# Weekly Muscle Balance Tracker

A workout tracker that logs which muscle groups you trained each day, then shows which ones you have been neglecting. Most gym apps record sets and reps. This one focuses on **balance across the week**: it flags muscle groups that have gone untrained for too long, and it marks recently trained ones as "recovering" so you can rest them.

Built for CS 360.

## Who it is for

Anyone who lifts regularly and tends to overtrain favorite muscle groups while forgetting others. This README is written for classmates, instructors, and anyone setting the project up for the first time.

## Features

- **Log a workout:** pick a date and tap the muscle groups you trained, with an optional note
- **Status cards:** every muscle group shows how many days ago it was trained, and whether it is *recovering*, *ok*, or *needs attention*
- **Reminder banner:** lists muscle groups that need attention
- **Weekly balance chart:** sessions per muscle group over the last 7 days
- **Recent workouts:** the latest sessions with their muscle groups

### How status is decided

| Days since last trained | Status |
|---|---|
| Fewer than 2 | recovering |
| 2 to 5 | ok |
| 6 or more | needs attention |

The thresholds live in `config.js`, so they can be tuned in one place.

## Tech stack

| Layer | Technology |
|---|---|
| Front end | React 18 (loaded from a CDN, in `index.html`) |
| Back end | Node.js with Express |
| Database | SQLite through `better-sqlite3` |
| Tests | Node's built-in test runner (`node --test`) |
| Hosting | Runs locally (no deployment yet) |

## Architecture

```mermaid
flowchart LR
  A["Browser<br/>React page (index.html)"] -->|"fetch /api/..."| B["Express server<br/>server.js"]
  B --> C["validate.js<br/>checks the input"]
  B --> D["db.js<br/>queries and logic"]
  D --> E[("SQLite<br/>gym.db")]
  B --> F["middleware.js<br/>request log + error handler"]
```

**How a request travels:** when you click "Log workout", the React page sends `POST /api/sessions` to the Express server. `validate.js` checks the data, `db.js` saves the workout and its muscle groups in one transaction, and the server replies with JSON. The page then re-fetches the gaps and sessions and redraws the cards, banner, and chart.

## Getting started

**You need:** [Node.js](https://nodejs.org/) version 22 or newer, and an internet connection (the page loads React from a CDN).

```bash
# 1. Get the code
git clone https://github.com/KELCITY-GLITCH/CS360.git
cd CS360

# 2. Install dependencies
npm install

# 3. Start the server
npm start
```

Then open <http://localhost:3000>.

On the first run the app creates a `gym.db` file and fills it with sample workouts, so some muscle groups show as needing attention right away.

### Reset the sample data

Stop the server with `Ctrl+C`, delete the database, and start again:

```bash
rm gym.db
npm start
```

### Run the tests

```bash
npm test
```

The tests use a temporary in-memory database, so they never touch your real `gym.db`.

## Configuration

Settings come from environment variables, with defaults that work out of the box. To change them, copy `.env.example` to `.env` and edit it. The `.env` file is ignored by Git.

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `DB_PATH` | `gym.db` | Location of the SQLite database file |

## API

No login is required yet. The prototype uses a single sample user (id `1`).

| Method | Path | Purpose | Login required |
|---|---|---|---|
| GET | `/` | Serves the web page | No |
| GET | `/api/gaps/:userId` | Days since each muscle group was trained, with its status | No |
| GET | `/api/sessions/:userId` | The 20 most recent workouts with their muscle groups | No |
| POST | `/api/sessions` | Logs a new workout | No |

**Example: log a workout**

```bash
curl -X POST http://localhost:3000/api/sessions \
  -H "Content-Type: application/json" \
  -d '{"user_id": 1, "date": "2026-12-07", "notes": "Push day", "muscle_groups": ["chest", "triceps"]}'
```

Success (`201 Created`):

```json
{ "id": 5, "user_id": 1, "date": "2026-12-07", "notes": "Push day", "muscle_groups": ["chest", "triceps"] }
```

Error (`400 Bad Request`):

```json
{ "error": "Validation failed", "details": ["muscle_groups must be a non-empty list"] }
```

Every error uses the same shape: an `error` message, plus a `details` list when there are several problems.

| Status | When |
|---|---|
| 200 / 201 | Success / workout created |
| 400 | Invalid input, bad user id, or malformed JSON |
| 404 | Unknown user or unknown route |
| 500 | Unexpected server error (the user sees a generic message, the details go to the server log) |

## Project structure

```
.
├── index.html          React front end
├── server.js           Express routes
├── db.js               Schema, seed data, and database queries
├── validate.js         Server-side input checks
├── middleware.js       Request logging and error handling
├── config.js           Settings and constants
├── .env.example        Documented environment variables
├── tests/              Unit and API tests
└── package.json
```

## Known limitations and next steps

- No user accounts yet: the page always uses sample user 1
- Reminders appear on screen only (no browser or email notifications yet)
- Front-end polish still to do: loading state, form label accessibility, phone layout
- Runs locally only