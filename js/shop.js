import { CONFIG } from './config.js';
import { $, $$, esc, money, toast, WATERMARK } from './util.js';
import { initStore, store, db, onChange } from './data.js';
import { PAYMENT_ADAPTERS, ACTIVE_PAYMENT } from './payments.js';
let DELIV = CONFIG.DELIVERY;
const BAG_KEY = 'at_v1_bag';
const bag = { ids: JSON.parse(localStorage.getItem(BAG_KEY) || '[]'), save() { localStorage.setItem(BAG_KEY, JSON.stringify(this.ids)); updBag(); } };
function updBag() { bag.ids = bag.ids.filter(id => S.items.some(i => i.id === id && i.status === 'listed')); $('#bagCount').textContent = bag.ids.length; }

const PH = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><rect width="80" height="100" fill="#EFE8DD"/><text x="40" y="58" text-anchor="middle" font-family="Georgia" font-size="22" fill="#C5A059">AT</text></svg>');
const img = (src, alt = '', cls = '') => `<img class="${cls}" src="${esc(src || PH)}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src='${PH}'">`;
const S = { items: [], cat: 'All', q: '', sort: 'new', updated: null };
document.getElementById('wm').outerHTML = WATERMARK;
await initStore();
if (store.backend.kind === 'demo') $('#demoStrip').classList.remove('hidden');
try { const d = await db.publicSetting('delivery'); if (d && d.pickup && d.ship) DELIV = d; } catch {}
await load();
onChange(load);
setInterval(() => { if (S.updated) $('#liveLine').innerHTML = liveLine(); }, 30000);
window.addEventListener('hashchange', openFromHash);
openFromHash();

