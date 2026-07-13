import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { StripeWebhookService } from './stripe-webhook.service';

@Controller('webhook')
export class StripeController {
  constructor(private readonly stripeWebhook: StripeWebhookService) {}

  /**
   * Stripe signs the exact bytes it sent, so this reads `req.rawBody` — the
   * parsed body would have been re-serialized and would not verify.
   */
  @Post(':userId')
  @HttpCode(HttpStatus.OK)
  async handle(
    @Param('userId') userId: string,
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!signature) {
      throw new BadRequestException('Missing stripe-signature header');
    }
    if (!req.rawBody) {
      throw new BadRequestException('Missing request body');
    }

    return this.stripeWebhook.handle(userId, req.rawBody, signature);
  }
}
