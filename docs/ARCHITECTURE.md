# System Architecture Design

**Multi-Tenant Card Management Platform**

Complete architecture documentation for a scalable, secure, and highly available B2B SaaS platform.

---

## 📊 Architecture Diagrams

- **system-architecture.puml** - High-level system architecture
- **deployment-diagram.puml** - Infrastructure and deployment
- **component-diagram.puml** - Transaction service components

### View Diagrams
```
Visit: http://www.plantuml.com/plantuml/uml/
Copy contents of any .puml file
```

---

## 🏗️ Architecture Overview

### Architecture Style
**Microservices with Event-Driven Architecture**

### Key Characteristics
- **Multi-Tenant**: Complete data isolation per company
- **Highly Available**: 99.9% uptime SLA
- **Scalable**: Horizontal scaling for all components
- **Secure**: Defense in depth, encryption everywhere
- **Observable**: Comprehensive monitoring and logging

---

## 🎯 Architecture Principles

### 1. Separation of Concerns
- Each service has a single responsibility
- Clear boundaries between services
- Independent deployment and scaling

### 2. Multi-Tenancy
- Tenant isolation at database level
- Shared infrastructure, isolated data
- Per-tenant resource limits

### 3. High Availability
- No single point of failure
- Redundancy at every layer
- Automatic failover

### 4. Performance
- Sub-200ms transaction processing
- Caching at multiple layers
- Database read replicas

### 5. Security
- Defense in depth
- Encryption in transit and at rest
- Regular security audits

---

## 📦 System Components

### 1. Frontend Layer

#### Admin Dashboard (React)
- **Purpose**: Platform administration
- **Users**: Platform admins
- **Features**:
  - Company management
  - System monitoring
  - Platform-wide analytics
- **Tech Stack**: React 18, TypeScript, Material-UI, React Query

#### Company Portal (React)
- **Purpose**: Company and agent operations
- **Users**: Company admins, agents
- **Features**:
  - Card management
  - Balance top-up
  - Transaction viewing
  - Report generation
- **Tech Stack**: React 18, TypeScript, Ant Design, Redux Toolkit

#### Member Portal (React)
- **Purpose**: Cardholder interface
- **Users**: Members/cardholders
- **Features**:
  - View card details
  - Check balance
  - Transaction history
- **Tech Stack**: React 18, TypeScript, Tailwind CSS, SWR

### 2. API Gateway Layer

#### Kong / NGINX API Gateway
- **Purpose**: Single entry point for all API requests
- **Responsibilities**:
  - Request routing
  - Load balancing
  - Rate limiting
  - Authentication validation
  - SSL/TLS termination
  - Request/response transformation
  - API versioning

**Configuration**:
```yaml
rate_limiting:
  requests_per_second: 1000
  burst: 2000

authentication:
  jwt_validation: enabled
  token_expiry: 3600s

load_balancing:
  algorithm: least_connections
  health_checks: enabled
```

### 3. Application Services

#### Auth Service
**Purpose**: Authentication and authorization

**Components**:
- Login/Register
- JWT token management
- Session management
- Role-based access control (RBAC)

**Tech Stack**: Node.js, Express, Passport.js, bcrypt

**Responsibilities**:
- User authentication (login/logout)
- JWT token generation and validation
- Session management (Redis)
- Password hashing and verification
- Multi-factor authentication (future)
- RBAC enforcement

