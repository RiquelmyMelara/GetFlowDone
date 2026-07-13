import { Module } from '@nestjs/common';
import { GhlAddTagTool, GhlCreateContactTool, GhlSendEmailTool } from './ghl.tools';
import { PandadocCheckStatusTool, PandadocSendContractTool } from './pandadoc.tools';
import { SlackNotifyTool, SlackSendApprovalTool } from './slack.tools';
import { StripeGetCustomerTool, StripeGetPaymentTool, StripeListProductsTool } from './stripe.tools';
import { AGENT_TOOLS, ToolRegistry } from './tool-registry.service';

/**
 * The tools available to the agent, in the order Claude sees them. To add a
 * capability: write the class, then add it here and to the factory's `inject`
 * list — the registry picks it up from the tool's own `definition.name`.
 */
const TOOL_PROVIDERS = [
  StripeGetPaymentTool,
  StripeListProductsTool,
  StripeGetCustomerTool,
  PandadocSendContractTool,
  PandadocCheckStatusTool,
  GhlCreateContactTool,
  GhlAddTagTool,
  GhlSendEmailTool,
  SlackNotifyTool,
  SlackSendApprovalTool,
];

@Module({
  providers: [
    ...TOOL_PROVIDERS,
    {
      provide: AGENT_TOOLS,
      useFactory: (...tools: unknown[]) => tools,
      inject: TOOL_PROVIDERS,
    },
    ToolRegistry,
  ],
  exports: [ToolRegistry, SlackNotifyTool, SlackSendApprovalTool],
})
export class ToolsModule {}
