# Database Schema - Multi-Tenant Card Management System

Complete database schema documentation for the multi-tenant card management platform.

## 📊 Entity Relationship Diagrams

- **database-erd.puml** - PlantUML ERD (detailed with colors)
- **database-erd.mmd** - Mermaid ERD (GitHub compatible)

## 🎨 View ERD

### PlantUML Version
```
Visit: http://www.plantuml.com/plantuml/uml/
Copy contents of database-erd.puml
```

### Mermaid Version
```
Visit: https://mermaid.live/
Copy contents of database-erd.mmd
```

## 📋 Database Tables

### Overview

| Category | Tables | Purpose |
|----------|--------|---------|
| **Tenant** | companies | Multi-tenant company data |
| **User Management** | users, sessions, company_agents | Authentication and authorization |
| **Card Management** | cards, card_limit_history | Card issuance and limits |
| **Transactions** | transactions, merchants, webhook_logs | Payment processing |
| **Audit** | balance_history, audit_logs, notifications | Complete audit trail |

Total: **13 core tables**

---

## 1. Companies (Tenant Entity)

The core multi-tenant table. Each company is a separate tenant with isolated data.

```sql
CREATE TABLE companies (
    company_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    balance DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    created_by UUID,

    CONSTRAINT chk_balance CHECK (balance >= 0),
    CONSTRAINT chk_status CHECK (status IN ('active', 'suspended', 'closed'))
);

CREATE INDEX idx_companies_status ON companies(status);
CREATE INDEX idx_companies_email ON companies(email);
```

**Key Fields:**
- `balance` - **Master balance pool** for all company cards (critical for locking)
- `status` - Company account status
- `settings` - Company-specific configurations (JSONB for flexibility)

**Relationships:**
- Parent to: users, cards, transactions, balance_history

---

## 2. Users (Authentication & Authorization)

Stores all users across all tenants with role-based access control.

```sql
CREATE TABLE users (
    user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(company_id) ON DELETE SET NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(50),
    role VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    email_verified BOOLEAN DEFAULT FALSE,
    last_login_at TIMESTAMP,
    failed_login_attempts INT DEFAULT 0,
    locked_until TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_role CHECK (role IN ('platform_admin', 'company_admin', 'agent', 'member')),
    CONSTRAINT chk_status CHECK (status IN ('active', 'inactive', 'locked'))
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_company_id ON users(company_id);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);
```

**Key Fields:**
- `company_id` - **NULL for platform admins**, set for company users
- `role` - Determines permissions (platform_admin, company_admin, agent, member)
- `failed_login_attempts` / `locked_until` - Security features

**Relationships:**
- Belongs to: companies (NULL for platform admins)
- Has many: cards (as member), sessions, audit_logs

---

## 3. Cards (Prepaid Cards)

Individual cards issued to company members.

```sql
CREATE TABLE cards (
    card_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
    member_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    card_number VARCHAR(20) NOT NULL UNIQUE,
    card_type VARCHAR(50) DEFAULT 'prepaid',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    daily_limit DECIMAL(15,2) NOT NULL,
    monthly_limit DECIMAL(15,2) NOT NULL,
    daily_spent DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    monthly_spent DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    daily_reset_at TIMESTAMP NOT NULL,
    monthly_reset_at TIMESTAMP NOT NULL,
    issued_at TIMESTAMP NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP,
    deactivated_at TIMESTAMP,
    deactivated_by UUID REFERENCES users(user_id),
    notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_card_status CHECK (status IN ('active', 'inactive', 'expired', 'lost')),
    CONSTRAINT chk_daily_limit CHECK (daily_limit > 0),
    CONSTRAINT chk_monthly_limit CHECK (monthly_limit > 0),
    CONSTRAINT chk_daily_monthly CHECK (daily_limit <= monthly_limit),
    CONSTRAINT chk_daily_spent CHECK (daily_spent >= 0),
    CONSTRAINT chk_monthly_spent CHECK (monthly_spent >= 0)
);

CREATE INDEX idx_cards_company_id ON cards(company_id);
CREATE INDEX idx_cards_member_id ON cards(member_id);
CREATE INDEX idx_cards_card_number ON cards(card_number);
CREATE INDEX idx_cards_status ON cards(status);
CREATE INDEX idx_cards_daily_reset ON cards(daily_reset_at);
CREATE INDEX idx_cards_monthly_reset ON cards(monthly_reset_at);
```