**Endpoints**:
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/refresh
GET    /api/auth/me
POST   /api/auth/reset-password
```

#### Company Service
**Purpose**: Company and balance management

**Components**:
- Company management
- Balance management (critical)
- Agent management
- Top-up processing

**Tech Stack**: Node.js, Express, Prisma

**Responsibilities**:
- Company CRUD operations
- Balance top-up (with payment gateway)
- Agent assignment and permissions
- Company settings management

**Critical Path**: Balance top-up and balance checks

**Endpoints**:
```
POST   /api/companies
GET    /api/companies/:id
PUT    /api/companies/:id
POST   /api/companies/:id/topup
GET    /api/companies/:id/balance
POST   /api/companies/:id/agents
```

#### Card Service
**Purpose**: Card lifecycle management

**Components**:
- Card issuance
- Limit management
- Card status management
- Card assignment

**Tech Stack**: Go, Gin, GORM

**Responsibilities**:
- Issue cards to members
- Set/update daily and monthly limits
- Activate/deactivate cards
- Assign cards to members
- Track card status

**Endpoints**:
```
POST   /api/cards
GET    /api/cards/:id
PUT    /api/cards/:id
DELETE /api/cards/:id
PUT    /api/cards/:id/limits
POST   /api/cards/:id/assign
GET    /api/cards/:id/transactions
```

#### Transaction Service (Most Critical)
**Purpose**: Real-time transaction processing

**Components**:
- Webhook receiver
- Validation engine
- Balance processor
- Transaction logger

**Tech Stack**: Go, Gin, GORM, Redis

**Responsibilities**:
- Receive webhook transactions
- Validate security tokens
- Validate balance and limits
- Acquire locks (Redis)
- Process transactions atomically
- Deduct balance in real-time
- Log all transactions
- Handle concurrent requests

**Critical Requirements**:
- **Response time**: < 200ms (99th percentile)
- **Throughput**: 10,000+ TPS
- **Accuracy**: 100% (zero balance discrepancies)
- **Availability**: 99.99%

**Processing Flow**:
```
1. Receive webhook (10ms)
2. Validate security token (15ms)
3. Identify company & card (10ms)
4. Acquire Redis lock (10ms)
5. BEGIN DB transaction
6. SELECT company balance FOR UPDATE (20ms)
7. Validate balance & limits (5ms)
8. UPDATE company balance (30ms)
9. INSERT transaction record (20ms)
10. INSERT balance_history (20ms)
11. UPDATE card daily/monthly_spent (20ms)
12. COMMIT DB transaction
13. Release Redis lock (5ms)
14. Publish event to queue (10ms)
15. Log webhook (10ms)
16. Return response (5ms)
Total: ~180ms
```

**Endpoints**:
```
POST   /api/webhooks/transaction
GET    /api/transactions/:id
GET    /api/transactions
POST   /api/transactions/:id/reverse
```

#### Reporting Service
**Purpose**: Analytics and reporting

**Components**:
- Report generator
- Analytics engine
- Export functionality

**Tech Stack**: Python, FastAPI, Pandas, TimescaleDB

**Responsibilities**:
- Generate company reports
- Aggregate analytics
- Export to CSV/Excel/PDF
- Time-series analysis

**Data Sources**:
- PostgreSQL read replicas (reports)
- TimescaleDB (time-series analytics)
- Redis (caching)

**Endpoints**:
```
GET    /api/reports/company/:id
GET    /api/reports/transactions
GET    /api/reports/analytics
POST   /api/reports/generate
GET    /api/reports/:id/download
POST   /api/reports/export
```

#### Notification Service
**Purpose**: Multi-channel notifications

**Components**:
- Email notifications
- SMS notifications
- Push notifications
- In-app notifications

**Tech Stack**: Node.js, Bull Queue, Redis

**Responsibilities**:
- Send transaction alerts
- Low balance warnings
- System notifications
- Digest emails
- Real-time notifications

**Channels**:
- Email (SendGrid / AWS SES)
- SMS (Twilio)
- Push (Firebase Cloud Messaging)
- In-app (WebSocket)

**Event Types**:
```javascript
{
  "transaction_approved": "Transaction approved: ${amount}",
  "transaction_rejected": "Transaction rejected: ${reason}",
  "low_balance": "Balance below ${threshold}",
  "daily_limit_reached": "Daily limit reached",
  "monthly_limit_reached": "Monthly limit reached",
  "card_issued": "New card issued",
  "topup_completed": "Balance top-up successful"
}
```

### 4. Message Queue

#### RabbitMQ / Apache Kafka
**Purpose**: Asynchronous event processing

**Use Cases**:
- Transaction notifications
- Report generation
- Audit logging
- Email/SMS sending
- Webhook retries

**Configuration**:
```yaml
exchanges:
  - name: transactions
    type: topic
    durable: true
  - name: notifications
    type: fanout
    durable: true

queues:
  - name: email_notifications
    durable: true
    max_length: 100000
  - name: sms_notifications
    durable: true
    max_length: 50000
  - name: report_generation
    durable: true
    max_length: 10000
```

**Event Flow**:
```
Transaction Service → Publish Event → Queue
                                        ↓
                              Notification Service (consume)
                              Report Service (consume)
