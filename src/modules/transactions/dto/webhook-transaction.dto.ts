import { IsString, IsNumber, IsEnum, IsOptional, IsUUID, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TransactionType } from '@common/enums/status.enum';

export class WebhookTransactionDto {
  @ApiProperty({ description: 'Card number for the transaction' })
  @IsString()
  cardNumber: string;

  @ApiProperty({ description: 'Transaction amount' })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({ description: 'Currency code', default: 'USD' })
  @IsString()
  @IsOptional()
  currency?: string = 'USD';

  @ApiProperty({ enum: TransactionType, description: 'Type of transaction' })
  @IsEnum(TransactionType)
  transactionType: TransactionType;

  @ApiProperty({ description: 'Merchant reference ID', required: false })
  @IsString()
  @IsOptional()
  merchantReference?: string;

  @ApiProperty({ description: 'Transaction description', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Additional metadata', required: false })
  @IsOptional()
  metadata?: Record<string, any>;
}

export class WebhookResponseDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty()
  transactionId: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  message: string;

  @ApiProperty({ required: false })
  balance?: number;
}
