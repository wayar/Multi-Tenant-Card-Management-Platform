# Multi-Tenant Card Management System - Documentation

Complete documentation for a multi-tenant B2B SaaS platform that enables companies to manage prepaid cards for their employees/members.

## 📁 Files in This Project

### Use Case Diagrams
1. **credit-card-system-usecase.puml** - PlantUML use case diagram (detailed, all use cases)
2. **credit-card-system-usecase-simple.puml** - PlantUML simplified version (recommended)
3. **credit-card-system-usecase-notitle.puml** - PlantUML without title header (if you see header cut-off)
4. **usecase-diagram.mmd** - Mermaid use case diagram
5. **credit-card-system-usecase.md** - Complete system documentation

### Entity-Relationship Diagrams (Database Schema)
6. **database-erd.puml** - PlantUML ERD (color-coded, detailed)
7. **database-erd.mmd** - Mermaid ERD (GitHub compatible)
8. **DATABASE-SCHEMA.md** - Complete database documentation with SQL

### System Architecture
9. **system-architecture.puml** - High-level system architecture diagram
10. **deployment-diagram.puml** - Infrastructure and deployment architecture
11. **component-diagram.puml** - Transaction service component details
12. **ARCHITECTURE.md** - Complete architecture documentation

### NestJS Implementation
13. **NESTJS-IMPLEMENTATION.md** - Complete NestJS project structure and guide
14. **nestjs-code-examples.md** - Full code examples (modules, services, DTOs, guards)

### Reference Documentation
15. **error-codes.md** - Error codes reference with examples
16. **DIAGRAM-GUIDE.md** - Complete guide to rendering and exporting diagrams
17. **README.md** - This file

## 🎨 How to View the Diagrams

> 📘 **Detailed Guide**: See [DIAGRAM-GUIDE.md](DIAGRAM-GUIDE.md) for complete rendering instructions, troubleshooting, and export options.

### Use Case Diagrams

**PlantUML Versions** (3 options):
- **`-simple.puml`** ⭐ Recommended - Clean, color-coded
- **`-notitle.puml`** - If title is cut off
- **Original `.puml`** - Complete with all details

**Quick View:**
1. Go to http://www.plantuml.com/plantuml/uml/
2. Copy the contents of your chosen `.puml` file
3. Paste and click "Submit"

💡 **Tip**: Start with `-simple.puml` for best results!

### Entity-Relationship Diagram (Database Schema)

**PlantUML ERD** (Color-coded):
1. Go to http://www.plantuml.com/plantuml/uml/
2. Copy contents of `database-erd.puml`
3. Paste and render

**Mermaid ERD** (GitHub/Markdown compatible):
1. Go to https://mermaid.live/
2. Copy contents of `database-erd.mmd`
3. Paste and render

📖 **Complete Database Documentation**: See [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md) for:
- All 13 tables with SQL CREATE statements
- Relationships and foreign keys
- Indexes and performance optimization
- Critical database operations
- Balance integrity checks
- Monitoring queries

### System Architecture Diagrams

**High-Level Architecture** (system-architecture.puml):
1. Go to http://www.plantuml.com/plantuml/uml/
2. Copy contents of `system-architecture.puml`
3. Paste and render

Shows: Frontend → API Gateway → Microservices → Database → External Services

**Deployment Architecture** (deployment-diagram.puml):
1. Go to http://www.plantuml.com/plantuml/uml/
2. Copy contents of `deployment-diagram.puml`
3. Paste and render

Shows: Cloud infrastructure, Kubernetes pods, load balancers, database clusters

**Component Architecture** (component-diagram.puml):
1. Go to http://www.plantuml.com/plantuml/uml/
2. Copy contents of `component-diagram.puml`
3. Paste and render

Shows: Transaction service internal components and flow (~180ms processing)

🏗️ **Complete Architecture Documentation**: See [ARCHITECTURE.md](ARCHITECTURE.md) for:
- Microservices architecture details
- Technology stack for each component
- Scalability and performance strategies
- Security architecture
- Monitoring and observability
- Deployment strategies (CI/CD)
- Cost optimization
- Disaster recovery

## 💻 NestJS Implementation

### Quick Start Guide

📘 **Complete Implementation Guide**: See [NESTJS-IMPLEMENTATION.md](NESTJS-IMPLEMENTATION.md) for:
- Full project structure (70+ files organized by feature)
- Installation and setup instructions
- Technology stack (NestJS 10, Prisma, PostgreSQL, Redis)
- Module organization (Auth, Company, Card, Transaction, etc.)
- Configuration and environment setup
- Testing strategy
- Deployment with Docker

### Code Examples

