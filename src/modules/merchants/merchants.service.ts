import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { CreateMerchantDto } from './dto/create-merchant.dto';
import { UpdateMerchantDto } from './dto/update-merchant.dto';
import * as crypto from 'crypto';

@Injectable()
export class MerchantsService {
  private readonly logger = new Logger(MerchantsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate a secure merchant token
   * Format: mch_live_<32 random chars>
   */
  private generateSecurityToken(): string {
    const randomBytes = crypto.randomBytes(32).toString('hex');
    return `mch_live_${randomBytes}`;
  }

  /**
   * Create a new merchant with auto-generated security token
   */
  async create(dto: CreateMerchantDto) {
    const securityToken = this.generateSecurityToken();

    const merchant = await this.prisma.merchant.create({
      data: {
        name: dto.name,
        webhookUrl: dto.webhookUrl,
        securityToken,
        isActive: true,
      },
    });

    this.logger.log(`Merchant created: ${merchant.name} (${merchant.id})`);

    return merchant;
  }

  /**
   * Get all merchants with transaction counts
   */
  async findAll(isActive?: boolean) {
    const where = isActive !== undefined ? { isActive } : {};

    const merchants = await this.prisma.merchant.findMany({
      where,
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

    return merchants.map((merchant) => ({
      ...merchant,
      transactionCount: merchant._count.transactions,
      _count: undefined,
    }));
  }

  /**
   * Get a single merchant by ID
   */
  async findOne(id: string) {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            transactions: true,
          },
        },
      },
    });

    if (!merchant) {
      throw new BadRequestException('Merchant not found');
    }

    return {
      ...merchant,
      transactionCount: merchant._count.transactions,
      _count: undefined,
    };
  }

  /**
   * Update merchant details
   */
  async update(id: string, dto: UpdateMerchantDto) {
    const merchant = await this.prisma.merchant.update({
      where: { id },
      data: {
        name: dto.name,
        webhookUrl: dto.webhookUrl,
        isActive: dto.isActive,
      },
    });

    this.logger.log(`Merchant updated: ${merchant.name} (${merchant.id})`);

    return merchant;
  }

  /**
   * Regenerate security token for a merchant
   * IMPORTANT: This will invalidate the old token!
   */
  async regenerateToken(id: string) {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id },
    });

    if (!merchant) {
      throw new BadRequestException('Merchant not found');
    }

    const newSecurityToken = this.generateSecurityToken();

    const updated = await this.prisma.merchant.update({
      where: { id },
      data: {
        securityToken: newSecurityToken,
      },
    });

    this.logger.warn(
      `Security token regenerated for merchant: ${merchant.name} (${merchant.id})`,
    );

    return {
      success: true,
      message: 'Security token regenerated successfully',
      merchant: updated,
    };
  }

  /**
   * Soft delete a merchant by deactivating it
   */
  async remove(id: string) {
    const merchant = await this.prisma.merchant.update({
      where: { id },
      data: { isActive: false },
    });

    this.logger.warn(`Merchant deactivated: ${merchant.name} (${merchant.id})`);

    return {
      success: true,
      message: 'Merchant deactivated successfully',
    };
  }

  /**
   * Get merchant transaction statistics
   */
  async getStatistics(id: string) {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id },
    });

    if (!merchant) {
      throw new BadRequestException('Merchant not found');
    }

    const [totalTransactions, approvedTransactions, rejectedTransactions, totalVolume] =
      await Promise.all([
        this.prisma.transaction.count({
          where: { merchantId: id },
        }),
        this.prisma.transaction.count({
          where: { merchantId: id, status: 'APPROVED' },
        }),
        this.prisma.transaction.count({
          where: { merchantId: id, status: 'REJECTED' },
        }),
        this.prisma.transaction.aggregate({
          where: { merchantId: id, status: 'APPROVED' },
          _sum: { amount: true },
        }),
      ]);

    return {
      merchantId: id,
      merchantName: merchant.name,
      totalTransactions,
      approvedTransactions,
      rejectedTransactions,
      totalVolume: totalVolume._sum.amount || 0,
      approvalRate:
        totalTransactions > 0
          ? ((approvedTransactions / totalTransactions) * 100).toFixed(2) + '%'
          : '0%',
    };
  }
}
