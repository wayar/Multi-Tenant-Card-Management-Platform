import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CardsService } from './cards.service';
import { CreateCardDto } from './dto/create-card.dto';
import { UpdateCardDto } from './dto/update-card.dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { TenantGuard } from '@common/guards/tenant.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Tenant } from '@common/decorators/tenant.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Role } from '@common/enums/role.enum';

@ApiTags('Cards')
@Controller('cards')
@UseGuards(JwtAuthGuard, RolesGuard, TenantGuard)
@ApiBearerAuth()
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  @Post()
  @Roles(Role.COMPANY_ADMIN, Role.AGENT)
  @ApiOperation({ summary: 'Issue a new card' })
  @ApiResponse({ status: 201, description: 'Card issued successfully' })
  create(@Body() createCardDto: CreateCardDto, @Tenant() companyId: string) {
    return this.cardsService.create(createCardDto, companyId);
  }

  @Get()
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN, Role.AGENT)
  @ApiOperation({ summary: 'Get all cards' })
  @ApiResponse({ status: 200, description: 'Returns all cards' })
  findAll(@Tenant() companyId: string) {
    return this.cardsService.findAll(companyId);
  }

  @Get('my-cards')
  @Roles(Role.MEMBER)
  @ApiOperation({ summary: 'Get cards for current user' })
  @ApiResponse({ status: 200, description: 'Returns user cards' })
  findMyCards(@CurrentUser('userId') userId: string) {
    return this.cardsService.findByUser(userId);
  }

  @Get(':id')
  @Roles(Role.PLATFORM_ADMIN, Role.COMPANY_ADMIN, Role.AGENT, Role.MEMBER)
  @ApiOperation({ summary: 'Get card by ID' })
  @ApiResponse({ status: 200, description: 'Returns card details' })
  findOne(@Param('id') id: string) {
    return this.cardsService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.COMPANY_ADMIN, Role.AGENT)
  @ApiOperation({ summary: 'Update card limits and status' })
  @ApiResponse({ status: 200, description: 'Card updated successfully' })
  update(@Param('id') id: string, @Body() updateCardDto: UpdateCardDto) {
    return this.cardsService.update(id, updateCardDto);
  }

  @Post(':id/suspend')
  @Roles(Role.COMPANY_ADMIN, Role.AGENT)
  @ApiOperation({ summary: 'Suspend a card' })
  @ApiResponse({ status: 200, description: 'Card suspended successfully' })
  suspend(@Param('id') id: string) {
    return this.cardsService.suspend(id);
  }

  @Post(':id/activate')
  @Roles(Role.COMPANY_ADMIN, Role.AGENT)
  @ApiOperation({ summary: 'Activate a suspended card' })
  @ApiResponse({ status: 200, description: 'Card activated successfully' })
  activate(@Param('id') id: string) {
    return this.cardsService.activate(id);
  }

  @Delete(':id')
  @Roles(Role.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Deactivate a card' })
  @ApiResponse({ status: 200, description: 'Card deactivated successfully' })
  remove(@Param('id') id: string) {
    return this.cardsService.remove(id);
  }
}
