import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CardsController } from './cards.controller';
import { CardsService } from './cards.service';
import { CardMaintenanceProcessor } from './processors/card-maintenance.processor';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'card-maintenance',
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    }),
    NotificationsModule, // For card status notifications
  ],
  controllers: [CardsController],
  providers: [CardsService, CardMaintenanceProcessor],
  exports: [CardsService],
})
export class CardsModule {}
