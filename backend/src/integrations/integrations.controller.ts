import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { SaveIntegrationsDto } from './dto/save-integrations.dto';
import { IntegrationsService } from './integrations.service';

@Controller('integrations')
@UseGuards(JwtAuthGuard)
export class IntegrationsController {
  constructor(private readonly integrations: IntegrationsService) {}

  @Get()
  async get(@CurrentUser() user: AuthenticatedUser) {
    return { integrations: await this.integrations.getMasked(user.userId) };
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  async save(@CurrentUser() user: AuthenticatedUser, @Body() dto: SaveIntegrationsDto) {
    await this.integrations.save(user.userId, dto);
    return { message: 'Integrations saved' };
  }
}