**Key Fields:**
- `daily_spent` / `monthly_spent` - Reset periodically by background job
- `daily_reset_at` / `monthly_reset_at` - When to reset spent amounts
- Limits are per-card, balance is checked against **company balance**

**Relationships:**
- Belongs to: companies (required), users as member (optional)
- Has many: transactions, card_limit_history

---

## 4. Transactions (Payment Records)

Immutable transaction records with complete audit trail.

```sql
CREATE TABLE transactions (
    transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
    card_id UUID NOT NULL REFERENCES cards(card_id) ON DELETE CASCADE,
    merchant_id UUID REFERENCES merchants(merchant_id),
    amount DECIMAL(15,2) NOT NULL,
    currency CHAR(3) DEFAULT 'USD',
    status VARCHAR(20) NOT NULL,
    rejection_reason VARCHAR(255),
    balance_before DECIMAL(15,2) NOT NULL,
    balance_after DECIMAL(15,2),
    daily_spent_before DECIMAL(15,2),
    monthly_spent_before DECIMAL(15,2),
    merchant_name VARCHAR(255),
    merchant_reference VARCHAR(255),
    request_ip INET,
    processing_time_ms INT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_amount CHECK (amount > 0),
    CONSTRAINT chk_status CHECK (status IN ('approved', 'rejected', 'pending', 'reversed'))
);

CREATE INDEX idx_transactions_company_id ON transactions(company_id);
CREATE INDEX idx_transactions_card_id ON transactions(card_id);
CREATE INDEX idx_transactions_merchant_id ON transactions(merchant_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_created_at ON transactions(created_at);
CREATE INDEX idx_transactions_merchant_ref ON transactions(merchant_reference);
```

**Key Fields:**
- `balance_before` / `balance_after` - **Critical for audit trail and integrity checks**
- `daily_spent_before` / `monthly_spent_before` - Track limit usage
- `processing_time_ms` - Performance monitoring
- `metadata` - Additional transaction data (JSONB)

**Important:**
- Records are **immutable** once created
- Only `status` and `updated_at` can be modified (for reversals)

**Relationships:**
- Belongs to: companies, cards, merchants
- Referenced by: balance_history, webhook_logs

---

## 5. Merchants (External Payment Senders)

External entities that send transaction requests via webhooks.

```sql
CREATE TABLE merchants (
    merchant_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_name VARCHAR(255) NOT NULL,
    merchant_code VARCHAR(100) NOT NULL UNIQUE,
    security_token VARCHAR(512) NOT NULL,
    api_key VARCHAR(512) NOT NULL,
    webhook_url VARCHAR(500),
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    category VARCHAR(100),
    country CHAR(2),
    allowed_companies JSONB DEFAULT '[]',
    rate_limit INT DEFAULT 1000,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    last_transaction_at TIMESTAMP,

    CONSTRAINT chk_status CHECK (status IN ('active', 'suspended', 'inactive'))
);

CREATE INDEX idx_merchants_code ON merchants(merchant_code);
CREATE INDEX idx_merchants_status ON merchants(status);
CREATE UNIQUE INDEX idx_merchants_token ON merchants(security_token);
```

**Key Fields:**
- `security_token` - **Used for webhook authentication**
- `api_key` - For merchant API access
- `allowed_companies` - Restrict merchant to specific companies (JSONB array)
- `rate_limit` - Requests per minute

