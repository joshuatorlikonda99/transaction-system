/**
 * Global error handler middleware.
 */
function errorHandler(err, req, res, _next) {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err.message);

  // Known business errors
  const knownErrors = {
    WALLET_NOT_FOUND: { status: 404, message: "Wallet not found for this client" },
    INSUFFICIENT_BALANCE: { status: 400, message: "Insufficient wallet balance" },
    ORDER_NOT_FOUND: { status: 404, message: "Order not found" },
  };

  const known = knownErrors[err.message];
  if (known) {
    return res.status(known.status).json({
      success: false,
      error: known.message,
    });
  }

  // SQLite constraint errors
  if (err.message?.includes("CHECK constraint failed")) {
    return res.status(400).json({
      success: false,
      error: "Operation would violate data constraints (e.g., negative balance)",
    });
  }

  // Default server error
  res.status(500).json({
    success: false,
    error: "Internal server error",
  });
}

module.exports = { errorHandler };
