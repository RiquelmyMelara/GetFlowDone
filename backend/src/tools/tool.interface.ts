import type Anthropic from '@anthropic-ai/sdk';
import type { UserKeys } from '../integrations/integrations.service';

/**
 * One capability the Claude agent can invoke. Each implementation is a Nest
 * provider, collected by ToolRegistry — adding a tool means adding a class and
 * listing it in ToolsModule, not editing a dispatcher.
 */
export interface AgentTool {
  /** The schema Claude sees. `name` is what comes back on a tool_use block. */
  readonly definition: Anthropic.Tool;

  /** Runs the tool. Throw to signal failure; the orchestrator records it. */
  execute(input: Record<string, unknown>, keys: UserKeys): Promise<unknown>;
}

/**
 * Thrown when a tool needs a credential the user hasn't connected. Distinct
 * from a vendor API failure: the agent should tell the owner to configure the
 * integration rather than retry.
 */
export class MissingCredentialError extends Error {
  constructor(credential: string) {
    super(`${credential} is not configured. Connect it on the Integrations page.`);
    this.name = 'MissingCredentialError';
  }
}

export function requireKey(value: string | null, name: string): string {
  if (!value) throw new MissingCredentialError(name);
  return value;
}

/** Splits a full name the way every downstream vendor expects. */
export function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
  };
}