**Relationships:**
- Has many: transactions, webhook_logs

---

## 6. Company_Agents (Agent Assignment)

Association table for company agents with delegated permissions.

```sql
CREATE TABLE company_agents (
    agent_assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    assigned_by UUID NOT NULL REFERENCES users(user_id),
    permissions JSONB NOT NULL DEFAULT '["issue_card","view_cards","set_limits"]',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMP,
    revoked_by UUID REFERENCES users(user_id),

    CONSTRAINT chk_status CHECK (status IN ('active', 'revoked')),
    UNIQUE(company_id, user_id)
);

CREATE INDEX idx_company_agents_company_id ON company_agents(company_id);
CREATE INDEX idx_company_agents_user_id ON company_agents(user_id);
CREATE INDEX idx_company_agents_status ON company_agents(status);
```

**Key Fields:**
- `permissions` - Granular permissions (JSONB array)
- `assigned_by` / `revoked_by` - Audit trail

**Relationships:**
- Belongs to: companies, users (agent), users (assigned_by)

---

## 7. Balance_History (Balance Audit Trail)

Complete audit trail of all company balance changes.

```sql
CREATE TABLE balance_history (
    history_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
    transaction_id UUID REFERENCES transactions(transaction_id),
    operation_type VARCHAR(20) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    balance_before DECIMAL(15,2) NOT NULL,
    balance_after DECIMAL(15,2) NOT NULL,
    description TEXT,
    initiated_by UUID REFERENCES users(user_id),
    payment_method VARCHAR(100),
    payment_reference VARCHAR(255),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_operation_type CHECK (operation_type IN ('topup', 'deduction', 'adjustment', 'refund')),
    CONSTRAINT chk_balance_before CHECK (balance_before >= 0),
    CONSTRAINT chk_balance_after CHECK (balance_after >= 0)
);

CREATE INDEX idx_balance_history_company_id ON balance_history(company_id);
CREATE INDEX idx_balance_history_transaction_id ON balance_history(transaction_id);
CREATE INDEX idx_balance_history_operation_type ON balance_history(operation_type);
CREATE INDEX idx_balance_history_created_at ON balance_history(created_at);
```

**Key Fields:**
- `operation_type` - topup, deduction, adjustment, refund
- `balance_before` / `balance_after` - **Critical for integrity verification**
- `transaction_id` - Links to transaction (for deductions)

**Purpose:**
- Complete audit trail
- Balance integrity verification
- Reconciliation

**Relationships:**
- Belongs to: companies, transactions (optional), users (initiator)

---

## 8. Card_Limit_History (Limit Change Audit)

Tracks all changes to card spending limits.

```sql
CREATE TABLE card_limit_history (
    history_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    card_id UUID NOT NULL REFERENCES cards(card_id) ON DELETE CASCADE,
    changed_by UUID NOT NULL REFERENCES users(user_id),
    daily_limit_old DECIMAL(15,2),
    daily_limit_new DECIMAL(15,2),
    monthly_limit_old DECIMAL(15,2),
    monthly_limit_new DECIMAL(15,2),
    reason VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_card_limit_history_card_id ON card_limit_history(card_id);
CREATE INDEX idx_card_limit_history_changed_by ON card_limit_history(changed_by);
CREATE INDEX idx_card_limit_history_created_at ON card_limit_history(created_at);
```

**Purpose:**
- Audit trail for limit changes
- Compliance and reporting

**Relationships:**
- Belongs to: cards, users (changed_by)

---

## 9. Audit_Logs (System-wide Audit)

System-wide audit log for all important actions.

```sql
CREATE TABLE audit_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(company_id),
    user_id UUID REFERENCES users(user_id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id UUID NOT NULL,
    changes JSONB DEFAULT '{}',
    ip_address INET,
    user_agent TEXT,
    status VARCHAR(20) NOT NULL,
    error_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_status CHECK (status IN ('success', 'failed'))
);

CREATE INDEX idx_audit_logs_company_id ON audit_logs(company_id);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_resource_type ON audit_logs(resource_type);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
```

