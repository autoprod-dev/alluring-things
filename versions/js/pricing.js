// Fees and profit maths (AUD). Australian seller rates as checked 13 Dec 2026; check again before relying on them.
// Sources: Depop/Vinted/eBay AU fee pages via shopfront.app/blog/depop-vs-vinted-vs-ebay-australia (checked 11 Dec 2026), Stripe AU pricing.
export const FEES = {
  Website: { label: 'Website checkout (Stripe)', pct: 0.0175, fixed: 0.30 },   // Stripe AU domestic cards
  Shopify: { label: 'Shopify Payments', pct: 0.0175, fixed: 0.30 },
  eBay: { label: 'eBay (business rate)', pct: 0.134, fixed: 0.30 },          // private sellers under $25k/yr currently pay $0
  Depop: { label: 'Depop', pct: 0.026, fixed: 0.30 },                        // 0% selling fee since 22 Jul 2026; payment processing only
  Vinted: { label: 'Vinted', pct: 0, fixed: 0 },                             // buyer pays the protection fee
  'Facebook Marketplace': { label: 'Facebook', pct: 0, fixed: 0 },
  Instagram: { label: 'Instagram DM', pct: 0, fixed: 0 },
  'In person': { label: 'In person', pct: 0, fixed: 0 },
  Other: { label: 'Other', pct: 0, fixed: 0 },
};
export const fee = (price, channel = 'Website') => { const f = FEES[channel] || FEES.Other; return price > 0 ? price * f.pct + f.fixed : 0; };
export const net = (price, cost, channel = 'Website') => Number(price || 0) - Number(cost || 0) - fee(Number(price || 0), channel);
export const SALE_CHANNELS = ['Website', 'Depop', 'Vinted', 'Instagram', 'In person', 'eBay', 'Facebook Marketplace', 'Shopify', 'Other'];
