import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '@/database/prisma.service';

@Processor('card-maintenance')
export class CardMaintenanceProcessor {
  private readonly logger = new Logger(CardMaintenanceProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('card-maintenance') private cardMaintenanceQueue: Queue,
  ) {}

  /**
   * Reset daily spending limits
   * Runs every day at midnight
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async scheduleDailyReset() {
    this.logger.log('Scheduling daily limit reset job...');
    await this.cardMaintenanceQueue.add('reset-daily-limits', {}, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
  }

  @Process('reset-daily-limits')
  async handleDailyLimitReset() {
    const startTime = Date.now();
    this.logger.log('Starting daily limit reset...');

    try {
      const now = new Date();

      // Find all cards that need daily reset
      const cardsToReset = await this.prisma.card.findMany({
        where: {
          status: 'ACTIVE',
          // Cards where last reset was more than 24 hours ago
          lastResetDaily: {
            lt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
          },
        },
        select: { id: true, cardNumber: true },
      });

      this.logger.log(`Found ${cardsToReset.length} cards to reset`);

      // Reset in batches of 100
      const batchSize = 100;
      let resetCount = 0;

      for (let i = 0; i < cardsToReset.length; i += batchSize) {
        const batch = cardsToReset.slice(i, i + batchSize);
        const cardIds = batch.map((c) => c.id);

        await this.prisma.card.updateMany({
          where: { id: { in: cardIds } },
          data: {
            dailySpent: 0,
            lastResetDaily: now,
          },
        });

        resetCount += batch.length;
        this.logger.log(`Reset ${resetCount}/${cardsToReset.length} cards...`);
      }

      const duration = Date.now() - startTime;
      this.logger.log(`Daily limit reset completed: ${resetCount} cards in ${duration}ms`);

      return {
        success: true,
        resetCount,
        duration,
      };
    } catch (error) {
      this.logger.error(`Daily limit reset failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Reset monthly spending limits
   * Runs on the 1st of every month at midnight
   */
  @Cron('0 0 1 * *') // Midnight on 1st of month
  async scheduleMonthlyReset() {
    this.logger.log('Scheduling monthly limit reset job...');
    await this.cardMaintenanceQueue.add('reset-monthly-limits', {}, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
  }

  @Process('reset-monthly-limits')
  async handleMonthlyLimitReset() {
    const startTime = Date.now();
    this.logger.log('Starting monthly limit reset...');

    try {
      const now = new Date();
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

      // Find all cards that need monthly reset
      const cardsToReset = await this.prisma.card.findMany({
        where: {
          status: 'ACTIVE',
          lastResetMonthly: {
            lt: lastMonth,
          },
        },
        select: { id: true, cardNumber: true },
      });

      this.logger.log(`Found ${cardsToReset.length} cards to reset monthly limits`);

      // Reset in batches
      const batchSize = 100;
      let resetCount = 0;

      for (let i = 0; i < cardsToReset.length; i += batchSize) {
        const batch = cardsToReset.slice(i, i + batchSize);
        const cardIds = batch.map((c) => c.id);

        await this.prisma.card.updateMany({
          where: { id: { in: cardIds } },
          data: {
            monthlySpent: 0,
            lastResetMonthly: now,
          },
        });

        resetCount += batch.length;
        this.logger.log(`Reset ${resetCount}/${cardsToReset.length} cards...`);
      }

      const duration = Date.now() - startTime;
      this.logger.log(`Monthly limit reset completed: ${resetCount} cards in ${duration}ms`);

      return {
        success: true,
        resetCount,
        duration,
      };
    } catch (error) {
      this.logger.error(`Monthly limit reset failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Check for expired cards and mark them as expired
   * Runs daily at 1 AM
   */
  @Cron('0 1 * * *')
  async scheduleExpiryCheck() {
    this.logger.log('Scheduling card expiry check job...');
    await this.cardMaintenanceQueue.add('check-expired-cards', {}, {
      attempts: 3,
    });
  }

  @Process('check-expired-cards')
  async handleExpiredCards() {
    this.logger.log('Checking for expired cards...');

    try {
      const now = new Date();

      const expiredCards = await this.prisma.card.updateMany({
        where: {
          expiryDate: {
            lt: now,
          },
          status: {
            in: ['ACTIVE', 'INACTIVE'],
          },
        },
        data: {
          status: 'EXPIRED',
        },
      });

      this.logger.log(`Marked ${expiredCards.count} cards as expired`);

      return {
        success: true,
        expiredCount: expiredCards.count,
      };
    } catch (error) {
      this.logger.error(`Card expiry check failed: ${error.message}`);
      throw error;
    }
  }
}
