import { Injectable } from '@nestjs/common';
import type Anthropic from '@anthropic-ai/sdk';
import type { UserKeys } from '../integrations/integrations.service';
import { VendorApiError } from './http.util';
import { AgentTool, requireKey } from './tool.interface';

/**
 * Slack incoming webhooks answer with the literal body "ok", not JSON, so these
 * bypass `requestJson` and check the status directly.
 */
async function postToSlack(webhookUrl: string, payload: unknown): Promise<void> {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new VendorApiError('Slack', response.status, await response.text());
  }
}

@Injectable()
export class SlackNotifyTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'slack_notify',
    description: 'Send a notification message to the agency owner via Slack.',
    input_schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
      },
      required: ['message'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const webhookUrl = requireKey(keys.slackWebhookUrl, 'Slack webhook URL');
    await postToSlack(webhookUrl, { text: input.message });
    return { notified: true };
  }
}

@Injectable()
export class SlackSendApprovalTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'slack_send_approval',
    description:
      'Send an approval request to Slack with Yes/Skip buttons. The owner clicking a button ' +
      'resumes or cancels the onboarding run identified by log_id.',
    input_schema: {
      type: 'object',
      properties: {
        client_name: { type: 'string' },
        product_name: { type: 'string' },
        log_id: { type: 'string', description: 'The onboarding log ID this approval decides' },
      },
      required: ['client_name', 'product_name', 'log_id'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const webhookUrl = requireKey(keys.slackWebhookUrl, 'Slack webhook URL');
    await SlackSendApprovalTool.send(
      webhookUrl,
      input.client_name as string,
      input.product_name as string,
      input.log_id as string,
    );
    return { approvalRequested: true, logId: input.log_id };
  }

  /**
   * Also called directly by the webhook flow when a product is in approval
   * mode, before the agent is involved at all.
   */
  static async send(
    webhookUrl: string,
    clientName: string,
    productName: string,
    logId: string,
  ): Promise<void> {
    await postToSlack(webhookUrl, {
      text: `New payment from ${clientName} — onboard them?`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*New payment received*\n${clientName} just paid for *${productName}*.\nOnboard now?`,
          },
        },
        {
          type: 'actions',
          block_id: `approval_${logId}`,
          elements: [
            {
              type: 'button',
              text: { type: 'plain_text', text: 'Yes, onboard' },
              style: 'primary',
              action_id: 'approve_onboarding',
              value: logId,
            },
            {
              type: 'button',
              text: { type: 'plain_text', text: 'Skip' },
              style: 'danger',
              action_id: 'skip_onboarding',
              value: logId,
            },
          ],
        },
      ],
    });
  }
}
