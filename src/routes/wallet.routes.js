const express = require("express");
const router = express.Router();
const WalletModel = require("../models/wallet.model");
const { requireClientId } = require("../middleware/validation");

/**
 * GET /wallet/balance
 * Returns the current wallet balance for the client.
 */
router.get("/balance", requireClientId, (req, res, next) => {
  try {
    const wallet = WalletModel.getWallet(req.clientId);

    if (!wallet) {
      return res.status(200).json({
        success: true,
        data: {
          client_id: req.clientId,
          balance: 0,
          message: "No wallet found; balance is 0",
        },
      });
    }

    res.status(200).json({
      success: true,
      data: {
        client_id: wallet.client_id,
        balance: wallet.balance,
        updated_at: wallet.updated_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
