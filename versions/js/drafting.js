// Listing drafter: snap photos -> title, description, brand, category, condition, colour, suggested price.
// Adapter order:
//   1. 'ai'    -> Supabase Edge Function 'draft-listing' (vision model; API key lives server-side only)
//   2. 'smart' -> on-device rules: brand/keyword detection from Liz's hint + photo colour analysis + resale price bands
import { store, db } from './data.js';
import { loadImage } from './util.js';

export const BRANDS = [
  // [name, tier (1 = highest resale value retention), aliases]
  ['Hermès', 1, ['hermes', 'birkin', 'kelly', 'picotin', 'evelyne', 'clic h', 'constance']],
  ['Chanel', 1, ['chanel', 'boy bag', 'classic flap', '2.55', 'wallet on chain', 'woc']],
  ['Cartier', 1, ['cartier', 'love bracelet', 'juste un clou', 'panthere']],
  ['Van Cleef & Arpels', 1, ['van cleef', 'vca', 'alhambra']],
  ['Rolex', 1, ['rolex', 'datejust', 'submariner', 'oyster']],
  ['Tiffany & Co.', 2, ['tiffany', 'return to tiffany']],
  ['Louis Vuitton', 2, ['louis vuitton', ' lv ', 'neverfull', 'speedy', 'pochette', 'alma', 'keepall', 'monogram', 'damier']],
  ['Dior', 2, ['dior', 'lady dior', 'saddle bag', 'book tote']],
  ['Goyard', 2, ['goyard', 'saint louis', 'anjou']],
  ['Bottega Veneta', 2, ['bottega', 'intrecciato', 'jodie', 'cassette']],
  ['Celine', 2, ['celine', 'céline', 'triomphe', 'luggage tote']],
  ['Loewe', 2, ['loewe', 'puzzle bag', 'flamenco']],
  ['Gucci', 3, ['gucci', 'marmont', 'jackie', 'horsebit', 'dionysus', 'ophidia']],
  ['Prada', 3, ['prada', 're-edition', 'galleria', 'cleo']],
  ['Saint Laurent', 3, ['saint laurent', 'ysl', 'loulou', 'sac de jour', 'opyum']],
  ['Fendi', 3, ['fendi', 'baguette', 'peekaboo']],
  ['Balenciaga', 3, ['balenciaga', 'le cagole']],
  ['Givenchy', 3, ['givenchy', 'antigona']],
  ['Valentino', 3, ['valentino', 'rockstud']],
  ['Miu Miu', 3, ['miu miu']],
  ['Burberry', 3, ['burberry']],
  ['Chloé', 3, ['chloe', 'chloé', 'marcie']],
  ['Max Mara', 3, ['max mara', 'maxmara', 'manuela']],
  ['Jimmy Choo', 3, ['jimmy choo']],
  ['Christian Louboutin', 3, ['louboutin', 'so kate', 'pigalle']],
  ['Manolo Blahnik', 3, ['manolo', 'hangisi']],
  ['Mulberry', 3, ['mulberry', 'bayswater']],
  ['Zimmermann', 4, ['zimmermann']],
  ['Scanlan Theodore', 4, ['scanlan']], ['Camilla', 4, ['camilla ']], ['Sir The Label', 4, ['sir the label']],
  ['Reformation', 4, ['reformation']], ['Ganni', 4, ['ganni']], ['Coach', 4, ['coach']], ['Kate Spade', 4, ['kate spade']],
];
const CATS = [
  ['Handbags', ['bag', 'tote', 'clutch', 'flap', 'pochette', 'crossbody', 'shoulder', 'satchel', 'wallet', 'purse', 'pouch', 'card holder', 'backpack', 'birkin', 'kelly', 'neverfull', 'speedy']],
  ['Jewellery & Watches', ['bracelet', 'necklace', 'ring', 'earring', 'pendant', 'watch', 'bangle', 'brooch', 'alhambra', 'diamond', 'pearl']],
  ['Shoes', ['shoe', 'heel', 'pump', 'boot', 'sandal', 'sneaker', 'loafer', 'slingback', 'mule', 'trainer']],
  ['Accessories', ['scarf', 'belt', 'sunglasses', 'glasses', 'hat', 'twilly', 'keyring', 'charm']],
  ['Ready-to-Wear', ['dress', 'coat', 'jacket', 'blazer', 'top', 'shirt', 'skirt', 'pants', 'trousers', 'knit', 'jumper', 'cardigan', 'blouse', 'gown', 'suit', 'jeans']],
];
export const CATEGORIES = CATS.map(c => c[0]);
const NOUN = { 'Handbags': 'Bag', 'Jewellery & Watches': 'Piece', 'Shoes': 'Shoes', 'Accessories': 'Accessory', 'Ready-to-Wear': 'Piece' };
export const CONDITIONS = ['Pristine', 'Excellent', 'Very Good', 'Good'];
const COND_FACTOR = { Pristine: 0.78, Excellent: 0.66, 'Very Good': 0.55, Good: 0.42 };
const TIER_ADJ = { 1: 1.12, 2: 1.0, 3: 0.88, 4: 0.8 };
// Typical retail (AUD) when Liz doesn't know RRP: [tier][category]
const BASE_RRP = {
  1: { 'Handbags': 14000, 'Jewellery & Watches': 9000, 'Shoes': 1600, 'Accessories': 900, 'Ready-to-Wear': 4500 },
  2: { 'Handbags': 3600, 'Jewellery & Watches': 3200, 'Shoes': 1400, 'Accessories': 700, 'Ready-to-Wear': 3000 },
  3: { 'Handbags': 3300, 'Jewellery & Watches': 1100, 'Shoes': 1300, 'Accessories': 600, 'Ready-to-Wear': 2600 },
  4: { 'Handbags': 700, 'Jewellery & Watches': 300, 'Shoes': 500, 'Accessories': 250, 'Ready-to-Wear': 550 },
};
const round10 = (n) => Math.max(10, Math.round(n / 10) * 10);
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function detectBrand(text) {
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  for (const [name, tier, al] of BRANDS) if (al.some(a => t.includes(a))) return { name, tier };
  return null;
}
export function detectCategory(text) {
  const t = String(text || '').toLowerCase(); let best = null, score = 0;
  for (const [c, kw] of CATS) { const s = kw.filter(k => t.includes(k)).length; if (s > score) { score = s; best = c; } }
  return best;
}
export function suggestPrice({ brand, category = 'Handbags', condition = 'Excellent', retail = 0, cost = 0 }) {
  const tier = (BRANDS.find(b => b[0] === brand) || [0, 3])[1];
  const rrp = Number(retail) || (BASE_RRP[tier] || BASE_RRP[3])[category] || 1000;
  let mid = rrp * (COND_FACTOR[condition] || 0.6) * TIER_ADJ[tier];
  if (cost > 0) mid = Math.max(mid, cost * 1.35); // protect margin
  return { low: round10(mid * 0.92), mid: round10(mid), high: round10(mid * 1.08), basis: Number(retail) ? 'from RRP' : 'typical resale band' };
}

