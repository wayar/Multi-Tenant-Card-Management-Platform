# 📚 Card Management Platform - API Documentation

## Overview

**Base URL**: `http://localhost:3000/api/v1`
**Production URL**: `https://api.yourcompany.com/api/v1`
**Interactive Docs**: `http://localhost:3000/api/docs` (Swagger UI)

**Version**: 1.0.0
**Protocol**: REST
**Format**: JSON
**Authentication**: JWT Bearer Token

---

## 🔐 Authentication

### Register User

Create a new user account.

**Endpoint**: `POST /auth/register`
**Auth Required**: No

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123",
  "fullName": "John Doe",
  "phoneNumber": "+1234567890",
  "role": "MEMBER",
  "companyId": "uuid-of-company"
}
```

**Roles**:
- `PLATFORM_ADMIN` - Full system access (no companyId required)
- `COMPANY_ADMIN` - Full company management (companyId required)
- `AGENT` - Card management (companyId required)
- `MEMBER` - View own cards (companyId required)

**Response**: `201 Created`
```json
{
  "success": true,
  "message": "User registered successfully",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "fullName": "John Doe",
    "role": "MEMBER",
    "companyId": "uuid-of-company"
  }
}
```

**Errors**:
- `400` - User already exists or invalid data
- `422` - Validation error

---

### Login

Authenticate and receive access token.

**Endpoint**: `POST /auth/login`
**Auth Required**: No

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response**: `200 OK`
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "fullName": "John Doe",
    "role": "MEMBER",
    "companyId": "uuid-of-company"
  }
}
```

**Token Expiry**:
- Access Token: 1 hour (3600 seconds)
- Refresh Token: 7 days (604800 seconds)

**Errors**:
- `401` - Invalid credentials
- `403` - User account inactive

---

### Refresh Token

Get a new access token using refresh token.

**Endpoint**: `POST /auth/refresh`
**Auth Required**: No

**Request Body**:
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response**: `200 OK`
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Errors**:
- `401` - Invalid or expired refresh token

---

### Logout

Invalidate refresh token.

**Endpoint**: `POST /auth/logout`
**Auth Required**: Yes

**Headers**:
```
Authorization: Bearer <access-token>
```

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

## 🏢 Companies

### Create Company

Create a new company (Platform Admin only).

**Endpoint**: `POST /companies`
**Auth Required**: Yes (PLATFORM_ADMIN)

**Request Body**:
```json
{
  "name": "Acme Corporation",
  "contactEmail": "admin@acme.com",
  "contactPhone": "+1234567890",
  "address": "123 Main St, City, Country",
  "initialBalance": 10000.00
}
```

**Response**: `201 Created`
```json
{
  "id": "company-uuid",
  "name": "Acme Corporation",
  "balance": 10000.00,
  "contactEmail": "admin@acme.com",
  "contactPhone": "+1234567890",
  "address": "123 Main St, City, Country",
  "isActive": true,
  "createdAt": "2025-02-01T10:00:00Z",
  "updatedAt": "2025-02-01T10:00:00Z"
}
```

---

### List Companies

Get all companies (Platform Admin only).

**Endpoint**: `GET /companies`
**Auth Required**: Yes (PLATFORM_ADMIN)

**Query Parameters**:
- `isActive` (optional): `true` | `false` - Filter by active status

**Example**: `GET /companies?isActive=true`

**Response**: `200 OK`
```json
[
  {
    "id": "company-uuid",
    "name": "Acme Corporation",
    "balance": 10000.00,
    "contactEmail": "admin@acme.com",
    "isActive": true,
    "createdAt": "2025-02-01T10:00:00Z",
    "_count": {
      "users": 15,
      "cards": 45
    }
  }
]
```

---

### Get Company

Get company details.

**Endpoint**: `GET /companies/:id`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Response**: `200 OK`
```json
{
  "id": "company-uuid",
  "name": "Acme Corporation",
  "balance": 10000.00,
  "contactEmail": "admin@acme.com",
  "contactPhone": "+1234567890",
  "address": "123 Main St, City, Country",
  "isActive": true,
  "createdAt": "2025-02-01T10:00:00Z",
  "users": [
    {
      "id": "user-uuid",
      "fullName": "John Doe",
      "email": "john@acme.com",
      "role": "COMPANY_ADMIN",
      "isActive": true
    }
  ],
  "cards": [
    {
      "id": "card-uuid",
      "cardNumber": "4000123456789012",
      "cardHolderName": "John Doe",
      "status": "ACTIVE"
    }
  ],
  "_count": {
    "users": 15,
    "cards": 45,
    "balanceHistory": 230
  }
}
```