💾 **Ready-to-use Code**: See [nestjs-code-examples.md](nestjs-code-examples.md) for:
- **Main Application** (`main.ts`, `app.module.ts`)
- **Database Setup** (Prisma configuration, schema)
- **Transaction Module** (Critical path implementation with ~180ms processing)
- **Distributed Lock Service** (Redis-based locking)
- **Guards & Decorators** (JWT auth, RBAC, tenant isolation)
- **DTOs & Validation** (class-validator examples)
- **Error Handling** (Custom filters and exceptions)

### Key Features

**Transaction Processing (Critical)**:
```typescript
// Sub-200ms transaction processing with:
1. Distributed locking (Redis)
2. Database transaction (FOR UPDATE)
3. Balance validation
4. Limit validation
5. Atomic balance deduction
6. Audit trail
7. Lock release

Total: ~180ms average
```

**Multi-Tenancy**:
```typescript
// Automatic tenant isolation:
@Get()
async findAll(@Tenant() companyId: string) {
  return this.service.findAllByCompany(companyId);
}
```

**Role-Based Access Control**:
```typescript
@Roles(Role.COMPANY_ADMIN, Role.AGENT)
@UseGuards(JwtAuthGuard, RolesGuard)
@Post('cards')
async createCard(@Body() dto: CreateCardDto) {
  // Only company admins and agents can access
}
```

### Technology Stack

- **Framework**: NestJS 10.x (Node.js 18+)
- **Language**: TypeScript 5.x
- **Database**: PostgreSQL 14+ with Prisma ORM
- **Cache**: Redis 7+ for sessions and distributed locks
- **Queue**: Bull (Redis-based) for background jobs
- **Auth**: Passport JWT with bcrypt
- **Validation**: class-validator & class-transformer
- **API Docs**: Swagger/OpenAPI
- **Testing**: Jest with supertest

### Installation

```bash
# Clone and install
git clone <repository-url>
cd card-management-platform
npm install

# Setup environment
cp .env.example .env
# Edit .env with your configuration

# Setup database
npx prisma generate
npx prisma migrate dev

# Start development server
npm run start:dev

# View API documentation
# http://localhost:3000/api/docs
```

### VS Code Extensions (Optional)

**For PlantUML:**
1. Install "PlantUML" extension
2. Open any `.puml` file
3. Press `Alt+D` (or `Option+D` on Mac)

**For Mermaid:**
1. Install "Markdown Preview Mermaid Support"
2. View `.mmd` files in markdown preview

### Install Graphviz (Optional - For Local PlantUML Rendering)

If you want to render PlantUML diagrams locally, you can install Graphviz:

**macOS:**
```bash
# Using Homebrew (recommended)
brew install graphviz

# Or using MacPorts
sudo port install graphviz
```

**Linux (Ubuntu/Debian):**
```bash
sudo apt-get install graphviz
```

**Windows:**
- Download from https://graphviz.org/download/
- Or use Chocolatey: `choco install graphviz`

After installation, verify:
```bash
dot -V
```

## 📖 Documentation Structure

### Main Documentation (credit-card-system-usecase.md)

1. **System Overview** - Multi-tenant architecture explanation
2. **Actors** - 5 user roles (Platform Admin, Company Admin, Agent, Member, Merchant)
3. **Use Cases by Actor** - Detailed permissions and capabilities
4. **Transaction Flow** - Complete transaction processing workflow
5. **Key Features**
   - Multi-tenant architecture
   - Role-based access control
   - Security measures
   - Real-time balance management
   - Spending controls
   - Concurrent transaction handling
6. **System Requirements** - Functional and non-functional requirements
7. **Data Integrity Measures** - Balance accuracy and data isolation
8. **API Endpoints** - Complete REST API specification
9. **Data Model** - Database schema with relationships
10. **Error Handling & Logging** - Complete error codes and logging strategy

### Database Schema (DATABASE-SCHEMA.md)

Complete database documentation with:
- **13 Core Tables**: companies, users, cards, transactions, merchants, etc.
- **SQL CREATE Statements**: PostgreSQL schema with constraints
- **Relationships**: Foreign keys and data integrity rules
- **Indexes**: Performance optimization indexes
- **Critical Operations**: Transaction processing with locking
- **Monitoring Queries**: Balance integrity checks, performance metrics

Key Tables:
1. **companies** - Tenant table with master balance pool
2. **users** - Multi-role authentication (platform_admin, company_admin, agent, member)
3. **cards** - Prepaid cards with daily/monthly limits
4. **transactions** - Immutable transaction records with audit trail
5. **balance_history** - Complete audit of all balance changes
6. **merchants** - External webhook senders with security tokens
7. **audit_logs** - System-wide audit trail

