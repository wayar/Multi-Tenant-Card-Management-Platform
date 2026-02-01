# Testing Guide

This document provides information about the unit tests in this project.

## Test Coverage

Comprehensive unit tests have been created for the following services:

### 1. **TransactionProcessorService** (`src/modules/transactions/processing/transaction-processor.service.spec.ts`)
- Tests for successful transaction processing
- Card validation (not found, inactive status)
- Lock acquisition and release
- Balance validation (insufficient funds)
- Card limit validation (daily and monthly limits)
- Refund transaction processing
- Error handling and lock cleanup

### 2. **CardsService** (`src/modules/cards/cards.service.spec.ts`)
- Card creation with validation
- Card number generation
- Finding cards (all, by ID, by user)
- Card updates
- Card suspension and activation
- Notification queue integration
- Card deactivation

### 3. **DistributedLockService** (`src/cache/lock/distributed-lock.service.spec.ts`)
- Lock acquisition (successful and failed)
- Lock release
- Lock status checking
- Custom timeout handling
- Multiple independent locks
- Redis error handling

### 4. **AuthService** (`src/modules/auth/auth.service.spec.ts`)
- User registration (all roles)
- User login with credential validation
- Token generation (access and refresh)
- Token refresh with validation
- User logout
- Password hashing verification
- Role-based validation

### 5. **MerchantsService** (`src/modules/merchants/merchants.service.spec.ts`)
- Merchant creation with auto-generated security tokens
- Finding merchants (all, by ID, filtered by status)
- Merchant updates
- Security token regeneration
- Merchant statistics (transactions, approval rates)
- Soft deletion

### 6. **CompaniesService** (`src/modules/companies/companies.service.spec.ts`)
- Company creation with initial balance
- Finding companies (all, by ID, filtered)
- Company updates
- Balance top-up with transaction history
- Balance history retrieval
- Soft deletion

## Running Tests

### Run All Tests
```bash
npm test
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Run Tests with Coverage
```bash
npm run test:cov
```

### Run Tests in Debug Mode
```bash
npm run test:debug
```

## Test Results

- **Test Suites**: 6 passed
- **Total Tests**: 82 passed
- **Coverage**: All critical business logic covered

## Test Structure

All tests follow the AAA (Arrange-Act-Assert) pattern:

1. **Arrange**: Set up test data and mock dependencies
2. **Act**: Execute the function being tested
3. **Assert**: Verify the expected outcomes

## Mocking Strategy

### PrismaService
Tests use a custom mock helper (`src/test-utils/prisma-mock.helper.ts`) that provides type-safe mocks for all Prisma operations.

### External Dependencies
- **Redis**: Mocked for DistributedLockService tests
- **Bull Queue**: Mocked for notification queue operations
- **bcrypt**: Mocked for password hashing operations
- **JWT**: Mocked for token generation and verification

## Test Configuration

Jest configuration is defined in `package.json`:
- **Root Directory**: `src`
- **Test Pattern**: `*.spec.ts`
- **Transform**: TypeScript via `ts-jest`
- **Module Name Mapper**: Supports path aliases (`@/*`, `@common/*`, etc.)

## Expected Log Output

During test execution, you may see error logs in the console. These are **expected** and are part of testing error scenarios:
- "Failed to queue notification" - Tests notification queue error handling
- "Error refreshing token" - Tests invalid token scenarios
- "Error acquiring/releasing lock" - Tests Redis connection failures

These error logs indicate the error handling code is working correctly.

## Adding New Tests

When adding new tests:

1. Create a new `.spec.ts` file next to the service file
2. Import the mock helper: `import { createMockPrismaService } from '@/test-utils/prisma-mock.helper'`
3. Follow the existing test structure and patterns
4. Test both success and error scenarios
5. Ensure proper cleanup in `afterEach` or `afterAll` hooks

## Continuous Integration

Tests should be run in CI/CD pipelines before deployment:
```bash
npm test -- --ci --coverage --maxWorkers=2
```

## Troubleshooting

### TypeScript Path Aliases Not Resolving
Ensure `moduleNameMapper` in `jest` config matches `paths` in `tsconfig.json`.

### Mock Type Errors
Use the `createMockPrismaService()` helper instead of manually creating mocks.

### Tests Timing Out
Increase Jest timeout in the test file:
```typescript
jest.setTimeout(10000); // 10 seconds
```
