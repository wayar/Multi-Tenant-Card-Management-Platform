import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '@/database/prisma.service';
import { CreateCardDto } from './dto/create-card.dto';
import { UpdateCardDto } from './dto/update-card.dto';
import { CardStatus } from '@common/enums/status.enum';

@Injectable()
export class CardsService {
  private readonly logger = new Logger(CardsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('notifications') private notificationQueue: Queue,
  ) {}

  async create(dto: CreateCardDto, companyId: string) {
    // Verify user belongs to the company
    const user = await this.prisma.user.findFirst({
      where: {
        id: dto.userId,
        companyId,
      },
    });

    if (!user) {
      throw new BadRequestException('User not found or does not belong to this company');
    }

    // Generate card number (in production, use a proper card number generator)
    const cardNumber = this.generateCardNumber();

    // Calculate expiry date (default 3 years from now)
    const expiryDate = new Date();
    expiryDate.setFullYear(expiryDate.getFullYear() + 3);

    const card = await this.prisma.card.create({
      data: {
        companyId,
        userId: dto.userId,
        cardNumber,
        cardHolderName: dto.cardHolderName || user.fullName,
        expiryDate,
        dailyLimit: dto.dailyLimit,
        monthlyLimit: dto.monthlyLimit,
        status: CardStatus.ACTIVE,
      },
      include: {
        user: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    });

    this.logger.log(`Card issued: ${cardNumber} for ${user.fullName}`);

    return card;
  }

  async findAll(companyId?: string) {
    const where = companyId ? { companyId } : {};

    return this.prisma.card.findMany({
      where,
      include: {
        user: {
          select: {
            fullName: true,
            email: true,
          },
        },
        company: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const card = await this.prisma.card.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            fullName: true,
            email: true,
            phoneNumber: true,
          },
        },
        company: {
          select: {
            name: true,
            balance: true,
          },
        },
        transactions: {
          take: 10,
          orderBy: {
            processedAt: 'desc',
          },
        },
      },
    });

    if (!card) {
      throw new BadRequestException('Card not found');
    }

    return card;
  }

  async findByUser(userId: string) {
    return this.prisma.card.findMany({
      where: { userId },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async update(id: string, dto: UpdateCardDto) {
    const card = await this.prisma.card.update({
      where: { id },
      data: {
        dailyLimit: dto.dailyLimit,
        monthlyLimit: dto.monthlyLimit,
        status: dto.status,
      },
    });

    this.logger.log(`Card updated: ${card.cardNumber}`);

    return card;
  }

  async suspend(id: string) {
    const card = await this.prisma.card.update({
      where: { id },
      data: { status: CardStatus.SUSPENDED },
      include: {
        user: {
          select: { id: true },
        },
      },
    });

    this.logger.warn(`Card suspended: ${card.cardNumber}`);

    // Queue notification
    await this.notificationQueue.add('card-status-change', {
      userId: card.userId,
      cardId: card.id,
      cardNumber: card.cardNumber,
      status: 'SUSPENDED',
      reason: 'Card suspended by administrator',
    }).catch((err) => {
      this.logger.error(`Failed to queue card suspension notification: ${err.message}`);
    });

    return {
      success: true,
      message: 'Card suspended successfully',
    };
  }

  async activate(id: string) {
    const card = await this.prisma.card.update({
      where: { id },
      data: { status: CardStatus.ACTIVE },
      include: {
        user: {
          select: { id: true },
        },
      },
    });

    this.logger.log(`Card activated: ${card.cardNumber}`);

    // Queue notification
    await this.notificationQueue.add('card-status-change', {
      userId: card.userId,
      cardId: card.id,
      cardNumber: card.cardNumber,
      status: 'ACTIVE',
      reason: 'Card activated by administrator',
    }).catch((err) => {
      this.logger.error(`Failed to queue card activation notification: ${err.message}`);
    });

    return {
      success: true,
      message: 'Card activated successfully',
    };
  }

  async remove(id: string) {
    const card = await this.prisma.card.update({
      where: { id },
      data: { status: CardStatus.INACTIVE },
    });

    this.logger.log(`Card deactivated: ${card.cardNumber}`);

    return {
      success: true,
      message: 'Card deactivated successfully',
    };
  }

  private generateCardNumber(): string {
    // Simple card number generator (16 digits)
    // In production, use a proper algorithm with Luhn check
    const prefix = '4000'; // Visa-like prefix
    let cardNumber = prefix;

    for (let i = 0; i < 12; i++) {
      cardNumber += Math.floor(Math.random() * 10).toString();
    }

    return cardNumber;
  }
}