**Errors**:
- `404` - Company not found
- `403` - Access denied

---

### Update Company

Update company details.

**Endpoint**: `PATCH /companies/:id`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Request Body**:
```json
{
  "name": "Acme Corporation Updated",
  "contactEmail": "newemail@acme.com",
  "contactPhone": "+9876543210",
  "address": "456 New St, City, Country",
  "isActive": true
}
```

**Response**: `200 OK`
```json
{
  "id": "company-uuid",
  "name": "Acme Corporation Updated",
  "balance": 10000.00,
  "contactEmail": "newemail@acme.com",
  "updatedAt": "2025-02-01T11:00:00Z"
}
```

---

### Top Up Balance

Add funds to company balance.

**Endpoint**: `POST /companies/:id/top-up`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Request Body**:
```json
{
  "amount": 5000.00,
  "reference": "BANK-TXN-12345",
  "description": "Monthly top-up"
}
```

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "Balance topped up successfully",
  "previousBalance": 10000.00,
  "newBalance": 15000.00,
  "topUpAmount": 5000.00
}
```

**Errors**:
- `400` - Invalid amount (must be > 0)

---

### Get Balance History

Get company balance change history.

**Endpoint**: `GET /companies/:id/balance-history`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Query Parameters**:
- `limit` (optional): Number of records (default: 50, max: 100)

**Example**: `GET /companies/uuid/balance-history?limit=20`

**Response**: `200 OK`
```json
[
  {
    "id": "history-uuid",
    "companyId": "company-uuid",
    "changeType": "TOP_UP",
    "amount": 5000.00,
    "balanceBefore": 10000.00,
    "balanceAfter": 15000.00,
    "reference": "BANK-TXN-12345",
    "description": "Monthly top-up",
    "createdAt": "2025-02-01T10:30:00Z"
  },
  {
    "id": "history-uuid-2",
    "companyId": "company-uuid",
    "changeType": "DEDUCTION",
    "amount": 50.00,
    "balanceBefore": 15000.00,
    "balanceAfter": 14950.00,
    "reference": "transaction-uuid",
    "description": "Transaction: Gas station purchase",
    "createdAt": "2025-02-01T10:35:00Z"
  }
]
```

**Change Types**:
- `TOP_UP` - Balance added
- `DEDUCTION` - Transaction approved
- `REFUND` - Transaction refunded
- `ADJUSTMENT` - Manual adjustment

---

### Deactivate Company

Deactivate a company (Platform Admin only).

**Endpoint**: `DELETE /companies/:id`
**Auth Required**: Yes (PLATFORM_ADMIN)

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "Company deactivated successfully"
}
```

---

## 💳 Cards

### Issue Card

Issue a new card to a user.

**Endpoint**: `POST /cards`
**Auth Required**: Yes (COMPANY_ADMIN, AGENT)

**Request Body**:
```json
{
  "userId": "user-uuid",
  "cardHolderName": "John Doe",
  "dailyLimit": 500.00,
  "monthlyLimit": 5000.00
}
```

**Response**: `201 Created`
```json
{
  "id": "card-uuid",
  "companyId": "company-uuid",
  "userId": "user-uuid",
  "cardNumber": "4000123456789012",
  "cardHolderName": "John Doe",
  "expiryDate": "2028-02-01",
  "dailyLimit": 500.00,
  "monthlyLimit": 5000.00,
  "dailySpent": 0.00,
  "monthlySpent": 0.00,
  "status": "ACTIVE",
  "issuedAt": "2025-02-01T10:00:00Z",
  "user": {
    "fullName": "John Doe",
    "email": "john@acme.com"
  }
}
```

**Notes**:
- Card number is auto-generated
- Default expiry: 3 years from issue date
- `cardHolderName` is optional (defaults to user's full name)

---

### List Cards

Get all cards for your company.

**Endpoint**: `GET /cards`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN, AGENT)

