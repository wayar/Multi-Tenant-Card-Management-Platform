import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getCompanyReport(companyId: string) {
    const [company, userCount, cardCount, transactionStats] = await Promise.all([
      this.prisma.company.findUnique({
        where: { id: companyId },
        select: {
          name: true,
          balance: true,
          createdAt: true,
        },
      }),
      this.prisma.user.count({
        where: { companyId, isActive: true },
      }),
      this.prisma.card.count({
        where: { companyId, status: 'ACTIVE' },
      }),
      this.prisma.transaction.aggregate({
        where: {
          card: { companyId },
          status: 'APPROVED',
        },
        _count: true,
        _sum: { amount: true },
      }),
    ]);

    return {
      company,
      users: {
        active: userCount,
      },
      cards: {
        active: cardCount,
      },
      transactions: {
        total: transactionStats._count,
        totalAmount: transactionStats._sum.amount || 0,
      },
    };
  }

  async getTransactionReport(companyId: string, startDate?: Date, endDate?: Date) {
    const where: any = {
      card: { companyId },
    };

    if (startDate || endDate) {
      where.processedAt = {};
      if (startDate) where.processedAt.gte = startDate;
      if (endDate) where.processedAt.lte = endDate;
    }

    const [approved, rejected, totalAmount] = await Promise.all([
      this.prisma.transaction.count({
        where: { ...where, status: 'APPROVED' },
      }),
      this.prisma.transaction.count({
        where: { ...where, status: 'REJECTED' },
      }),
      this.prisma.transaction.aggregate({
        where: { ...where, status: 'APPROVED' },
        _sum: { amount: true },
      }),
    ]);

    return {
      approved,
      rejected,
      total: approved + rejected,
      approvalRate: approved + rejected > 0 ? ((approved / (approved + rejected)) * 100).toFixed(2) : 0,
      totalAmount: totalAmount._sum.amount || 0,
    };
  }
}
