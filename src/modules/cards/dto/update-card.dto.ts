import { IsNumber, IsEnum, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CardStatus } from '@common/enums/status.enum';

export class UpdateCardDto {
  @ApiProperty({ description: 'Daily spending limit', required: false })
  @IsNumber()
  @Min(0)
  @IsOptional()
  dailyLimit?: number;

  @ApiProperty({ description: 'Monthly spending limit', required: false })
  @IsNumber()
  @Min(0)
  @IsOptional()
  monthlyLimit?: number;

  @ApiProperty({ enum: CardStatus, description: 'Card status', required: false })
  @IsEnum(CardStatus)
  @IsOptional()
  status?: CardStatus;
}
