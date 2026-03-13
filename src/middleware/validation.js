/**
 * Validates that client-id header is present and non-empty.
 */
function requireClientId(req, res, next) {
  const clientId = req.headers["client-id"];

  if (!clientId || typeof clientId !== "string" || !clientId.trim()) {
    return res.status(400).json({
      success: false,
      error: "Missing or invalid 'client-id' header",
    });
  }

  req.clientId = clientId.trim();
  next();
}

/**
 * Validates amount in request body: must be a positive number.
 */
function validateAmount(req, res, next) {
  const { amount } = req.body;

  if (amount === undefined || amount === null) {
    return res.status(400).json({
      success: false,
      error: "Amount is required",
    });
  }

  const parsed = Number(amount);

  if (isNaN(parsed) || parsed <= 0) {
    return res.status(400).json({
      success: false,
      error: "Amount must be a positive number",
    });
  }

  if (!isFinite(parsed)) {
    return res.status(400).json({
      success: false,
      error: "Amount must be a finite number",
    });
  }

  // Round to 2 decimal places to avoid floating point issues
  req.body.amount = Math.round(parsed * 100) / 100;
  next();
}

/**
 * Validates admin wallet requests: needs client_id in body + valid amount.
 */
function validateAdminWalletRequest(req, res, next) {
  const { client_id } = req.body;

  if (!client_id || typeof client_id !== "string" || !client_id.trim()) {
    return res.status(400).json({
      success: false,
      error: "client_id is required in request body",
    });
  }

  req.body.client_id = client_id.trim();
  next();
}

module.exports = {
  requireClientId,
  validateAmount,
  validateAdminWalletRequest,
};
