// Alluring Things by Liz: runtime config.
// Leave SUPABASE_URL / SUPABASE_ANON_KEY empty to run in Local Demo Mode (sample data in this browser).
// Only the PUBLIC anon key may ever go here. Never put a service-role key or any API secret in client code.
export const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  PHOTO_BUCKET: 'item-photos',
  // Edge Function that drafts listings from photos (keeps the AI key server-side).
  DRAFT_FUNCTION: 'draft-listing',
  BUSINESS: {
    name: 'Alluring Things by Liz',
    city: 'Sydney',
    currency: 'AUD',
    instagram: '', // e.g. 'alluringthingsbyliz' once confirmed
  },
  // Sold pieces stay on the storefront (marked Sold) for this many days, then drop off.
  SOLD_VISIBLE_DAYS: 14,
  // Checkout delivery options (placeholder amounts: Liz to confirm).
  DELIVERY: { pickup: { label: 'Pick-up in Sydney (by appointment)', fee: 0 }, ship: { label: 'Express insured shipping (Australia)', fee: 15 } },
};
