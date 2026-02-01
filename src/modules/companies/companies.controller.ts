import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CompaniesService } from './companies.service';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { TopUpBalanceDto } from './dto/top-up-balance.dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';

@ApiTags('Companies')
@Controller('companies')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Post()
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Create a new company (Platform Admin only)' })
  @ApiResponse({ status: 201, description: 'Company created successfully' })
  create(@Body() createCompanyDto: CreateCompanyDto) {
    return this.companiesService.create(createCompanyDto);
  }

  @Get()
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Get all companies (Platform Admin only)' })
  @ApiResponse({ status: 200, description: 'Returns all companies' })
  findAll(@Query('isActive') isActive?: string) {
    const active = isActive ? isActive === 'true' : undefined;
    return this.companiesService.findAll(active);
  }

  @Get(':id')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Get company by ID' })
  @ApiResponse({ status: 200, description: 'Returns company details' })
  findOne(@Param('id') id: string) {
    return this.companiesService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Update company details' })
  @ApiResponse({ status: 200, description: 'Company updated successfully' })
  update(@Param('id') id: string, @Body() updateCompanyDto: UpdateCompanyDto) {
    return this.companiesService.update(id, updateCompanyDto);
  }

  @Post(':id/top-up')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Top up company balance' })
  @ApiResponse({ status: 200, description: 'Balance topped up successfully' })
  topUpBalance(@Param('id') id: string, @Body() topUpDto: TopUpBalanceDto) {
    return this.companiesService.topUpBalance(id, topUpDto);
  }

  @Get(':id/balance-history')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Get company balance history' })
  @ApiResponse({ status: 200, description: 'Returns balance history' })
  getBalanceHistory(@Param('id') id: string, @Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 50;
    return this.companiesService.getBalanceHistory(id, limitNum);
  }

  @Delete(':id')
  @Roles(Role.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Deactivate company (Platform Admin only)' })
  @ApiResponse({ status: 200, description: 'Company deactivated successfully' })
  remove(@Param('id') id: string) {
    return this.companiesService.remove(id);
  }
}
