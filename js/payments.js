// Payment adapters for the storefront checkout. ALL OFF: only the simulated test checkout runs. No real money moves.
// To go live with Stripe: add STRIPE secret as a Supabase secret, deploy functions/checkout + functions/stripe-webhook, set active: 'stripe'.
export const PAYMENT_ADAPTERS = {
  test: { name: 'Test checkout (simulated)', on: true, note: 'No card is charged. Used for demos and testing.' },
  stripe: { name: 'Stripe Checkout', on: false, note: 'Recommended: no monthly fee, ~1.75% + 30c per AU card sale, Apple Pay / Google Pay. Needs a Stripe account (Liz) and keys.' },
  square: { name: 'Square Online Checkout', on: false, note: 'Good if Liz also sells in person with a Square reader. Needs a Square account and token.' },
  shopify: { name: 'Shopify checkout', on: false, note: 'Optional. Monthly plan; only worth it if Liz wants the Shopify app ecosystem.' },
};
export const ACTIVE_PAYMENT = 'test';
