import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

export const NOTIFICATIONS_QUEUE = 'notifications';

export interface EmployeeWelcomeJobData {
  organizationId: string;
  employeeId: string;
  email: string;
  firstName: string;
  lastName: string;
}

@Processor(NOTIFICATIONS_QUEUE)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  async process(job: Job<EmployeeWelcomeJobData>): Promise<{ processed: boolean }> {
    switch (job.name) {
      case 'employee-welcome': {
        this.logger.log(
          `Processed onboarding notification for ${job.data.email} (org=${job.data.organizationId})`,
        );
        return { processed: true };
      }
      default: {
        this.logger.debug(`Processed job ${job.name} (${job.id})`);
        return { processed: true };
      }
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error) {
    this.logger.warn(
      `Job ${job?.name ?? 'unknown'} (${job?.id ?? 'n/a'}) failed: ${error.message}`,
    );
  }

  @OnWorkerEvent('error')
  onError(error: Error) {
    this.logger.warn(`BullMQ worker error: ${error.message}`);
  }
}
