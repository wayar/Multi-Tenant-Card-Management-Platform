import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsUrl, MaxLength } from 'class-validator';

export class CreateMerchantDto {
  @ApiProperty({
    description: 'Merchant name',
    example: 'Coffee Shop POS',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    description: 'Webhook URL for transaction callbacks',
    example: 'https://merchant-pos.example.com/webhooks/transaction',
  })
  @IsUrl()
  @IsNotEmpty()
  @MaxLength(500)
  webhookUrl: string;
}
