import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { TransactionProcessorService } from './transaction-processor.service';
import { PrismaService } from '@/database/prisma.service';
import { DistributedLockService } from '@/cache/lock/distributed-lock.service';
import { TransactionStatus, TransactionType, CardStatus } from '@common/enums/status.enum';
import { Decimal } from '@prisma/client/runtime/library';
import { createMockPrismaService, MockPrismaService } from '@/test-utils/prisma-mock.helper';

describe('TransactionProcessorService', () => {
  let service: TransactionProcessorService;
  let prismaService: MockPrismaService;
  let lockService: jest.Mocked<DistributedLockService>;
  let notificationQueue: any;

  const mockCard = {
    id: 'card-123',
    cardNumber: '4000123456789012',
    companyId: 'company-123',
    userId: 'user-123',
    status: CardStatus.ACTIVE,
    dailyLimit: new Decimal(1000),
    monthlyLimit: new Decimal(5000),
    dailySpent: new Decimal(0),
    monthlySpent: new Decimal(0),
    lastResetDaily: new Date(),
    lastResetMonthly: new Date(),
    company: {
      id: 'company-123',
      balance: new Decimal(10000),
    },
    user: {
      id: 'user-123',
      fullName: 'Test User',
      email: 'test@example.com',
    },
  };

  const mockCompany = {
    id: 'company-123',
    balance: new Decimal(10000),
  };

  beforeEach(async () => {
    const mockNotificationQueue = {
      add: jest.fn().mockResolvedValue({}),
    };
    const mockPrismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionProcessorService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: DistributedLockService,
          useValue: {
            acquireLock: jest.fn(),
            releaseLock: jest.fn(),
          },
        },
        {
          provide: 'BullQueue_notifications',
          useValue: mockNotificationQueue,
        },
      ],
    }).compile();

    service = module.get<TransactionProcessorService>(TransactionProcessorService);
    prismaService = mockPrismaService;
    lockService = module.get(DistributedLockService) as jest.Mocked<DistributedLockService>;
    notificationQueue = mockNotificationQueue;
  });

  describe('processTransaction', () => {
    const transactionDto = {
      cardNumber: '4000123456789012',
      amount: 100,
      currency: 'USD',
      transactionType: TransactionType.PURCHASE,
      description: 'Test purchase',
    };

    const merchantId = 'merchant-123';

    it('should successfully process a valid purchase transaction', async () => {
      // Mock card lookup
      prismaService.card.findUnique.mockResolvedValue(mockCard as any);

      // Mock lock acquisition
      lockService.acquireLock.mockResolvedValue(true);

      // Mock database transaction
      const mockTransaction = {
        id: 'tx-123',
        status: TransactionStatus.APPROVED,
      };

      prismaService.runTransaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          company: {
            findUnique: jest.fn().mockResolvedValue(mockCompany),
            update: jest.fn().mockResolvedValue({ ...mockCompany, balance: new Decimal(9900) }),
          },
          card: {
            findUnique: jest.fn().mockResolvedValue(mockCard),
            update: jest.fn().mockResolvedValue(mockCard),
          },
          transaction: {
            create: jest.fn().mockResolvedValue(mockTransaction),
          },
          balanceHistory: {
            create: jest.fn().mockResolvedValue({}),
          },
        };

        return callback(mockTx);
      });

      const result = await service.processTransaction(transactionDto, merchantId);

      expect(result.success).toBe(true);
      expect(result.status).toBe(TransactionStatus.APPROVED);
      expect(result.transactionId).toBe('tx-123');
      expect(result.balance).toBe(9900);
      expect(lockService.acquireLock).toHaveBeenCalledWith('company:company-123');
      expect(lockService.releaseLock).toHaveBeenCalledWith('company:company-123');
      expect(notificationQueue.add).toHaveBeenCalled();
    });

    it('should reject transaction if card not found', async () => {
      prismaService.card.findUnique.mockResolvedValue(null);

      await expect(
        service.processTransaction(transactionDto, merchantId)
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.processTransaction(transactionDto, merchantId)
      ).rejects.toThrow('Card not found');
    });

    it('should reject transaction if card is not active', async () => {
      const inactiveCard = { ...mockCard, status: CardStatus.SUSPENDED };
      prismaService.card.findUnique.mockResolvedValue(inactiveCard as any);

      await expect(
        service.processTransaction(transactionDto, merchantId)
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.processTransaction(transactionDto, merchantId)
      ).rejects.toThrow('Card is suspended');
    });

    it('should reject transaction if lock cannot be acquired', async () => {
      prismaService.card.findUnique.mockResolvedValue(mockCard as any);
      lockService.acquireLock.mockResolvedValue(false);

      await expect(
        service.processTransaction(transactionDto, merchantId)
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.processTransaction(transactionDto, merchantId)
      ).rejects.toThrow('Unable to process transaction, please retry');
    });

    it('should reject transaction with insufficient balance', async () => {
      prismaService.card.findUnique.mockResolvedValue(mockCard as any);
      lockService.acquireLock.mockResolvedValue(true);

      const lowBalanceCompany = { ...mockCompany, balance: new Decimal(50) };

      prismaService.runTransaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          company: {
            findUnique: jest.fn().mockResolvedValue(lowBalanceCompany),
          },
          transaction: {
            create: jest.fn().mockResolvedValue({ id: 'tx-rejected' }),
          },
        };

        return callback(mockTx);
      });

      const result = await service.processTransaction(transactionDto, merchantId);

      expect(result.success).toBe(false);
      expect(result.status).toBe(TransactionStatus.REJECTED);
      expect(result.message).toBe('Insufficient company balance');
      expect(lockService.releaseLock).toHaveBeenCalledWith('company:company-123');
    });

    it('should reject transaction exceeding daily limit', async () => {
      const cardWithHighSpent = {
        ...mockCard,
        dailySpent: new Decimal(950),
      };

      prismaService.card.findUnique.mockResolvedValue(cardWithHighSpent as any);
      lockService.acquireLock.mockResolvedValue(true);

      prismaService.runTransaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          company: {
            findUnique: jest.fn().mockResolvedValue(mockCompany),
          },
          card: {
            findUnique: jest.fn().mockResolvedValue(cardWithHighSpent),
          },
          transaction: {
            create: jest.fn().mockResolvedValue({ id: 'tx-rejected' }),
          },
        };

        return callback(mockTx);
      });

      const result = await service.processTransaction(transactionDto, merchantId);

      expect(result.success).toBe(false);
      expect(result.status).toBe(TransactionStatus.REJECTED);
      expect(result.message).toContain('Daily limit exceeded');
      expect(lockService.releaseLock).toHaveBeenCalledWith('company:company-123');
    });

    it('should reject transaction exceeding monthly limit', async () => {
      const cardWithHighMonthlySpent = {
        ...mockCard,
        monthlySpent: new Decimal(4950),
      };

      prismaService.card.findUnique.mockResolvedValue(cardWithHighMonthlySpent as any);
      lockService.acquireLock.mockResolvedValue(true);

      prismaService.runTransaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          company: {
            findUnique: jest.fn().mockResolvedValue(mockCompany),
          },
          card: {
            findUnique: jest.fn().mockResolvedValue(cardWithHighMonthlySpent),
          },
          transaction: {
            create: jest.fn().mockResolvedValue({ id: 'tx-rejected' }),
          },
        };

        return callback(mockTx);
      });

      const result = await service.processTransaction(transactionDto, merchantId);

      expect(result.success).toBe(false);
      expect(result.status).toBe(TransactionStatus.REJECTED);
      expect(result.message).toContain('Monthly limit exceeded');
      expect(lockService.releaseLock).toHaveBeenCalledWith('company:company-123');
    });

    it('should process refund transaction correctly', async () => {
      const refundDto = {
        ...transactionDto,
        transactionType: TransactionType.REFUND,
      };

      prismaService.card.findUnique.mockResolvedValue(mockCard as any);
      lockService.acquireLock.mockResolvedValue(true);

      const mockTransaction = {
        id: 'tx-refund',
        status: TransactionStatus.APPROVED,
      };

      prismaService.runTransaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          company: {
            findUnique: jest.fn().mockResolvedValue(mockCompany),
            update: jest.fn().mockResolvedValue({ ...mockCompany, balance: new Decimal(10100) }),
          },
          transaction: {
            create: jest.fn().mockResolvedValue(mockTransaction),
          },
          balanceHistory: {
            create: jest.fn().mockResolvedValue({}),
          },
        };

        return callback(mockTx);
      });

      const result = await service.processTransaction(refundDto, merchantId);

      expect(result.success).toBe(true);
      expect(result.status).toBe(TransactionStatus.APPROVED);
      expect(result.balance).toBe(10100); // Balance increased
    });

    it('should release lock even if transaction fails', async () => {
      prismaService.card.findUnique.mockResolvedValue(mockCard as any);
      lockService.acquireLock.mockResolvedValue(true);

      prismaService.runTransaction.mockRejectedValue(new Error('Database error'));

      await expect(
        service.processTransaction(transactionDto, merchantId)
      ).rejects.toThrow('Database error');

      expect(lockService.releaseLock).toHaveBeenCalledWith('company:company-123');
    });
  });
});
