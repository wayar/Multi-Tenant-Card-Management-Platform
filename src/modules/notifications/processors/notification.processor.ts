import { Process, Processor, OnQueueActive, OnQueueCompleted, OnQueueFailed } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { NotificationsService } from '../notifications.service';
import { PrismaService } from '@/database/prisma.service';

interface TransactionNotificationData {
  userId: string;
  transactionId: string;
  amount: number;
  status: string;
  cardNumber: string;
  merchantName?: string;
}

interface BalanceAlertData {
  companyId: string;
  currentBalance: number;
  threshold: number;
  companyName: string;
}

interface CardStatusData {
  userId: string;
  cardId: string;
  cardNumber: string;
  status: string;
  reason?: string;
}

@Processor('notifications')
export class NotificationProcessor {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly prisma: PrismaService,
  ) {}

  @OnQueueActive()
  onActive(job: Job) {
    this.logger.log(`Processing job ${job.id} of type ${job.name}...`);
  }

  @OnQueueCompleted()
  onComplete(job: Job) {
    this.logger.log(`Job ${job.id} completed successfully`);
  }

  @OnQueueFailed()
  onError(job: Job, error: Error) {
    this.logger.error(`Job ${job.id} failed with error: ${error.message}`, error.stack);
  }

  /**
   * Send transaction notification to user
   * Triggered after every transaction
   */
  @Process('transaction-notification')
  async handleTransactionNotification(job: Job<TransactionNotificationData>) {
    const { userId, transactionId, amount, status, cardNumber, merchantName } = job.data;

    try {
      // Get user details
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, fullName: true, phoneNumber: true },
      });

      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      // Send email notification
      await this.sendEmail(user.email, {
        subject: `Transaction ${status}: $${amount}`,
        template: 'transaction-notification',
        data: {
          fullName: user.fullName,
          amount,
          status,
          cardNumber: `****${cardNumber.slice(-4)}`,
          merchantName: merchantName || 'Unknown Merchant',
          transactionId,
        },
      });

      // Send SMS for high-value transactions or rejections
      if (amount > 1000 || status === 'REJECTED') {
        if (user.phoneNumber) {
          await this.sendSMS(user.phoneNumber, {
            message: `Card ${cardNumber.slice(-4)}: ${status} - $${amount} at ${merchantName || 'merchant'}`,
          });
        }
      }

      this.logger.log(`Transaction notification sent to user ${userId}`);
      return { success: true, userId };
    } catch (error) {
      this.logger.error(`Failed to send transaction notification: ${error.message}`);
      throw error; // Bull will retry
    }
  }

  /**
   * Send low balance alert to company admins
   * Triggered when balance falls below threshold
   */
  @Process('low-balance-alert')
  async handleLowBalanceAlert(job: Job<BalanceAlertData>) {
    const { companyId, currentBalance, threshold, companyName } = job.data;

    try {
      // Get all company admins
      const admins = await this.prisma.user.findMany({
        where: {
          companyId,
          role: 'COMPANY_ADMIN',
          isActive: true,
        },
        select: { email: true, fullName: true },
      });

      if (admins.length === 0) {
        this.logger.warn(`No admins found for company ${companyId}`);
        return { success: false, reason: 'No admins' };
      }

      // Send email to all admins
      const emailPromises = admins.map((admin) =>
        this.sendEmail(admin.email, {
          subject: `⚠️ Low Balance Alert - ${companyName}`,
          template: 'low-balance-alert',
          data: {
            fullName: admin.fullName,
            companyName,
            currentBalance: currentBalance.toFixed(2),
            threshold: threshold.toFixed(2),
            percentage: ((currentBalance / threshold) * 100).toFixed(0),
          },
        }),
      );

      await Promise.all(emailPromises);

      this.logger.log(`Low balance alert sent to ${admins.length} admins for company ${companyId}`);
      return { success: true, notifiedCount: admins.length };
    } catch (error) {
      this.logger.error(`Failed to send low balance alert: ${error.message}`);
      throw error;
    }
  }

  /**
   * Send card status change notification
   * Triggered when card is suspended, activated, etc.
   */
  @Process('card-status-change')
  async handleCardStatusChange(job: Job<CardStatusData>) {
    const { userId, cardId, cardNumber, status, reason } = job.data;

    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, fullName: true, phoneNumber: true },
      });

      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      // Send email
      await this.sendEmail(user.email, {
        subject: `Card Status Update: ${status}`,
        template: 'card-status-change',
        data: {
          fullName: user.fullName,
          cardNumber: `****${cardNumber.slice(-4)}`,
          status,
          reason: reason || 'No reason provided',
        },
      });

      // Send SMS for suspensions
      if (status === 'SUSPENDED' && user.phoneNumber) {
        await this.sendSMS(user.phoneNumber, {
          message: `Your card ${cardNumber.slice(-4)} has been ${status.toLowerCase()}. ${reason || ''}`,
        });
      }

      this.logger.log(`Card status notification sent to user ${userId}`);
      return { success: true };
    } catch (error) {
      this.logger.error(`Failed to send card status notification: ${error.message}`);
      throw error;
    }
  }

  /**
   * Send daily transaction summary
   * Triggered by cron job daily
   */
  @Process('daily-summary')
  async handleDailySummary(job: Job<{ companyId: string }>) {
    const { companyId } = job.data;

    try {
      // Get company admins
      const admins = await this.prisma.user.findMany({
        where: { companyId, role: 'COMPANY_ADMIN', isActive: true },
        select: { email: true, fullName: true },
      });

      // Get today's transaction stats
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const stats = await this.prisma.transaction.aggregate({
        where: {
          card: { companyId },
          processedAt: { gte: today },
        },
        _count: true,
        _sum: { amount: true },
      });

      const approved = await this.prisma.transaction.count({
        where: {
          card: { companyId },
          processedAt: { gte: today },
          status: 'APPROVED',
        },
      });

      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
        select: { name: true, balance: true },
      });

      // Send summary to admins
      for (const admin of admins) {
        await this.sendEmail(admin.email, {
          subject: `Daily Transaction Summary - ${company.name}`,
          template: 'daily-summary',
          data: {
            fullName: admin.fullName,
            companyName: company.name,
            totalTransactions: stats._count,
            approvedTransactions: approved,
            totalAmount: stats._sum.amount?.toFixed(2) || '0.00',
            currentBalance: company.balance.toString(),
            date: today.toLocaleDateString(),
          },
        });
      }

      this.logger.log(`Daily summary sent for company ${companyId}`);
      return { success: true };
    } catch (error) {
      this.logger.error(`Failed to send daily summary: ${error.message}`);
      throw error;
    }
  }

  // Helper methods (to be implemented with actual email/SMS service)
  private async sendEmail(to: string, options: any) {
    // TODO: Implement with SendGrid, AWS SES, or other email service
    this.logger.log(`[MOCK] Sending email to ${to}: ${options.subject}`);

    // Example with SendGrid:
    // await this.sendgridService.send({
    //   to,
    //   from: 'noreply@yourcompany.com',
    //   subject: options.subject,
    //   html: this.renderTemplate(options.template, options.data),
    // });

    return { sent: true };
  }

  private async sendSMS(to: string, options: any) {
    // TODO: Implement with Twilio or other SMS service
    this.logger.log(`[MOCK] Sending SMS to ${to}: ${options.message}`);

    // Example with Twilio:
    // await this.twilioService.messages.create({
    //   to,
    //   from: process.env.TWILIO_PHONE_NUMBER,
    //   body: options.message,
    // });

    return { sent: true };
  }
}
