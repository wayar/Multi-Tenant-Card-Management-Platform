import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsUrl, IsBoolean, MaxLength } from 'class-validator';

export class UpdateMerchantDto {
  @ApiPropertyOptional({
    description: 'Merchant name',
    example: 'Updated Coffee Shop POS',
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'Webhook URL for transaction callbacks',
    example: 'https://merchant-pos.example.com/webhooks/transaction',
  })
  @IsUrl()
  @IsOptional()
  @MaxLength(500)
  webhookUrl?: string;

  @ApiPropertyOptional({
    description: 'Whether the merchant is active',
    example: true,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
