# Transaction System – Jr. Full Stack Developer Assignment

A Node.js/Express transaction system with wallet management, order creation, and external fulfillment integration using SQLite for persistence.

## Architecture

```
transaction-system/
├── src/
│   ├── config/
│   │   └── database.js          # SQLite setup, schema init, WAL mode
│   ├── middleware/
│   │   ├── validation.js        # Input validation (amount, client-id, etc.)
│   │   └── errorHandler.js      # Centralized error handling
│   ├── models/
│   │   ├── wallet.model.js      # Wallet CRUD + atomic credit/debit/refund
│   │   └── order.model.js       # Order CRUD + status management
│   ├── routes/
│   │   ├── admin.routes.js      # POST /admin/wallet/credit & debit
│   │   ├── order.routes.js      # POST /orders, GET /orders/:id
│   │   └── wallet.routes.js     # GET /wallet/balance
│   ├── services/
│   │   └── fulfillment.service.js  # External fulfillment API call
│   ├── app.js                   # Express app configuration
│   └── server.js                # Entry point with graceful shutdown
├── tests/
│   └── api.test.js              # Full test suite (Jest + Supertest)
├── .env                         # Environment variables
├── package.json
└── README.md
```

## Prerequisites

- **Node.js** >= 18.x
- **npm** >= 9.x

## Setup & Run

```bash
# 1. Install dependencies
npm install

# 2. Start the server (creates SQLite DB automatically)
npm start

# Or use nodemon for development (auto-restart on changes)
npm run dev
```

The server starts at **http://localhost:3000** by default.

## Run Tests

```bash
npm test
```

## API Reference

### 1. Admin – Credit Wallet

```
POST /admin/wallet/credit
Content-Type: application/json

{
  "client_id": "client123",
  "amount": 500
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Credited 500 to client client123",
  "data": {
    "client_id": "client123",
    "amount": 500,
    "balance": 500,
    "ledger_id": "uuid..."
  }
}
```

### 2. Admin – Debit Wallet

```
POST /admin/wallet/debit
Content-Type: application/json

{
  "client_id": "client123",
  "amount": 100
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Debited 100 from client client123",
  "data": {
    "client_id": "client123",
    "amount": 100,
    "balance": 400,
    "ledger_id": "uuid..."
  }
}
```

### 3. Client – Create Order

```
POST /orders
Headers: client-id: client123
Content-Type: application/json

{
  "amount": 200
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Order created and fulfilled successfully",
  "data": {
    "order_id": "uuid...",
    "client_id": "client123",
    "amount": 200,
    "status": "fulfilled",
    "fulfillment_id": "101",
    "created_at": "2025-01-01T00:00:00"
  }
}
```

### 4. Client – Get Order Details

```
GET /orders/:order_id
Headers: client-id: client123
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "order_id": "uuid...",
    "client_id": "client123",
    "amount": 200,
    "status": "fulfilled",
    "fulfillment_id": "101",
    "created_at": "...",
    "updated_at": "..."
  }
}
```

### 5. Wallet Balance

```
GET /wallet/balance
Headers: client-id: client123
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "client_id": "client123",
    "balance": 200,
    "updated_at": "..."
  }
}
```

## Design Decisions

1. **Atomic Transactions**: All wallet operations use SQLite transactions (`better-sqlite3`'s `.transaction()`) to ensure balance updates and ledger entries are atomic — no partial state.

2. **Ledger Pattern**: Every wallet change is recorded in a `ledger` table with type, amount, and resulting balance, providing a full audit trail.

3. **Fulfillment Failure Handling**: If the external fulfillment API fails after wallet deduction, the system automatically refunds the wallet and marks the order as `failed`.

4. **Client Scoping**: Order lookups are scoped by `client-id` header so clients can only view their own orders.

5. **Input Validation**: Amounts are validated as positive finite numbers and rounded to 2 decimal places. All required fields are checked before processing.

6. **SQLite with WAL**: Write-Ahead Logging is enabled for better concurrent read performance. The CHECK constraint on `balance >= 0` provides a database-level safety net.

## Sample cURL Commands

```bash
# Credit wallet
curl -X POST http://localhost:3000/admin/wallet/credit \
  -H "Content-Type: application/json" \
  -d '{"client_id": "client1", "amount": 500}'

# Debit wallet
curl -X POST http://localhost:3000/admin/wallet/debit \
  -H "Content-Type: application/json" \
  -d '{"client_id": "client1", "amount": 100}'

# Check balance
curl http://localhost:3000/wallet/balance \
  -H "client-id: client1"

# Create order
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "client-id: client1" \
  -d '{"amount": 200}'

# Get order details (replace ORDER_ID)
curl http://localhost:3000/orders/ORDER_ID \
  -H "client-id: client1"
```
