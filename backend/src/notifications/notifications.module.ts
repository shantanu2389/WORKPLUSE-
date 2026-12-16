import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';

import {
  NOTIFICATIONS_QUEUE,
  NotificationsProcessor,
} from './notifications.processor';
import { NotificationsService } from './notifications.service';

@Global()
@Module({
  imports: [
    BullModule.registerQueue({
      name: NOTIFICATIONS_QUEUE,
    }),
  ],
  providers: [NotificationsService, NotificationsProcessor],
  exports: [NotificationsService, BullModule],
})
export class NotificationsModule {}
