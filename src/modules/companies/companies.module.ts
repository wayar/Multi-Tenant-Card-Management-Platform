import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';
import { BalanceMonitoringProcessor } from './processors/balance-monitoring.processor';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    BullModule.registerQueue(
      {
        name: 'balance-monitoring',
        defaultJobOptions: {
          attempts: 2,
          backoff: {
            type: 'exponential',
            delay: 3000,
          },
          removeOnComplete: 50,
          removeOnFail: 100,
        },
      },
    ),
    NotificationsModule, // For low balance alerts
  ],
  controllers: [CompaniesController],
  providers: [CompaniesService, BalanceMonitoringProcessor],
  exports: [CompaniesService],
})
export class CompaniesModule {}
