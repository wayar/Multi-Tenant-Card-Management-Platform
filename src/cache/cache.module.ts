import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule as NestCacheModule } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-redis-store';
import { DistributedLockService } from './lock/distributed-lock.service';

@Module({
  imports: [
    NestCacheModule.registerAsync({
      isGlobal: true,
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        store: redisStore as any,
        url: `redis://${process.env.REDIS_HOST || 
          + 'localhost'}:${process.env.REDIS_PORT || '6379'}`,
        ttl: 300, // 5 minutes default
        max: 100, // Maximum number of items in cache
      } as any),
      inject: [ConfigService],
    }),
  ],
  providers: [DistributedLockService],
  exports: [DistributedLockService],
})
export class CacheModule {}
