const express = require("express");
const router = express.Router();
const OrderModel = require("../models/order.model");
const WalletModel = require("../models/wallet.model");
const { callFulfillmentApi } = require("../services/fulfillment.service");
const { requireClientId, validateAmount } = require("../middleware/validation");

/**
 * POST /orders
 * Creates an order: validates balance, deducts wallet, calls fulfillment API,
 * stores fulfillment ID. Refunds wallet if fulfillment fails.
 */
router.post("/", requireClientId, validateAmount, async (req, res, next) => {
  const clientId = req.clientId;
  const { amount } = req.body;
  let order = null;

  try {
    // Step 1: Create the order record (pending)
    order = OrderModel.create(clientId, amount);

    // Step 2: Atomically debit wallet (throws if insufficient balance)
    WalletModel.orderDebit(clientId, amount, order.id);

    // Step 3: Call fulfillment API
    let fulfillmentId;
    try {
      fulfillmentId = await callFulfillmentApi(clientId, order.id);
    } catch (fulfillmentError) {
      // Fulfillment failed → refund wallet and mark order as failed
      WalletModel.refund(clientId, amount, order.id);
      OrderModel.markFailed(order.id);

      return res.status(502).json({
        success: false,
        error: `Order created but fulfillment failed: ${fulfillmentError.message}`,
        data: {
          order_id: order.id,
          status: "failed",
        },
      });
    }

    // Step 4: Store fulfillment ID and mark as fulfilled
    const fulfilledOrder = OrderModel.markFulfilled(order.id, fulfillmentId);

    res.status(201).json({
      success: true,
      message: "Order created and fulfilled successfully",
      data: {
        order_id: fulfilledOrder.id,
        client_id: fulfilledOrder.client_id,
        amount: fulfilledOrder.amount,
        status: fulfilledOrder.status,
        fulfillment_id: fulfilledOrder.fulfillment_id,
        created_at: fulfilledOrder.created_at,
      },
    });
  } catch (err) {
    // If order was created but wallet debit failed, mark order as failed
    if (order) {
      OrderModel.markFailed(order.id);
    }
    next(err);
  }
});

/**
 * GET /orders/:order_id
 * Returns order details scoped to the requesting client.
 */
router.get("/:order_id", requireClientId, (req, res, next) => {
  try {
    const { order_id } = req.params;
    const order = OrderModel.getByIdAndClient(order_id, req.clientId);

    if (!order) {
      const err = new Error("ORDER_NOT_FOUND");
      throw err;
    }

    res.status(200).json({
      success: true,
      data: {
        order_id: order.id,
        client_id: order.client_id,
        amount: order.amount,
        status: order.status,
        fulfillment_id: order.fulfillment_id,
        created_at: order.created_at,
        updated_at: order.updated_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
