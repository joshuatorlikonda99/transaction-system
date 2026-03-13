const express = require("express");
const router = express.Router();
const WalletModel = require("../models/wallet.model");
const {
  validateAmount,
  validateAdminWalletRequest,
} = require("../middleware/validation");

/**
 * POST /admin/wallet/credit
 * Credits a specified amount to a client's wallet.
 */
router.post(
  "/wallet/credit",
  validateAdminWalletRequest,
  validateAmount,
  (req, res, next) => {
    try {
      const { client_id, amount } = req.body;
      const result = WalletModel.credit(client_id, amount);

      res.status(200).json({
        success: true,
        message: `Credited ${amount} to client ${client_id}`,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /admin/wallet/debit
 * Debits a specified amount from a client's wallet.
 */
router.post(
  "/wallet/debit",
  validateAdminWalletRequest,
  validateAmount,
  (req, res, next) => {
    try {
      const { client_id, amount } = req.body;
      const result = WalletModel.debit(client_id, amount);

      res.status(200).json({
        success: true,
        message: `Debited ${amount} from client ${client_id}`,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
