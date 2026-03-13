const express = require("express");
const adminRoutes = require("./routes/admin.routes");
const orderRoutes = require("./routes/order.routes");
const walletRoutes = require("./routes/wallet.routes");
const { errorHandler } = require("./middleware/errorHandler");

const app = express();

// ----- Middleware -----
app.use(express.json());

// ----- Health Check -----
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ----- Routes -----
app.use("/admin", adminRoutes);
app.use("/orders", orderRoutes);
app.use("/wallet", walletRoutes);

// ----- 404 Handler -----
app.use((_req, res) => {
  res.status(404).json({ success: false, error: "Route not found" });
});

// ----- Global Error Handler -----
app.use(errorHandler);

module.exports = app;
