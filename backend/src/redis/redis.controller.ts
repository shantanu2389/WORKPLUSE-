import { Controller, Get } from '@nestjs/common';

import { RedisService } from './redis.service';

@Controller('redis')
export class RedisController {
  constructor(private readonly redisService: RedisService) {}

  @Get('health')
  async health() {
    const ping = await this.redisService.ping();
    return {
      module: 'redis',
      ...ping,
    };
  }
}
