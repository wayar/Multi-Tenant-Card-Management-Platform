import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CompaniesService } from './companies.service';
import { PrismaService } from '@/database/prisma.service';
import { Decimal } from '@prisma/client/runtime/library';
import { createMockPrismaService, MockPrismaService } from '@/test-utils/prisma-mock.helper';

describe('CompaniesService', () => {
  let service: CompaniesService;
  let prismaService: MockPrismaService;

  const mockCompany = {
    id: 'company-123',
    name: 'Test Company',
    balance: new Decimal(10000),
    contactEmail: 'contact@test.com',
    contactPhone: '+1234567890',
    address: '123 Test St',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockPrismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompaniesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<CompaniesService>(CompaniesService);
    prismaService = mockPrismaService;
  });

  describe('create', () => {
    const createDto = {
      name: 'New Company',
      contactEmail: 'new@company.com',
      contactPhone: '+1234567890',
      address: '456 New St',
      initialBalance: 5000,
    };

    it('should successfully create a company with initial balance', async () => {
      const newCompany = {
        ...mockCompany,
        name: createDto.name,
        balance: new Decimal(createDto.initialBalance),
      };

      prismaService.company.create.mockResolvedValue(newCompany as any);
      prismaService.balanceHistory.create.mockResolvedValue({} as any);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.name).toBe(createDto.name);
      expect(prismaService.company.create).toHaveBeenCalledWith({
        data: {
          name: createDto.name,
          balance: createDto.initialBalance,
          contactEmail: createDto.contactEmail,
          contactPhone: createDto.contactPhone,
          address: createDto.address,
        },
      });
      expect(prismaService.balanceHistory.create).toHaveBeenCalledWith({
        data: {
          companyId: newCompany.id,
          changeType: 'TOP_UP',
          amount: createDto.initialBalance,
          balanceBefore: 0,
          balanceAfter: createDto.initialBalance,
          description: 'Initial balance',
        },
      });
    });

    it('should create company without balance history if no initial balance', async () => {
      const dtoNoBalance = { ...createDto, initialBalance: undefined };
      const newCompany = { ...mockCompany, balance: new Decimal(0) };

      prismaService.company.create.mockResolvedValue(newCompany as any);

      const result = await service.create(dtoNoBalance);

      expect(result).toBeDefined();
      expect(prismaService.balanceHistory.create).not.toHaveBeenCalled();
    });

    it('should not create balance history if initial balance is 0', async () => {
      const dtoZeroBalance = { ...createDto, initialBalance: 0 };
      const newCompany = { ...mockCompany, balance: new Decimal(0) };

      prismaService.company.create.mockResolvedValue(newCompany as any);

      await service.create(dtoZeroBalance);

      expect(prismaService.balanceHistory.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all companies with counts', async () => {
      const companies = [
        {
          ...mockCompany,
          _count: { users: 5, cards: 10 },
        },
        {
          ...mockCompany,
          id: 'company-456',
          _count: { users: 3, cards: 7 },
        },
      ];

      prismaService.company.findMany.mockResolvedValue(companies as any);

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      expect(result[0]._count).toBeDefined();
      expect(result[0]._count.users).toBe(5);
      expect(result[0]._count.cards).toBe(10);
      expect(prismaService.company.findMany).toHaveBeenCalledWith({
        where: {},
        include: {
          _count: {
            select: {
              users: true,
              cards: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    });

    it('should filter by isActive when provided', async () => {
      const activeCompanies = [
        { ...mockCompany, _count: { users: 5, cards: 10 } },
      ];

      prismaService.company.findMany.mockResolvedValue(activeCompanies as any);

      await service.findAll(true);

      expect(prismaService.company.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        include: expect.any(Object),
        orderBy: expect.any(Object),
      });
    });
  });

  describe('findOne', () => {
    it('should return company with users, cards, and counts', async () => {
      const companyWithDetails = {
        ...mockCompany,
        users: [
          {
            id: 'user-1',
            fullName: 'User One',
            email: 'user1@test.com',
            role: 'MEMBER',
            isActive: true,
          },
        ],
        cards: [
          {
            id: 'card-1',
            cardNumber: '4000123456789012',
            cardHolderName: 'User One',
            status: 'ACTIVE',
          },
        ],
        _count: {
          users: 1,
          cards: 1,
          balanceHistory: 10,
        },
      };

      prismaService.company.findUnique.mockResolvedValue(companyWithDetails as any);

      const result = await service.findOne('company-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('company-123');
      expect(result.users).toHaveLength(1);
      expect(result.cards).toHaveLength(1);
      expect(result._count.balanceHistory).toBe(10);
    });

    it('should throw error if company not found', async () => {
      prismaService.company.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(BadRequestException);
      await expect(service.findOne('nonexistent')).rejects.toThrow('Company not found');
    });
  });

  describe('update', () => {
    const updateDto = {
      name: 'Updated Company',
      contactEmail: 'updated@company.com',
      contactPhone: '+9876543210',
      address: '789 Updated St',
      isActive: false,
    };

    it('should successfully update company details', async () => {
      const updatedCompany = {
        ...mockCompany,
        ...updateDto,
      };

      prismaService.company.update.mockResolvedValue(updatedCompany as any);

      const result = await service.update('company-123', updateDto);

      expect(result.name).toBe(updateDto.name);
      expect(result.contactEmail).toBe(updateDto.contactEmail);
      expect(result.isActive).toBe(updateDto.isActive);
      expect(prismaService.company.update).toHaveBeenCalledWith({
        where: { id: 'company-123' },
        data: updateDto,
      });
    });
  });

  describe('topUpBalance', () => {
    const topUpDto = {
      amount: 5000,
      reference: 'REF-123',
      description: 'Monthly top-up',
    };

    it('should successfully top up company balance', async () => {
      prismaService.company.findUnique.mockResolvedValue(mockCompany as any);

      prismaService.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          company: {
            update: jest.fn().mockResolvedValue({
              ...mockCompany,
              balance: new Decimal(15000),
            }),
          },
          balanceHistory: {
            create: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const result = await service.topUpBalance('company-123', topUpDto);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Balance topped up successfully');
      expect(result.previousBalance).toBe(10000);
      expect(result.newBalance).toBe(15000);
      expect(result.topUpAmount).toBe(5000);
    });

    it('should throw error if company not found', async () => {
      prismaService.company.findUnique.mockResolvedValue(null);

      await expect(service.topUpBalance('nonexistent', topUpDto)).rejects.toThrow(
        BadRequestException
      );
      await expect(service.topUpBalance('nonexistent', topUpDto)).rejects.toThrow(
        'Company not found'
      );
    });

    it('should create balance history with correct data', async () => {
      prismaService.company.findUnique.mockResolvedValue(mockCompany as any);

      let capturedHistoryData: any;

      prismaService.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          company: {
            update: jest.fn(),
          },
          balanceHistory: {
            create: jest.fn((args: any) => {
              capturedHistoryData = args.data;
              return Promise.resolve({});
            }),
          },
        };
        return callback(mockTx);
      });

      await service.topUpBalance('company-123', topUpDto);

      expect(capturedHistoryData).toEqual({
        companyId: 'company-123',
        changeType: 'TOP_UP',
        amount: expect.any(Decimal),
        balanceBefore: expect.any(Decimal),
        balanceAfter: expect.any(Decimal),
        reference: topUpDto.reference,
        description: topUpDto.description,
      });
    });

    it('should use default description if not provided', async () => {
      const dtoNoDescription = { amount: 1000 };
      prismaService.company.findUnique.mockResolvedValue(mockCompany as any);

      let capturedDescription: string | undefined;

      prismaService.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          company: { update: jest.fn() },
          balanceHistory: {
            create: jest.fn((args: any) => {
              capturedDescription = args.data.description;
              return Promise.resolve({});
            }),
          },
        };
        return callback(mockTx);
      });

      await service.topUpBalance('company-123', dtoNoDescription);

      expect(capturedDescription).toBe('Balance top-up');
    });
  });

  describe('getBalanceHistory', () => {
    it('should return balance history with default limit', async () => {
      const mockHistory = [
        {
          id: 'hist-1',
          companyId: 'company-123',
          changeType: 'TOP_UP',
          amount: new Decimal(5000),
          balanceBefore: new Decimal(10000),
          balanceAfter: new Decimal(15000),
          createdAt: new Date(),
        },
        {
          id: 'hist-2',
          companyId: 'company-123',
          changeType: 'DEDUCTION',
          amount: new Decimal(100),
          balanceBefore: new Decimal(15000),
          balanceAfter: new Decimal(14900),
          createdAt: new Date(),
        },
      ];

      prismaService.balanceHistory.findMany.mockResolvedValue(mockHistory as any);

      const result = await service.getBalanceHistory('company-123');

      expect(result).toHaveLength(2);
      expect(prismaService.balanceHistory.findMany).toHaveBeenCalledWith({
        where: { companyId: 'company-123' },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    });

    it('should respect custom limit', async () => {
      prismaService.balanceHistory.findMany.mockResolvedValue([]);

      await service.getBalanceHistory('company-123', 10);

      expect(prismaService.balanceHistory.findMany).toHaveBeenCalledWith({
        where: { companyId: 'company-123' },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });
    });
  });

  describe('remove', () => {
    it('should soft delete company by setting isActive to false', async () => {
      const deactivatedCompany = { ...mockCompany, isActive: false };
      prismaService.company.update.mockResolvedValue(deactivatedCompany as any);

      const result = await service.remove('company-123');

      expect(result.success).toBe(true);
      expect(result.message).toBe('Company deactivated successfully');
      expect(prismaService.company.update).toHaveBeenCalledWith({
        where: { id: 'company-123' },
        data: { isActive: false },
      });
    });
  });
});
