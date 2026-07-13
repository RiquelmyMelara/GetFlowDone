import { Module } from '@nestjs/common';
import { AgentModule } from '../agent/agent.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

@Module({
  imports: [AgentModule, IntegrationsModule],
  controllers: [OnboardingController],
  providers: [OnboardingService],
  exports: [OnboardingService],
})
export class OnboardingModule {}