**Response**: `200 OK`
```json
[
  {
    "id": "card-uuid",
    "cardNumber": "4000123456789012",
    "cardHolderName": "John Doe",
    "expiryDate": "2028-02-01",
    "dailyLimit": 500.00,
    "monthlyLimit": 5000.00,
    "dailySpent": 150.00,
    "monthlySpent": 1250.00,
    "status": "ACTIVE",
    "user": {
      "fullName": "John Doe",
      "email": "john@acme.com"
    },
    "company": {
      "name": "Acme Corporation"
    }
  }
]
```

**Card Statuses**:
- `ACTIVE` - Card can be used
- `INACTIVE` - Card deactivated
- `SUSPENDED` - Temporarily suspended
- `EXPIRED` - Past expiry date

---

### Get My Cards

Get cards for current user (members).

**Endpoint**: `GET /cards/my-cards`
**Auth Required**: Yes (MEMBER)

**Response**: `200 OK`
```json
[
  {
    "id": "card-uuid",
    "cardNumber": "4000123456789012",
    "cardHolderName": "John Doe",
    "expiryDate": "2028-02-01",
    "dailyLimit": 500.00,
    "monthlyLimit": 5000.00,
    "dailySpent": 150.00,
    "monthlySpent": 1250.00,
    "status": "ACTIVE"
  }
]
```

---

### Get Card

Get card details.

**Endpoint**: `GET /cards/:id`
**Auth Required**: Yes (All roles)

**Response**: `200 OK`
```json
{
  "id": "card-uuid",
  "cardNumber": "4000123456789012",
  "cardHolderName": "John Doe",
  "expiryDate": "2028-02-01",
  "dailyLimit": 500.00,
  "monthlyLimit": 5000.00,
  "dailySpent": 150.00,
  "monthlySpent": 1250.00,
  "lastResetDaily": "2025-02-01T00:00:00Z",
  "lastResetMonthly": "2025-02-01T00:00:00Z",
  "status": "ACTIVE",
  "user": {
    "fullName": "John Doe",
    "email": "john@acme.com",
    "phoneNumber": "+1234567890"
  },
  "company": {
    "name": "Acme Corporation",
    "balance": 15000.00
  },
  "transactions": [
    {
      "id": "txn-uuid",
      "amount": 50.00,
      "status": "APPROVED",
      "processedAt": "2025-02-01T10:35:00Z"
    }
  ]
}
```

---

### Update Card

Update card limits and status.

**Endpoint**: `PATCH /cards/:id`
**Auth Required**: Yes (COMPANY_ADMIN, AGENT)

**Request Body**:
```json
{
  "dailyLimit": 750.00,
  "monthlyLimit": 7500.00,
  "status": "ACTIVE"
}
```

**Response**: `200 OK`
```json
{
  "id": "card-uuid",
  "dailyLimit": 750.00,
  "monthlyLimit": 7500.00,
  "status": "ACTIVE",
  "updatedAt": "2025-02-01T11:00:00Z"
}
```

---

### Suspend Card

Temporarily suspend a card.

**Endpoint**: `POST /cards/:id/suspend`
**Auth Required**: Yes (COMPANY_ADMIN, AGENT)

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "Card suspended successfully"
}
```

**Notes**:
- Suspended cards cannot process transactions
- User receives email/SMS notification
- Can be reactivated later

---

### Activate Card

Activate a suspended card.

**Endpoint**: `POST /cards/:id/activate`
**Auth Required**: Yes (COMPANY_ADMIN, AGENT)

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "Card activated successfully"
}
```

---

### Deactivate Card

Permanently deactivate a card.

