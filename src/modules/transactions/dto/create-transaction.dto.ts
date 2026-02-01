import { IsUUID, IsNumber, IsEnum, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TransactionType } from '@common/enums/status.enum';

export class CreateTransactionDto {
  @ApiProperty({ description: 'Card ID' })
  @IsUUID()
  cardId: string;

  @ApiProperty({ description: 'Merchant ID' })
  @IsUUID()
  merchantId: string;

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

  @ApiProperty({ description: 'Merchant reference', required: false })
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