### Error Codes Reference (error-codes.md)

- Complete list of error codes with HTTP status codes
- Error response examples in JSON
- Client implementation examples (TypeScript, Python)
- Best practices for error handling

## 🏗️ System Architecture

### Multi-Tenant Structure
```
Platform
├── Company A (Balance Pool: $10,000)
│   ├── Card 1 (Member: John) → Daily: $500, Monthly: $5,000
│   ├── Card 2 (Member: Jane) → Daily: $300, Monthly: $3,000
│   └── Card 3 (Member: Bob) → Daily: $200, Monthly: $2,000
├── Company B (Balance Pool: $20,000)
│   ├── Card 4 (Member: Alice) → Daily: $1,000, Monthly: $10,000
│   └── Card 5 (Member: Charlie) → Daily: $500, Monthly: $5,000
└── Company C (Balance Pool: $50,000)
    └── ... more cards
```

### Transaction Flow
1. Merchant sends transaction via webhook
2. Validate security token
3. Identify company & card (multi-tenant routing)
4. Lock company balance pool
5. Validate balance & limits
6. Approve/Reject
7. Deduct from company balance (if approved)
8. Release lock
9. Send response to merchant

## 🔐 Security Features

- **Webhook Authentication**: Security token validation
- **Multi-Tenant Isolation**: Complete data separation per company
- **Role-Based Access Control**: 5 distinct user roles
- **Database Locking**: Prevents race conditions
- **Audit Trail**: Complete logging of all transactions

## 📊 Key Metrics

- **Performance**: < 200ms transaction processing time
- **Availability**: 99.9% uptime SLA
- **Scalability**: Support 1000+ companies, 10,000+ concurrent transactions
- **Accuracy**: Zero balance discrepancies

## 🚀 Quick Start

### For Platform Administrators
1. Register companies on the platform
2. Monitor system health and all companies
3. Review audit logs

### For Company Administrators
1. Top up company balance
2. Issue cards to employees/members
3. Set daily and monthly spending limits
4. Assign agents to manage cards
5. View transactions and generate reports

### For Company Agents
1. Issue and manage cards (delegated by Company Admin)
2. Set spending limits
3. View transactions

### For Members/Cardholders
1. View card details
2. Check balance
3. Review personal transaction history

### For Merchants
1. Send transaction requests via webhook
2. Include security token in headers
3. Handle approval/rejection responses

## 🔧 Implementation Notes

### Database Requirements
- ACID-compliant database (PostgreSQL recommended)
- Row-level locking support (FOR UPDATE)
- Connection pooling (min: 10, max: 100)

### Concurrency Handling
- Pessimistic locking on company balance
- Lock timeout: 5 seconds
- Retry logic for lock conflicts

### Balance Management
- Company-level balance pools
- Atomic deductions
- Real-time validation
- Integrity checks after every transaction

## 📝 Logging

### Log Levels
- **CRITICAL**: Balance integrity violations, system failures
- **ERROR**: Failed operations, authentication failures
- **WARN**: Rejected transactions (balance/limits)
- **INFO**: Successful transactions, normal operations
- **DEBUG**: Detailed transaction flow

### Log Format
All logs in structured JSON format with:
- Timestamp
- Log level
- Event type
- Transaction/Company/Card IDs
- Relevant details

## 🔍 Monitoring

### Metrics to Track
- Transaction success rate (per company, global)
- Average processing time
- Database lock wait times
- Concurrent transactions per second
- Error rates by code

### Auto-Alerts
- **CRITICAL**: Balance integrity violations → Immediate
- **ERROR**: Failed auth > 10/min → Security team
- **WARN**: DB lock > 5s → DevOps team
- **INFO**: Volume > 1000/min → Scale up

## 📞 Support

For issues or questions about this system:
1. Review the error codes in `error-codes.md`
2. Check the logging section in `credit-card-system-usecase.md`
3. Consult the API endpoints documentation

## 🎯 Next Steps

1. **Development Phase**
   - Implement database schema
   - Build REST API endpoints
   - Implement webhook endpoint
   - Add authentication & authorization

2. **Testing Phase**
   - Unit tests for balance calculations
   - Integration tests for transaction flow
   - Load tests for concurrent transactions
   - Security testing for multi-tenant isolation

3. **Deployment Phase**
   - Set up database with replication
   - Configure connection pooling
   - Implement monitoring and alerts
   - Set up log aggregation

4. **Operations Phase**
   - Monitor transaction success rates
   - Track performance metrics
   - Review audit logs regularly
   - Handle balance integrity alerts

---

**Last Updated**: 2026-01-30
**Version**: 1.0
**System Type**: Multi-Tenant B2B SaaS Platform