**Key Fields:**
- `action` - Action performed (e.g., "card_issued", "balance_topup")
- `resource_type` / `resource_id` - What was affected
- `changes` - Before/after values (JSONB)

**Purpose:**
- Compliance
- Security monitoring
- Debugging

---

## 10. Sessions (User Sessions)

Active user sessions for authentication.

```sql
CREATE TABLE sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token VARCHAR(512) NOT NULL UNIQUE,
    refresh_token VARCHAR(512),
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP NOT NULL,
    last_activity_at TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
```

**Purpose:**
- JWT token storage
- Session management
- Security monitoring

---

## 11. Webhook_Logs (Webhook Audit)

Logs all incoming webhook requests from merchants.

```sql
CREATE TABLE webhook_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_id UUID NOT NULL REFERENCES merchants(merchant_id),
    transaction_id UUID REFERENCES transactions(transaction_id),
    request_payload JSONB NOT NULL,
    response_payload JSONB,
    status_code INT,
    processing_time_ms INT,
    error_message TEXT,
    request_ip INET,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_webhook_logs_merchant_id ON webhook_logs(merchant_id);
CREATE INDEX idx_webhook_logs_transaction_id ON webhook_logs(transaction_id);
CREATE INDEX idx_webhook_logs_created_at ON webhook_logs(created_at);
CREATE INDEX idx_webhook_logs_status_code ON webhook_logs(status_code);
```

**Purpose:**
- Debugging webhook issues
- Performance monitoring
- Security audit

---

## 12. Notifications (User Notifications)

System notifications for users and companies.

```sql
CREATE TABLE notifications (
    notification_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(company_id),
    user_id UUID REFERENCES users(user_id),
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'medium',
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMP,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_priority CHECK (priority IN ('low', 'medium', 'high', 'critical'))
);

CREATE INDEX idx_notifications_company_id ON notifications(company_id);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at);
```

**Purpose:**
- Low balance alerts
- Transaction alerts
- System notifications

---

## 🔐 Critical Database Operations

### 1. Transaction Processing (with Locking)

```sql
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;

-- Lock company balance row
SELECT balance
FROM companies
WHERE company_id = $1
FOR UPDATE;

-- Validate balance and limits
-- (application logic)

-- If approved:
UPDATE companies
SET balance = balance - $2,
    updated_at = NOW()
WHERE company_id = $1;

-- Record transaction
INSERT INTO transactions (...) VALUES (...);

-- Record balance history
INSERT INTO balance_history (...) VALUES (...);

-- Update card spent amounts
UPDATE cards
SET daily_spent = daily_spent + $2,
    monthly_spent = monthly_spent + $2,
    updated_at = NOW()
WHERE card_id = $3;

COMMIT;
```

### 2. Balance Top-up

```sql
BEGIN;

-- Lock company
SELECT balance FROM companies WHERE company_id = $1 FOR UPDATE;

-- Update balance
UPDATE companies
SET balance = balance + $2,
    updated_at = NOW()
WHERE company_id = $1;

-- Record history
INSERT INTO balance_history (
    company_id, operation_type, amount,
    balance_before, balance_after, initiated_by
) VALUES (
    $1, 'topup', $2, $3, $3 + $2, $4
);

COMMIT;
```

### 3. Reset Daily Spent (Background Job)

```sql
UPDATE cards
SET daily_spent = 0,
    daily_reset_at = daily_reset_at + INTERVAL '1 day',
    updated_at = NOW()
WHERE daily_reset_at <= NOW()
  AND status = 'active';
```

### 4. Reset Monthly Spent (Background Job)

```sql
UPDATE cards
SET monthly_spent = 0,
    monthly_reset_at = daily_reset_at + INTERVAL '1 month',
    updated_at = NOW()
WHERE monthly_reset_at <= NOW()
  AND status = 'active';
```

