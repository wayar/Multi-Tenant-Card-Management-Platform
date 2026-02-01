import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { TransactionsService } from './transactions.service';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { TenantGuard } from '@common/guards/tenant.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Tenant } from '@common/decorators/tenant.decorator';
import { Role } from '@common/enums/role.enum';

@ApiTags('Transactions')
@Controller('transactions')
@UseGuards(JwtAuthGuard, RolesGuard, TenantGuard)
@ApiBearerAuth()
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Get()
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN, Role.AGENT)
  @ApiOperation({ summary: 'Get all transactions' })
  @ApiResponse({ status: 200, description: 'Returns all transactions' })
  async findAll(@Tenant() companyId: string) {
    return this.transactionsService.findAll(companyId);
  }

  @Get('statistics')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Get transaction statistics' })
  @ApiResponse({ status: 200, description: 'Returns transaction statistics' })
  async getStatistics(@Tenant() companyId: string) {
    return this.transactionsService.getStatistics(companyId);
  }

  @Get('card/:cardId')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN, Role.AGENT, Role.MEMBER)
  @ApiOperation({ summary: 'Get transactions for a specific card' })
  @ApiResponse({ status: 200, description: 'Returns card transactions' })
  async findByCard(@Param('cardId') cardId: string) {
    return this.transactionsService.findByCard(cardId);
  }

  @Get(':id')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN, Role.AGENT)
  @ApiOperation({ summary: 'Get transaction by ID' })
  @ApiResponse({ status: 200, description: 'Returns transaction details' })
  async findOne(@Param('id') id: string) {
    return this.transactionsService.findOne(id);
  }
}
