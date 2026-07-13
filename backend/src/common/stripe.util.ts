import Stripe from 'stripe';

/**
 * Builds a Stripe client bound to one user's key.
 *
 * Always construct per-request rather than caching a module-level client: keys
 * are per-user, and a shared client would let one agency's requests go out
 * under another agency's credentials.
 */
export function stripeClient(apiKey: string): Stripe {
  return new Stripe(apiKey, { apiVersion: '2025-02-24.acacia' });
}
