import { IsUUID, IsNumber, IsString, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCardDto {
  @ApiProperty({ description: 'User ID (card holder)' })
  @IsUUID()
  userId: string;

  @ApiProperty({ description: 'Card holder name', required: false })
  @IsString()
  @IsOptional()
  cardHolderName?: string;

  @ApiProperty({ description: 'Daily spending limit' })
  @IsNumber()
  @Min(0)
  dailyLimit: number;

  @ApiProperty({ description: 'Monthly spending limit' })
  @IsNumber()
  @Min(0)
  monthlyLimit: number;
}