```

### 5. Background Jobs

#### Daily Spent Reset Job
**Schedule**: Every day at 00:00 (per card timezone)
**Purpose**: Reset daily_spent to 0

```sql
UPDATE cards
SET daily_spent = 0,
    daily_reset_at = daily_reset_at + INTERVAL '1 day'
WHERE daily_reset_at <= NOW()
  AND status = 'active';
```

#### Monthly Spent Reset Job
**Schedule**: First day of month at 00:00
**Purpose**: Reset monthly_spent to 0

```sql
UPDATE cards
SET monthly_spent = 0,
    monthly_reset_at = monthly_reset_at + INTERVAL '1 month'
WHERE monthly_reset_at <= NOW()
  AND status = 'active';
```

#### Balance Integrity Check Job
**Schedule**: Every 1 hour
**Purpose**: Verify balance integrity

```sql
SELECT c.company_id, c.balance,
       (SELECT balance_after FROM balance_history
        WHERE company_id = c.company_id
        ORDER BY created_at DESC LIMIT 1) as last_recorded
FROM companies c
WHERE c.balance != (
  SELECT balance_after FROM balance_history
  WHERE company_id = c.company_id
  ORDER BY created_at DESC LIMIT 1
);
```

**Alert**: Critical if discrepancy found

#### Report Generation Job
**Schedule**: Daily at 02:00
**Purpose**: Generate scheduled reports

### 6. Data Layer

#### Primary PostgreSQL Database
**Purpose**: Master database (read/write)

**Specifications**:
- PostgreSQL 14+
- Instance: db.r5.2xlarge (8 vCPU, 64GB RAM)
- Storage: 1TB SSD (gp3)
- IOPS: 16,000
- Backup: Daily automated backups (7-day retention)
- Replication: Streaming replication to 2 replicas

**Configuration**:
```postgresql
max_connections = 100
shared_buffers = 16GB
effective_cache_size = 48GB
maintenance_work_mem = 2GB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1
effective_io_concurrency = 200
work_mem = 83886kB
min_wal_size = 2GB
max_wal_size = 8GB
```

**Critical Tables**:
- companies (with balance field - **heavily locked**)
- transactions (high write volume)
- cards (frequent updates)

#### Read Replicas (2x)
**Purpose**: Read-only queries (reports, analytics)

**Configuration**:
- Async streaming replication
- Same specs as primary
- Read-only connections
- Lag monitoring (< 1 second)

**Usage**:
- Reporting Service → Replica 1
- Analytics queries → Replica 2
- Background jobs → Replica 1

#### Redis Cluster
**Purpose**: Caching and distributed locking

**Specifications**:
- Redis 7.0+
- Cluster mode: 3 master + 3 slave
- Memory: 8GB per node
- Persistence: AOF + RDS
- Replication: Async

**Use Cases**:
```javascript
// Session storage
redis.set(`session:${userId}`, sessionData, 'EX', 3600);

// Company balance lock
redis.set(`lock:company:${companyId}`, 'locked', 'EX', 5, 'NX');

// Card cache
redis.set(`card:${cardId}`, cardData, 'EX', 300);

// Rate limiting
redis.incr(`ratelimit:merchant:${merchantId}:${minute}`);
redis.expire(`ratelimit:merchant:${merchantId}:${minute}`, 60);
```

**Lock Pattern**:
```javascript
// Acquire lock
const acquired = await redis.set(
  `lock:company:${companyId}`,
  'locked',
  'EX', 5,  // 5 second TTL
  'NX'      // Only if not exists
);

if (!acquired) {
  // Retry with exponential backoff
  await sleep(100);
  return acquireLock(companyId, retries + 1);
}

// Process transaction
// ...

// Release lock
await redis.del(`lock:company:${companyId}`);
```

#### TimescaleDB
**Purpose**: Time-series analytics

**Use Cases**:
- Transaction volume over time
- Balance trends
- Performance metrics
- Usage analytics

**Hypertables**:
```sql
CREATE TABLE transactions_timeseries (
  time TIMESTAMPTZ NOT NULL,
  company_id UUID NOT NULL,
  amount DECIMAL(15,2),
  status VARCHAR(20),
  processing_time_ms INT
);

