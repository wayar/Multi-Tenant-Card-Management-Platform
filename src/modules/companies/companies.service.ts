import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { TopUpBalanceDto } from './dto/top-up-balance.dto';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class CompaniesService {
  private readonly logger = new Logger(CompaniesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCompanyDto) {
    const company = await this.prisma.company.create({
      data: {
        name: dto.name,
        balance: dto.initialBalance || 0,
        contactEmail: dto.contactEmail,
        contactPhone: dto.contactPhone,
        address: dto.address,
      },
    });

    this.logger.log(`Company created: ${company.name} (${company.id})`);

    // Create initial balance history if initial balance > 0
    if (dto.initialBalance && dto.initialBalance > 0) {
      await this.prisma.balanceHistory.create({
        data: {
          companyId: company.id,
          changeType: 'TOP_UP',
          amount: dto.initialBalance,
          balanceBefore: 0,
          balanceAfter: dto.initialBalance,
          description: 'Initial balance',
        },
      });
    }

    return company;
  }

  async findAll(isActive?: boolean) {
    const where = isActive !== undefined ? { isActive } : {};

    return this.prisma.company.findMany({
      where,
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
  }

  async findOne(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
        cards: {
          select: {
            id: true,
            cardNumber: true,
            cardHolderName: true,
            status: true,
          },
        },
        _count: {
          select: {
            users: true,
            cards: true,
            balanceHistory: true,
          },
        },
      },
    });

    if (!company) {
      throw new BadRequestException('Company not found');
    }

    return company;
  }

  async update(id: string, dto: UpdateCompanyDto) {
    const company = await this.prisma.company.update({
      where: { id },
      data: {
        name: dto.name,
        contactEmail: dto.contactEmail,
        contactPhone: dto.contactPhone,
        address: dto.address,
        isActive: dto.isActive,
      },
    });

    this.logger.log(`Company updated: ${company.name} (${company.id})`);

    return company;
  }

  async topUpBalance(id: string, dto: TopUpBalanceDto) {
    const company = await this.prisma.company.findUnique({
      where: { id },
    });

    if (!company) {
      throw new BadRequestException('Company not found');
    }

    const currentBalance = new Decimal(company.balance);
    const topUpAmount = new Decimal(dto.amount);
    const newBalance = currentBalance.plus(topUpAmount);

    // Update balance and create history record in a transaction
    await this.prisma.$transaction(async (tx: any) => {
      await tx.company.update({
        where: { id },
        data: { balance: newBalance },
      });

      await tx.balanceHistory.create({
        data: {
          companyId: id,
          changeType: 'TOP_UP',
          amount: topUpAmount,
          balanceBefore: currentBalance,
          balanceAfter: newBalance,
          reference: dto.reference,
          description: dto.description || 'Balance top-up',
        },
      });
    });

    this.logger.log(
      `Balance topped up for ${company.name}: ${currentBalance} -> ${newBalance}`,
    );

    return {
      success: true,
      message: 'Balance topped up successfully',
      previousBalance: currentBalance.toNumber(),
      newBalance: newBalance.toNumber(),
      topUpAmount: topUpAmount.toNumber(),
    };
  }

  async getBalanceHistory(id: string, limit: number = 50) {
    return this.prisma.balanceHistory.findMany({
      where: { companyId: id },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
    });
  }

  async remove(id: string) {
    // Soft delete by setting isActive to false
    const company = await this.prisma.company.update({
      where: { id },
      data: { isActive: false },
    });

    this.logger.warn(`Company deactivated: ${company.name} (${company.id})`);

    return {
      success: true,
      message: 'Company deactivated successfully',
    };
  }
}
