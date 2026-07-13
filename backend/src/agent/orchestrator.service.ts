import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { StepStatus } from '@prisma/client';
import type { UserKeys } from '../integrations/integrations.service';
import { ToolRegistry } from '../tools/tool-registry.service';
import { MAX_TOKENS, MAX_TURNS, SYSTEM_PROMPT } from './agent.constants';

export interface AgentStep {
  name: string;
  status: StepStatus;
  result: string;
}

export interface AgentRun {
  steps: AgentStep[];
  /** Concatenated text the model produced on its final turn. */
  reply: string;
  /** True when the run hit MAX_TURNS instead of the model finishing. */
  exhausted: boolean;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

@Injectable()
export class OrchestratorService {
  private readonly logger = new Logger(OrchestratorService.name);
  private readonly anthropic: Anthropic;
  private readonly model: string;

  constructor(
    config: ConfigService,
    private readonly tools: ToolRegistry,
  ) {
    this.anthropic = new Anthropic({ apiKey: config.getOrThrow<string>('ANTHROPIC_API_KEY') });
    this.model = config.get<string>('ANTHROPIC_MODEL', 'claude-opus-4-8');
  }

  /** Runs the full onboarding sequence for one paying client. */
  async runOnboarding(params: {
    clientName: string;
    clientEmail: string;
    productName: string;
    contractTemplateId: string | null;
    ghlTag: string | null;
    welcomeEmailTemplateId: string | null;
    keys: UserKeys;
  }): Promise<AgentRun> {
    const prompt = [
      'A new payment was received. Run the full onboarding sequence for:',
      `- Client: ${params.clientName || 'Unknown'} (${params.clientEmail})`,
      `- Product: ${params.productName}`,
      `- Contract template: ${params.contractTemplateId ?? 'not configured — skip the contract step'}`,
      `- GHL tag: ${params.ghlTag ?? 'not configured — skip tagging'}`,
      `- Welcome email template: ${params.welcomeEmailTemplateId ?? 'not configured — skip the welcome email'}`,
      '',
      'Execute each configured step in order. If any step fails, stop and notify the owner on Slack.',
    ].join('\n');

    return this.loop([{ role: 'user', content: prompt }], params.keys);
  }

  /** Handles one conversational turn from the agency owner. */
  async chat(message: string, history: ChatMessage[], keys: UserKeys): Promise<AgentRun> {
    const messages: Anthropic.MessageParam[] = [
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: message },
    ];

    return this.loop(messages, keys);
  }

  /**
   * The tool-use loop. Each iteration sends the conversation, appends whatever
   * the model produced, and — if it asked for tools — runs them and feeds the
   * results back. It terminates only on a non-`tool_use` stop reason, so tool
   * results are always returned to the model before the loop can exit.
   */
  private async loop(messages: Anthropic.MessageParam[], keys: UserKeys): Promise<AgentRun> {
    const steps: AgentStep[] = [];

    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const response = await this.anthropic.messages.create({
        model: this.model,
        max_tokens: MAX_TOKENS,
        thinking: { type: 'adaptive' },
        system: SYSTEM_PROMPT,
        tools: this.tools.definitions,
        messages,
      });

      // Echo the model's turn back verbatim — thinking blocks and tool_use
      // blocks must survive the round trip unmodified.
      messages.push({ role: 'assistant', content: response.content });

      if (response.stop_reason === 'pause_turn') {
        continue;
      }

      if (response.stop_reason !== 'tool_use') {
        return {
          steps,
          reply: this.textOf(response),
          exhausted: false,
        };
      }

      const toolUses = response.content.filter(
        (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use',
      );

      const results: Anthropic.ToolResultBlockParam[] = [];

      for (const block of toolUses) {
        const outcome = await this.tools.execute(
          block.name,
          block.input as Record<string, unknown>,
          keys,
        );

        steps.push({
          name: block.name,
          status: outcome.isError ? StepStatus.FAILED : StepStatus.COMPLETED,
          result: outcome.content.slice(0, 2000),
        });

        results.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: outcome.content,
          is_error: outcome.isError,
        });
      }

      messages.push({ role: 'user', content: results });
    }

    this.logger.warn(`Agent run hit the ${MAX_TURNS}-turn ceiling; stopping.`);
    return {
      steps,
      reply: `I stopped after ${MAX_TURNS} steps without finishing. Check the onboarding log for what completed.`,
      exhausted: true,
    };
  }

  private textOf(response: Anthropic.Message): string {
    return response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .trim();
  }
}
