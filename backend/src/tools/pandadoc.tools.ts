import { Injectable } from '@nestjs/common';
import type Anthropic from '@anthropic-ai/sdk';
import type { UserKeys } from '../integrations/integrations.service';
import { requestJson } from './http.util';
import { AgentTool, requireKey, splitName } from './tool.interface';

const BASE_URL = 'https://api.pandadoc.com/public/v1';

function headers(apiKey: string): Record<string, string> {
  return {
    Authorization: `API-Key ${apiKey}`,
    'Content-Type': 'application/json',
  };
}

@Injectable()
export class PandadocSendContractTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'pandadoc_send_contract',
    description: 'Create and send a contract from a PandaDoc template.',
    input_schema: {
      type: 'object',
      properties: {
        template_id: { type: 'string', description: 'PandaDoc template UUID' },
        recipient_email: { type: 'string' },
        recipient_name: { type: 'string' },
      },
      required: ['template_id', 'recipient_email', 'recipient_name'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const apiKey = requireKey(keys.pandadocApiKey, 'PandaDoc API key');
    const recipientName = input.recipient_name as string;
    const { firstName, lastName } = splitName(recipientName);

    const doc = await requestJson<{ id: string }>('PandaDoc', `${BASE_URL}/documents`, {
      method: 'POST',
      headers: headers(apiKey),
      body: JSON.stringify({
        name: `Contract for ${recipientName}`,
        template_uuid: input.template_id,
        recipients: [
          {
            email: input.recipient_email,
            first_name: firstName,
            last_name: lastName,
            role: 'Client',
          },
        ],
      }),
    });

    await requestJson('PandaDoc', `${BASE_URL}/documents/${doc.id}/send`, {
      method: 'POST',
      headers: headers(apiKey),
      body: JSON.stringify({
        message: `Hi ${firstName || 'there'}, please review and sign your contract.`,
        silent: false,
      }),
    });

    return { document_id: doc.id, status: 'sent' };
  }
}

@Injectable()
export class PandadocCheckStatusTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'pandadoc_check_status',
    description: 'Check the status of a PandaDoc document — for example, whether a client has signed it yet.',
    input_schema: {
      type: 'object',
      properties: {
        document_id: { type: 'string', description: 'PandaDoc document ID' },
      },
      required: ['document_id'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const apiKey = requireKey(keys.pandadocApiKey, 'PandaDoc API key');

    const doc = await requestJson<{ status?: string }>(
      'PandaDoc',
      `${BASE_URL}/documents/${input.document_id as string}`,
      { headers: headers(apiKey) },
    );

    return { document_id: input.document_id, status: doc.status ?? 'unknown' };
  }
}
