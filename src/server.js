require("dotenv").config();
const app = require("./app");
const { closeDb } = require("./config/database");

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Transaction System API running on http://localhost:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
});

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(() => {
    closeDb();
    console.log("Server closed.");
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

module.exports = server;
