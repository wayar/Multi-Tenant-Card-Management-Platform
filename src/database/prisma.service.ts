import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
      ],
      errorFormat: 'pretty',
    });

    // Log queries in development
    if (process.env.NODE_ENV === 'development') {
      this.$on('query' as never, (e: any) => {
        this.logger.debug(`Query: ${e.query}`);
        this.logger.debug(`Duration: ${e.duration}ms`);
      });
    }

    this.$on('error' as never, (e: any) => {
      this.logger.error(`Database Error: ${e.message}`);
    });

    this.$on('warn' as never, (e: any) => {
      this.logger.warn(`Database Warning: ${e.message}`);
    });
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('Database connection established');
    } catch (error) {
      this.logger.error('Failed to connect to database', error);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Database connection closed');
  }

  /**
   * Enable Prisma query preview features for raw queries
   */
  async executeRawQuery<T = any>(query: string, params?: any[]): Promise<T> {
    return this.$queryRawUnsafe(query, ...(params || []));
  }

  /**
   * Transaction with retry logic
   */
  async runTransaction<T>(
    callback: (tx: PrismaClient) => Promise<T>,
    maxRetries = 3,
  ): Promise<T> {
    let lastError: any;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.$transaction(async (tx) => {
          return await callback(tx as any);
        }, {
          maxWait: 5000, // 5 seconds
          timeout: 10000, // 10 seconds
          isolationLevel: 'Serializable',
        });
      } catch (error: any) {
        lastError = error;

        // Check if error is retryable (deadlock, serialization failure)
        const isRetryable =
          error.code === 'P2034' || // Transaction conflict
          error.code === '40001' || // Serialization failure
          error.code === '40P01';   // Deadlock detected

        if (!isRetryable || attempt === maxRetries) {
          break;
        }

        // Exponential backoff
        const delay = Math.min(100 * Math.pow(2, attempt - 1), 1000);
        this.logger.warn(
          `Transaction attempt ${attempt} failed, retrying in ${delay}ms...`,
        );
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    this.logger.error(`Transaction failed after ${maxRetries} attempts`, lastError);
    throw lastError;
  }

  /**
   * Health check for database connection
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.error('Database health check failed', error);
      return false;
    }
  }
}
