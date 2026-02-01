import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { MerchantsService } from './merchants.service';
import { PrismaService } from '@/database/prisma.service';
import { Decimal } from '@prisma/client/runtime/library';
import { createMockPrismaService, MockPrismaService } from '@/test-utils/prisma-mock.helper';

describe('MerchantsService', () => {
  let service: MerchantsService;
  let prismaService: MockPrismaService;

  const mockMerchant = {
    id: 'merchant-123',
    name: 'Test Merchant',
    webhookUrl: 'https://merchant.example.com/webhook',
    securityToken: 'mch_live_abc123def456',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockPrismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MerchantsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<MerchantsService>(MerchantsService);
    prismaService = mockPrismaService;
  });

  describe('create', () => {
    const createDto = {
      name: 'New Merchant',
      webhookUrl: 'https://new-merchant.com/webhook',
    };

    it('should successfully create a merchant with auto-generated token', async () => {
      prismaService.merchant.create.mockResolvedValue(mockMerchant as any);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.name).toBe(mockMerchant.name);
      expect(prismaService.merchant.create).toHaveBeenCalledWith({
        data: {
          name: createDto.name,
          webhookUrl: createDto.webhookUrl,
          securityToken: expect.stringMatching(/^mch_live_[a-f0-9]{64}$/),
          isActive: true,
        },
      });
    });

    it('should generate unique security token with correct format', async () => {
      let capturedToken: string | undefined;
      prismaService.merchant.create.mockImplementation((args: any) => {
        capturedToken = args.data.securityToken;
        return Promise.resolve(mockMerchant as any);
      });

      await service.create(createDto);

      expect(capturedToken).toBeDefined();
      expect(capturedToken).toMatch(/^mch_live_[a-f0-9]{64}$/);
      expect(capturedToken!.length).toBe(73); // 'mch_live_' (9) + 64 hex chars
    });

    it('should generate different tokens for different merchants', async () => {
      const tokens: string[] = [];

      prismaService.merchant.create.mockImplementation((args: any) => {
        tokens.push(args.data.securityToken);
        return Promise.resolve(mockMerchant as any);
      });

      await service.create(createDto);
      await service.create(createDto);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).not.toBe(tokens[1]);
    });
  });

  describe('findAll', () => {
    it('should return all merchants with transaction count', async () => {
      const merchantsWithCount = [
        { ...mockMerchant, _count: { transactions: 10 } },
        { ...mockMerchant, id: 'merchant-456', _count: { transactions: 5 } },
      ];

      prismaService.merchant.findMany.mockResolvedValue(merchantsWithCount as any);

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      expect(result[0].transactionCount).toBe(10);
      expect(result[1].transactionCount).toBe(5);
      expect(result[0]._count).toBeUndefined();
      expect(prismaService.merchant.findMany).toHaveBeenCalledWith({
        where: {},
        include: {
          _count: {
            select: {
              transactions: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    });

    it('should filter by isActive when provided', async () => {
      const activeMerchants = [
        { ...mockMerchant, isActive: true, _count: { transactions: 5 } },
      ];

      prismaService.merchant.findMany.mockResolvedValue(activeMerchants as any);

      const result = await service.findAll(true);

      expect(result).toHaveLength(1);
      expect(result[0].isActive).toBe(true);
      expect(prismaService.merchant.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        include: expect.any(Object),
        orderBy: expect.any(Object),
      });
    });

    it('should return inactive merchants when isActive is false', async () => {
      const inactiveMerchants = [
        { ...mockMerchant, isActive: false, _count: { transactions: 0 } },
      ];

      prismaService.merchant.findMany.mockResolvedValue(inactiveMerchants as any);

      const result = await service.findAll(false);

      expect(result).toHaveLength(1);
      expect(result[0].isActive).toBe(false);
    });
  });

  describe('findOne', () => {
    it('should return merchant with transaction count', async () => {
      const merchantWithCount = {
        ...mockMerchant,
        _count: { transactions: 15 },
      };

      prismaService.merchant.findUnique.mockResolvedValue(merchantWithCount as any);

      const result = await service.findOne('merchant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('merchant-123');
      expect(result.transactionCount).toBe(15);
      expect(result._count).toBeUndefined();
    });

    it('should throw error if merchant not found', async () => {
      prismaService.merchant.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(BadRequestException);
      await expect(service.findOne('nonexistent')).rejects.toThrow('Merchant not found');
    });
  });

  describe('update', () => {
    const updateDto = {
      name: 'Updated Merchant',
      webhookUrl: 'https://updated.com/webhook',
      isActive: false,
    };

    it('should successfully update merchant details', async () => {
      const updatedMerchant = {
        ...mockMerchant,
        ...updateDto,
      };

      prismaService.merchant.update.mockResolvedValue(updatedMerchant as any);

      const result = await service.update('merchant-123', updateDto);

      expect(result.name).toBe(updateDto.name);
      expect(result.webhookUrl).toBe(updateDto.webhookUrl);
      expect(result.isActive).toBe(updateDto.isActive);
      expect(prismaService.merchant.update).toHaveBeenCalledWith({
        where: { id: 'merchant-123' },
        data: updateDto,
      });
    });

    it('should handle partial updates', async () => {
      const partialUpdate = { name: 'New Name' };
      const updatedMerchant = { ...mockMerchant, name: 'New Name' };

      prismaService.merchant.update.mockResolvedValue(updatedMerchant as any);

      const result = await service.update('merchant-123', partialUpdate);

      expect(result.name).toBe('New Name');
    });
  });

  describe('regenerateToken', () => {
    it('should successfully regenerate security token', async () => {
      prismaService.merchant.findUnique.mockResolvedValue(mockMerchant as any);

      let capturedToken: string | undefined;
      prismaService.merchant.update.mockImplementation((args: any) => {
        capturedToken = args.data.securityToken;
        return Promise.resolve({
          ...mockMerchant,
          securityToken: capturedToken,
        } as any);
      });

      const result = await service.regenerateToken('merchant-123');

      expect(result.success).toBe(true);
      expect(result.message).toBe('Security token regenerated successfully');
      expect(capturedToken).toBeDefined();
      expect(capturedToken).toMatch(/^mch_live_[a-f0-9]{64}$/);
      expect(result.merchant.securityToken).toMatch(/^mch_live_[a-f0-9]{64}$/);
    });

    it('should throw error if merchant not found', async () => {
      prismaService.merchant.findUnique.mockResolvedValue(null);

      await expect(service.regenerateToken('nonexistent')).rejects.toThrow(BadRequestException);
      await expect(service.regenerateToken('nonexistent')).rejects.toThrow('Merchant not found');
    });

    it('should generate a different token than the current one', async () => {
      prismaService.merchant.findUnique.mockResolvedValue(mockMerchant as any);

      let newToken: string | undefined;
      prismaService.merchant.update.mockImplementation((args: any) => {
        newToken = args.data.securityToken;
        return Promise.resolve({ ...mockMerchant, securityToken: newToken } as any);
      });

      await service.regenerateToken('merchant-123');

      expect(newToken).toBeDefined();
      expect(newToken).not.toBe(mockMerchant.securityToken);
    });
  });

  describe('remove', () => {
    it('should soft delete merchant by setting isActive to false', async () => {
      const deactivatedMerchant = { ...mockMerchant, isActive: false };
      prismaService.merchant.update.mockResolvedValue(deactivatedMerchant as any);

      const result = await service.remove('merchant-123');

      expect(result.success).toBe(true);
      expect(result.message).toBe('Merchant deactivated successfully');
      expect(prismaService.merchant.update).toHaveBeenCalledWith({
        where: { id: 'merchant-123' },
        data: { isActive: false },
      });
    });
  });

  describe('getStatistics', () => {
    it('should return comprehensive merchant statistics', async () => {
      prismaService.merchant.findUnique.mockResolvedValue(mockMerchant as any);
      prismaService.transaction.count
        .mockResolvedValueOnce(100) // total
        .mockResolvedValueOnce(85) // approved
        .mockResolvedValueOnce(15); // rejected
      prismaService.transaction.aggregate.mockResolvedValue({
        _sum: { amount: new Decimal(5000) },
      } as any);

      const result = await service.getStatistics('merchant-123');

      expect(result).toEqual({
        merchantId: 'merchant-123',
        merchantName: 'Test Merchant',
        totalTransactions: 100,
        approvedTransactions: 85,
        rejectedTransactions: 15,
        totalVolume: expect.any(Decimal),
        approvalRate: '85.00%',
      });
    });

    it('should handle merchant with no transactions', async () => {
      prismaService.merchant.findUnique.mockResolvedValue(mockMerchant as any);
      prismaService.transaction.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      prismaService.transaction.aggregate.mockResolvedValue({
        _sum: { amount: null },
      } as any);

      const result = await service.getStatistics('merchant-123');

      expect(result.totalTransactions).toBe(0);
      expect(result.approvedTransactions).toBe(0);
      expect(result.rejectedTransactions).toBe(0);
      expect(result.totalVolume).toBe(0);
      expect(result.approvalRate).toBe('0%');
    });

    it('should calculate correct approval rate', async () => {
      prismaService.merchant.findUnique.mockResolvedValue(mockMerchant as any);
      prismaService.transaction.count
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(30) // approved
        .mockResolvedValueOnce(20); // rejected
      prismaService.transaction.aggregate.mockResolvedValue({
        _sum: { amount: new Decimal(1500) },
      } as any);

      const result = await service.getStatistics('merchant-123');

      expect(result.approvalRate).toBe('60.00%');
    });

    it('should throw error if merchant not found', async () => {
      prismaService.merchant.findUnique.mockResolvedValue(null);

      await expect(service.getStatistics('nonexistent')).rejects.toThrow(BadRequestException);
      await expect(service.getStatistics('nonexistent')).rejects.toThrow('Merchant not found');
    });
  });
});