SELECT create_hypertable('transactions_timeseries', 'time');
```

**Continuous Aggregates**:
```sql
CREATE MATERIALIZED VIEW hourly_transaction_stats
WITH (timescaledb.continuous) AS
SELECT time_bucket('1 hour', time) AS hour,
       company_id,
       COUNT(*) as transaction_count,
       SUM(amount) as total_amount,
       AVG(processing_time_ms) as avg_processing_time
FROM transactions_timeseries
GROUP BY hour, company_id;
```

#### Object Storage (S3 / Cloud Storage)
**Purpose**: File storage

**Buckets**:
```
card-management-reports/
  ├── company-123/
  │   ├── monthly-report-2024-01.pdf
  │   └── export-2024-01-15.csv

card-management-exports/
  └── bulk-export-2024-01.csv

card-management-backups/
  ├── db-backup-2024-01-15.sql.gz
  └── redis-backup-2024-01-15.rdb

card-management-audit/
  └── audit-logs-2024-01.json.gz
```

**Lifecycle Policies**:
- Reports: 90 days → Glacier
- Exports: 30 days → Delete
- Backups: 30 days → Glacier → 1 year delete
- Audit logs: 7 years retention

---

## 🔐 Security Architecture

### 1. Network Security

#### Layers
```
Internet
  ↓
CDN (DDoS Protection)
  ↓
WAF (Web Application Firewall)
  ↓
Load Balancer (Public)
  ↓
API Gateway (DMZ - Public Subnet)
  ↓
Application Services (Private Subnet)
  ↓
Database (Isolated Private Subnet)
```

#### VPC Configuration
```yaml
VPC: 10.0.0.0/16

Subnets:
  public_subnet_1: 10.0.1.0/24 (AZ1)
  public_subnet_2: 10.0.2.0/24 (AZ2)

  private_app_subnet_1: 10.0.10.0/24 (AZ1)
  private_app_subnet_2: 10.0.11.0/24 (AZ2)

  private_data_subnet_1: 10.0.20.0/24 (AZ1)
  private_data_subnet_2: 10.0.21.0/24 (AZ2)

Security Groups:
  api_gateway_sg: Allow 443 from 0.0.0.0/0
  app_services_sg: Allow 8080 from api_gateway_sg
  database_sg: Allow 5432 from app_services_sg
  redis_sg: Allow 6379 from app_services_sg
```

### 2. Authentication & Authorization

#### JWT Token Structure
```json
{
  "header": {
    "alg": "RS256",
    "typ": "JWT"
  },
  "payload": {
    "sub": "user-uuid",
    "company_id": "company-uuid",
    "role": "company_admin",
    "permissions": ["manage_cards", "view_transactions"],
    "iat": 1640000000,
    "exp": 1640003600
  }
}
```

#### RBAC Permissions
```yaml
platform_admin:
  - manage_companies
  - view_all_transactions
  - system_config
  - audit_logs

company_admin:
  - manage_company
  - manage_cards
  - manage_agents
  - topup_balance
  - view_transactions
  - generate_reports

agent:
  - issue_cards
  - view_cards
  - set_limits
  - view_transactions

member:
  - view_own_card
  - view_own_transactions
```

### 3. Encryption

#### In Transit
- TLS 1.3 for all external connections
- TLS 1.2+ for internal service communication
- Certificate pinning for mobile apps

#### At Rest
- Database: AES-256 encryption
- S3: Server-side encryption (SSE-KMS)
- Redis: Encryption enabled
- Backups: Encrypted before upload

#### Sensitive Data
```
PII Fields (encrypted at application level):
- card_number (tokenized)
- password_hash (bcrypt)
- security_token (SHA-256)

Masked in Logs:
- card_number: **** **** **** 1234
- email: a***@example.com
```

### 4. Rate Limiting

```yaml
merchant_webhook:
  requests_per_minute: 1000
  burst: 2000
  action_on_exceed: reject_with_429

api_endpoints:
  requests_per_minute: 100
  burst: 200
  action_on_exceed: reject_with_429

authentication:
  failed_attempts: 5
  lockout_duration: 15_minutes
```

---

## 📈 Scalability Strategy

### Horizontal Scaling

#### Application Services
```yaml
auto_scaling:
  min_replicas: 2
  max_replicas: 20
  target_cpu: 70%
  target_memory: 80%
  scale_up_cooldown: 60s
  scale_down_cooldown: 300s

