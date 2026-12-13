// Control-centre home data: Connected Apps tiles + "Pending from you" tasks.
export const REPO_URL = 'https://github.com/autoprod-dev/alluring-things';
export const DEFAULT_TILES = [
  { name: 'Boutique storefront', icon: '🛍', url: 'shop.html', channel: 'Website', status: 'connected', note: 'Your shop window' },
  { name: 'Depop', icon: '🔴', url: 'https://www.depop.com/products/create/', channel: 'Depop', status: 'assisted', note: 'Copy text + photos, then post' },
  { name: 'Vinted', icon: '🟢', url: 'https://www.vinted.com.au/items/new', channel: 'Vinted', status: 'assisted', note: 'Copy text + photos, then post' },
  { name: 'Instagram', icon: '📸', url: 'https://www.instagram.com/', channel: 'Instagram', status: 'manual', note: 'Add your handle in Edit' },
  { name: 'Facebook Marketplace', icon: '🏷', url: 'https://www.facebook.com/marketplace/create/item', channel: 'Facebook Marketplace', status: 'assisted', note: 'Copy text, then post' },
  { name: 'eBay Seller Hub', icon: '🛒', url: 'https://www.ebay.com.au/sh/ovw', channel: 'eBay', status: 'off', note: 'API ready, needs keys' },
  { name: 'Stripe payments', icon: '💳', url: 'https://dashboard.stripe.com/', channel: 'payments', status: 'setup', note: 'Turns on real checkout' },
  { name: 'Square', icon: '⬛', url: 'https://squareup.com/dashboard', channel: 'square', status: 'off', note: 'Optional, for markets' },
  { name: 'Shopify admin', icon: '🟩', url: 'https://admin.shopify.com/', channel: 'shopify', status: 'off', note: 'Optional, not needed' },
  { name: 'Australia Post', icon: '📦', url: 'https://auspost.com.au/mypost-business', channel: 'post', status: 'manual', note: 'Labels & tracking' },
  { name: 'Email', icon: '✉️', url: 'https://mail.google.com/', channel: 'email', status: 'manual', note: 'Reply to clients' },
  { name: 'Cloud database', icon: '🗄', url: 'https://supabase.com/dashboard/projects', channel: 'supabase', status: 'setup', note: 'For Gerard' },
  { name: 'Code (GitHub)', icon: '🐙', url: REPO_URL, channel: 'github', status: 'connected', note: 'For Gerard' },
];
export const SEED_TASKS = [
  { who: 'Gerard', title: 'Create a free Supabase project for the boutique', why: 'Until then everything runs in demo mode on each device, so real customers can’t buy or enquire. Free plan only.', action_label: 'Open Supabase', action_url: 'https://supabase.com/dashboard/new' },
  { who: 'Gerard', title: 'Give the bot the new project’s URL + anon key (or a token that can see it)', why: 'The bot then runs the database setup, switches the site to Live and turns on AI photo drafting.', action_label: 'Open API settings', action_url: 'https://supabase.com/dashboard/project/_/settings/api' },
  { who: 'Either', title: 'Create admin logins for Liz and Gerard', why: 'Once live, the control centre needs a sign-in. Both of you get full admin access.', action_label: 'Open Auth users', action_url: 'https://supabase.com/dashboard/project/_/auth/users' },
  { who: 'Liz', title: 'Open a Stripe account to switch on real checkout', why: 'Checkout is in test mode now (no money moves). Stripe has no monthly fee, about 1.75% + 30c per card sale.', action_label: 'Sign up to Stripe', action_url: 'https://dashboard.stripe.com/register' },
  { who: 'Liz', title: 'Confirm delivery options and shipping price', why: 'Checkout shows pick-up (free) and express insured shipping at a placeholder $15.', action_label: '', action_url: '' },
  { who: 'Liz', title: 'Add your Instagram, Depop and Vinted shop links', why: 'So every app opens on your own shop in one tap.', action_label: 'Edit apps', action_url: '#apps' },
  { who: 'Liz', title: 'Clear the sample pieces and snap your first real one', why: 'The shop is showing sample stock.', action_label: 'Open settings', action_url: '#settings' },
  { who: 'Gerard', title: 'Approve the public launch', why: 'The site is on GitHub Pages; a custom domain and Launchpad listing wait for your OK.', action_label: '', action_url: '' },
];
