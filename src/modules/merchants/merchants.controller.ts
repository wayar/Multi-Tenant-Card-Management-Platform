import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
  ParseBoolPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { MerchantsService } from './merchants.service';
import { CreateMerchantDto } from './dto/create-merchant.dto';
import { UpdateMerchantDto } from './dto/update-merchant.dto';
import { MerchantResponseDto } from './dto/merchant-response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { Role } from '../../common/enums/role.enum';

@ApiTags('Merchants')
@Controller('merchants')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class MerchantsController {
  constructor(private readonly merchantsService: MerchantsService) {}

  @Post()
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Create a new merchant',
    description: 'Only PLATFORM_ADMIN can create merchants. Security token is auto-generated.',
  })
  @ApiResponse({
    status: 201,
    description: 'Merchant created successfully',
    type: MerchantResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Requires PLATFORM_ADMIN role' })
  async create(@Body() dto: CreateMerchantDto): Promise<MerchantResponseDto> {
    return this.merchantsService.create(dto);
  }

  @Get()
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Get all merchants',
    description: 'Retrieve all merchants with transaction counts',
  })
  @ApiQuery({
    name: 'isActive',
    required: false,
    type: Boolean,
    description: 'Filter by active status',
  })
  @ApiResponse({
    status: 200,
    description: 'List of merchants',
    type: [MerchantResponseDto],
  })
  async findAll(
    @Query('isActive', new ParseBoolPipe({ optional: true })) isActive?: boolean,
  ): Promise<MerchantResponseDto[]> {
    return this.merchantsService.findAll(isActive);
  }

  @Get(':id')
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Get merchant by ID',
    description: 'Retrieve detailed merchant information including security token',
  })
  @ApiParam({ name: 'id', description: 'Merchant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Merchant details',
    type: MerchantResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Merchant not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<MerchantResponseDto> {
    return this.merchantsService.findOne(id);
  }

  @Put(':id')
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Update merchant',
    description: 'Update merchant details (does not change security token)',
  })
  @ApiParam({ name: 'id', description: 'Merchant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Merchant updated successfully',
    type: MerchantResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Merchant not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMerchantDto,
  ): Promise<MerchantResponseDto> {
    return this.merchantsService.update(id, dto);
  }

  @Post(':id/regenerate-token')
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Regenerate security token',
    description:
      'Generate a new security token for the merchant. WARNING: This will invalidate the old token!',
  })
  @ApiParam({ name: 'id', description: 'Merchant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Security token regenerated',
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Security token regenerated successfully' },
        merchant: { $ref: '#/components/schemas/MerchantResponseDto' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Merchant not found' })
  async regenerateToken(@Param('id', ParseUUIDPipe) id: string) {
    return this.merchantsService.regenerateToken(id);
  }

  @Get(':id/statistics')
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Get merchant transaction statistics',
    description: 'Retrieve transaction statistics for a merchant',
  })
  @ApiParam({ name: 'id', description: 'Merchant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Merchant statistics',
    schema: {
      properties: {
        merchantId: { type: 'string' },
        merchantName: { type: 'string' },
        totalTransactions: { type: 'number' },
        approvedTransactions: { type: 'number' },
        rejectedTransactions: { type: 'number' },
        totalVolume: { type: 'number' },
        approvalRate: { type: 'string' },
      },
    },
  })
  async getStatistics(@Param('id', ParseUUIDPipe) id: string) {
    return this.merchantsService.getStatistics(id);
  }

  @Delete(':id')
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Deactivate merchant',
    description: 'Soft delete by setting isActive to false',
  })
  @ApiParam({ name: 'id', description: 'Merchant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Merchant deactivated',
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Merchant deactivated successfully' },
      },
    },
  })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.merchantsService.remove(id);
  }
}