services:
  auth_service: 2-5 pods
  company_service: 2-5 pods
  card_service: 2-5 pods
  transaction_service: 4-10 pods  # Higher for critical path
  reporting_service: 2-8 pods
  notification_service: 2-5 pods
```

#### Database Scaling
```
Primary DB: Vertical scaling (larger instance)
Read Replicas: Horizontal scaling (add more replicas)
  - 2 replicas (default)
  - 4 replicas (high load)
  - 8 replicas (peak load)

Sharding Strategy (future):
  - Shard by company_id
  - 1000 companies per shard
```

#### Redis Scaling
```
Cluster Mode:
  - 3 master nodes
  - 3 slave nodes per master
  - Total: 9 nodes

Memory per node: 8GB
Total cache memory: 24GB (masters)
```

### Vertical Scaling

#### Database
```
Tier 1 (Launch): db.r5.large (2 vCPU, 16GB)
Tier 2 (Growth): db.r5.xlarge (4 vCPU, 32GB)
Tier 3 (Scale): db.r5.2xlarge (8 vCPU, 64GB)
Tier 4 (Enterprise): db.r5.4xlarge (16 vCPU, 128GB)
```

### Caching Strategy

#### Multi-Level Caching
```
L1: Application Memory Cache (LRU, 256MB per pod)
  └─ Hot data: Recent transactions, active sessions

L2: Redis Cluster (8GB per node)
  └─ Card data, company data, session data

L3: Database Read Replicas
  └─ Complex queries, reports

Cache Invalidation:
  - Write-through for critical data
  - TTL-based for read-heavy data
  - Event-driven invalidation
```

---

## 🔍 Monitoring & Observability

### Metrics (Prometheus)

#### System Metrics
```
- CPU usage per service
- Memory usage per service
- Network I/O
- Disk I/O
- Pod count and status
```

#### Application Metrics
```
- Request rate (RPS)
- Response time (p50, p95, p99)
- Error rate (4xx, 5xx)
- Transaction processing time
- Database query time
- Cache hit/miss ratio
- Queue depth
- Lock wait time
```

#### Business Metrics
```
- Transactions per second
- Transaction approval rate
- Average transaction amount
- Balance top-ups per day
- Active companies
- Active cards
- Daily active users
```

### Logging (ELK Stack)

#### Log Levels
```
ERROR: Application errors, exceptions
WARN: Rejected transactions, rate limits
INFO: Successful operations
DEBUG: Detailed execution flow
```

#### Structured Logging
```json
{
  "timestamp": "2024-01-30T10:23:45.123Z",
  "level": "INFO",
  "service": "transaction-service",
  "trace_id": "abc-123-def-456",
  "span_id": "span-789",
  "event": "TRANSACTION_APPROVED",
  "company_id": "comp-xyz",
  "card_id": "card-456",
  "amount": 50.00,
  "processing_time_ms": 178
}
```

### Alerting (AlertManager)

#### Critical Alerts (PagerDuty)
```
- Database down
- Redis cluster down
- Balance integrity violation
- Transaction service down
- Error rate > 5%
- Response time p99 > 500ms
```

#### Warning Alerts (Slack)
```
- High memory usage (> 85%)
- High CPU usage (> 80%)
- Database replication lag > 5s
- Queue depth > 10000
- Failed background job
```

### Distributed Tracing (Jaeger)

```
Trace: Transaction Processing
  ├─ Span: Receive Webhook (15ms)
  ├─ Span: Validate Token (10ms)
  ├─ Span: Get Company (20ms)
  ├─ Span: Acquire Lock (10ms)
  ├─ Span: DB Transaction (120ms)
  │   ├─ Span: SELECT FOR UPDATE (25ms)
  │   ├─ Span: UPDATE Balance (35ms)
  │   ├─ Span: INSERT Transaction (30ms)
  │   └─ Span: INSERT History (30ms)
  ├─ Span: Release Lock (5ms)
  └─ Span: Publish Event (10ms)
Total: 180ms
```

---

## 🚀 Deployment Strategy

### Infrastructure as Code
```
Tool: Terraform
Provider: AWS / GCP / Azure
Version Control: Git
```

### CI/CD Pipeline

#### GitHub Actions Workflow
```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - Checkout code
      - Run unit tests
      - Run integration tests
      - Code coverage check

  build:
    needs: test
    steps:
      - Build Docker image
      - Push to registry
      - Tag with commit SHA

  deploy:
    needs: build
    steps:
      - Deploy to staging
      - Run smoke tests
      - Deploy to production (canary)
      - Monitor metrics
      - Full rollout or rollback
