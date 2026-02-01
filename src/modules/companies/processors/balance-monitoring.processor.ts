import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '@/database/prisma.service';
import { Decimal } from '@prisma/client/runtime/library';

@Processor('balance-monitoring')
export class BalanceMonitoringProcessor {
  private readonly logger = new Logger(BalanceMonitoringProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('notifications') private notificationQueue: Queue,
    @InjectQueue('balance-monitoring') private balanceMonitoringQueue: Queue,
  ) {}

  /**
   * Check balance integrity
   * Runs every 30 minutes
   */
  @Cron('*/30 * * * *')
  async scheduleIntegrityCheck() {
    this.logger.log('Scheduling balance integrity check...');
    await this.balanceMonitoringQueue.add('verify-balance-integrity', {}, {
      attempts: 2,
      timeout: 60000, // 1 minute timeout
    });
  }

  @Process('verify-balance-integrity')
  async handleBalanceIntegrityCheck() {
    const startTime = Date.now();
    this.logger.log('Starting balance integrity check...');

    try {
      const companies = await this.prisma.company.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          balance: true,
        },
      });

      const discrepancies = [];

      for (const company of companies) {
        // Calculate expected balance from history
        const history = await this.prisma.balanceHistory.findMany({
          where: { companyId: company.id },
          orderBy: { createdAt: 'desc' },
          take: 1,
        });

        if (history.length > 0) {
          const latestBalance = history[0].balanceAfter;
          const currentBalance = company.balance;

          // Check if they match (allowing for small floating point differences)
          const diff = Math.abs(
            new Decimal(currentBalance).minus(new Decimal(latestBalance)).toNumber(),
          );

          if (diff > 0.01) {
            // More than 1 cent difference
            discrepancies.push({
              companyId: company.id,
              companyName: company.name,
              currentBalance: currentBalance.toString(),
              expectedBalance: latestBalance.toString(),
              difference: diff,
            });

            this.logger.error(
              `BALANCE DISCREPANCY: ${company.name} - Current: ${currentBalance}, Expected: ${latestBalance}, Diff: ${diff}`,
            );
          }
        }
      }

      if (discrepancies.length > 0) {
        // Log critical error
        this.logger.error(`Found ${discrepancies.length} balance discrepancies!`);

        // TODO: Send alert to platform admins
        // await this.sendCriticalAlert(discrepancies);
      } else {
        this.logger.log('Balance integrity check passed ✅');
      }

      const duration = Date.now() - startTime;
      return {
        success: true,
        companiesChecked: companies.length,
        discrepancies: discrepancies.length,
        duration,
      };
    } catch (error) {
      this.logger.error(`Balance integrity check failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Check for low balances and send alerts
   * Runs every hour
   */
  @Cron(CronExpression.EVERY_HOUR)
  async scheduleLowBalanceCheck() {
    this.logger.log('Scheduling low balance check...');
    await this.balanceMonitoringQueue.add('check-low-balances', {}, {
      attempts: 2,
    });
  }

  @Process('check-low-balances')
  async handleLowBalanceCheck() {
    this.logger.log('Checking for low balances...');

    try {
      // Define thresholds
      const LOW_BALANCE_THRESHOLD = 1000; // $1000
      const CRITICAL_BALANCE_THRESHOLD = 100; // $100

      const companies = await this.prisma.company.findMany({
        where: {
          isActive: true,
          balance: {
            lt: LOW_BALANCE_THRESHOLD,
          },
        },
        select: {
          id: true,
          name: true,
          balance: true,
        },
      });

      this.logger.log(`Found ${companies.length} companies with low balance`);

      for (const company of companies) {
        const balance = new Decimal(company.balance).toNumber();
        const isCritical = balance < CRITICAL_BALANCE_THRESHOLD;

        // Queue notification
        await this.notificationQueue.add(
          'low-balance-alert',
          {
            companyId: company.id,
            companyName: company.name,
            currentBalance: balance,
            threshold: isCritical ? CRITICAL_BALANCE_THRESHOLD : LOW_BALANCE_THRESHOLD,
          },
          {
            priority: isCritical ? 1 : 5, // Critical alerts processed first
            attempts: 3,
          },
        );

        this.logger.warn(
          `${isCritical ? 'CRITICAL' : 'LOW'} balance alert queued for ${company.name}: $${balance}`,
        );
      }

      return {
        success: true,
        alertsQueued: companies.length,
      };
    } catch (error) {
      this.logger.error(`Low balance check failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generate balance reconciliation report
   * Runs daily at 2 AM
   */
  @Cron('0 2 * * *')
  async scheduleReconciliation() {
    this.logger.log('Scheduling balance reconciliation...');
    await this.balanceMonitoringQueue.add('reconcile-balances', {}, {
      attempts: 2,
      timeout: 300000, // 5 minutes
    });
  }

  @Process('reconcile-balances')
  async handleReconciliation() {
    const startTime = Date.now();
    this.logger.log('Starting balance reconciliation...');

    try {
      const companies = await this.prisma.company.findMany({
        where: { isActive: true },
      });

      const results = [];

      for (const company of companies) {
        // Get all balance changes
        const history = await this.prisma.balanceHistory.findMany({
          where: { companyId: company.id },
          orderBy: { createdAt: 'asc' },
        });

        // Calculate balance from history
        let calculatedBalance = new Decimal(0);
        for (const entry of history) {
          calculatedBalance = new Decimal(entry.balanceAfter);
        }

        const currentBalance = new Decimal(company.balance);
        const match = calculatedBalance.equals(currentBalance);

        results.push({
          companyId: company.id,
          companyName: company.name,
          currentBalance: currentBalance.toString(),
          calculatedBalance: calculatedBalance.toString(),
          match,
        });

        if (!match) {
          this.logger.error(
            `Reconciliation mismatch for ${company.name}: Current ${currentBalance}, Calculated ${calculatedBalance}`,
          );
        }
      }

      const duration = Date.now() - startTime;
      const mismatches = results.filter((r) => !r.match).length;

      this.logger.log(
        `Reconciliation completed: ${companies.length} companies, ${mismatches} mismatches, ${duration}ms`,
      );

      return {
        success: true,
        companiesChecked: companies.length,
        mismatches,
        results,
        duration,
      };
    } catch (error) {
      this.logger.error(`Balance reconciliation failed: ${error.message}`);
      throw error;
    }
  }
}
