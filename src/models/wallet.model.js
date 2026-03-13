const { getDb } = require("../config/database");
const { v4: uuidv4 } = require("uuid");

class WalletModel {
  /**
   * Ensure a wallet exists for the given client. Creates one if not found.
   */
  static ensureWallet(clientId) {
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM wallets WHERE client_id = ?")
      .get(clientId);

    if (existing) return existing;

    db.prepare(
      "INSERT INTO wallets (client_id, balance) VALUES (?, 0.0)"
    ).run(clientId);

    return db
      .prepare("SELECT * FROM wallets WHERE client_id = ?")
      .get(clientId);
  }

  /**
   * Get wallet by client ID. Returns null if not found.
   */
  static getWallet(clientId) {
    const db = getDb();
    return db
      .prepare("SELECT * FROM wallets WHERE client_id = ?")
      .get(clientId);
  }

  /**
   * Credit amount to a client's wallet atomically.
   * Creates the wallet if it doesn't exist.
   */
  static credit(clientId, amount, description = "Admin credit") {
    const db = getDb();

    const txn = db.transaction(() => {
      // Ensure wallet exists
      WalletModel.ensureWallet(clientId);

      // Update balance
      db.prepare(
        `UPDATE wallets 
         SET balance = balance + ?, updated_at = datetime('now') 
         WHERE client_id = ?`
      ).run(amount, clientId);

      // Get updated balance
      const wallet = db
        .prepare("SELECT balance FROM wallets WHERE client_id = ?")
        .get(clientId);

      // Create ledger entry
      const ledgerId = uuidv4();
      db.prepare(
        `INSERT INTO ledger (id, client_id, type, amount, balance_after, description)
         VALUES (?, ?, 'credit', ?, ?, ?)`
      ).run(ledgerId, clientId, amount, wallet.balance, description);

      return {
        client_id: clientId,
        amount,
        balance: wallet.balance,
        ledger_id: ledgerId,
      };
    });

    return txn();
  }

  /**
   * Debit amount from a client's wallet atomically.
   * Throws if insufficient balance.
   */
  static debit(clientId, amount, description = "Admin debit") {
    const db = getDb();

    const txn = db.transaction(() => {
      const wallet = db
        .prepare("SELECT * FROM wallets WHERE client_id = ?")
        .get(clientId);

      if (!wallet) {
        throw new Error("WALLET_NOT_FOUND");
      }

      if (wallet.balance < amount) {
        throw new Error("INSUFFICIENT_BALANCE");
      }

      // Update balance
      db.prepare(
        `UPDATE wallets 
         SET balance = balance - ?, updated_at = datetime('now') 
         WHERE client_id = ?`
      ).run(amount, clientId);

      // Get updated balance
      const updated = db
        .prepare("SELECT balance FROM wallets WHERE client_id = ?")
        .get(clientId);

      // Create ledger entry
      const ledgerId = uuidv4();
      db.prepare(
        `INSERT INTO ledger (id, client_id, type, amount, balance_after, description)
         VALUES (?, ?, 'debit', ?, ?, ?)`
      ).run(ledgerId, clientId, amount, updated.balance, description);

      return {
        client_id: clientId,
        amount,
        balance: updated.balance,
        ledger_id: ledgerId,
      };
    });

    return txn();
  }

  /**
   * Debit for an order - similar to debit but with order_debit type and reference.
   */
  static orderDebit(clientId, amount, orderId) {
    const db = getDb();

    const txn = db.transaction(() => {
      const wallet = db
        .prepare("SELECT * FROM wallets WHERE client_id = ?")
        .get(clientId);

      if (!wallet) {
        throw new Error("WALLET_NOT_FOUND");
      }

      if (wallet.balance < amount) {
        throw new Error("INSUFFICIENT_BALANCE");
      }

      // Atomically debit
      db.prepare(
        `UPDATE wallets 
         SET balance = balance - ?, updated_at = datetime('now') 
         WHERE client_id = ?`
      ).run(amount, clientId);

      const updated = db
        .prepare("SELECT balance FROM wallets WHERE client_id = ?")
        .get(clientId);

      // Ledger entry with order reference
      const ledgerId = uuidv4();
      db.prepare(
        `INSERT INTO ledger (id, client_id, type, amount, balance_after, reference_id, description)
         VALUES (?, ?, 'order_debit', ?, ?, ?, ?)`
      ).run(
        ledgerId,
        clientId,
        amount,
        updated.balance,
        orderId,
        `Order debit for order ${orderId}`
      );

      return { balance: updated.balance, ledger_id: ledgerId };
    });

    return txn();
  }

  /**
   * Refund an order debit back to the wallet (used when fulfillment fails).
   */
  static refund(clientId, amount, orderId) {
    const db = getDb();

    const txn = db.transaction(() => {
      db.prepare(
        `UPDATE wallets 
         SET balance = balance + ?, updated_at = datetime('now') 
         WHERE client_id = ?`
      ).run(amount, clientId);

      const updated = db
        .prepare("SELECT balance FROM wallets WHERE client_id = ?")
        .get(clientId);

      const ledgerId = uuidv4();
      db.prepare(
        `INSERT INTO ledger (id, client_id, type, amount, balance_after, reference_id, description)
         VALUES (?, ?, 'credit', ?, ?, ?, ?)`
      ).run(
        ledgerId,
        clientId,
        amount,
        updated.balance,
        orderId,
        `Refund for failed order ${orderId}`
      );

      return { balance: updated.balance };
    });

    return txn();
  }
}

module.exports = WalletModel;
