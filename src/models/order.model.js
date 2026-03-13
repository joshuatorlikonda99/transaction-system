const { getDb } = require("../config/database");
const { v4: uuidv4 } = require("uuid");

class OrderModel {
  /**
   * Create a new order record with pending status.
   */
  static create(clientId, amount) {
    const db = getDb();
    const id = uuidv4();

    db.prepare(
      `INSERT INTO orders (id, client_id, amount, status)
       VALUES (?, ?, ?, 'pending')`
    ).run(id, clientId, amount);

    return OrderModel.getById(id);
  }

  /**
   * Get order by ID.
   */
  static getById(orderId) {
    const db = getDb();
    return db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  }

  /**
   * Get order by ID scoped to a specific client (authorization check).
   */
  static getByIdAndClient(orderId, clientId) {
    const db = getDb();
    return db
      .prepare("SELECT * FROM orders WHERE id = ? AND client_id = ?")
      .get(orderId, clientId);
  }

  /**
   * Mark order as fulfilled with the external fulfillment ID.
   */
  static markFulfilled(orderId, fulfillmentId) {
    const db = getDb();
    db.prepare(
      `UPDATE orders 
       SET status = 'fulfilled', fulfillment_id = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(fulfillmentId, orderId);

    return OrderModel.getById(orderId);
  }

  /**
   * Mark order as failed.
   */
  static markFailed(orderId) {
    const db = getDb();
    db.prepare(
      `UPDATE orders 
       SET status = 'failed', updated_at = datetime('now')
       WHERE id = ?`
    ).run(orderId);

    return OrderModel.getById(orderId);
  }
}

module.exports = OrderModel;