function liveLine() { const n = S.items.filter(i => i.status === 'listed').length; const mins = Math.round((Date.now() - S.updated) / 60000); return `<span class="live-dot"></span>${n} piece${n === 1 ? '' : 's'} available · updated ${mins < 1 ? 'just now' : mins + ' min ago'}`; }
async function load() {
  try { S.items = await db.publicItems(); S.updated = Date.now(); } catch (e) { console.error(e); }
  $('#liveLine').innerHTML = liveLine();
  renderCats(); renderGrid(); updBag();
  const open = $('.sheet[data-sku]'); if (open) { const it = S.items.find(i => i.sku === open.dataset.sku); if (it && it.status !== open.dataset.status) { open.closest('.sheet-bg').remove(); openItem(it); } }
}
function renderCats() {
  const cats = ['All', ...new Set(S.items.map(i => i.category).filter(Boolean))];
  $('#cats').innerHTML = cats.map(c => `<button class="chip ${S.cat === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
}
function renderGrid() {
  const q = S.q.toLowerCase();
  const rank = { listed: 0, reserved: 1, sold: 2 };
  let list = S.items.filter(i => (S.cat === 'All' || i.category === S.cat) && (!q || [i.brand, i.title, i.colour, i.category].join(' ').toLowerCase().includes(q)));
  list.sort((a, b) => (rank[a.status] - rank[b.status]) || (S.sort === 'low' ? a.price - b.price : S.sort === 'high' ? b.price - a.price : String(b.listed_at || b.created_at).localeCompare(String(a.listed_at || a.created_at))));
  $('#grid').innerHTML = list.map(i => `<button class="p ${i.status}" data-sku="${esc(i.sku)}" aria-label="${esc(i.brand + ' ' + i.title)}">
    <div class="ph">${img((i.photos || [])[0], i.title)}${(i.photos || [])[1] ? img(i.photos[1], '', 'alt') : ''}
      ${i.is_demo ? '<span class="pill st-info" style="position:absolute;top:10px;right:10px">Sample</span>' : ''}${i.status === 'reserved' ? '<span class="pill st-reserved rib">Reserved</span>' : i.status === 'sold' ? '<span class="pill st-sold rib">Sold</span>' : ''}</div>
    <div class="b">${esc(i.brand)}</div><div class="t">${esc(i.title)}</div>
    <div class="pr">${i.status === 'sold' ? 'Sold' : money(i.price)}${i.status !== 'sold' && i.retail_price > i.price ? `<s>RRP ${money(i.retail_price)}</s>` : ''}</div></button>`).join('') || '<div class="empty">No pieces match. New arrivals land here first.</div>';
}
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-cat]'); if (c) { S.cat = c.dataset.cat; renderCats(); renderGrid(); return; }
  const p = e.target.closest('.p[data-sku]'); if (p) { location.hash = p.dataset.sku; return; }
  const a = e.target.closest('[data-ask="general"]'); if (a) { e.preventDefault(); enquiry(null, 'question'); }
});
$('#q').addEventListener('input', (e) => { S.q = e.target.value; renderGrid(); });
$('#sort').addEventListener('change', (e) => { S.sort = e.target.value; renderGrid(); });

function openFromHash() { const sku = decodeURIComponent(location.hash.slice(1)); const it = S.items.find(i => i.sku === sku); if (it && !$('.sheet[data-sku="' + sku + '"]')) openItem(it); }
function sheet(html, cls = '', attrs = '') {
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true" ${attrs}>${html}</div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-close]')) { bg.remove(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); } });
  document.body.appendChild(bg); return bg.firstElementChild;
}
function openItem(i) {
  const photos = (i.photos || []).length ? i.photos : [PH];
  const el = sheet(`<div class="row between" style="margin-bottom:8px"><span class="kicker" style="font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--champagne-d);font-weight:700">${esc(i.brand)}</span><button class="btn sm ghost" data-close aria-label="Close">✕</button></div>
    <div class="pd"><div class="gal"><div class="main" id="gmain">${img(photos[0], i.title)}</div><div class="th">${photos.map((p, k) => `<button class="${k ? '' : 'on'}" data-g="${k}" aria-label="Photo ${k + 1}">${img(p)}</button>`).join('')}</div></div>
    <div><h3 style="font-size:32px;line-height:1.05">${esc(i.title)}</h3>
      <div class="row" style="margin-top:8px"><b style="font-size:22px">${i.status === 'sold' ? 'Sold' : money(i.price)}</b>${i.status !== 'sold' && i.retail_price > i.price ? `<span class="muted small">RRP ${money(i.retail_price)}</span>` : ''}${i.status === 'reserved' ? '<span class="pill st-reserved">Reserved</span>' : i.status === 'sold' ? '<span class="pill st-sold">Sold</span>' : '<span class="pill st-listed">Available</span>'}</div>
      <dl class="spec"><dt>Condition</dt><dd>${esc(i.condition || '-')}</dd>${i.size ? `<dt>Size</dt><dd>${esc(i.size)}</dd>` : ''}${i.colour ? `<dt>Colour</dt><dd>${esc(i.colour)}</dd>` : ''}${i.auth_notes ? `<dt>Authenticity</dt><dd>${esc(i.auth_notes)}</dd>` : ''}<dt>Ref</dt><dd>${esc(i.sku)}</dd></dl>${i.is_demo ? '<p class="small muted" style="margin:0 0 8px">Sample piece shown to preview the boutique.</p>' : ''}
      <p style="font-size:15px;line-height:1.6">${esc(i.description || '')}</p>
      <div class="stack" style="margin-top:14px">
        ${i.status === 'listed' ? `<button class="btn dark block" data-e="buy">Buy now · ${money(i.price)}</button><div class="grid2"><button class="btn ghost" data-e="bag">${bag.ids.includes(i.id) ? '✓ In your bag' : 'Add to bag'}</button><button class="btn ghost" data-e="reserve">Reserve</button></div>` : ''}
        <button class="btn ghost block" data-e="question">${i.status === 'sold' ? 'Ask Liz to find one like it' : 'Ask Liz a question'}</button>
        <p class="small muted" style="text-align:center">Secure checkout, or reserve and Liz will reply personally.</p>
      </div></div></div>`, 'wide', `data-sku="${esc(i.sku)}" data-status="${i.status}"`);
  $$('[data-g]', el).forEach(b => b.addEventListener('click', () => { $$('[data-g]', el).forEach(x => x.classList.toggle('on', x === b)); $('#gmain', el).innerHTML = img(photos[Number(b.dataset.g)], i.title); }));
  $('#gmain', el).addEventListener('click', () => { const lb = document.createElement('div'); lb.className = 'lightbox'; lb.innerHTML = $('#gmain', el).innerHTML; lb.addEventListener('click', () => lb.remove()); document.body.appendChild(lb); });
  $$('[data-e]', el).forEach(b => b.addEventListener('click', () => {
    const e = b.dataset.e;
    if (e === 'bag') { if (!bag.ids.includes(i.id)) bag.ids.push(i.id); bag.save(); b.textContent = '✓ In your bag'; toast('Added to your bag'); return; }
    if (e === 'buy') { if (!bag.ids.includes(i.id)) bag.ids.push(i.id); bag.save(); el.closest('.sheet-bg').remove(); openBag(true); return; }
    enquiry(i, e, el);
  }));
}
$('#bagBtn').addEventListener('click', () => openBag(false));
function openBag(goCheckout) {
  updBag();
  const its = bag.ids.map(id => S.items.find(i => i.id === id)).filter(Boolean);
  const sub = its.reduce((s, i) => s + Number(i.price), 0);
  const el = sheet(`<div class="row between"><h3>Your bag</h3><button class="btn sm ghost" data-close aria-label="Close">✕</button></div>
    ${its.length ? `<div class="stack" style="margin-top:10px">${its.map(i => `<div class="row" style="gap:12px"><div style="width:64px;height:80px;border-radius:10px;overflow:hidden;flex:0 0 64px">${img((i.photos || [])[0])}</div><div style="flex:1"><div class="tiny" style="color:var(--champagne-d)">${esc(i.brand)}</div><div class="serif" style="font-size:18px;line-height:1.15">${esc(i.title)}</div><b>${money(i.price)}</b></div><button class="btn sm ghost" data-rm="${i.id}" aria-label="Remove">✕</button></div>`).join('')}
      <div class="row between" style="border-top:1px solid var(--sand);padding-top:10px"><span>Subtotal</span><b>${money(sub)}</b></div>
      <button class="btn dark block" id="toCheckout">Checkout</button></div>` : '<p class="muted">Your bag is empty. Each piece is one of a kind, so add it before someone else does.</p>'}`);
  $$('[data-rm]', el).forEach(b => b.addEventListener('click', () => { bag.ids = bag.ids.filter(x => x !== b.dataset.rm); bag.save(); el.closest('.sheet-bg').remove(); openBag(false); }));
  $('#toCheckout', el)?.addEventListener('click', () => { el.closest('.sheet-bg').remove(); checkout(); });
  if (goCheckout && its.length) { el.closest('.sheet-bg').remove(); checkout(); }
}
function checkout() {
  const its = bag.ids.map(id => S.items.find(i => i.id === id)).filter(Boolean); if (!its.length) return;
  const sub = its.reduce((s, i) => s + Number(i.price), 0); const D = DELIV; const pay = PAYMENT_ADAPTERS[ACTIVE_PAYMENT];
  const el = sheet(`<div class="row between"><h3>Checkout</h3><button class="btn sm ghost" data-close aria-label="Close">✕</button></div>
    <form id="cf" class="stack" style="margin-top:10px">
      <div class="small muted">${its.map(i => esc(i.brand + ' ' + i.title)).join(' · ')}</div>
      <div class="grid2"><div><label class="f" for="cn">Full name</label><input class="in" id="cn" required maxlength="80" autocomplete="name"></div><div><label class="f" for="cc">Email or mobile</label><input class="in" id="cc" required maxlength="120" autocomplete="email"></div></div>
      <div><label class="f">Delivery</label><div class="stack">${[['pickup', D.pickup], ['ship', D.ship]].map(([k, d], n) => `<label class="chk" style="border-radius:12px;width:100%;justify-content:space-between;padding:12px"><span><input type="radio" name="dl" value="${k}" ${n ? '' : 'checked'}> ${esc(d.label)}</span><b>${d.fee ? money(d.fee) : 'Free'}</b></label>`).join('')}</div></div>
      <div id="addr" class="hidden"><label class="f" for="ca">Delivery address</label><textarea class="in" id="ca" rows="2" maxlength="300" autocomplete="street-address"></textarea></div>
      <div class="row between" style="border-top:1px solid var(--sand);padding-top:10px"><span>Total</span><b id="ctot" style="font-size:20px">${money(sub)}</b></div>
      ${ACTIVE_PAYMENT === 'test' ? '<div class="drafting" style="background:#FFF6E6;border:1px solid #F0DDB8;border-radius:12px;padding:10px 12px;font-size:13px;color:#8A5A12">Test mode: payments aren’t switched on yet, so no card is charged. Completing this marks the piece sold, exactly like a real order.</div>' : ''}
      <button class="btn dark block" type="submit" id="payBtn">Pay ${money(sub)}${ACTIVE_PAYMENT === 'test' ? ' (test)' : ''}</button>
      <p class="small muted" style="text-align:center">${esc(pay.name)}</p>
    </form>`);
  const tot = () => sub + D[$('input[name=dl]:checked', el).value].fee;
  $$('input[name=dl]', el).forEach(r => r.addEventListener('change', () => { $('#addr', el).classList.toggle('hidden', r.value !== 'ship' || !r.checked); $('#ctot', el).textContent = money(tot()); $('#payBtn', el).textContent = 'Pay ' + money(tot()) + (ACTIVE_PAYMENT === 'test' ? ' (test)' : ''); }));
  $('#cf', el).addEventListener('submit', async (e) => {
    e.preventDefault(); const dl = $('input[name=dl]:checked', el).value;
    if (dl === 'ship' && !$('#ca', el).value.trim()) { $('#ca', el).focus(); return; }
    const btn = $('#payBtn', el); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Processing…';
    const contact = $('#cc', el).value.trim() + (dl === 'ship' ? ' · ' + $('#ca', el).value.trim().slice(0, 200) : '');
    const r = await db.checkout(its.map(i => i.id), $('#cn', el).value.trim(), contact, dl);
    if (!r.ok) { btn.disabled = false; btn.textContent = 'Try again'; toast(r.error); return; }
    bag.ids = []; bag.save();
    el.innerHTML = `<div style="text-align:center;padding:10px 0"><div style="font-size:42px">✦</div><h3>Thank you</h3><p class="muted">Order ${esc((r.orders || []).join(', '))} confirmed${r.test ? ' (test, no charge)' : ''}. Liz will be in touch to arrange ${dl === 'ship' ? 'delivery' : 'pick-up'}.</p><button class="btn dark block" data-close>Back to the boutique</button></div>`;
    await load();
  });
}
function enquiry(item, kind, parent) {
  const el = sheet(`<h3>${kind === 'reserve' ? 'Request to reserve' : 'Ask Liz'}</h3><p class="muted small">${item ? esc(item.brand + ' · ' + item.title) : 'Looking for something special? Tell Liz what you’re after.'}</p>
    <form id="ef" class="stack" style="margin-top:12px">
      <div><label class="f" for="en">Your name</label><input class="in" id="en" required maxlength="80" autocomplete="name"></div>
      <div><label class="f" for="ec">Email or mobile</label><input class="in" id="ec" required maxlength="120" autocomplete="email"></div>
      <div><label class="f" for="em">Message</label><textarea class="in" id="em" required maxlength="1000" rows="4">${kind === 'reserve' ? 'Hi Liz, I’d love to reserve this piece.' : ''}</textarea></div>
      <input type="text" id="hp" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <button class="btn dark block" type="submit">Send to Liz</button><button class="btn ghost block" type="button" data-close>Cancel</button>
    </form>`);
  $('#ef', el).addEventListener('submit', async (e) => {
    e.preventDefault(); if ($('#hp', el).value) return;
    const btn = $('button[type=submit]', el); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    const r = await db.addEnquiry({ item_id: item ? item.id : null, kind, name: $('#en', el).value.trim(), contact: $('#ec', el).value.trim(), message: $('#em', el).value.trim() });
    if (r.ok) el.innerHTML = `<div style="text-align:center;padding:10px 0"><div style="font-size:40px">✉︎</div><h3>Thank you</h3><p class="muted">Liz has your message${kind === 'reserve' ? ' and will be in touch to confirm the reservation' : ' and will reply personally'}.</p><button class="btn dark block" data-close>Back to the boutique</button></div>`;
    else { btn.disabled = false; btn.textContent = 'Send to Liz'; toast('Couldn’t send: ' + r.error); }
  });
}
