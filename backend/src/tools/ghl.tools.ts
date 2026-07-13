import { Injectable } from '@nestjs/common';
import type Anthropic from '@anthropic-ai/sdk';
import type { UserKeys } from '../integrations/integrations.service';
import { requestJson } from './http.util';
import { AgentTool, requireKey, splitName } from './tool.interface';

const BASE_URL = 'https://services.leadconnectorhq.com';

function headers(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Version: '2021-07-28',
  };
}

@Injectable()
export class GhlCreateContactTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'ghl_create_contact',
    description: 'Create a new contact in GoHighLevel CRM.',
    input_schema: {
      type: 'object',
      properties: {
        email: { type: 'string' },
        name: { type: 'string' },
      },
      required: ['email', 'name'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const apiKey = requireKey(keys.ghlApiKey, 'GoHighLevel API key');
    const locationId = requireKey(keys.ghlLocationId, 'GoHighLevel location ID');
    const { firstName, lastName } = splitName(input.name as string);

    const data = await requestJson<{ contact?: { id?: string }; id?: string }>(
      'GoHighLevel',
      `${BASE_URL}/contacts/`,
      {
        method: 'POST',
        headers: headers(apiKey),
        body: JSON.stringify({
          locationId,
          email: input.email,
          firstName,
          lastName,
          source: 'GetFlowDone',
        }),
      },
    );

    return {
      contactId: data.contact?.id ?? data.id ?? '',
      email: input.email,
      name: input.name,
    };
  }
}

@Injectable()
export class GhlAddTagTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'ghl_add_tag',
    description: 'Add a tag to an existing GoHighLevel contact.',
    input_schema: {
      type: 'object',
      properties: {
        contact_id: { type: 'string' },
        tag: { type: 'string' },
      },
      required: ['contact_id', 'tag'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const apiKey = requireKey(keys.ghlApiKey, 'GoHighLevel API key');

    await requestJson('GoHighLevel', `${BASE_URL}/contacts/${input.contact_id as string}/tags`, {
      method: 'POST',
      headers: headers(apiKey),
      body: JSON.stringify({ tags: [input.tag] }),
    });

    return { contactId: input.contact_id, tag: input.tag, tagged: true };
  }
}

@Injectable()
export class GhlSendEmailTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'ghl_send_email',
    description: 'Send an email to a GoHighLevel contact using a template.',
    input_schema: {
      type: 'object',
      properties: {
        contact_id: { type: 'string' },
        template_id: { type: 'string', description: 'GHL email template ID' },
      },
      required: ['contact_id', 'template_id'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const apiKey = requireKey(keys.ghlApiKey, 'GoHighLevel API key');
    const contactId = input.contact_id as string;

    await requestJson('GoHighLevel', `${BASE_URL}/contacts/${contactId}/campaigns/email`, {
      method: 'POST',
      headers: headers(apiKey),
      body: JSON.stringify({
        type: 'Email',
        contactId,
        emailTemplateId: input.template_id,
      }),
    });

    return { contactId, templateId: input.template_id, sent: true };
  }
}
