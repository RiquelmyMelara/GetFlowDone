import { Injectable } from '@nestjs/common';
import type Anthropic from '@anthropic-ai/sdk';
import type Stripe from 'stripe';
import { stripeClient } from '../common/stripe.util';
import type { UserKeys } from '../integrations/integrations.service';
import { AgentTool, requireKey } from './tool.interface';

function clientFor(keys: UserKeys): Stripe {
  return stripeClient(requireKey(keys.stripeApiKey, 'Stripe API key'));
}

@Injectable()
export class StripeGetPaymentTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'stripe_get_payment',
    description: 'Retrieve a Stripe payment intent by its ID.',
    input_schema: {
      type: 'object',
      properties: {
        payment_id: { type: 'string', description: 'Stripe PaymentIntent ID' },
      },
      required: ['payment_id'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const pi = await clientFor(keys).paymentIntents.retrieve(input.payment_id as string);
    return {
      id: pi.id,
      amount: pi.amount,
      currency: pi.currency,
      status: pi.status,
      customer: pi.customer,
      metadata: pi.metadata,
    };
  }
}

@Injectable()
export class StripeListProductsTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'stripe_list_products',
    description: "List all active products in the user's Stripe account.",
    input_schema: { type: 'object', properties: {} },
  };

  async execute(_input: Record<string, unknown>, keys: UserKeys) {
    const products = await clientFor(keys).products.list({ limit: 100, active: true });
    return products.data.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description ?? '',
    }));
  }
}

@Injectable()
export class StripeGetCustomerTool implements AgentTool {
  readonly definition: Anthropic.Tool = {
    name: 'stripe_get_customer',
    description: 'Retrieve Stripe customer details by customer ID.',
    input_schema: {
      type: 'object',
      properties: {
        customer_id: { type: 'string', description: 'Stripe Customer ID' },
      },
      required: ['customer_id'],
    },
  };

  async execute(input: Record<string, unknown>, keys: UserKeys) {
    const customer = await clientFor(keys).customers.retrieve(input.customer_id as string);

    if (customer.deleted) {
      return { id: customer.id, deleted: true };
    }

    return {
      id: customer.id,
      email: customer.email ?? '',
      name: customer.name ?? '',
      phone: customer.phone ?? '',
    };
  }
}