---

## 📊 Key Indexes

### Performance-Critical Indexes

```sql
-- Transaction processing (hot path)
CREATE INDEX idx_companies_id_balance ON companies(company_id, balance);
CREATE INDEX idx_cards_company_card ON cards(company_id, card_id, status);
CREATE INDEX idx_transactions_company_created ON transactions(company_id, created_at DESC);

-- Multi-tenant filtering
CREATE INDEX idx_users_company_role ON users(company_id, role);
CREATE INDEX idx_cards_company_member ON cards(company_id, member_id);

-- Lookup optimizations
CREATE INDEX idx_cards_card_number_company ON cards(card_number, company_id);
CREATE INDEX idx_merchants_token_status ON merchants(security_token, status);
```

---

## 🎯 Data Integrity Rules

### Balance Integrity
1. Company balance must always be >= 0
2. Sum of all approved transactions must equal balance deductions
3. balance_history provides complete audit trail

### Transaction Immutability
1. Transactions are immutable once created
2. Only status can change (for reversals)
3. Always record balance_before and balance_after

### Multi-Tenant Isolation
1. All queries must filter by company_id
2. Platform admins (company_id IS NULL) have cross-tenant access
3. Row-level security recommended for additional safety

---

## 🔧 Recommended Database Settings

### PostgreSQL Configuration

```sql
-- Connection pooling
max_connections = 100
shared_buffers = 256MB
effective_cache_size = 1GB

-- Locking
deadlock_timeout = 1s
lock_timeout = 5s

-- Logging
log_min_duration_statement = 1000  # Log slow queries
log_lock_waits = on

-- Replication (for high availability)
wal_level = replica
max_wal_senders = 3
```

---

## 📈 Scalability Considerations

### Partitioning Strategy

**Transactions Table** (time-based):
```sql
CREATE TABLE transactions_2024_01 PARTITION OF transactions
FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
```

**Balance History** (time-based):
```sql
CREATE TABLE balance_history_2024_01 PARTITION OF balance_history
FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
```

### Archival Strategy

- Archive transactions older than 2 years
- Archive audit_logs older than 1 year
- Archive webhook_logs older than 90 days

---

## 🔍 Monitoring Queries

### Check Balance Integrity

```sql
SELECT
    c.company_id,
    c.balance as current_balance,
    (SELECT balance_after FROM balance_history
     WHERE company_id = c.company_id
     ORDER BY created_at DESC LIMIT 1) as last_recorded_balance
FROM companies c
WHERE c.balance != (
    SELECT balance_after FROM balance_history
    WHERE company_id = c.company_id
    ORDER BY created_at DESC LIMIT 1
);
```

### Transaction Volume by Company

```sql
SELECT
    c.name,
    COUNT(t.transaction_id) as total_transactions,
    SUM(CASE WHEN t.status = 'approved' THEN t.amount ELSE 0 END) as approved_amount,
    SUM(CASE WHEN t.status = 'rejected' THEN 1 ELSE 0 END) as rejected_count
FROM companies c
LEFT JOIN transactions t ON c.company_id = t.company_id
WHERE t.created_at >= NOW() - INTERVAL '30 days'
GROUP BY c.company_id, c.name
ORDER BY total_transactions DESC;
```

### Lock Wait Times

```sql
SELECT
    DATE_TRUNC('hour', created_at) as hour,
    AVG(processing_time_ms) as avg_processing_time,
    MAX(processing_time_ms) as max_processing_time,
    COUNT(*) as transaction_count
FROM transactions
WHERE created_at >= NOW() - INTERVAL '24 hours'
GROUP BY hour
ORDER BY hour DESC;
```

---

**Database Version**: PostgreSQL 14+
**UUID Generation**: gen_random_uuid() (requires pgcrypto extension)
**JSON Storage**: JSONB (binary JSON for better performance)
**IP Address**: INET type for proper IP storage