// Dominant colour of the item (centre-weighted, ignores near-white backdrop pixels).
const NAMED = [['Black', [25, 25, 25]], ['Ivory', [240, 234, 220]], ['White', [250, 250, 250]], ['Beige', [214, 196, 168]], ['Camel', [193, 154, 107]], ['Tan', [178, 132, 86]], ['Brown', [110, 72, 45]], ['Burgundy', [110, 25, 40]], ['Red', [190, 30, 40]], ['Pink', [230, 160, 175]], ['Blush', [233, 196, 190]], ['Orange', [230, 120, 40]], ['Yellow', [235, 205, 70]], ['Gold', [200, 165, 80]], ['Green', [60, 120, 70]], ['Olive', [110, 115, 60]], ['Navy', [30, 40, 80]], ['Blue', [60, 110, 190]], ['Lilac', [190, 160, 210]], ['Grey', [130, 130, 130]], ['Silver', [192, 192, 196]]];
export async function dominantColour(src) {
  try {
    const img = await loadImage(src); const c = document.createElement('canvas'); c.width = c.height = 48;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data;
    let r = 0, gg = 0, b = 0, w = 0;
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const i = (y * 48 + x) * 4, R = d[i], G = d[i + 1], B = d[i + 2]; const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      const centre = 1 - Math.hypot(x - 24, y - 24) / 34; if (centre <= 0) continue;
      const bright = (R + G + B) / 3; const sat = mx - mn; if (bright > 236 && sat < 18) continue;
      const wt = centre * (0.4 + sat / 255); r += R * wt; gg += G * wt; b += B * wt; w += wt;
    }
    if (!w) return '';
    const rgb = [r / w, gg / w, b / w]; let best = '', bd = 1e9;
    for (const [n, v] of NAMED) { const dd = (rgb[0] - v[0]) ** 2 + (rgb[1] - v[1]) ** 2 + (rgb[2] - v[2]) ** 2; if (dd < bd) { bd = dd; best = n; } }
    return best;
  } catch { return ''; }
}

