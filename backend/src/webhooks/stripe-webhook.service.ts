import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { OnboardingStatus } from '@prisma/client';
import Stripe from 'stripe';
import { stripeClient } from '../common/stripe.util';
import { IntegrationsService, UserKeys } from '../integrations/integrations.service';
import { OnboardingService } from '../onboarding/onboarding.service';
import { PrismaService } from '../prisma/prisma.service';
import { SlackNotifyTool, SlackSendApprovalTool } from '../tools/slack.tools';

const HANDLED_EVENTS = new Set(['payment_intent.succeeded', 'checkout.session.completed']);

interface PaymentDetails {
  customerEmail: string;
  customerName: string;
  paymentId: string;
  productId: string;
}

@Injectable()
export class StripeWebhookService {
  private readonly logger = new Logger(StripeWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly integrations: IntegrationsService,
    private readonly onboarding: OnboardingService,
    private readonly slackNotify: SlackNotifyTool,
  ) {}

  /**
   * Verifies the Stripe signature and records the payment. Returns as soon as
   * the log row exists — the agent run is kicked off in the background so
   * Stripe gets its 200 well inside the retry window.
   */
  async handle(userId: string, rawBody: Buffer, signature: string): Promise<{ logId: string; status: string }> {
    const keys = await this.integrations.getKeys(userId);

    if (!keys.stripeWebhookSecret) {
      throw new BadRequestException('Stripe webhook secret not configured');
    }
    if (!keys.stripeApiKey) {
      throw new BadRequestException('Stripe API key not configured');
    }

    const stripe = stripeClient(keys.stripeApiKey);

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, keys.stripeWebhookSecret);
    } catch {
      throw new BadRequestException('Invalid signature');
    }

    if (!HANDLED_EVENTS.has(event.type)) {
      return { logId: '', status: 'ignored' };
    }

    const details = await this.extract(event, stripe);
    return this.startOnboarding(userId, keys, details);
  }

  /** Pulls the client and product out of either event shape. */
  private async extract(event: Stripe.Event, stripe: Stripe): Promise<PaymentDetails> {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;

      let productId = session.metadata?.product_id ?? '';

      if (!productId) {
        // Checkout sessions don't include line items unless expanded, so fetch
        // them rather than guessing the product from metadata alone.
        try {
          const items = await stripe.checkout.sessions.listLineItems(session.id, { limit: 1 });
          const price = items.data[0]?.price;
          productId = typeof price?.product === 'string' ? price.product : (price?.product?.id ?? '');
        } catch (error) {
          this.logger.warn(`Could not list line items for session ${session.id}: ${error}`);
        }
      }

      return {
        customerEmail: session.customer_email ?? session.customer_details?.email ?? '',
        customerName: session.customer_details?.name ?? '',
        paymentId: (typeof session.payment_intent === 'string' ? session.payment_intent : null) ?? session.id,
        productId,
      };
    }

    const intent = event.data.object as Stripe.PaymentIntent;
    let customerEmail = '';
    let customerName = '';

    const customerId = typeof intent.customer === 'string' ? intent.customer : intent.customer?.id;
    if (customerId) {
      try {
        const customer = await stripe.customers.retrieve(customerId);
        if (!customer.deleted) {
          customerEmail = customer.email ?? '';
          customerName = customer.name ?? '';
        }
      } catch (error) {
        this.logger.warn(`Could not retrieve customer ${customerId}: ${error}`);
      }
    }

    return {
      customerEmail,
      customerName,
      paymentId: intent.id,
      productId: intent.metadata?.product_id ?? '',
    };
  }

  private async startOnboarding(userId: string, keys: UserKeys, details: PaymentDetails) {
    const product = details.productId
      ? await this.prisma.product.findUnique({
          where: {
            userId_stripeProductId: { userId, stripeProductId: details.productId },
          },
        })
      : null;

    // Stripe retries deliveries; the unique key on (userId, stripePaymentId)
    // means a retry finds the existing run instead of onboarding twice.
    const existing = await this.prisma.onboardingLog.findUnique({
      where: { userId_stripePaymentId: { userId, stripePaymentId: details.paymentId } },
    });

    if (existing) {
      this.logger.log(`Duplicate delivery for payment ${details.paymentId}; ignoring.`);
      return { logId: existing.id, status: existing.status };
    }

    const log = await this.prisma.onboardingLog.create({
      data: {
        userId,
        productId: product?.id ?? null,
        clientEmail: details.customerEmail,
        clientName: details.customerName,
        stripePaymentId: details.paymentId,
        stripeProductId: details.productId,
        status: OnboardingStatus.PENDING,
      },
    });

    if (!product) {
      await this.noConfig(log.id, keys, details);
      return { logId: log.id, status: OnboardingStatus.FAILED };
    }

    if (product.approvalMode) {
      await this.requestApproval(log.id, keys, details, product.productName);
      return { logId: log.id, status: OnboardingStatus.AWAITING_APPROVAL };
    }

    // Run in the background: the agent makes several LLM + vendor calls and can
    // take a minute, which is far longer than Stripe will wait for a 200.
    void this.onboarding.execute(log.id).catch((error) => {
      this.logger.error(`Background onboarding ${log.id} threw: ${error}`);
    });

    return { logId: log.id, status: OnboardingStatus.RUNNING };
  }

  private async noConfig(logId: string, keys: UserKeys, details: PaymentDetails) {
    const who = details.customerName || details.customerEmail || 'a client';
    const message =
      `Payment received from ${who}, but no onboarding config exists for product ` +
      `${details.productId || '(unknown)'}. Configure it in your dashboard.`;

    if (keys.slackWebhookUrl) {
      await this.slackNotify.execute({ message }, keys).catch((error) => {
        this.logger.warn(`Could not send Slack no-config notice: ${error}`);
      });
    }

    await this.prisma.onboardingLog.update({
      where: { id: logId },
      data: {
        status: OnboardingStatus.FAILED,
        steps: {
          create: {
            name: 'config_lookup',
            status: 'FAILED',
            result: JSON.stringify({ error: 'No product configuration found' }),
          },
        },
      },
    });
  }

  private async requestApproval(
    logId: string,
    keys: UserKeys,
    details: PaymentDetails,
    productName: string,
  ) {
    if (!keys.slackWebhookUrl) {
      // Approval mode with no Slack connected would strand the run forever.
      await this.prisma.onboardingLog.update({
        where: { id: logId },
        data: {
          status: OnboardingStatus.FAILED,
          steps: {
            create: {
              name: 'request_approval',
              status: 'FAILED',
              result: JSON.stringify({
                error: 'Approval mode is on but no Slack webhook is configured.',
              }),
            },
          },
        },
      });
      return;
    }

    try {
      await SlackSendApprovalTool.send(
        keys.slackWebhookUrl,
        details.customerName || details.customerEmail || 'A client',
        productName,
        logId,
      );
    } catch (error) {
      // If the approval message never reaches Slack, nobody can ever approve
      // this run. Fail it now rather than leaving it pending forever — and
      // don't rethrow, or Stripe would retry the delivery indefinitely.
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Could not post approval request for ${logId}: ${message}`);

      await this.prisma.onboardingLog.update({
        where: { id: logId },
        data: {
          status: OnboardingStatus.FAILED,
          steps: {
            create: {
              name: 'request_approval',
              status: 'FAILED',
              result: JSON.stringify({ error: message }).slice(0, 2000),
            },
          },
        },
      });
      return;
    }

    await this.prisma.onboardingLog.update({
      where: { id: logId },
      data: { status: OnboardingStatus.AWAITING_APPROVAL },
    });
  }
}