```

#### Deployment Strategies
```
Staging: Direct deployment
Production: Canary deployment
  - Deploy to 10% of pods
  - Monitor for 15 minutes
  - If metrics OK: Deploy to 50%
  - Monitor for 15 minutes
  - If metrics OK: Deploy to 100%
  - Automatic rollback if errors
```

### Container Orchestration

#### Kubernetes (EKS / GKE)
```yaml
Cluster:
  name: card-management-prod
  version: 1.28
  nodes:
    - instance_type: t3.large
    - min_count: 5
    - max_count: 20

Namespaces:
  - production
  - staging
  - monitoring

Services:
  auth-service:
    replicas: 3
    resources:
      requests:
        cpu: 500m
        memory: 512Mi
      limits:
        cpu: 1000m
        memory: 1Gi
```

---

## 💰 Cost Optimization

### Estimated Monthly Costs

#### AWS (Medium Scale)
```
Compute (EKS): $2,000
  - 10 t3.large nodes
  - EKS control plane

Database: $3,500
  - RDS PostgreSQL db.r5.2xlarge
  - 2 read replicas
  - Storage 1TB

Redis: $800
  - ElastiCache 6 nodes

Load Balancer: $100
Data Transfer: $500
S3 Storage: $200
CloudWatch: $300
Total: ~$7,400/month
```

### Cost Optimization Strategies
1. Use spot instances for background jobs (50% savings)
2. Auto-scaling to reduce idle resources
3. S3 lifecycle policies (move to Glacier)
4. Reserved instances for steady-state workload (30-40% savings)
5. Optimize database queries to reduce compute
6. CDN caching to reduce origin requests

---

## 🎯 Performance Targets

### SLAs

| Metric | Target | Measurement |
|--------|--------|-------------|
| API Response Time (p95) | < 200ms | Prometheus |
| API Response Time (p99) | < 500ms | Prometheus |
| Transaction Processing | < 200ms | Application logs |
| System Availability | 99.9% | Uptime monitoring |
| Database Query Time (p95) | < 50ms | PostgreSQL logs |
| Error Rate | < 0.1% | Application metrics |

### Load Testing Results

#### Target Capacity
```
Concurrent Users: 10,000
Requests per Second: 5,000
Peak TPS: 10,000
Data Volume: 1M transactions/day
```

---

## 📚 Technology Stack Summary

### Frontend
- React 18
- TypeScript
- Material-UI / Ant Design / Tailwind CSS
- React Query / Redux Toolkit
- Axios

### Backend
- Node.js / Go / Python
- Express / Gin / FastAPI
- Prisma / GORM
- JWT
- bcrypt

### Infrastructure
- Kubernetes (EKS / GKE / AKS)
- Docker
- Terraform
- GitHub Actions

### Data
- PostgreSQL 14+
- Redis 7+
- TimescaleDB
- AWS S3

### Messaging
- RabbitMQ / Apache Kafka

### Monitoring
- Prometheus
- Grafana
- ELK Stack
- Jaeger
- Sentry

### External Services
- SendGrid (Email)
- Twilio (SMS)
- Stripe (Payments)
- CloudFlare (CDN)

---

## 🔄 Disaster Recovery

### Backup Strategy
```
Database:
  - Automated daily backups
  - 7-day retention
  - Point-in-time recovery
  - Cross-region replication

Redis:
  - AOF persistence
  - Daily RDB snapshots
  - Replicated to S3

Application:
  - Container images in registry
  - Configuration in Git
  - Infrastructure as Code
```

### Recovery Objectives
```
RTO (Recovery Time Objective): 1 hour
RPO (Recovery Point Objective): 5 minutes
```

### DR Plan
1. Automated failover to secondary region
2. Database promoted from replica to primary
3. DNS updated to point to DR region
4. Health checks verify system operational
5. Monitor and optimize performance
6. Plan recovery to primary region

---

**Version**: 1.0
**Last Updated**: 2024-01-30
**Architecture Status**: Production Ready
**Review Schedule**: Quarterly
