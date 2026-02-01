import { ApiProperty } from '@nestjs/swagger';

export class MerchantResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: 'Coffee Shop POS' })
  name: string;

  @ApiProperty({ example: 'https://merchant-pos.example.com/webhooks/transaction' })
  webhookUrl: string;

  @ApiProperty({
    example: 'mch_live_abc123def456ghi789jkl',
    description: 'Security token for webhook authentication',
  })
  securityToken: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt: Date;

  @ApiProperty({ example: 150, required: false })
  transactionCount?: number;
}
