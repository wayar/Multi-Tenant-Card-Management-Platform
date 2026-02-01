import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { TenantGuard } from '@common/guards/tenant.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Tenant } from '@common/decorators/tenant.decorator';
import { Role } from '@common/enums/role.enum';

@ApiTags('Reports')
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard, TenantGuard)
@ApiBearerAuth()
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('company')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Get company overview report' })
  @ApiResponse({ status: 200, description: 'Returns company report' })
  getCompanyReport(@Tenant() companyId: string) {
    return this.reportsService.getCompanyReport(companyId);
  }

  @Get('transactions')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Get transaction report' })
  @ApiResponse({ status: 200, description: 'Returns transaction report' })
  getTransactionReport(
    @Tenant() companyId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const start = startDate ? new Date(startDate) : undefined;
    const end = endDate ? new Date(endDate) : undefined;

    return this.reportsService.getTransactionReport(companyId, start, end);
  }
}