**Endpoint**: `DELETE /cards/:id`
**Auth Required**: Yes (COMPANY_ADMIN)

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "Card deactivated successfully"
}
```

**Notes**:
- Deactivated cards cannot be reactivated
- Different from suspension (which is temporary)

---

## 💸 Transactions

### List Transactions

Get all transactions for your company.

**Endpoint**: `GET /transactions`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN, AGENT)

**Response**: `200 OK`
```json
[
  {
    "id": "txn-uuid",
    "cardId": "card-uuid",
    "merchantId": "merchant-uuid",
    "transactionType": "PURCHASE",
    "amount": 50.00,
    "currency": "USD",
    "status": "APPROVED",
    "merchantReference": "MER-12345",
    "description": "Gas station purchase",
    "processedAt": "2025-02-01T10:35:00Z",
    "card": {
      "cardNumber": "4000123456789012",
      "user": {
        "fullName": "John Doe",
        "email": "john@acme.com"
      }
    },
    "merchant": {
      "name": "Shell Gas Station"
    }
  }
]
```

**Transaction Types**:
- `PURCHASE` - Normal purchase
- `REFUND` - Refund transaction
- `ADJUSTMENT` - Manual adjustment

**Transaction Statuses**:
- `APPROVED` - Transaction successful
- `REJECTED` - Insufficient balance or limit exceeded
- `PENDING` - Processing
- `FAILED` - Technical error

---

### Get Transaction Statistics

Get transaction statistics for your company.

**Endpoint**: `GET /transactions/statistics`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Response**: `200 OK`
```json
{
  "total": 1250,
  "approved": 1180,
  "rejected": 70,
  "approvalRate": "94.40",
  "totalAmount": 125780.50
}
```

---

### Get Card Transactions

Get all transactions for a specific card.

**Endpoint**: `GET /transactions/card/:cardId`
**Auth Required**: Yes (All roles - filtered by access)

**Response**: `200 OK`
```json
[
  {
    "id": "txn-uuid",
    "transactionType": "PURCHASE",
    "amount": 50.00,
    "status": "APPROVED",
    "description": "Gas station purchase",
    "processedAt": "2025-02-01T10:35:00Z",
    "merchant": {
      "name": "Shell Gas Station"
    }
  }
]
```

---

### Get Transaction

Get transaction details.

**Endpoint**: `GET /transactions/:id`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN, AGENT)

**Response**: `200 OK`
```json
{
  "id": "txn-uuid",
  "transactionType": "PURCHASE",
  "amount": 50.00,
  "currency": "USD",
  "status": "APPROVED",
  "merchantReference": "MER-12345",
  "description": "Gas station purchase",
  "metadata": {
    "location": "Station #123",
    "pump": "5"
  },
  "processedAt": "2025-02-01T10:35:00Z",
  "card": {
    "cardNumber": "4000123456789012",
    "user": {
      "fullName": "John Doe",
      "email": "john@acme.com"
    },
    "company": {
      "name": "Acme Corporation"
    }
  },
  "merchant": {
    "name": "Shell Gas Station",
    "webhookUrl": "https://shell.com/webhook"
  }
}
```

---

## 🔗 Webhooks (For Merchants)

### Process Transaction

Receive transaction from merchant and process immediately.

**Endpoint**: `POST /webhooks/transaction`
**Auth Required**: Merchant security token (header)

**Headers**:
```
Content-Type: application/json
X-Merchant-Token: <merchant-security-token>
```

**Request Body**:
```json
{
  "cardNumber": "4000123456789012",
  "amount": 50.00,
  "currency": "USD",
  "transactionType": "PURCHASE",
  "merchantReference": "MER-12345",
  "description": "Gas station purchase",
  "metadata": {
    "location": "Station #123",
    "pump": "5"
  }
}
```

**Response**: `200 OK` (APPROVED)
```json
{
  "success": true,
  "transactionId": "txn-uuid",
  "status": "APPROVED",
  "message": "Transaction approved",
  "balance": 14950.00
}
```

**Response**: `200 OK` (REJECTED)
```json
{
  "success": false,
  "transactionId": "",
  "status": "REJECTED",
  "message": "Insufficient company balance"
}
```

**Processing Time**: ~180ms average

**Rejection Reasons**:
- Insufficient company balance
- Daily limit exceeded
- Monthly limit exceeded
- Card not active (suspended/expired/inactive)
- Card not found
- Invalid merchant token

**Errors**:
- `401` - Invalid merchant token
- `400` - Invalid request data
- `500` - Server error (transaction recorded as FAILED)

---

## 👥 Users

### List Users

Get all users in your company.

**Endpoint**: `GET /users`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Response**: `200 OK`
```json
[
  {
    "id": "user-uuid",
    "email": "john@acme.com",
    "fullName": "John Doe",
    "phoneNumber": "+1234567890",
    "role": "MEMBER",
    "isActive": true,
    "lastLoginAt": "2025-02-01T09:00:00Z",
    "createdAt": "2025-01-15T10:00:00Z",
    "company": {
      "id": "company-uuid",
      "name": "Acme Corporation"
    }
  }
]
```

---

### Get Current User

Get current user profile.

**Endpoint**: `GET /users/me`
**Auth Required**: Yes (All roles)

**Response**: `200 OK`
```json
{
  "id": "user-uuid",
  "email": "john@acme.com",
  "fullName": "John Doe",
  "phoneNumber": "+1234567890",
  "role": "MEMBER",
  "isActive": true,
  "lastLoginAt": "2025-02-01T09:00:00Z",
  "createdAt": "2025-01-15T10:00:00Z",
  "company": {
    "id": "company-uuid",
    "name": "Acme Corporation"
  },
  "cards": [
    {
      "id": "card-uuid",
      "cardNumber": "4000123456789012",
      "status": "ACTIVE"
    }
  ]
}
```

---

### Get User

Get user details.

**Endpoint**: `GET /users/:id`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Response**: `200 OK`
```json
{
  "id": "user-uuid",
  "email": "john@acme.com",
  "fullName": "John Doe",
  "phoneNumber": "+1234567890",
  "role": "MEMBER",
  "isActive": true,
  "lastLoginAt": "2025-02-01T09:00:00Z",
  "createdAt": "2025-01-15T10:00:00Z",
  "company": {
    "id": "company-uuid",
    "name": "Acme Corporation"
  },
  "cards": [
    {
      "id": "card-uuid",
      "cardNumber": "4000123456789012",
      "status": "ACTIVE"
    }
  ]
}
```

---

### Update User

Update user details.

**Endpoint**: `PATCH /users/:id`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Request Body**:
```json
{
  "fullName": "John Smith",
  "phoneNumber": "+9876543210",
  "isActive": true
}
```

**Response**: `200 OK`
```json
{
  "id": "user-uuid",
  "email": "john@acme.com",
  "fullName": "John Smith",
  "phoneNumber": "+9876543210",
  "role": "MEMBER",
  "isActive": true
}
```

---

### Deactivate User

Deactivate a user account.

**Endpoint**: `POST /users/:id/deactivate`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "User deactivated successfully"
}
```

