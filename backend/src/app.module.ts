import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { AuthModule } from './auth/auth.module';
import { DepartmentsModule } from './departments/departments.module';
import { EmployeesModule } from './employees/employees.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { parseRedisConnection } from './redis/redis.service';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const redisUrl =
          configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
        return {
          connection: {
            ...parseRedisConnection(redisUrl),
            maxRetriesPerRequest: null,
            lazyConnect: true,
            retryStrategy: (times: number) => {
              if (times > 3) {
                return null;
              }
              return Math.min(times * 200, 1000);
            },
          },
        };
      },
    }),
    PrismaModule,
    RedisModule,
    NotificationsModule,
    AuthModule,
    OrganizationsModule,
    UsersModule,
    DepartmentsModule,
    EmployeesModule,
  ],
})
export class AppModule {}
