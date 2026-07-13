import { createHmac } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  RawBodyRequest,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { OnboardingStatus } from '@prisma/client';
import { OnboardingService } from '../onboarding/onboarding.service';
import { PrismaService } from '../prisma/prisma.service';
import { VaultService } from '../vault/vault.service';

/** Slack rejects any signature computed over a request older than five minutes. */
const MAX_SIGNATURE_AGE_SECONDS = 300;

interface SlackAction {
  action_id: string;
  value: string;
}

interface SlackInteractionPayload {
  type: string;
  actions?: SlackAction[];
  user?: { name?: string };
}

/**
 * Receives button clicks from the approval message. Without this, a product in
 * approval mode would post its Yes/Skip buttons to Slack and then never hear
 * back — the run would sit in AWAITING_APPROVAL forever.
 *
 * Point your Slack app's "Interactivity & Shortcuts" request URL at
 * POST /webhook/slack/interactivity.
 */
@Controller('webhook/slack')
export class SlackController {
  private readonly logger = new Logger(SlackController.name);
  private readonly signingSecret: string;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly onboarding: OnboardingService,
  ) {
    this.signingSecret = config.get<string>('SLACK_SIGNING_SECRET', '');
  }

  @Post('interactivity')
  @HttpCode(HttpStatus.OK)
  async interactivity(
    @Req() req: RawBodyRequest<Request>,
    @Body() body: { payload?: string },
    @Headers('x-slack-signature') signature: string,
    @Headers('x-slack-request-timestamp') timestamp: string,
  ) {
    this.verify(req.rawBody, signature, timestamp);

    if (!body.payload) {
      throw new BadRequestException('Missing payload');
    }

    let payload: SlackInteractionPayload;
    try {
      payload = JSON.parse(body.payload);
    } catch {
      throw new BadRequestException('Payload is not valid JSON');
    }

    const action = payload.actions?.[0];
    if (!action) {
      return { text: 'No action to process.' };
    }

    const logId = action.value;
    const log = await this.prisma.onboardingLog.findUnique({ where: { id: logId } });

    if (!log) {
      return { text: `That onboarding run no longer exists.`, replace_original: false };
    }

    // The owner may click twice, or click after the run already moved on.
    if (log.status !== OnboardingStatus.AWAITING_APPROVAL) {
      return {
        text: `Already handled — this onboarding is ${log.status.toLowerCase()}.`,
        replace_original: true,
      };
    }

    const who = payload.user?.name ?? 'someone';

    if (action.action_id === 'skip_onboarding') {
      await this.onboarding.skip(logId);
      return {
        text: `Skipped onboarding for ${log.clientName || log.clientEmail} (by ${who}).`,
        replace_original: true,
      };
    }

    if (action.action_id === 'approve_onboarding') {
      // Slack times out the interaction after 3 seconds, so acknowledge now and
      // let the agent run in the background.
      void this.onboarding.execute(logId).catch((error) => {
        this.logger.error(`Approved onboarding ${logId} threw: ${error}`);
      });

      return {
        text: `Onboarding ${log.clientName || log.clientEmail} now (approved by ${who}). I'll report back here.`,
        replace_original: true,
      };
    }

    return { text: `Unknown action: ${action.action_id}` };
  }

  /**
   * Slack signs `v0:{timestamp}:{raw body}` with the app's signing secret.
   * The timestamp check stops a captured request from being replayed later.
   */
  private verify(rawBody: Buffer | undefined, signature: string, timestamp: string): void {
    if (!this.signingSecret) {
      throw new UnauthorizedException('Slack signing secret is not configured on this server');
    }
    if (!rawBody || !signature || !timestamp) {
      throw new UnauthorizedException('Missing Slack signature headers');
    }

    const age = Math.abs(Date.now() / 1000 - Number(timestamp));
    if (!Number.isFinite(age) || age > MAX_SIGNATURE_AGE_SECONDS) {
      throw new UnauthorizedException('Slack request timestamp is too old');
    }

    const expected =
      'v0=' +
      createHmac('sha256', this.signingSecret)
        .update(`v0:${timestamp}:${rawBody.toString('utf8')}`)
        .digest('hex');

    if (!VaultService.safeEqual(expected, signature)) {
      throw new UnauthorizedException('Invalid Slack signature');
    }
  }
}