---

### Activate User

Reactivate a user account.

**Endpoint**: `POST /users/:id/activate`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "User activated successfully"
}
```

---

## 🏪 Merchants

Merchants are external systems (POS terminals, payment gateways) that send transaction webhooks. Only **PLATFORM_ADMIN** can manage merchants.

### Create Merchant

Create a new merchant with auto-generated security token.

**Endpoint**: `POST /merchants`
**Auth Required**: Yes (PLATFORM_ADMIN only)

**Request Body**:
```json
{
  "name": "Coffee Shop POS",
  "webhookUrl": "https://merchant-pos.example.com/webhooks/transaction"
}
```

**Response**: `201 Created`
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Coffee Shop POS",
  "webhookUrl": "https://merchant-pos.example.com/webhooks/transaction",
  "securityToken": "mch_live_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2",
  "isActive": true,
  "createdAt": "2025-02-01T10:00:00Z",
  "updatedAt": "2025-02-01T10:00:00Z"
}
```

**Important**:
- Security token is auto-generated (format: `mch_live_<64 chars>`)
- **Save this token securely** - it's needed for webhook authentication
- The token is shown in responses but should be treated as a secret

---

### Get All Merchants

Retrieve list of all merchants.

**Endpoint**: `GET /merchants`
**Auth Required**: Yes (PLATFORM_ADMIN only)

**Query Parameters**:
- `isActive` (optional): Filter by active status (`true` or `false`)

**Example**: `GET /merchants?isActive=true`

