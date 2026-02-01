import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CardsService } from './cards.service';
import { PrismaService } from '@/database/prisma.service';
import { CardStatus } from '@common/enums/status.enum';
import { Decimal } from '@prisma/client/runtime/library';
import { createMockPrismaService, MockPrismaService } from '@/test-utils/prisma-mock.helper';

describe('CardsService', () => {
  let service: CardsService;
  let prismaService: MockPrismaService;
  let notificationQueue: any;

  const mockUser = {
    id: 'user-123',
    email: 'user@test.com',
    fullName: 'Test User',
    companyId: 'company-123',
  };

  const mockCard = {
    id: 'card-123',
    cardNumber: '4000123456789012',
    cardHolderName: 'Test User',
    companyId: 'company-123',
    userId: 'user-123',
    dailyLimit: new Decimal(1000),
    monthlyLimit: new Decimal(5000),
    dailySpent: new Decimal(0),
    monthlySpent: new Decimal(0),
    status: CardStatus.ACTIVE,
    expiryDate: new Date('2027-12-31'),
    createdAt: new Date(),
    user: {
      fullName: 'Test User',
      email: 'user@test.com',
    },
    company: {
      name: 'Test Company',
    },
  };

  beforeEach(async () => {
    const mockNotificationQueue = {
      add: jest.fn().mockResolvedValue({}),
    };
    const mockPrismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CardsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: 'BullQueue_notifications',
          useValue: mockNotificationQueue,
        },
      ],
    }).compile();

    service = module.get<CardsService>(CardsService);
    prismaService = mockPrismaService;
    notificationQueue = mockNotificationQueue;
  });

  describe('create', () => {
    const createCardDto = {
      userId: 'user-123',
      cardHolderName: 'Test User',
      dailyLimit: 1000,
      monthlyLimit: 5000,
    };

    it('should successfully create a card for a valid user', async () => {
      prismaService.user.findFirst.mockResolvedValue(mockUser as any);
      prismaService.card.create.mockResolvedValue(mockCard as any);

      const result = await service.create(createCardDto, 'company-123');

      expect(result).toBeDefined();
      expect(result.cardNumber).toBeDefined();
      expect(result.cardNumber).toMatch(/^4000\d{12}$/);
      expect(prismaService.user.findFirst).toHaveBeenCalledWith({
        where: {
          id: createCardDto.userId,
          companyId: 'company-123',
        },
      });
      expect(prismaService.card.create).toHaveBeenCalled();
    });

    it('should throw error if user not found', async () => {
      prismaService.user.findFirst.mockResolvedValue(null);

      await expect(
        service.create(createCardDto, 'company-123')
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.create(createCardDto, 'company-123')
      ).rejects.toThrow('User not found or does not belong to this company');
    });

    it('should throw error if user belongs to different company', async () => {
      const differentCompanyUser = { ...mockUser, companyId: 'different-company' };
      prismaService.user.findFirst.mockResolvedValue(null);

      await expect(
        service.create(createCardDto, 'company-123')
      ).rejects.toThrow(BadRequestException);
    });

    it('should generate card with 16 digits starting with 4000', async () => {
      prismaService.user.findFirst.mockResolvedValue(mockUser as any);
      prismaService.card.create.mockResolvedValue(mockCard as any);

      const result = await service.create(createCardDto, 'company-123');

      expect(result.cardNumber).toHaveLength(16);
      expect(result.cardNumber).toMatch(/^4000/);
    });

    it('should set expiry date 3 years in the future', async () => {
      prismaService.user.findFirst.mockResolvedValue(mockUser as any);

      let capturedExpiryDate: Date | undefined;
      prismaService.card.create.mockImplementation((args: any) => {
        capturedExpiryDate = args.data.expiryDate;
        return Promise.resolve(mockCard as any);
      });

      await service.create(createCardDto, 'company-123');

      expect(capturedExpiryDate).toBeDefined();
      const now = new Date();
      const expectedYear = now.getFullYear() + 3;
      expect(capturedExpiryDate!.getFullYear()).toBe(expectedYear);
    });
  });

  describe('findAll', () => {
    it('should return all cards for a specific company', async () => {
      const mockCards = [mockCard, { ...mockCard, id: 'card-456' }];
      prismaService.card.findMany.mockResolvedValue(mockCards as any);

      const result = await service.findAll('company-123');

      expect(result).toHaveLength(2);
      expect(prismaService.card.findMany).toHaveBeenCalledWith({
        where: { companyId: 'company-123' },
        include: {
          user: { select: { fullName: true, email: true } },
          company: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return all cards when no company filter provided', async () => {
      const mockCards = [mockCard];
      prismaService.card.findMany.mockResolvedValue(mockCards as any);

      const result = await service.findAll();

      expect(result).toHaveLength(1);
      expect(prismaService.card.findMany).toHaveBeenCalledWith({
        where: {},
        include: {
          user: { select: { fullName: true, email: true } },
          company: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findOne', () => {
    it('should return card details with user and company info', async () => {
      const cardWithDetails = {
        ...mockCard,
        user: {
          fullName: 'Test User',
          email: 'user@test.com',
          phoneNumber: '+1234567890',
        },
        company: {
          name: 'Test Company',
          balance: new Decimal(10000),
        },
        transactions: [],
      };

      prismaService.card.findUnique.mockResolvedValue(cardWithDetails as any);

      const result = await service.findOne('card-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('card-123');
      expect(prismaService.card.findUnique).toHaveBeenCalledWith({
        where: { id: 'card-123' },
        include: {
          user: {
            select: { fullName: true, email: true, phoneNumber: true },
          },
          company: {
            select: { name: true, balance: true },
          },
          transactions: {
            take: 10,
            orderBy: { processedAt: 'desc' },
          },
        },
      });
    });

    it('should throw error if card not found', async () => {
      prismaService.card.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(BadRequestException);
      await expect(service.findOne('nonexistent')).rejects.toThrow('Card not found');
    });
  });

  describe('findByUser', () => {
    it('should return all cards for a specific user', async () => {
      const userCards = [mockCard, { ...mockCard, id: 'card-456' }];
      prismaService.card.findMany.mockResolvedValue(userCards as any);

      const result = await service.findByUser('user-123');

      expect(result).toHaveLength(2);
      expect(prismaService.card.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-123' },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('update', () => {
    const updateDto = {
      dailyLimit: 2000,
      monthlyLimit: 10000,
      status: CardStatus.ACTIVE,
    };

    it('should successfully update card limits and status', async () => {
      const updatedCard = { ...mockCard, ...updateDto };
      prismaService.card.update.mockResolvedValue(updatedCard as any);

      const result = await service.update('card-123', updateDto);

      expect(result).toBeDefined();
      expect(prismaService.card.update).toHaveBeenCalledWith({
        where: { id: 'card-123' },
        data: updateDto,
      });
    });
  });

  describe('suspend', () => {
    it('should suspend a card and queue notification', async () => {
      const suspendedCard = {
        ...mockCard,
        status: CardStatus.SUSPENDED,
        user: { id: 'user-123' },
      };
      prismaService.card.update.mockResolvedValue(suspendedCard as any);

      const result = await service.suspend('card-123');

      expect(result.success).toBe(true);
      expect(result.message).toBe('Card suspended successfully');
      expect(prismaService.card.update).toHaveBeenCalledWith({
        where: { id: 'card-123' },
        data: { status: CardStatus.SUSPENDED },
        include: { user: { select: { id: true } } },
      });
      expect(notificationQueue.add).toHaveBeenCalledWith(
        'card-status-change',
        expect.objectContaining({
          userId: 'user-123',
          cardId: 'card-123',
          status: 'SUSPENDED',
        })
      );
    });

    it('should handle notification queue failure gracefully', async () => {
      const suspendedCard = {
        ...mockCard,
        status: CardStatus.SUSPENDED,
        user: { id: 'user-123' },
      };
      prismaService.card.update.mockResolvedValue(suspendedCard as any);
      notificationQueue.add.mockRejectedValue(new Error('Queue error'));

      // Should not throw even if notification fails
      const result = await service.suspend('card-123');

      expect(result.success).toBe(true);
    });
  });

  describe('activate', () => {
    it('should activate a card and queue notification', async () => {
      const activatedCard = {
        ...mockCard,
        status: CardStatus.ACTIVE,
        user: { id: 'user-123' },
      };
      prismaService.card.update.mockResolvedValue(activatedCard as any);

      const result = await service.activate('card-123');

      expect(result.success).toBe(true);
      expect(result.message).toBe('Card activated successfully');
      expect(prismaService.card.update).toHaveBeenCalledWith({
        where: { id: 'card-123' },
        data: { status: CardStatus.ACTIVE },
        include: { user: { select: { id: true } } },
      });
      expect(notificationQueue.add).toHaveBeenCalledWith(
        'card-status-change',
        expect.objectContaining({
          userId: 'user-123',
          cardId: 'card-123',
          status: 'ACTIVE',
        })
      );
    });
  });

  describe('remove', () => {
    it('should deactivate a card', async () => {
      const deactivatedCard = { ...mockCard, status: CardStatus.INACTIVE };
      prismaService.card.update.mockResolvedValue(deactivatedCard as any);

      const result = await service.remove('card-123');

      expect(result.success).toBe(true);
      expect(result.message).toBe('Card deactivated successfully');
      expect(prismaService.card.update).toHaveBeenCalledWith({
        where: { id: 'card-123' },
        data: { status: CardStatus.INACTIVE },
      });
    });
  });
});
