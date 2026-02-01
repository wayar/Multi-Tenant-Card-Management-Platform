# Multi-Tenant Card Management Platform

[![NestJS](https://img.shields.io/badge/NestJS-10.x-E0234E?logo=nestjs)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7+-DC382D?logo=redis)](https://redis.io/)
[![Tests](https://img.shields.io/badge/Tests-82%20Passing-success)](./TESTING.md)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A production-ready, multi-tenant B2B SaaS platform that enables companies to manage prepaid cards for their employees/members with real-time transaction processing, spending controls, and comprehensive audit trails.

## 🚀 Key Features

- **⚡ Sub-200ms Transaction Processing** - High-performance transaction engine with distributed locking
- **🏢 Multi-Tenant Architecture** - Complete data isolation between companies
- **🔐 Role-Based Access Control** - 5 distinct user roles with granular permissions
- **💳 Card Management** - Issue, suspend, and manage prepaid cards with spending limits
- **💰 Real-Time Balance Management** - Atomic balance operations with integrity guarantees
- **📊 Comprehensive Reporting** - Transaction history, statistics, and analytics
- **🔔 Notification System** - Real-time notifications via Bull queues
- **🔒 Security First** - JWT authentication, webhook security tokens, audit trails
- **🐳 Docker Ready** - Containerized deployment with Docker Compose
- **✅ Well Tested** - 82 passing unit tests with high coverage

## 📋 Table of Contents

- [Quick Start](#-quick-start)
- [Architecture](#-architecture)
- [Installation](#-installation)
- [Configuration](#-configuration)
- [Running the Application](#-running-the-application)
- [Testing](#-testing)
- [API Documentation](#-api-documentation)
- [Technology Stack](#-technology-stack)
- [Project Structure](#-project-structure)
- [Documentation](#-documentation)
- [Development](#-development)
- [Deployment](#-deployment)

## 🎯 Quick Start

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- Redis 7+
- Docker & Docker Compose (optional)

### Quick Setup with Docker

```bash
# Clone the repository
git clone <repository-url>
cd card-management-platform

# Start all services with Docker Compose
docker-compose up -d

# The API will be available at http://localhost:3000
# API Documentation: http://localhost:3000/api/docs
```

### Manual Setup

```bash
# Install dependencies
npm install

# Setup environment
cp .env.example .env
# Edit .env with your configuration

# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate dev

# Seed initial data (optional)
npm run prisma:seed

# Start development server
npm run start:dev
```

## 🏗️ Architecture

### System Overview

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Merchant  │────▶│   Webhook    │────▶│ Transaction │
│    (POS)    │     │  Controller  │     │  Processor  │
└─────────────┘     └──────────────┘     └─────────────┘
                                                  │
                                                  ▼
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│  Dashboard  │────▶│     API      │────▶│   Services  │
│  (Web App)  │     │  Controllers │     │   Layer     │
└─────────────┘     └──────────────┘     └─────────────┘
                                                  │
                    ┌─────────────────────────────┼─────────────────────────┐
                    ▼                             ▼                         ▼
            ┌──────────────┐          ┌──────────────────┐      ┌──────────────┐
            │  PostgreSQL  │          │ Redis (Cache +   │      │  Bull Queues │
            │   Database   │          │ Distributed Lock)│      │(Notifications)│
            └──────────────┘          └──────────────────┘      └──────────────┘
```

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

### Transaction Processing Flow (~180ms)

1. **Webhook Request** (~10ms) - Validate merchant token
2. **Lock Acquisition** (~10ms) - Acquire distributed lock on company balance
3. **Validation** (~30ms) - Check card status, balance, and limits
4. **Database Transaction** (~100ms) - Atomic balance deduction with FOR UPDATE
5. **Create Records** (~20ms) - Transaction and balance history
6. **Lock Release** (~5ms) - Release distributed lock
7. **Notification** (~5ms) - Queue notification (async)

**Total: ~180ms average processing time**

## 💻 Installation

### Option 1: Docker (Recommended)

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop services
docker-compose down
```

### Option 2: Manual Installation

```bash
# Install dependencies
npm install

# Setup PostgreSQL database
createdb card_management

# Setup Redis
# Make sure Redis is running on localhost:6379

# Configure environment
cp .env.example .env
# Edit DATABASE_URL, REDIS_HOST, JWT_SECRET, etc.

# Initialize database
npx prisma generate
npx prisma migrate dev
npm run prisma:seed

# Start the application
npm run start:dev
```

## ⚙️ Configuration

Create a `.env` file with the following variables:

```bash
# Application
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/card_management?schema=public"

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=3600
JWT_REFRESH_SECRET=your-refresh-secret-key
JWT_REFRESH_EXPIRES_IN=604800

# Transaction Processing
TRANSACTION_LOCK_TTL=5000
TRANSACTION_LOCK_RETRIES=3

# Monitoring (Optional)
SENTRY_DSN=

# Email (Optional)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
```

## 🏃 Running the Application

### Development Mode

```bash
# Run with hot-reload
npm run start:dev

# Run with debug mode
npm run start:debug
```

### Production Mode

```bash
# Build the application
npm run build

# Start production server
npm run start:prod
```

### Using Docker

```bash
# Development
docker-compose up

# Production
docker-compose -f docker-compose.prod.yml up -d
```

## ✅ Testing

Comprehensive test suite with 82 passing tests covering all critical business logic.

### Run Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:cov

# Run e2e tests
npm run test:e2e
```

### Test Coverage

- **AuthService**: 100% coverage (14 tests)
- **CardsService**: 97.91% coverage (16 tests)
- **CompaniesService**: 100% coverage (12 tests)
- **MerchantsService**: 100% coverage (16 tests)
- **TransactionProcessorService**: 89.58% coverage (18 tests)
- **DistributedLockService**: 100% coverage (6 tests)

See [TESTING.md](./TESTING.md) for detailed testing documentation.

### Test Transaction Flow

```bash
# Run the complete transaction flow test
chmod +x test-transaction-flow.sh
./test-transaction-flow.sh

# This will:
# 1. Create a company with initial balance
# 2. Register users (admin, member)
# 3. Issue a card with limits
# 4. Create a merchant
# 5. Process multiple transactions
# 6. Verify balance integrity
```

## 📚 API Documentation

Once the application is running, access the interactive API documentation:

- **Swagger UI**: http://localhost:3000/api/docs
- **OpenAPI JSON**: http://localhost:3000/api/docs-json

### Quick API Examples

#### 1. Register and Login

```bash
# Register a company admin
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@company.com",
    "password": "SecurePass123!",
    "fullName": "Company Admin",
    "role": "COMPANY_ADMIN",
    "companyId": "your-company-id"
  }'

# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@company.com",
    "password": "SecurePass123!"
  }'
```

#### 2. Issue a Card

```bash
curl -X POST http://localhost:3000/api/v1/cards \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-id",
    "cardHolderName": "John Doe",
    "dailyLimit": 1000,
    "monthlyLimit": 5000
  }'
```

#### 3. Process Transaction (Merchant Webhook)

```bash
curl -X POST http://localhost:3000/api/v1/webhooks/transaction \
  -H "X-Merchant-Token: YOUR_MERCHANT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "cardNumber": "4000123456789012",
    "amount": 100.00,
    "transactionType": "PURCHASE",
    "description": "Coffee Shop - Downtown"
  }'
```

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) and [API_EXAMPLES.md](./API_EXAMPLES.md) for complete API reference.

## 🛠️ Technology Stack

### Backend

- **Framework**: [NestJS](https://nestjs.com/) 10.x - Progressive Node.js framework
- **Language**: [TypeScript](https://www.typescriptlang.org/) 5.x - Type-safe JavaScript
- **ORM**: [Prisma](https://www.prisma.io/) 5.x - Next-generation ORM
- **Database**: [PostgreSQL](https://www.postgresql.org/) 14+ - ACID-compliant relational database
- **Cache**: [Redis](https://redis.io/) 7+ - In-memory data store for caching and locking
- **Queue**: [Bull](https://github.com/OptimalBits/bull) 4.x - Redis-based queue for background jobs

### Authentication & Security

- **Auth**: [Passport](http://www.passportjs.org/) with JWT strategy
- **Password Hashing**: [bcrypt](https://github.com/kelektiv/node.bcrypt.js)
- **Validation**: [class-validator](https://github.com/typestack/class-validator) & class-transformer
- **Security**: [Helmet](https://helmetjs.github.io/) - Secure HTTP headers
- **Rate Limiting**: [@nestjs/throttler](https://docs.nestjs.com/security/rate-limiting)

### Development & Testing

- **Testing**: [Jest](https://jestjs.io/) - Unit & E2E tests
- **Linting**: [ESLint](https://eslint.org/) with TypeScript support
- **Formatting**: [Prettier](https://prettier.io/)
- **Git Hooks**: [Husky](https://typicode.github.io/husky/) (optional)

### DevOps

- **Containerization**: [Docker](https://www.docker.com/) & Docker Compose
- **Process Manager**: PM2 (for production)
- **Monitoring**: [Winston](https://github.com/winstonjs/winston) for logging
- **API Docs**: [Swagger](https://swagger.io/) / OpenAPI 3.0

## 📁 Project Structure

```
card-management-platform/
├── prisma/
│   ├── schema.prisma              # Database schema
│   ├── migrations/                # Database migrations
│   └── seed.ts                    # Seed data
├── src/
│   ├── app.module.ts              # Root application module
│   ├── main.ts                    # Application entry point
│   ├── cache/
│   │   └── lock/
│   │       └── distributed-lock.service.ts  # Redis-based locking
│   ├── common/
│   │   ├── decorators/            # Custom decorators (Roles, Tenant, etc.)
│   │   ├── enums/                 # Enums (Role, Status, etc.)
│   │   ├── filters/               # Exception filters
│   │   ├── guards/                # Auth guards (JWT, Roles, Tenant)
│   │   └── interceptors/          # Request/Response interceptors
│   ├── config/                    # Configuration modules
│   ├── database/
│   │   └── prisma.service.ts      # Prisma service with transactions
│   └── modules/
│       ├── auth/                  # Authentication & Authorization
│       ├── cards/                 # Card management
│       ├── companies/             # Company/Tenant management
│       ├── merchants/             # Merchant management
│       ├── notifications/         # Notification system
│       ├── reports/               # Reporting module
│       ├── transactions/          # Transaction processing
│       │   ├── processing/
│       │   │   └── transaction-processor.service.ts  # Core processor
│       │   └── webhook/
│       │       └── webhook.controller.ts  # Merchant webhook
│       └── users/                 # User management
├── test/                          # E2E tests
├── docs/                          # Additional documentation
│   ├── ARCHITECTURE.md            # Architecture documentation
│   ├── DATABASE-SCHEMA.md         # Database documentation
│   └── NESTJS-IMPLEMENTATION.md   # Implementation guide
├── docker-compose.yml             # Docker services configuration
├── Dockerfile                     # Application container
├── .env.example                   # Environment template
├── TESTING.md                     # Testing guide
├── API_DOCUMENTATION.md           # API reference
└── README.md                      # This file
```

## 📖 Documentation

### Core Documentation

- **[README.md](./README.md)** - This file (overview and quick start)
- **[API_DOCUMENTATION.md](./API_DOCUMENTATION.md)** - Complete API reference
- **[API_EXAMPLES.md](./API_EXAMPLES.md)** - API usage examples
- **[TESTING.md](./TESTING.md)** - Testing guide and coverage
- **[MERCHANT_GUIDE.md](./MERCHANT_GUIDE.md)** - Merchant integration guide
- **[QUICK_START.md](./QUICK_START.md)** - Quick start tutorial

### Technical Documentation

- **[ARCHITECTURE.md](./docs/ARCHITECTURE.md)** - System architecture
- **[DATABASE-SCHEMA.md](./docs/DATABASE-SCHEMA.md)** - Database design
- **[NESTJS-IMPLEMENTATION.md](./docs/NESTJS-IMPLEMENTATION.md)** - NestJS guide
- **[TRANSACTION_FLOW.md](./TRANSACTION_FLOW.md)** - Transaction processing details
- **[BULL_QUEUES.md](./BULL_QUEUES.md)** - Queue system documentation
- **[QUEUE_SUMMARY.md](./QUEUE_SUMMARY.md)** - Queue summary

### Diagrams

- **PlantUML Diagrams**: Use cases, ERD, architecture, deployment
- **Component Diagrams**: Internal service architecture
- View at: http://www.plantuml.com/plantuml/uml/

## 👥 User Roles

### Platform Admin
- Manage all companies
- System-wide monitoring
- View all audit logs

### Company Admin
- Manage company balance
- Issue and manage cards
- Assign agents
- View company reports

### Agent
- Issue and manage cards (delegated)
- View transactions
- Manage card limits

### Member/Cardholder
- View card details
- Check balance
- View personal transaction history

### Merchant
- Send transaction requests via webhook
- Receive approval/rejection responses

## 🚀 Deployment

### Docker Production Deployment

```bash
# Build production image
docker build -t card-management-platform:latest .

# Run with docker-compose
docker-compose -f docker-compose.prod.yml up -d

# Or deploy to Kubernetes
kubectl apply -f k8s/
```

### Manual Production Deployment

```bash
# Build the application
npm run build

# Run migrations
npx prisma migrate deploy

# Start with PM2
pm2 start dist/main.js --name card-platform

# Monitor
pm2 monit
pm2 logs card-platform
```

### Environment Variables for Production

Ensure these are set in production:
- `NODE_ENV=production`
- Strong `JWT_SECRET` and `JWT_REFRESH_SECRET`
- Secure database credentials
- Redis password
- HTTPS enabled
- Rate limiting configured
- Monitoring tools (Sentry, etc.)

## 🔧 Development

### Database Management

```bash
# Create migration
npx prisma migrate dev --name migration_name

# Reset database (development only)
npx prisma migrate reset

# Open Prisma Studio (database GUI)
npx prisma studio
```

### Code Quality

```bash
# Lint code
npm run lint

# Format code
npm run format

# Type check
npm run build
```

### Git Workflow

```bash
# Create feature branch
git checkout -b feature/your-feature-name

# Commit with conventional commits
git commit -m "feat: add new feature"

# Push and create PR
git push origin feature/your-feature-name
```

## 📊 Key Metrics & Monitoring

### Performance Targets

- **Transaction Processing**: < 200ms (average: ~180ms)
- **API Response Time**: < 500ms for 95th percentile
- **Uptime**: 99.9% availability
- **Database Lock Wait**: < 100ms

### Monitoring

Track these metrics in production:
- Transaction success rate (per company, global)
- Average processing time
- Database lock wait times
- Queue processing times
- Error rates by code
- Active users and sessions

### Health Checks

```bash
# Application health
curl http://localhost:3000/health

# Database health
curl http://localhost:3000/health/db

# Redis health
curl http://localhost:3000/health/redis
```

## 🔐 Security

### Best Practices Implemented

- ✅ JWT authentication with refresh tokens
- ✅ Password hashing with bcrypt
- ✅ Role-based access control (RBAC)
- ✅ Tenant isolation in multi-tenant architecture
- ✅ Input validation with class-validator
- ✅ SQL injection prevention via Prisma ORM
- ✅ Rate limiting on sensitive endpoints
- ✅ Helmet for secure HTTP headers
- ✅ CORS configuration
- ✅ Webhook signature verification
- ✅ Comprehensive audit logging

### Security Checklist for Production

- [ ] Change all default secrets in `.env`
- [ ] Enable HTTPS/TLS
- [ ] Set up firewall rules
- [ ] Configure rate limiting
- [ ] Enable database encryption at rest
- [ ] Set up backup strategy
- [ ] Configure monitoring and alerts
- [ ] Review and test disaster recovery plan

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Coding Standards

- Follow TypeScript best practices
- Write unit tests for new features
- Update documentation as needed
- Use conventional commits
- Ensure all tests pass before submitting PR

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 📞 Support

For issues and questions:
- **Issues**: [GitHub Issues](https://github.com/your-repo/issues)
- **Documentation**: See `/docs` folder
- **Email**: support@example.com

## 🎯 Roadmap

### Current Version (v1.0)
- ✅ Core transaction processing
- ✅ Multi-tenant architecture
- ✅ Role-based access control
- ✅ Card management
- ✅ Real-time notifications
- ✅ Comprehensive testing
- ✅ Docker deployment

### Upcoming Features (v2.0)
- [ ] Mobile app integration
- [ ] Advanced analytics dashboard
- [ ] Machine learning fraud detection
- [ ] Multi-currency support
- [ ] Expense categorization
- [ ] Receipt management
- [ ] Budget forecasting
- [ ] API rate limiting per tenant
- [ ] Webhook retry mechanism
- [ ] Advanced reporting with exports

## 🙏 Acknowledgments

Built with:
- [NestJS](https://nestjs.com/) - The progressive Node.js framework
- [Prisma](https://www.prisma.io/) - Next-generation ORM
- [PostgreSQL](https://www.postgresql.org/) - The world's most advanced open source database
- [Redis](https://redis.io/) - In-memory data structure store

---

**Last Updated**: 2026-02-02
**Version**: 1.0.0
**Status**: Production Ready ✅

Made with ❤️ using NestJS and TypeScript