**Response**: `200 OK`
```json
[
  {
    "id": "merchant-uuid-1",
    "name": "Coffee Shop POS",
    "webhookUrl": "https://coffee-pos.example.com/webhooks",
    "securityToken": "mch_live_abc123...",
    "isActive": true,
    "transactionCount": 1250,
    "createdAt": "2025-01-15T10:00:00Z",
    "updatedAt": "2025-01-15T10:00:00Z"
  },
  {
    "id": "merchant-uuid-2",
    "name": "Restaurant POS",
    "webhookUrl": "https://restaurant-pos.example.com/webhooks",
    "securityToken": "mch_live_def456...",
    "isActive": true,
    "transactionCount": 890,
    "createdAt": "2025-01-20T14:00:00Z",
    "updatedAt": "2025-01-20T14:00:00Z"
  }
]
```

---

### Get Merchant by ID

Get detailed merchant information including security token.

**Endpoint**: `GET /merchants/:id`
**Auth Required**: Yes (PLATFORM_ADMIN only)

**Response**: `200 OK`
```json
{
  "id": "merchant-uuid",
  "name": "Coffee Shop POS",
  "webhookUrl": "https://coffee-pos.example.com/webhooks",
  "securityToken": "mch_live_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2",
  "isActive": true,
  "transactionCount": 1250,
  "createdAt": "2025-01-15T10:00:00Z",
  "updatedAt": "2025-01-15T10:00:00Z"
}
```

**Use Case**: Retrieve the security token if lost or needed for configuration.

---

### Update Merchant

Update merchant details (does not change security token).

**Endpoint**: `PUT /merchants/:id`
**Auth Required**: Yes (PLATFORM_ADMIN only)

**Request Body**:
```json
{
  "name": "Updated Coffee Shop POS",
  "webhookUrl": "https://new-webhook-url.example.com/webhooks",
  "isActive": true
}
```

**Response**: `200 OK`
```json
{
  "id": "merchant-uuid",
  "name": "Updated Coffee Shop POS",
  "webhookUrl": "https://new-webhook-url.example.com/webhooks",
  "securityToken": "mch_live_a1b2c3d4e5...",
  "isActive": true,
  "createdAt": "2025-01-15T10:00:00Z",
  "updatedAt": "2025-02-01T10:00:00Z"
}
```

---

### Regenerate Security Token

Generate a new security token for a merchant.

**Endpoint**: `POST /merchants/:id/regenerate-token`
**Auth Required**: Yes (PLATFORM_ADMIN only)

