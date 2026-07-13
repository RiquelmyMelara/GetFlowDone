import { BadRequestException, Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { IntegrationsService } from '../integrations/integrations.service';
import { ChatDto } from './dto/chat.dto';
import { OrchestratorService } from './orchestrator.service';

@Controller('agent')
@UseGuards(JwtAuthGuard)
export class AgentController {
  constructor(
    private readonly orchestrator: OrchestratorService,
    private readonly integrations: IntegrationsService,
  ) {}

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  async chat(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChatDto) {
    const keys = await this.integrations.getKeys(user.userId);

    const hasAnyIntegration = Object.values(keys).some(Boolean);
    if (!hasAnyIntegration) {
      throw new BadRequestException(
        'No integrations configured. Please connect your services first.',
      );
    }

    const run = await this.orchestrator.chat(dto.message, dto.history ?? [], keys);
    return { reply: run.reply };
  }
}
