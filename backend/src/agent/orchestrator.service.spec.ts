import { ConfigService } from '@nestjs/config';
import type Anthropic from '@anthropic-ai/sdk';
import { OrchestratorService } from './orchestrator.service';
import { ToolRegistry } from '../tools/tool-registry.service';
import type { UserKeys } from '../integrations/integrations.service';

const NO_KEYS = {} as UserKeys;

function textBlock(text: string): Anthropic.TextBlock {
  return { type: 'text', text, citations: null } as Anthropic.TextBlock;
}

function toolUseBlock(id: string, name: string): Anthropic.ToolUseBlock {
  return { type: 'tool_use', id, name, input: {} } as Anthropic.ToolUseBlock;
}

function reply(
  stopReason: Anthropic.Message['stop_reason'],
  content: Anthropic.ContentBlock[],
): Anthropic.Message {
  return { stop_reason: stopReason, content } as Anthropic.Message;
}

/** Replays a fixed script of API responses and records what it was sent. */
function stubAnthropic(service: OrchestratorService, script: Anthropic.Message[]) {
  const sentBodies: Anthropic.MessageCreateParamsNonStreaming[] = [];
  let call = 0;

  const create = jest.fn(async (body: Anthropic.MessageCreateParamsNonStreaming) => {
    // Deep-copy: the service mutates its `messages` array as the loop runs, so
    // holding a reference would let later turns rewrite what we recorded.
    sentBodies.push(JSON.parse(JSON.stringify(body)));
    return script[call++];
  });

  (service as unknown as { anthropic: { messages: { create: unknown } } }).anthropic = {
    messages: { create },
  };

  return { sentBodies, create };
}

function buildService(registry: Partial<ToolRegistry>): OrchestratorService {
  const config = {
    getOrThrow: () => 'test-key',
    get: (_key: string, fallback: string) => fallback,
  } as unknown as ConfigService;

  return new OrchestratorService(config, registry as ToolRegistry);
}

