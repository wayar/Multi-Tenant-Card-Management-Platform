import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DistributedLockService } from './distributed-lock.service';

describe('DistributedLockService', () => {
  let service: DistributedLockService;
  let mockRedisClient: any;

  beforeEach(async () => {
    mockRedisClient = {
      set: jest.fn(),
      del: jest.fn(),
      exists: jest.fn(),
      pTTL: jest.fn(),
      pExpire: jest.fn(),
      keys: jest.fn(),
      connect: jest.fn(),
      quit: jest.fn(),
      on: jest.fn(),
      isOpen: false,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DistributedLockService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: any) => {
              const config: Record<string, any> = {
                TRANSACTION_LOCK_TTL: 5000,
                TRANSACTION_LOCK_RETRIES: 3,
                REDIS_HOST: 'localhost',
                REDIS_PORT: 6379,
              };
              return config[key] !== undefined ? config[key] : defaultValue;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<DistributedLockService>(DistributedLockService);
    // Override the redis client with our mock
    (service as any).redisClient = mockRedisClient;
  });

  describe('acquireLock', () => {
    const lockKey = 'company:123';

    it('should successfully acquire lock when key is not locked', async () => {
      mockRedisClient.set.mockResolvedValue('OK');

      const result = await service.acquireLock(lockKey);

      expect(result).toBe(true);
      expect(mockRedisClient.set).toHaveBeenCalledWith(
        lockKey,
        expect.any(String),
        expect.objectContaining({
          NX: true,
          PX: expect.any(Number),
        })
      );
    });

    it('should fail to acquire lock when key is already locked', async () => {
      mockRedisClient.set.mockResolvedValue(null);

      const result = await service.acquireLock(lockKey, 5000, 1);

      expect(result).toBe(false);
      expect(mockRedisClient.set).toHaveBeenCalled();
    });

    it('should use custom timeout when provided', async () => {
      mockRedisClient.set.mockResolvedValue('OK');

      const customTimeout = 20000; // 20 seconds
      await service.acquireLock(lockKey, customTimeout);

      expect(mockRedisClient.set).toHaveBeenCalledWith(
        lockKey,
        expect.any(String),
        expect.objectContaining({
          NX: true,
          PX: customTimeout,
        })
      );
    });

    it('should handle redis errors', async () => {
      mockRedisClient.set.mockRejectedValue(new Error('Redis connection error'));

      await expect(service.acquireLock(lockKey)).rejects.toThrow('Redis connection error');
    });
  });

  describe('releaseLock', () => {
    const lockKey = 'company:123';

    it('should successfully release an acquired lock', async () => {
      mockRedisClient.del.mockResolvedValue(1);

      await service.releaseLock(lockKey);

      expect(mockRedisClient.del).toHaveBeenCalledWith(lockKey);
    });

    it('should handle release errors', async () => {
      mockRedisClient.del.mockRejectedValue(new Error('Redis delete error'));

      await expect(service.releaseLock(lockKey)).rejects.toThrow('Redis delete error');
    });
  });

  describe('isLocked', () => {
    it('should return true if lock exists', async () => {
      mockRedisClient.exists.mockResolvedValue(1);

      const result = await service.isLocked('company:123');

      expect(result).toBe(true);
    });

    it('should return false if lock does not exist', async () => {
      mockRedisClient.exists.mockResolvedValue(0);

      const result = await service.isLocked('company:123');

      expect(result).toBe(false);
    });
  });

  describe('multiple locks', () => {
    it('should handle multiple different locks independently', async () => {
      const lock1 = 'company:1';
      const lock2 = 'company:2';

      mockRedisClient.set.mockResolvedValue('OK');

      const result1 = await service.acquireLock(lock1);
      const result2 = await service.acquireLock(lock2);

      expect(result1).toBe(true);
      expect(result2).toBe(true);
      expect(mockRedisClient.set).toHaveBeenCalledTimes(2);
    });
  });
});
