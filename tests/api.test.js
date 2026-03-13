const request = require("supertest");
const app = require("../src/app");
const { closeDb, getDb } = require("../src/config/database");
const fs = require("fs");
const path = require("path");

// Use an in-memory or temp DB for tests
beforeAll(() => {
  process.env.DB_PATH = "./data/test.db";
});

afterAll(() => {
  closeDb();
  // Clean up test DB
  const testDbPath = path.resolve("./data/test.db");
  if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  const walPath = testDbPath + "-wal";
  if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
  const shmPath = testDbPath + "-shm";
  if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
});

beforeEach(() => {
  // Clear tables before each test
  const db = getDb();
  db.exec("DELETE FROM orders");
  db.exec("DELETE FROM ledger");
  db.exec("DELETE FROM wallets");
});

describe("Health Check", () => {
  test("GET /health returns ok", async () => {
    const res = await request(app).get("/health");
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe("ok");
  });
});

describe("Admin - Credit Wallet", () => {
  test("should credit a new client wallet", async () => {
    const res = await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: 100 });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.balance).toBe(100);
  });

  test("should accumulate credits", async () => {
    await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: 50 });

    const res = await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: 30 });

    expect(res.body.data.balance).toBe(80);
  });

  test("should reject missing client_id", async () => {
    const res = await request(app)
      .post("/admin/wallet/credit")
      .send({ amount: 100 });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test("should reject zero amount", async () => {
    const res = await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: 0 });

    expect(res.statusCode).toBe(400);
  });

  test("should reject negative amount", async () => {
    const res = await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: -50 });

    expect(res.statusCode).toBe(400);
  });
});

describe("Admin - Debit Wallet", () => {
  beforeEach(async () => {
    await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: 200 });
  });

  test("should debit from wallet", async () => {
    const res = await request(app)
      .post("/admin/wallet/debit")
      .send({ client_id: "client1", amount: 50 });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.balance).toBe(150);
  });

  test("should reject debit exceeding balance", async () => {
    const res = await request(app)
      .post("/admin/wallet/debit")
      .send({ client_id: "client1", amount: 300 });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toContain("Insufficient");
  });

  test("should reject debit on non-existent wallet", async () => {
    const res = await request(app)
      .post("/admin/wallet/debit")
      .send({ client_id: "ghost_client", amount: 10 });

    expect(res.statusCode).toBe(404);
  });
});

describe("Wallet Balance", () => {
  test("should return 0 for new client", async () => {
    const res = await request(app)
      .get("/wallet/balance")
      .set("client-id", "new_client");

    expect(res.statusCode).toBe(200);
    expect(res.body.data.balance).toBe(0);
  });

  test("should return correct balance after operations", async () => {
    await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: 500 });

    await request(app)
      .post("/admin/wallet/debit")
      .send({ client_id: "client1", amount: 150 });

    const res = await request(app)
      .get("/wallet/balance")
      .set("client-id", "client1");

    expect(res.body.data.balance).toBe(350);
  });

  test("should reject missing client-id header", async () => {
    const res = await request(app).get("/wallet/balance");
    expect(res.statusCode).toBe(400);
  });
});

describe("Orders", () => {
  beforeEach(async () => {
    await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: 1000 });
  });

  test("should create an order and call fulfillment", async () => {
    const res = await request(app)
      .post("/orders")
      .set("client-id", "client1")
      .send({ amount: 100 });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("fulfilled");
    expect(res.body.data.fulfillment_id).toBeDefined();
    expect(res.body.data.order_id).toBeDefined();
  });

  test("should deduct wallet balance after order", async () => {
    await request(app)
      .post("/orders")
      .set("client-id", "client1")
      .send({ amount: 100 });

    const balRes = await request(app)
      .get("/wallet/balance")
      .set("client-id", "client1");

    expect(balRes.body.data.balance).toBe(900);
  });

  test("should reject order with insufficient balance", async () => {
    const res = await request(app)
      .post("/orders")
      .set("client-id", "client1")
      .send({ amount: 5000 });

    expect(res.statusCode).toBe(400);
  });

  test("should get order details", async () => {
    const createRes = await request(app)
      .post("/orders")
      .set("client-id", "client1")
      .send({ amount: 200 });

    const orderId = createRes.body.data.order_id;

    const res = await request(app)
      .get(`/orders/${orderId}`)
      .set("client-id", "client1");

    expect(res.statusCode).toBe(200);
    expect(res.body.data.order_id).toBe(orderId);
    expect(res.body.data.amount).toBe(200);
    expect(res.body.data.fulfillment_id).toBeDefined();
  });

  test("should not allow client to see another client's order", async () => {
    const createRes = await request(app)
      .post("/orders")
      .set("client-id", "client1")
      .send({ amount: 50 });

    const orderId = createRes.body.data.order_id;

    const res = await request(app)
      .get(`/orders/${orderId}`)
      .set("client-id", "client2");

    expect(res.statusCode).toBe(404);
  });

  test("should return 404 for non-existent order", async () => {
    const res = await request(app)
      .get("/orders/non-existent-id")
      .set("client-id", "client1");

    expect(res.statusCode).toBe(404);
  });
});

describe("Edge Cases", () => {
  test("should handle decimal amounts correctly", async () => {
    await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: 99.99 });

    const res = await request(app)
      .get("/wallet/balance")
      .set("client-id", "client1");

    expect(res.body.data.balance).toBe(99.99);
  });

  test("should reject non-numeric amount", async () => {
    const res = await request(app)
      .post("/admin/wallet/credit")
      .send({ client_id: "client1", amount: "abc" });

    expect(res.statusCode).toBe(400);
  });

  test("should return 404 for unknown routes", async () => {
    const res = await request(app).get("/unknown");
    expect(res.statusCode).toBe(404);
  });
});
