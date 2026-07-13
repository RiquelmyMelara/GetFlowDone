import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { ToolsModule } from '../tools/tools.module';
import { AgentController } from './agent.controller';
import { OrchestratorService } from './orchestrator.service';

@Module({
  imports: [ToolsModule, IntegrationsModule],
  controllers: [AgentController],
  providers: [OrchestratorService],
  exports: [OrchestratorService],
})
export class AgentModule {}
