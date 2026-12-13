// Alluring Things by Liz: runtime config.
// Leave SUPABASE_URL / SUPABASE_ANON_KEY empty to run in Local Demo Mode (sample data in this browser).
// Only the PUBLIC anon key may ever go here. Never put a service-role key or any API secret in client code.
export const CONFIG = {
  SUPABASE_URL: 'https://xfrqjagqxfkhtwucjqzw.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhmcnFqYWdxeGZraHR3dWNqcXp3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNjcwOTcsImV4cCI6MjExMjc0MzA5N30.Fc73c3Or_bmeFgnSD3bpnWmHHdSbjFLaP6zEcgSvP38',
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
