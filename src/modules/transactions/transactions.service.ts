import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';

@Injectable()
export class TransactionsService {
  private readonly logger = new Logger(TransactionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(companyId?: string) {
    const where = companyId
      ? {
          card: {
            companyId,
          },
        }
      : {};

    return this.prisma.transaction.findMany({
      where,
      include: {
        card: {
          include: {
            user: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
        },
        merchant: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        processedAt: 'desc',
      },
      take: 100,
    });
  }

  async findByCard(cardId: string) {
    return this.prisma.transaction.findMany({
      where: { cardId },
      include: {
        merchant: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        processedAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    return this.prisma.transaction.findUnique({
      where: { id },
      include: {
        card: {
          include: {
            user: true,
            company: true,
          },
        },
        merchant: true,
      },
    });
  }

  async getStatistics(companyId?: string) {
    const where = companyId
      ? {
          card: {
            companyId,
          },
        }
      : {};

    const [total, approved, rejected, totalAmount] = await Promise.all([
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.count({
        where: { ...where, status: 'APPROVED' },
      }),
      this.prisma.transaction.count({
        where: { ...where, status: 'REJECTED' },
      }),
      this.prisma.transaction.aggregate({
        where: { ...where, status: 'APPROVED' },
        _sum: {
          amount: true,
        },
      }),
    ]);

    return {
      total,
      approved,
      rejected,
      approvalRate: total > 0 ? ((approved / total) * 100).toFixed(2) : 0,
      totalAmount: totalAmount._sum.amount || 0,
    };
  }
}
