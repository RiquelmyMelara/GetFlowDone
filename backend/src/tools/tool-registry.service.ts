import { Inject, Injectable, Logger } from '@nestjs/common';
import type Anthropic from '@anthropic-ai/sdk';
import type { UserKeys } from '../integrations/integrations.service';
import { AgentTool } from './tool.interface';

/** DI token for the collected set of agent tools. */
export const AGENT_TOOLS = Symbol('AGENT_TOOLS');

export interface ToolOutcome {
  /** JSON string handed back to Claude as the tool_result content. */
  content: string;
  isError: boolean;
}

@Injectable()
export class ToolRegistry {
  private readonly logger = new Logger(ToolRegistry.name);
  private readonly byName = new Map<string, AgentTool>();

  constructor(@Inject(AGENT_TOOLS) tools: AgentTool[]) {
    for (const tool of tools) {
      this.byName.set(tool.definition.name, tool);
    }
  }

  /** The tool schemas passed to the Anthropic API on every request. */
  get definitions(): Anthropic.Tool[] {
    return [...this.byName.values()].map((tool) => tool.definition);
  }

  /**
   * Runs one tool call. Never throws — a failing tool becomes an error
   * tool_result so the model can react to it (retry, or notify the owner)
   * instead of the whole run blowing up.
   */
  async execute(name: string, input: Record<string, unknown>, keys: UserKeys): Promise<ToolOutcome> {
    const tool = this.byName.get(name);

    if (!tool) {
      return { content: JSON.stringify({ error: `Unknown tool: ${name}` }), isError: true };
    }

    try {
      const result = await tool.execute(input, keys);
      return { content: JSON.stringify(result ?? { ok: true }), isError: false };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Tool ${name} failed: ${message}`);
      return { content: JSON.stringify({ error: message }), isError: true };
    }
  }
}
