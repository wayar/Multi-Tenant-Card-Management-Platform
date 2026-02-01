import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class DistributedLockService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DistributedLockService.name);
  private redisClient: RedisClientType;
  private readonly lockTTL: number;
  private readonly maxRetries: number;

  constructor(private readonly configService: ConfigService) {
    this.lockTTL = this.configService.get<number>('TRANSACTION_LOCK_TTL', 5000);
    this.maxRetries = this.configService.get<number>('TRANSACTION_LOCK_RETRIES', 3);
  }

  async onModuleInit() {
    const redisHost = this.configService.get<string>('REDIS_HOST', 'redis');
    const redisPort = this.configService.get<number>('REDIS_PORT', 6379);
    const redisPassword = this.configService.get<string>('REDIS_PASSWORD');

    this.logger.log(`Connecting to Redis at ${redisHost}:${redisPort}...`);

    this.redisClient = createClient({
      socket: {
        host: redisHost,
        port: redisPort,
      },
      password: redisPassword,
    });

    this.redisClient.on('error', (err) => {
      this.logger.error('Redis Client Error', err);
    });

    this.redisClient.on('connect', () => {
      this.logger.log('Redis Client Connected for Distributed Lock');
    });

    await this.redisClient.connect();
  }

  /**
   * Acquire a distributed lock with retry mechanism
   * @param lockKey - Unique identifier for the lock (e.g., "company:uuid")
   * @param ttl - Time to live in milliseconds (default: from env)
   * @param maxRetries - Maximum number of retry attempts (default: from env)
   * @returns true if lock acquired, false otherwise
   */
  async acquireLock(
    lockKey: string,
    ttl: number = this.lockTTL,
    maxRetries: number = this.maxRetries,
  ): Promise<boolean> {
    const lockValue = `${Date.now()}-${Math.random()}`;
    let retries = 0;

    while (retries < maxRetries) {
      try {
        // Try to set the lock with NX (only if not exists) and PX (expiration in ms)
        const result = await this.redisClient.set(lockKey, lockValue, {
          NX: true,
          PX: ttl,
        });

        if (result === 'OK') {
          this.logger.debug(`Lock acquired: ${lockKey}`);
          return true;
        }

        // Lock already exists, wait with exponential backoff
        const backoffDelay = Math.min(100 * Math.pow(2, retries), 1000);
        this.logger.warn(
          `Lock ${lockKey} already held, retry ${retries + 1}/${maxRetries} in ${backoffDelay}ms`,
        );

        await this.sleep(backoffDelay);
        retries++;
      } catch (error) {
        this.logger.error(`Error acquiring lock ${lockKey}:`, error);
        throw error;
      }
    }

    this.logger.error(`Failed to acquire lock ${lockKey} after ${maxRetries} retries`);
    return false;
  }

  /**
   * Release a distributed lock
   * @param lockKey - The lock identifier to release
   */
  async releaseLock(lockKey: string): Promise<void> {
    try {
      await this.redisClient.del(lockKey);
      this.logger.debug(`Lock released: ${lockKey}`);
    } catch (error) {
      this.logger.error(`Error releasing lock ${lockKey}:`, error);
      throw error;
    }
  }

  /**
   * Execute a function with automatic lock acquisition and release
   * @param lockKey - The lock identifier
   * @param callback - Function to execute while holding the lock
   * @param ttl - Lock time to live in milliseconds
   */
  async withLock<T>(
    lockKey: string,
    callback: () => Promise<T>,
    ttl: number = this.lockTTL,
  ): Promise<T> {
    const lockAcquired = await this.acquireLock(lockKey, ttl);

    if (!lockAcquired) {
      throw new Error(`Failed to acquire lock: ${lockKey}`);
    }

    try {
      const result = await callback();
      return result;
    } finally {
      await this.releaseLock(lockKey);
    }
  }

  /**
   * Check if a lock exists
   * @param lockKey - The lock identifier to check
   */
  async isLocked(lockKey: string): Promise<boolean> {
    try {
      const exists = await this.redisClient.exists(lockKey);
      return exists === 1;
    } catch (error) {
      this.logger.error(`Error checking lock ${lockKey}:`, error);
      return false;
    }
  }

  /**
   * Get remaining TTL for a lock
   * @param lockKey - The lock identifier
   * @returns TTL in milliseconds, -1 if lock doesn't exist, -2 if no expiration
   */
  async getLockTTL(lockKey: string): Promise<number> {
    try {
      return await this.redisClient.pTTL(lockKey);
    } catch (error) {
      this.logger.error(`Error getting TTL for lock ${lockKey}:`, error);
      return -1;
    }
  }

  /**
   * Extend lock expiration
   * @param lockKey - The lock identifier
   * @param additionalTTL - Additional time in milliseconds
   */
  async extendLock(lockKey: string, additionalTTL: number): Promise<boolean> {
    try {
      const currentTTL = await this.getLockTTL(lockKey);
      if (currentTTL > 0) {
        await this.redisClient.pExpire(lockKey, currentTTL + additionalTTL);
        this.logger.debug(`Lock ${lockKey} extended by ${additionalTTL}ms`);
        return true;
      }
      return false;
    } catch (error) {
      this.logger.error(`Error extending lock ${lockKey}:`, error);
      return false;
    }
  }

  /**
   * Force release all locks (use with caution!)
   */
  async releaseAllLocks(pattern: string = 'company:*'): Promise<number> {
    try {
      const keys = await this.redisClient.keys(pattern);
      if (keys.length > 0) {
        const deleted = await this.redisClient.del(keys);
        this.logger.warn(`Force released ${deleted} locks matching pattern: ${pattern}`);
        return deleted;
      }
      return 0;
    } catch (error) {
      this.logger.error(`Error releasing all locks with pattern ${pattern}:`, error);
      throw error;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async onModuleDestroy() {
    if (this.redisClient && this.redisClient.isOpen) {
      await this.redisClient.quit();
      this.logger.log('Redis connection closed');
    }
  }
}
