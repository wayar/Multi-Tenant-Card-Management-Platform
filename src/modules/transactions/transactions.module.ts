import { Module } from '@nestjs/common';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { WebhookController } from './webhook/webhook.controller';
import { TransactionProcessorService } from './processing/transaction-processor.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { CacheModule } from '../../cache/cache.module';

@Module({
  imports: [NotificationsModule, CacheModule], // For queueing transaction notifications and distributed locking
  controllers: [TransactionsController, WebhookController],
  providers: [TransactionsService, TransactionProcessorService],
  exports: [TransactionsService],
})
export class TransactionsModule {}