const titleCase = (s) => s.replace(/(^|\s)([a-z])/g, (m) => m.toUpperCase());
function smartDraft({ hint = '', fileNames = [], colour = '', cost = 0, retail = 0, condition }) {
  const text = [hint, ...fileNames.map(f => f.replace(/\.[a-z]+$/i, '').replace(/[_-]+/g, ' '))].join(' ');
  const b = detectBrand(text); const brand = b ? b.name : '';
  const category = detectCategory(text) || 'Handbags';
  const cond = condition || (/(brand new|bnwt|tags|unworn|unused)/i.test(text) ? 'Pristine' : /(worn|patina|scuff|marks|wear)/i.test(text) ? 'Very Good' : 'Excellent');
  let model = hint;
  if (b) [brand.toLowerCase(), ...BRANDS.find(x => x[0] === brand)[2].filter(a => a === brand.toLowerCase().split(' ')[0] || a.length > 3 && brand.toLowerCase().includes(a))].forEach(a => { model = model.replace(new RegExp(reEsc(a.trim()), 'ig'), ' '); });
  model = titleCase(model.replace(/\b(brand new|bnwt|with tags|tags|boxed|unworn|size \S+|\$?\d{3,})\b/ig, ' ').replace(/\s+/g, ' ').trim());
  const noun = NOUN[category];
  const title = [model || ('Signature ' + noun), colour && !new RegExp(colour, 'i').test(model) ? colour : ''].filter(Boolean).join(', ');
  const price = suggestPrice({ brand, category, condition: cond, retail, cost });
  const condLine = { Pristine: 'In pristine, as-new condition.', Excellent: 'In excellent condition with only the faintest signs of love.', 'Very Good': 'In very good pre-loved condition, with light, honest wear shown in the photos.', Good: 'In good pre-loved condition; please see photos for wear.' }[cond];
  const catLine = { 'Handbags': 'Structure, corners, hardware and interior checked by hand.', 'Jewellery & Watches': 'Hallmarks, clasp and finish inspected.', 'Shoes': 'Soles, heels and uppers inspected.', 'Accessories': 'Inspected closely for finish and wear.', 'Ready-to-Wear': 'Fabric, seams and labels inspected.' }[category];
  const description = `${brand ? brand + ' ' : ''}${title}. ${condLine} ${catLine} Personally curated by Liz for Alluring Things.`.replace(/\s+/g, ' ').trim();
  return { source: 'smart', confidence: b ? 0.6 : 0.35, brand, title, category, condition: cond, colour, description, size: '', auth_notes: '', price_low: price.low, price_mid: price.mid, price_high: price.high, price_basis: price.basis, retail_estimate: Number(retail) || null, notes: b ? '' : 'Tip: type or say the brand and item (e.g. "Chanel black flap bag") for a sharper draft.' };
}

