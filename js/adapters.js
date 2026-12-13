// Marketplace "3-way sync" adapters. All OFF until accounts/keys exist. Nothing here posts anywhere.
// kind: 'api'      -> real API exists; would run server-side (Edge Function) with stored OAuth tokens
//       'assisted' -> no public listing API for regular sellers; we prepare perfect copy text + a delist reminder
//       'feed'     -> catalogue feed file the platform pulls (Instagram/Facebook Shops, Google)
export const ADAPTERS = [
  { id: 'website', name: 'Alluring Things storefront', kind: 'native', on: true, status: 'On', blurb: 'Your own shop page. Updates itself from the inventory.', needs: '' },
  { id: 'ebay', name: 'eBay Australia', kind: 'api', on: false, status: 'Off: not connected', blurb: 'Real API (Sell Inventory API): can create listings, end them when sold, and pull sales back in.', needs: 'eBay seller account + free eBay Developer keys, then Liz signs in once to approve.', caps: ['publish', 'delist', 'import sales'] },
  { id: 'shopify', name: 'Shopify', kind: 'api', on: false, status: 'Off: optional', blurb: 'Only needed if Liz wants a Shopify checkout. The storefront here already does the shop window.', needs: 'A Shopify store (monthly plan) + Admin API token.', caps: ['publish', 'stock sync', 'orders'] },
  { id: 'square', name: 'Square', kind: 'api', on: false, status: 'Off: not connected', blurb: 'Good for markets and in-person sales: items sold on Square mark themselves sold here.', needs: 'Free Square account + access token.', caps: ['catalogue', 'in-person sales'] },
  { id: 'depop', name: 'Depop', kind: 'assisted', on: true, status: 'One-tap assisted', blurb: 'Depop’s Selling API is private (approved partners only). Until then: listing text + photos go to the Depop app in one share, and sold items raise a delist alert.', needs: 'For full auto-sync: apply for Depop Selling API access via partnerapi.depop.com or use an approved partner tool. Adapter is built and waiting.', caps: ['share to app', 'copy text', 'delist reminder'] },
  { id: 'depop-api', name: 'Depop Selling API', kind: 'api', on: false, status: 'Off: partner access needed', blurb: 'Create/update/delete listings, order webhooks, offers. Adapter stub ready.', needs: 'Depop partner approval + API key.', caps: ['publish', 'delist', 'orders webhook'] },
  { id: 'vinted', name: 'Vinted', kind: 'assisted', on: true, status: 'One-tap assisted', blurb: 'Vinted’s official API (Vinted Pro Integrations) is only for allowlisted Pro businesses in some EU countries and the UK, not Australia yet. Share text + photos to the app; delist alerts when sold.', needs: 'Nothing. Full sync only if Vinted opens Pro Integrations to Australia.', caps: ['share to app', 'copy text', 'delist reminder'] },
  { id: 'facebook', name: 'Facebook Marketplace', kind: 'assisted', on: true, status: 'Copy & paste ready', blurb: 'No listing API for personal Marketplace. Copy text + delist reminders.', needs: 'Nothing.', caps: ['copy text', 'delist reminder'] },
  { id: 'instagram', name: 'Instagram & Facebook Shops', kind: 'feed', on: false, status: 'Feed ready, not connected', blurb: 'Meta Commerce Manager can pull a product feed so tagged products stay in sync.', needs: 'Instagram business account, Commerce Manager approval, and the storefront hosted publicly.', caps: ['product feed'] },
  { id: 'google', name: 'Google Merchant Center', kind: 'feed', on: false, status: 'Feed ready, not connected', blurb: 'Free product listings in Google Shopping from the same feed.', needs: 'Merchant Center account + public storefront.', caps: ['product feed'] },
];
// Where each channel's "new listing" and "my listings" pages live (opened in one tap).
export const DEEP_LINKS = {
  Depop: { create: 'https://www.depop.com/products/create/', listings: 'https://www.depop.com/' },
  Vinted: { create: 'https://www.vinted.com.au/items/new', listings: 'https://www.vinted.com.au/member/items' },
  eBay: { create: 'https://www.ebay.com.au/sl/sell', listings: 'https://www.ebay.com.au/sh/lst/active' },
  'Facebook Marketplace': { create: 'https://www.facebook.com/marketplace/create/item', listings: 'https://www.facebook.com/marketplace/you/selling' },
  Instagram: { create: 'https://www.instagram.com/', listings: 'https://www.instagram.com/' },
};
// Stub interface every API adapter will implement server-side later.
export const adapterApi = {
  async publish(adapterId) { throw new Error(`${adapterId} is switched off: no account connected`); },
  async delist(adapterId) { throw new Error(`${adapterId} is switched off: no account connected`); },
};

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
export function listingText(item, platform = 'ebay') {
  const brand = item.brand || '';
  const base = [brand, item.title].filter(Boolean).join(' ');
  const lines = [
    `Condition: ${item.condition || '-'}`, item.size ? `Size: ${item.size}` : '', item.colour ? `Colour: ${item.colour}` : '',
    item.auth_notes ? `Authentication: ${item.auth_notes}` : '', '', item.description || '', '',
    `Ref: ${item.sku}`, 'Curated by Alluring Things by Liz • Sydney • Insured Australian shipping',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '');
  if (platform === 'ebay') return clip(base.toUpperCase().startsWith(brand.toUpperCase()) ? base : base, 80) + '\n\n' + lines.join('\n') + `\n\nPrice: $${item.price} AUD`;
  if (platform === 'depop') { const tags = [brand, item.category, item.colour, 'preloved', 'luxury', 'designer'].filter(Boolean).map(t => '#' + String(t).toLowerCase().replace(/[^a-z0-9]/g, '')); return clip(base + '\n\n' + lines.join('\n') + '\n\n' + tags.join(' '), 1000); }
  if (platform === 'vinted') return clip(base, 100) + '\n\n' + clip(lines.join('\n'), 2000);
  return base + ' | $' + item.price + '\n\n' + lines.join('\n');
}
// Product feed (CSV) in the columns Meta Commerce Manager and Google Merchant Center both accept.
export function productFeedCsv(items, shopUrl) {
  const cols = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand', 'google_product_category'];
  const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = items.filter(i => i.status === 'listed' || i.status === 'reserved').map(i => [i.sku, [i.brand, i.title].filter(Boolean).join(' '), i.description || i.title, i.status === 'listed' ? 'in stock' : 'out of stock', 'used', Number(i.price).toFixed(2) + ' AUD', shopUrl + '#' + i.sku, (i.photos || [])[0] && !(i.photos[0].startsWith('data:')) ? i.photos[0] : '', i.brand || '', 'Apparel & Accessories']);
  return [cols.join(','), ...rows.map(r => r.map(q).join(','))].join('\n');
}