**Warning**: This will **invalidate the old token**. All webhook requests using the old token will be rejected.

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "Security token regenerated successfully",
  "merchant": {
    "id": "merchant-uuid",
    "name": "Coffee Shop POS",
    "webhookUrl": "https://coffee-pos.example.com/webhooks",
    "securityToken": "mch_live_NEW_TOKEN_HERE_z9y8x7w6v5u4t3s2r1q0p9o8n7m6l5k4j3i2h1g0f9e8",
    "isActive": true,
    "createdAt": "2025-01-15T10:00:00Z",
    "updatedAt": "2025-02-01T11:00:00Z"
  }
}
```

**Use Cases**:
- Token compromised
- Security rotation policy
- Lost token (better to regenerate than risk using wrong one)

---

### Get Merchant Statistics

Retrieve transaction statistics for a merchant.

**Endpoint**: `GET /merchants/:id/statistics`
**Auth Required**: Yes (PLATFORM_ADMIN only)

**Response**: `200 OK`
```json
{
  "merchantId": "merchant-uuid",
  "merchantName": "Coffee Shop POS",
  "totalTransactions": 1250,
  "approvedTransactions": 1180,
  "rejectedTransactions": 70,
  "totalVolume": 125780.50,
  "approvalRate": "94.40%"
}
```

**Metrics Explained**:
- `totalTransactions`: All transactions from this merchant
- `approvedTransactions`: Successfully processed transactions
- `rejectedTransactions`: Declined transactions (insufficient balance, limits, etc.)
- `totalVolume`: Total $ amount of approved transactions
- `approvalRate`: Percentage of approved transactions

---

### Deactivate Merchant

Soft delete a merchant (sets `isActive` to `false`).

**Endpoint**: `DELETE /merchants/:id`
**Auth Required**: Yes (PLATFORM_ADMIN only)

**Response**: `200 OK`
```json
{
  "success": true,
  "message": "Merchant deactivated successfully"
}
```

**Effects**:
- Merchant webhooks will be rejected (401 Unauthorized)
- Historical transactions remain accessible
- Merchant can be reactivated by updating `isActive` to `true`

---

## 📊 Reports

### Get Company Report

Get company overview statistics.

**Endpoint**: `GET /reports/company`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Response**: `200 OK`
```json
{
  "company": {
    "name": "Acme Corporation",
    "balance": 15000.00,
    "createdAt": "2025-01-01T00:00:00Z"
  },
  "users": {
    "active": 15
  },
  "cards": {
    "active": 45
  },
  "transactions": {
    "total": 1250,
    "totalAmount": 125780.50
  }
}
```

---

### Get Transaction Report

Get transaction report with date filtering.

**Endpoint**: `GET /reports/transactions`
**Auth Required**: Yes (PLATFORM_ADMIN, COMPANY_ADMIN)

**Query Parameters**:
- `startDate` (optional): ISO 8601 date string
- `endDate` (optional): ISO 8601 date string

**Example**: `GET /reports/transactions?startDate=2025-01-01&endDate=2025-01-31`

**Response**: `200 OK`
```json
{
  "approved": 1180,
  "rejected": 70,
  "total": 1250,
  "approvalRate": "94.40",
  "totalAmount": 125780.50
}
```

---

## 🔴 Error Responses

### Standard Error Format

All errors follow this format:

```json
{
  "success": false,
  "statusCode": 400,
  "errorCode": "ERR_001",
  "message": "Error description",
  "timestamp": "2025-02-01T10:00:00Z",
  "path": "/api/v1/endpoint",
  "method": "POST"
}
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| ERR_001 | 400 | Invalid request data |
| ERR_002 | 401 | Unauthorized (no token) |
| ERR_003 | 401 | Invalid token |
| ERR_004 | 403 | Forbidden (insufficient permissions) |
| ERR_005 | 404 | Resource not found |
| ERR_100 | 400 | Insufficient balance |
| ERR_101 | 400 | Daily limit exceeded |
| ERR_102 | 400 | Monthly limit exceeded |
| ERR_103 | 400 | Card not active |
| ERR_200 | 409 | User already exists |
| ERR_500 | 500 | Internal server error |

### HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Validation Error
- `429` - Too Many Requests (rate limit)
- `500` - Internal Server Error

---

## 📝 Request Headers

### Authentication

All authenticated requests require:

```
Authorization: Bearer <access-token>
Content-Type: application/json
```

### Rate Limiting

Default rate limits:
- 100 requests per minute per IP
- Headers returned:
  - `X-RateLimit-Limit: 100`
  - `X-RateLimit-Remaining: 95`
  - `X-RateLimit-Reset: 1612137600`

---

## 🧪 Testing & Examples

### cURL Examples

See `API_EXAMPLES.md` for detailed cURL examples.

### Postman Collection

Import `postman_collection.json` for ready-to-use API calls.

### Swagger UI

Interactive API documentation with try-it-out:
- Development: `http://localhost:3000/api/docs`
- Production: `https://api.yourcompany.com/api/docs`

---

## 📋 Pagination

Endpoints that return lists support pagination:

**Query Parameters**:
- `page` (default: 1)
- `limit` (default: 50, max: 100)

**Example**: `GET /transactions?page=2&limit=25`

**Response Headers**:
```
X-Total-Count: 1250
X-Page: 2
X-Page-Size: 25
X-Total-Pages: 50
```

---

## 🔒 Security Best Practices

1. **Always use HTTPS** in production
2. **Never share access tokens** (expires in 1 hour)
3. **Store refresh tokens securely** (not in localStorage)
4. **Rotate merchant security tokens** regularly
5. **Use environment variables** for sensitive data
6. **Implement rate limiting** on client side
7. **Validate all input** before sending
8. **Handle errors gracefully** on client side

---

## 🌐 CORS

Allowed origins configured in environment:

```env
ALLOWED_ORIGINS=http://localhost:3000,https://app.yourcompany.com
```

---

## 📞 Support

- **API Issues**: Check error codes in `error-codes.md`
- **Implementation**: See `IMPLEMENTATION.md`
- **Interactive Docs**: http://localhost:3000/api/docs

---

**Last Updated**: 2025-02-01
**API Version**: 1.0.0
**Documentation Version**: 1.0