export function aiAvailable() { return store.backend.kind === 'live'; }
export async function draftListing({ photos = [], hint = '', fileNames = [], cost = 0, retail = 0, condition = '' }) {
  const colour = photos[0] ? await dominantColour(photos[0]) : '';
  if (aiAvailable()) {
    try {
      const r = await db.invokeDraft({ images: photos.slice(0, 3), hint, cost, retail });
      if (r && r.title) { const p = suggestPrice({ brand: r.brand, category: r.category, condition: r.condition, retail: r.retail_estimate || retail, cost }); return { source: 'ai', price_low: r.price_low || p.low, price_mid: r.price_mid || p.mid, price_high: r.price_high || p.high, price_basis: 'AI estimate', colour: r.colour || colour, ...r }; }
    } catch (e) { console.warn('AI drafting unavailable, using smart rules', e); }
  }
  return smartDraft({ hint, fileNames, colour, cost, retail, condition });
}

// ---------- Studio staging: composite the photo onto a boutique display backdrop (raw photo kept as slide 2) ----------
export const PRESETS = {
  mannequin: { label: 'Linen mannequin', icon: '👗', bg: ['#EFE8DD', '#D9CCB8'], accent: '#B9A88E', grain: 0.06 },
  velvet: { label: 'Velvet bust', icon: '💍', bg: ['#3A2A2E', '#1C1416'], accent: '#C5A059', grain: 0.05 },
  plinth: { label: 'Travertine plinth', icon: '👜', bg: ['#F4EFE7', '#E2D7C6'], accent: '#CDBEA6', grain: 0.08 },
};
export async function stagePhoto(src, preset = 'plinth') {
  const P = PRESETS[preset] || PRESETS.plinth; const img = await loadImage(src);
  const W = 1000, H = 1250; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const grd = g.createRadialGradient(W / 2, H * 0.38, 80, W / 2, H / 2, H * 0.8); grd.addColorStop(0, P.bg[0]); grd.addColorStop(1, P.bg[1]); g.fillStyle = grd; g.fillRect(0, 0, W, H);
  const id = g.getImageData(0, 0, W, H); for (let i = 0; i < id.data.length; i += 4) { const n = (Math.random() - 0.5) * 255 * P.grain; id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n; } g.putImageData(id, 0, 0);
  g.fillStyle = P.accent; g.globalAlpha = 0.55;
  if (preset === 'plinth') { g.fillRect(170, 1010, 660, 240); g.globalAlpha = 0.25; g.fillStyle = '#fff'; for (let k = 0; k < 9; k++) g.fillRect(170, 1030 + k * 24 + (k % 3) * 3, 660, 2); }
  else if (preset === 'velvet') { g.beginPath(); g.ellipse(W / 2, 1180, 330, 140, 0, Math.PI, 0); g.fill(); }
  else { g.fillRect(W / 2 - 6, 1020, 12, 200); g.fillRect(W / 2 - 110, 1215, 220, 10); }
  g.globalAlpha = 1;
  const maxW = 760, maxH = 880; const k = Math.min(maxW / img.width, maxH / img.height); const w = img.width * k, h = img.height * k; const x = (W - w) / 2, y = 120 + (maxH - h) / 2;
  g.save(); g.shadowColor = 'rgba(20,14,10,.35)'; g.shadowBlur = 50; g.shadowOffsetY = 24; g.fillStyle = '#fff'; roundRect(g, x, y, w, h, 18); g.fill(); g.restore();
  g.save(); roundRect(g, x, y, w, h, 18); g.clip(); g.drawImage(img, x, y, w, h); g.restore();
  g.fillStyle = preset === 'velvet' ? 'rgba(250,248,245,.75)' : 'rgba(30,27,24,.55)'; g.font = 'italic 600 30px "Cormorant Garamond", Georgia, serif'; g.textAlign = 'center'; g.fillText('Alluring Things by Liz', W / 2, 70);
  return c.toDataURL('image/jpeg', 0.85);
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
