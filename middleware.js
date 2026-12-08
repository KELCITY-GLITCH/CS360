const config = require("./config");

// Logs one line per request: time, method, path, status and duration.
// It never logs request bodies, because notes can contain personal text.
function requestLogger(req, res, next) {
  if (!config.LOG_REQUESTS) return next();
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(
      `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`
    );
  });
  next();
}

// Runs when no route matched the request
function notFound(req, res) {
  res.status(404).json({ error: "Not found" });
}

// Central error handler (Express recognises it by its four parameters)
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON" });
  }

  // The full error goes to the server log only. The user sees a generic message,
  // so stack traces and database details never leak out.
  console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({ error: "Internal server error" });
}

module.exports = { requestLogger, notFound, errorHandler };