describe('OrchestratorService', () => {
  describe('the tool-use loop', () => {
    it('always sends tool results back to the model before finishing', async () => {
      // This is the bug the Python original had: it appended tool results and
      // then broke out of the loop on stop_reason === "end_turn", so the model
      // never saw the results of the tools it had just asked for.
      const registry: Partial<ToolRegistry> = {
        definitions: [],
        execute: jest.fn(async () => ({ content: '{"document_id":"doc_1"}', isError: false })),
      };
      const service = buildService(registry);

      const { sentBodies } = stubAnthropic(service, [
        reply('tool_use', [toolUseBlock('tu_1', 'pandadoc_send_contract')]),
        reply('end_turn', [textBlock('Contract sent.')]),
      ]);

      const run = await service.chat('Send the contract', [], NO_KEYS);

      // Two API calls: one asking for the tool, one after the result went back.
      expect(sentBodies).toHaveLength(2);

      const followUp = sentBodies[1].messages;
      const toolResultTurn = followUp[followUp.length - 1];

      expect(toolResultTurn.role).toBe('user');
      expect(toolResultTurn.content).toEqual([
        expect.objectContaining({
          type: 'tool_result',
          tool_use_id: 'tu_1',
          content: '{"document_id":"doc_1"}',
          is_error: false,
        }),
      ]);

      expect(run.reply).toBe('Contract sent.');
      expect(run.exhausted).toBe(false);
      expect(run.steps).toEqual([
        { name: 'pandadoc_send_contract', status: 'COMPLETED', result: '{"document_id":"doc_1"}' },
      ]);
    });

    it('records a failing tool as a failed step and still reports the result to the model', async () => {
      const registry: Partial<ToolRegistry> = {
        definitions: [],
        execute: jest.fn(async () => ({
          content: '{"error":"PandaDoc API key is not configured."}',
          isError: true,
        })),
      };
      const service = buildService(registry);

      const { sentBodies } = stubAnthropic(service, [
        reply('tool_use', [toolUseBlock('tu_1', 'pandadoc_send_contract')]),
        reply('end_turn', [textBlock('I could not send the contract.')]),
      ]);

      const run = await service.chat('Send the contract', [], NO_KEYS);

      const followUp = sentBodies[1].messages;
      expect(followUp[followUp.length - 1].content).toEqual([
        expect.objectContaining({ tool_use_id: 'tu_1', is_error: true }),
      ]);

      expect(run.steps[0].status).toBe('FAILED');
    });

    it('runs every tool in a parallel tool-use turn and returns all results together', async () => {
      const registry: Partial<ToolRegistry> = {
        definitions: [],
        execute: jest.fn(async (name: string) => ({ content: `{"ran":"${name}"}`, isError: false })),
      };
      const service = buildService(registry);

      const { sentBodies } = stubAnthropic(service, [
        reply('tool_use', [
          toolUseBlock('tu_1', 'ghl_create_contact'),
          toolUseBlock('tu_2', 'slack_notify'),
        ]),
        reply('end_turn', [textBlock('Done.')]),
      ]);

      const run = await service.chat('Onboard them', [], NO_KEYS);

      // Both results must arrive in a single user turn — splitting them across
      // messages trains the model out of making parallel calls.
      const followUp = sentBodies[1].messages;
      const results = followUp[followUp.length - 1].content as unknown[];
      expect(results).toHaveLength(2);

      expect(run.steps.map((s) => s.name)).toEqual(['ghl_create_contact', 'slack_notify']);
    });

    it('echoes the assistant turn back verbatim so thinking blocks survive', async () => {
      const thinking = { type: 'thinking', thinking: '', signature: 'sig_abc' } as Anthropic.ThinkingBlock;
      const registry: Partial<ToolRegistry> = {
        definitions: [],
        execute: jest.fn(async () => ({ content: '{}', isError: false })),
      };
      const service = buildService(registry);

      const { sentBodies } = stubAnthropic(service, [
        reply('tool_use', [thinking, toolUseBlock('tu_1', 'slack_notify')]),
        reply('end_turn', [textBlock('Notified.')]),
      ]);

      await service.chat('Notify me', [], NO_KEYS);

      const assistantTurn = sentBodies[1].messages[1];
      expect(assistantTurn.role).toBe('assistant');
      // The thinking block must come back unmodified — the API rejects edits.
      expect(assistantTurn.content).toEqual([
        expect.objectContaining({ type: 'thinking', signature: 'sig_abc' }),
        expect.objectContaining({ type: 'tool_use', id: 'tu_1' }),
      ]);
    });

    it('stops after MAX_TURNS instead of looping forever', async () => {
      const registry: Partial<ToolRegistry> = {
        definitions: [],
        execute: jest.fn(async () => ({ content: '{}', isError: false })),
      };
      const service = buildService(registry);

      // A model that asks for a tool on every single turn, forever.
      const forever = Array.from({ length: 50 }, () =>
        reply('tool_use', [toolUseBlock('tu_x', 'slack_notify')]),
      );
      const { create } = stubAnthropic(service, forever);

      const run = await service.chat('Loop', [], NO_KEYS);

      expect(run.exhausted).toBe(true);
      expect(create).toHaveBeenCalledTimes(15); // MAX_TURNS
    });

    it('resumes a paused turn rather than treating it as the end', async () => {
      const registry: Partial<ToolRegistry> = { definitions: [], execute: jest.fn() };
      const service = buildService(registry);

      const { create } = stubAnthropic(service, [
        reply('pause_turn', [textBlock('...')]),
        reply('end_turn', [textBlock('All set.')]),
      ]);

      const run = await service.chat('Check status', [], NO_KEYS);

      expect(create).toHaveBeenCalledTimes(2);
      expect(run.reply).toBe('All set.');
    });
  });
});
