// Control-centre home data: Connected Apps tiles + "Pending from you" tasks.
// Relative link: 'code.html' opens the code repository (redirect page on GitHub Pages, worker redirect on Cloudflare Pages),
// so the link shown in the control centre stays clean on either address.
export const REPO_URL = 'code.html';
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
  { who: 'Liz', title: 'Send Gerard your email so you can have your own login', why: 'Gerard’s login already works. Yours gets set up the moment he has your email, no invite email needed.', action_label: 'Add my login', action_url: '#admins' },
  { who: 'Liz', title: 'Add the control centre to your phone’s home screen', why: 'Opens like an app, one tap from your phone.', action_label: 'Show me how', action_url: '#a2hs' },
  { who: 'Liz', title: 'Open a free Stripe account (needs your bank details + ID)', why: 'This is what lets customers pay by card. Once it exists, Gerard or the bot connects real checkout. Until then checkout is in test mode and no money moves.', action_label: 'Open Stripe sign-up', action_url: 'https://dashboard.stripe.com/register' },
  { who: 'Liz', title: 'Set your delivery options and prices', why: 'Checkout shows a placeholder $15 express shipping. Set your real flat rate (e.g. Australia Post) and local pick-up.', action_label: 'Set delivery', action_url: '#delivery' },
  { who: 'Liz', title: 'Add your Depop, Vinted and Instagram profile links', why: 'Each app tile then opens your own shop in one tap.', action_label: 'Edit apps', action_url: '#apps' },
  { who: 'Liz', title: 'Clear the sample pieces', why: 'The shop is showing 12 sample pieces (marked Sample). Clear them when you’re ready for real stock.', action_label: 'Clear samples', action_url: '#cleardemo' },
  { who: 'Liz', title: 'Snap your first real piece, check the draft, publish, then post to Depop/Vinted', why: 'Snap photos, check the drafted listing, tap Publish to put it on the site, then use “Post to another app” to share it to Depop and Vinted.', action_label: 'Snap a piece', action_url: '#snap' },
  { who: 'Gerard', title: 'Review the live site and approve the public launch + Launchpad listing', why: 'The shop is live on GitHub Pages but not announced. Your OK also adds it to the Launchpad.', action_label: 'Open the shop', action_url: 'shop.html' },
  { who: 'Gerard', title: 'Decide on a custom domain (optional)', why: 'A custom domain (e.g. alluringthingsbyliz.com.au) looks more premium, but costs about $20 a year. Not needed to launch.', action_label: '', action_url: '' },
  { who: 'Gerard', title: 'Connect eBay later (optional)', why: 'Needs a free eBay developer key and Liz’s seller account. The adapter is built and switched off.', action_label: 'eBay developer sign-up', action_url: 'https://developer.ebay.com/' },
];
