import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { OnboardingModule } from '../onboarding/onboarding.module';
import { ToolsModule } from '../tools/tools.module';
import { SlackController } from './slack.controller';
import { StripeController } from './stripe.controller';
import { StripeWebhookService } from './stripe-webhook.service';

@Module({
  imports: [IntegrationsModule, OnboardingModule, ToolsModule],
  controllers: [StripeController, SlackController],
  providers: [StripeWebhookService],
})
export class WebhooksModule {}
