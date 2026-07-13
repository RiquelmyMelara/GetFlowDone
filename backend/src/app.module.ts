import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AgentModule } from './agent/agent.module';
import { AuthModule } from './auth/auth.module';
import { validateEnv } from './config/configuration';
import { IntegrationsModule } from './integrations/integrations.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { ToolsModule } from './tools/tools.module';
import { VaultModule } from './vault/vault.module';
import { WebhooksModule } from './webhooks/webhooks.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    PrismaModule,
    VaultModule,
    AuthModule,
    IntegrationsModule,
    ToolsModule,
    AgentModule,
    ProductsModule,
    OnboardingModule,
    WebhooksModule,
  ],
})
export class AppModule {}
