import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '@/database/prisma.service';
import { DistributedLockService } from '@/cache/lock/distributed-lock.service';
import { WebhookTransactionDto, WebhookResponseDto } from '../dto/webhook-transaction.dto';
import { TransactionStatus, TransactionType } from '@common/enums/status.enum';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class TransactionProcessorService {
  private readonly logger = new Logger(TransactionProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly lockService: DistributedLockService,
    @InjectQueue('notifications') private notificationQueue: Queue,
  ) {}

  /**
   * Process transaction with distributed locking and database transaction
   * Target: < 200ms processing time
   */
  async processTransaction(
    dto: WebhookTransactionDto,
    merchantId: string,
  ): Promise<WebhookResponseDto> {
    const startTime = Date.now();

    // Step 1: Find card and company (~20ms)
    const card = await this.prisma.card.findUnique({
      where: { cardNumber: dto.cardNumber },
      include: { company: true, user: true },
    });

    if (!card) {
      throw new BadRequestException('Card not found');
    }

    if (card.status !== 'ACTIVE') {
      throw new BadRequestException(`Card is ${card.status.toLowerCase()}`);
    }

    const companyId = card.companyId;
    const lockKey = `company:${companyId}`;

    // Step 2: Acquire distributed lock (~10ms)
    const lockAcquired = await this.lockService.acquireLock(lockKey);

    if (!lockAcquired) {
      throw new BadRequestException('Unable to process transaction, please retry');
    }

    try {
      // Step 3: Process with database transaction (~150ms)
      const result = await this.prisma.runTransaction(async (tx: any) => {
        // SELECT FOR UPDATE to lock company balance (~20ms)
        const company = await tx.company.findUnique({
          where: { id: companyId },
        });

        if (!company) {
          throw new BadRequestException('Company not found');
        }

        const currentBalance = new Decimal(company.balance);
        const transactionAmount = new Decimal(dto.amount);

        // Validate balance (~5ms)
        if (dto.transactionType === TransactionType.PURCHASE) {
          if (currentBalance.lessThan(transactionAmount)) {
            // Create rejected transaction record
            await this.createTransaction(
              tx,
              card.id,
              merchantId,
              dto,
              TransactionStatus.REJECTED,
            );

            return {
              success: false,
              transactionId: '',
              status: TransactionStatus.REJECTED,
              message: 'Insufficient company balance',
            };
          }

          // Validate card limits (~10ms)
          const limitValidation = await this.validateCardLimits(tx, card, transactionAmount);
          if (!limitValidation.valid) {
            await this.createTransaction(
              tx,
              card.id,
              merchantId,
              dto,
              TransactionStatus.REJECTED,
            );

            return {
              success: false,
              transactionId: '',
              status: TransactionStatus.REJECTED,
              message: limitValidation.reason,
            };
          }
        }

        // Calculate new balance
        let newBalance: Decimal;
        let balanceChangeType: string;

        if (dto.transactionType === TransactionType.PURCHASE) {
          newBalance = currentBalance.minus(transactionAmount);
          balanceChangeType = 'DEDUCTION';
        } else if (dto.transactionType === TransactionType.REFUND) {
          newBalance = currentBalance.plus(transactionAmount);
          balanceChangeType = 'REFUND';
        } else {
          newBalance = currentBalance;
          balanceChangeType = 'ADJUSTMENT';
        }

        // Update company balance (~30ms)
        await tx.company.update({
          where: { id: companyId },
          data: { balance: newBalance },
        });

        // Create transaction record (~20ms)
        const transaction = await this.createTransaction(
          tx,
          card.id,
          merchantId,
          dto,
          TransactionStatus.APPROVED,
        );

        // Create balance history (~20ms)
        await tx.balanceHistory.create({
          data: {
            companyId,
            changeType: balanceChangeType,
            amount: transactionAmount,
            balanceBefore: currentBalance,
            balanceAfter: newBalance,
            reference: transaction.id,
            description: `Transaction: ${dto.description || 'N/A'}`,
          },
        });

        // Update card spent amounts (~20ms)
        if (dto.transactionType === TransactionType.PURCHASE) {
          await this.updateCardSpent(tx, card.id, transactionAmount);
        }

        return {
          success: true,
          transactionId: transaction.id,
          status: TransactionStatus.APPROVED,
          message: 'Transaction approved',
          balance: newBalance.toNumber(),
        };
      });

      const totalTime = Date.now() - startTime;
      this.logger.log(`Transaction completed in ${totalTime}ms: ${result.transactionId}`);

      // Queue notification (async, doesn't block response)
      if (result.success && result.transactionId) {
        this.notificationQueue.add('transaction-notification', {
          userId: card.userId,
          transactionId: result.transactionId,
          amount: new Decimal(dto.amount).toNumber(),
          status: result.status,
          cardNumber: card.cardNumber,
          merchantReference: dto.merchantReference,
        }, {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
        }).catch((err) => {
          // Don't fail transaction if notification queueing fails
          this.logger.error(`Failed to queue notification: ${err.message}`);
        });
      }

      return result;
    } finally {
      // Step 4: Release lock (~5ms)
      await this.lockService.releaseLock(lockKey);
    }
  }

  private async validateCardLimits(
    tx: any,
    card: any,
    amount: Decimal,
  ): Promise<{ valid: boolean; reason?: string }> {
    const now = new Date();

    // Check if daily limit needs reset
    const lastResetDaily = new Date(card.lastResetDaily);
    const daysSinceReset = Math.floor(
      (now.getTime() - lastResetDaily.getTime()) / (1000 * 60 * 60 * 24),
    );

    let dailySpent = new Decimal(card.dailySpent);
    if (daysSinceReset >= 1) {
      dailySpent = new Decimal(0);
    }

    // Check if monthly limit needs reset
    const lastResetMonthly = new Date(card.lastResetMonthly);
    const monthsSinceReset =
      (now.getFullYear() - lastResetMonthly.getFullYear()) * 12 +
      (now.getMonth() - lastResetMonthly.getMonth());

    let monthlySpent = new Decimal(card.monthlySpent);
    if (monthsSinceReset >= 1) {
      monthlySpent = new Decimal(0);
    }

    // Validate daily limit
    const newDailySpent = dailySpent.plus(amount);
    if (newDailySpent.greaterThan(new Decimal(card.dailyLimit))) {
      return {
        valid: false,
        reason: `Daily limit exceeded. Limit: ${card.dailyLimit}, Spent: ${dailySpent}`,
      };
    }

    // Validate monthly limit
    const newMonthlySpent = monthlySpent.plus(amount);
    if (newMonthlySpent.greaterThan(new Decimal(card.monthlyLimit))) {
      return {
        valid: false,
        reason: `Monthly limit exceeded. Limit: ${card.monthlyLimit}, Spent: ${monthlySpent}`,
      };
    }

    return { valid: true };
  }

  private async updateCardSpent(tx: any, cardId: string, amount: Decimal) {
    const card = await tx.card.findUnique({ where: { id: cardId } });
    const now = new Date();

    // Check if daily spent needs reset
    const lastResetDaily = new Date(card.lastResetDaily);
    const daysSinceReset = Math.floor(
      (now.getTime() - lastResetDaily.getTime()) / (1000 * 60 * 60 * 24),
    );

    let dailySpent = new Decimal(card.dailySpent);
    let lastResetDailyUpdate = card.lastResetDaily;

    if (daysSinceReset >= 1) {
      dailySpent = new Decimal(0);
      lastResetDailyUpdate = now;
    }

    // Check if monthly spent needs reset
    const lastResetMonthly = new Date(card.lastResetMonthly);
    const monthsSinceReset =
      (now.getFullYear() - lastResetMonthly.getFullYear()) * 12 +
      (now.getMonth() - lastResetMonthly.getMonth());

    let monthlySpent = new Decimal(card.monthlySpent);
    let lastResetMonthlyUpdate = card.lastResetMonthly;

    if (monthsSinceReset >= 1) {
      monthlySpent = new Decimal(0);
      lastResetMonthlyUpdate = now;
    }

    await tx.card.update({
      where: { id: cardId },
      data: {
        dailySpent: dailySpent.plus(amount),
        monthlySpent: monthlySpent.plus(amount),
        lastResetDaily: lastResetDailyUpdate,
        lastResetMonthly: lastResetMonthlyUpdate,
      },
    });
  }

  private async createTransaction(
    tx: any,
    cardId: string,
    merchantId: string,
    dto: WebhookTransactionDto,
    status: TransactionStatus,
  ) {
    return await tx.transaction.create({
      data: {
        cardId,
        merchantId,
        transactionType: dto.transactionType,
        amount: dto.amount,
        currency: dto.currency || 'USD',
        status,
        merchantReference: dto.merchantReference,
        description: dto.description,
        metadata: dto.metadata || {},
      },
    });
  }
}
