import { Module } from '@nestjs/common';
import { CacheModule as NestCacheModule } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-redis-store';
import { DistributedLockService } from './lock/distributed-lock.service';

@Module({
  imports: [
    NestCacheModule.registerAsync({
      isGlobal: true,
      useFactory: async () => ({
        store: redisStore as any,
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
        ttl: 300, // 5 minutes default
        max: 100, // Maximum number of items in cache
      }),
    }),
  ],
  providers: [DistributedLockService],
  exports: [DistributedLockService],
})
export class CacheModule {}
