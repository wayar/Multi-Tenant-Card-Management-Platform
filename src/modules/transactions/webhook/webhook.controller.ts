import {
  Controller,
  Post,
  Body,
  Headers,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { WebhookTransactionDto, WebhookResponseDto } from '../dto/webhook-transaction.dto';
import { TransactionProcessorService } from '../processing/transaction-processor.service';
import { PrismaService } from '@/database/prisma.service';

@ApiTags('Webhooks')
@Controller('webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(
    private readonly transactionProcessor: TransactionProcessorService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('transaction')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Receive transaction from merchant' })
  @ApiHeader({ name: 'X-Merchant-Token', description: 'Merchant security token' })
  @ApiResponse({
    status: 200,
    description: 'Transaction processed successfully',
    type: WebhookResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid merchant token' })
  @ApiResponse({ status: 400, description: 'Invalid transaction data' })
  async processTransaction(
    @Headers('x-merchant-token') merchantToken: string,
    @Body() dto: WebhookTransactionDto,
  ): Promise<WebhookResponseDto> {
    const startTime = Date.now();

    try {
      // Validate merchant token
      const merchant = await this.validateMerchantToken(merchantToken);
      if (!merchant) {
        throw new UnauthorizedException('Invalid merchant token');
      }

      this.logger.log(
        `Webhook received from merchant: ${merchant.name}, card: ${dto.cardNumber}`,
      );

      // Process transaction
      const result = await this.transactionProcessor.processTransaction(dto, merchant.id);

      const processingTime = Date.now() - startTime;
      this.logger.log(`Transaction processed in ${processingTime}ms: ${result.transactionId}`);

      return result;
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logger.error(
        `Transaction failed after ${processingTime}ms: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  private async validateMerchantToken(token: string) {
    if (!token) {
      return null;
    }

    try {
      const merchant = await this.prisma.merchant.findFirst({
        where: {
          securityToken: token,
          isActive: true,
        },
      });

      return merchant;
    } catch (error) {
      this.logger.error('Error validating merchant token', error);
      return null;
    }
  }
}
