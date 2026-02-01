import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  async sendTransactionNotification(
    userId: string,
    transactionData: any,
  ): Promise<void> {
    // TODO: Implement email/SMS notification
    this.logger.log(`Transaction notification for user ${userId}: ${JSON.stringify(transactionData)}`);
  }

  async sendBalanceLowAlert(companyId: string, balance: number): Promise<void> {
    // TODO: Implement balance low alert
    this.logger.warn(`Low balance alert for company ${companyId}: ${balance}`);
  }

  async sendCardStatusChange(userId: string, cardId: string, status: string): Promise<void> {
    // TODO: Implement card status change notification
    this.logger.log(`Card status changed for user ${userId}, card ${cardId}: ${status}`);
  }
}
