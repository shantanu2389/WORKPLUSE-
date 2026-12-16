import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';

import {
  EmployeeWelcomeJobData,
  NOTIFICATIONS_QUEUE,
} from './notifications.processor';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly notificationsQueue: Queue,
  ) {}

  async enqueueEmployeeWelcome(data: EmployeeWelcomeJobData): Promise<boolean> {
    try {
      await this.notificationsQueue.add('employee-welcome', data, {
        removeOnComplete: 100,
        removeOnFail: 50,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`Could not enqueue employee-welcome job: ${message}`);
      return false;
    }
  }
}
