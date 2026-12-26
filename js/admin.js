import { CONFIG } from './config.js';
import { $, $$, esc, money, toast, copyText, fileToDataUrl, timeAgo, WATERMARK, statusPill } from './util.js';
import { initStore, store, db, ops, onChange } from './data.js';
import { draftListing, stagePhoto, PRESETS, CONDITIONS, CATEGORIES, aiAvailable, suggestPrice } from './drafting.js';
import { net, fee, SALE_CHANNELS } from './pricing.js';
import { ADAPTERS, listingText, productFeedCsv, DEEP_LINKS } from './adapters.js';
import { DEFAULT_TILES, SEED_TASKS, REPO_URL } from './hub.js';
import { PAYMENT_ADAPTERS, ACTIVE_PAYMENT } from './payments.js';

const PH = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><rect width="80" height="100" fill="#EFE8DD"/><text x="40" y="58" text-anchor="middle" font-family="Georgia" font-size="22" fill="#C5A059">AT</text></svg>');
const img = (src, alt = '') => `<img src="${esc(src || PH)}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src='${PH}'">`;
const S = { tickets: [], tab: 'home', tiles: [], tasks: [], editTiles: false, items: [], enquiries: [], orders: [], filter: 'all', q: '', period: 'all', view: localStorage.getItem('at_v1_view') || 'cards', simCost: 1000, simMargin: 40 };
const blankStudio = () => ({ photos: [], staged: null, preset: 'plinth', cover: 'staged', drafting: false, draftSource: '', note: '', published: null, hint: '', f: { brand: '', category: 'Handbags', title: '', condition: 'Excellent', size: '', colour: '', retail_price: '', cost_price: '', price: '', auth_notes: '', serial_code: '', storage_bin: '', description: '', channels: ['Website'] }, band: null });
let ST = blankStudio();
const main = () => $('#main');
const itemById = (id) => S.items.find(i => i.id === id);

// Demo mode must stay in demo mode: storefront links opened from a demo command centre keep ?demo,
// so a test checkout there never reaches the live shop or writes real orders.
const shopHref = (hash = '') => 'shop.html' + (store.backend.kind === 'demo' ? '?demo' : '') + hash;
function keepDemoShopLinks(root = document) {
  if (store.backend.kind !== 'demo') return;
  root.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href') || '';
    if (!/^(\.\/)?shop\.html([?#]|$)/.test(href)) return;
    const u = new URL(href, location.href);
    if (!u.searchParams.has('demo')) a.setAttribute('href', 'shop.html?demo' + u.hash);
  });
}

// ---------------- boot ----------------
document.getElementById('wm').outerHTML = WATERMARK;
await initStore();
// Start watching only after the backend is known (it defaults to demo before init).
new MutationObserver(() => keepDemoShopLinks()).observe(document.body, { childList: true, subtree: true });
keepDemoShopLinks();
setBadge();
const sess = await db.session();
if (store.backend.kind === 'live' && !(sess.user && sess.admin)) renderLogin(sess); else start();

function setBadge() {
  const live = store.backend.kind === 'live';
  $('#syncBadge').className = 'pill sync ' + (live ? 'live' : 'demo');
  $('#syncText').textContent = live ? 'Live Cloud Synced' : 'Local Demo Mode';
  $('#syncBadge').title = live ? 'Connected to the cloud database' : store.reason;
}
async function start() {
  try { await Promise.all([db.seedTiles(DEFAULT_TILES), db.seedTasks(SEED_TASKS), db.seedDemo()]); } catch (e) { console.error('seed', e); }
  await refresh();
  onChange(async () => { await refresh(); if (S.tab !== 'studio') renderTab(); });
  renderTab();
}
async function refresh() {
  [S.items, S.enquiries, S.orders, S.tiles, S.tasks, S.tickets] = await Promise.all([db.items(), db.enquiries(), db.orders(), db.tiles(), db.tasks(), db.tickets ? db.tickets() : []]);
  S.tickets = S.tickets || [];
  const nTodo = pending().length;
  for (const id of ['#tTodo', '#bTodo']) { $(id).textContent = nTodo; $(id).classList.toggle('hidden', !nTodo); }
  $('#tInv').textContent = S.items.filter(i => i.status !== 'sold').length;
  const nNew = S.enquiries.filter(e => e.status === 'new').length;
  for (const id of ['#tEnq', '#bEnq']) { $(id).textContent = nNew; $(id).classList.toggle('hidden', !nNew); }
}
function go(tab) {
  if (tab === 'shop') { window.open(shopHref(), '_blank'); return; }
  S.tab = tab; $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab)); renderTab(); window.scrollTo({ top: 0 });
}
$$('[data-tab]').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
$('#btnIntegrations').addEventListener('click', openIntegrations);
$('#syncBadge').addEventListener('click', openIntegrations);
function renderTab() { ({ home: renderHome, studio: renderStudio, inventory: renderInventory, orders: renderOrders, insights: renderInsights })[S.tab](); }

// ---------------- login (live mode only) ----------------
function renderLogin(sess) {
  $('#tabs').classList.add('hidden'); $('#bottomnav').classList.add('hidden');
  main().innerHTML = `<div class="card login">
    <img src="assets/logo-512.png" alt="">
    <h2 class="h2">Welcome back, Liz</h2>
    <p class="muted small">${sess.user && !sess.admin ? 'This account isn’t set up as the shop admin.' : 'Sign in to your studio.'}</p>
    <form id="lf" class="stack" style="text-align:left;margin-top:16px">
      <div><label class="f" for="le">Email</label><input class="in" id="le" type="email" autocomplete="email" required></div>
      <div><label class="f" for="lp">Password</label><input class="in" id="lp" type="password" autocomplete="current-password"></div>
      <button class="btn dark block" type="submit">Sign in</button>
      <button class="btn ghost block" type="button" id="lm">Email me a sign-in link instead</button>
      <p id="lmsg" class="small muted" style="text-align:center"></p>
    </form></div>`;
  $('#lf').addEventListener('submit', async (e) => { e.preventDefault(); const r = await db.signIn($('#le').value, $('#lp').value); if (r.ok) location.reload(); else $('#lmsg').textContent = r.error; });
  $('#lm').addEventListener('click', async () => { if (!$('#le').value) return $('#le').focus(); const r = await db.magicLink($('#le').value); $('#lmsg').textContent = r.ok ? 'Check your email for the sign-in link.' : r.error; });
}

// ---------------- HOME: pending, apps, settings ----------------
function pending() {
  const live = store.backend.kind === 'live'; const out = [];
  const T = (o) => out.push({ auto: true, ...o });
  for (const it of S.items) for (const c of it.delist_needed || []) T({ id: 'delist-' + it.id + c, who: 'Liz', title: `Remove ${it.brand} ${it.title} from ${c}`, why: `It sold via ${it.sold_channel || 'another channel'}; still showing on ${c} could mean selling it twice.`, btn: ['Done, delisted', 'delisted', it.id, c], href: DEEP_LINKS[c]?.listings, hrefLabel: 'Open ' + c });
  const newEnq = S.enquiries.filter(e => e.status === 'new');
  if (newEnq.length) T({ id: 'enq', who: 'Liz', title: `Reply to ${newEnq.length} client enquir${newEnq.length > 1 ? 'ies' : 'y'}`, why: newEnq.some(e => e.kind === 'reserve') ? 'Someone wants to reserve a piece. Quick replies win sales.' : 'Quick replies win sales.', tab: 'orders', tabLabel: 'Open enquiries' });
  const resv = S.orders.filter(o => o.status === 'reserved');
  if (resv.length) T({ id: 'resv', who: 'Liz', title: `${resv.length} reserved order${resv.length > 1 ? 's' : ''} awaiting payment or pick-up`, why: 'Mark paid when the money arrives, or release it back to the shop.', tab: 'orders', tabLabel: 'Open orders' });
  const drafts = S.items.filter(i => i.status === 'draft');
  if (drafts.length) T({ id: 'drafts', who: 'Liz', title: `Finish ${drafts.length} draft listing${drafts.length > 1 ? 's' : ''}`, why: 'Drafts aren’t in the shop yet. Check the photos and price, then publish.', filter: 'draft', tabLabel: 'Open drafts' });
  const weak = S.items.filter(i => i.status !== 'sold' && i.draft_confidence != null && i.draft_confidence < 0.5);
  if (weak.length) T({ id: 'weak', who: 'Liz', title: `Double-check ${weak.length} auto-drafted listing${weak.length > 1 ? 's' : ''}`, why: 'The drafter wasn’t sure of the brand or details. Editing and saving clears this.', btn: ['Check now', 'edit', weak[0].id] });
  const noPhoto = S.items.filter(i => i.status === 'listed' && (!(i.photos || []).length || !Number(i.price)));
  if (noPhoto.length) T({ id: 'nophoto', who: 'Liz', title: `${noPhoto.length} listed piece${noPhoto.length > 1 ? 's need' : ' needs'} a photo or price`, why: 'Listings without photos or prices rarely sell.', btn: ['Fix', 'edit', noPhoto[0].id] });
  if (!live) T({ id: 'cloud', who: 'Gerard', title: 'Connect the cloud database (demo mode now)', why: 'Right now data lives only on this device, so the public shop can’t take real orders. See the setup steps below.', btn: ['How', 'integrations'] });
  if (ACTIVE_PAYMENT === 'test') T({ id: 'pay', who: 'Either', title: 'Checkout is in test mode', why: 'Customers can check out but no money is taken. Switch on Stripe when Liz has an account.', btn: ['Payment options', 'payments'] });
  const real = S.items.some(i => !i.is_demo && i.status !== 'draft'); const demoLeft = S.items.some(i => i.is_demo);
  const auto = (t) => (/^Clear the sample/.test(t.title) && !demoLeft) || (/^Snap your first real/.test(t.title) && real);
  for (const t of S.tasks.filter(t => !t.done && !auto(t))) out.push({ id: t.id, who: t.who, title: t.title, why: t.why, manual: true, href: t.action_url, hrefLabel: t.action_label });
  return out;
}
function todoCard(t) {
  const link = t.href ? (t.href.startsWith('#') ? `<button class="btn sm dark" data-act="hash" data-h="${esc(t.href)}">${esc(t.hrefLabel || 'Open')}</button>` : `<a class="btn sm dark" href="${esc(t.href)}" target="_blank" rel="noopener">${esc(t.hrefLabel || 'Open')} ↗</a>`) : '';
  return `<div class="card todo" data-todo="${esc(t.id)}"><span class="who who-${esc(t.who)}">${esc(t.who)}</span><div class="tx"><b>${esc(t.title)}</b><span class="small muted">${esc(t.why || '')}</span>
    <div class="acts">${t.tab ? `<button class="btn sm dark" data-act="tab" data-tab2="${t.tab}">${esc(t.tabLabel)}</button>` : ''}${t.filter ? `<button class="btn sm dark" data-act="gofilter" data-k="${t.filter}">${esc(t.tabLabel)}</button>` : ''}
    ${t.btn ? `<button class="btn sm ${t.href ? 'ghost' : 'dark'}" data-act="${t.btn[1]}" ${t.btn[2] ? `data-id="${t.btn[2]}"` : ''} ${t.btn[3] ? `data-c="${esc(t.btn[3])}"` : ''}>${esc(t.btn[0])}</button>` : ''}${link}
    ${t.manual ? `<button class="btn sm ghost" data-act="taskdone" data-id="${t.id}">✓ Done</button>` : ''}</div></div></div>`;
}
function tileStat(t) {
  const listedOn = (c) => S.items.filter(i => (i.status === 'listed' || i.status === 'reserved') && (c === 'Website' || (i.channels || []).includes(c))).length;
  const del = (c) => S.items.filter(i => (i.delist_needed || []).includes(c)).length;
  if (['Website', 'Depop', 'Vinted', 'eBay', 'Facebook Marketplace', 'Instagram'].includes(t.channel)) { const n = listedOn(t.channel), d = del(t.channel); return `${n} live${d ? ` · <b style="color:var(--warn)">${d} to delist</b>` : ''}`; }
  if (t.channel === 'payments') return ACTIVE_PAYMENT === 'test' ? 'Test mode' : 'Live';
  if (t.channel === 'supabase') return store.backend.kind === 'live' ? 'Live' : 'Demo mode';
  if (t.channel === 'email') { const n = S.enquiries.filter(e => e.status === 'new').length; return n ? n + ' to reply' : 'All replied'; }
  return esc(t.note || '');
}
const TILE_PILL = { connected: ['st-on', 'Connected'], assisted: ['st-info', 'Copy & post'], manual: ['st-off', 'Link'], off: ['st-off', 'Off'], setup: ['st-reserved', 'Needs setup'] };
function renderHome() {
  const todos = pending(); const live = store.backend.kind === 'live';
  const listed = S.items.filter(i => i.status === 'listed').length, reserved = S.items.filter(i => i.status === 'reserved').length;
  const month = S.items.filter(i => i.status === 'sold' && new Date(i.sold_at) > new Date(Date.now() - 30 * 864e5));
  const tiles = S.editTiles ? S.tiles : S.tiles.filter(t => !t.hidden);
  const h = new Date().getHours(); const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  main().innerHTML = `
  <div class="hello"><div><div class="kicker">Control centre</div><h2 class="h2">${greet}, Liz</h2></div><button class="btn gold" data-act="tab" data-tab2="studio">📸 Snap a new piece</button></div>
  <div class="qstats"><div class="card"><span class="small muted">In the shop</span><b>${listed}</b></div><div class="card"><span class="small muted">Reserved</span><b>${reserved}</b></div><div class="card"><span class="small muted">Sold, last 30 days</span><b>${month.length}</b></div><div class="card"><span class="small muted">Profit, last 30 days</span><b>${money(month.reduce((s, i) => s + net(i.sold_price, i.cost_price, i.sold_channel), 0))}</b></div></div>
  <section style="margin-top:22px" id="pending"><div class="row between"><h3 class="serif" style="font-size:24px;margin:0">Pending from you <span class="badge" id="pendCount">${todos.length}</span></h3><button class="btn sm ghost" data-act="addtask">＋ Add</button></div>
    <div class="stack" style="margin-top:10px">${todos.slice(0, S.allTodos ? 99 : 5).map(todoCard).join('')}${todos.length > 5 ? `<button class="btn ghost block" data-act="alltodos">${S.allTodos ? 'Show fewer' : 'Show ' + (todos.length - 5) + ' more'}</button>` : ''}${todos.length ? '' : '<div class="card todo"><span style="font-size:20px">✨</span><div class="tx"><b>All clear</b><span class="small muted">Nothing needs you right now.</span></div></div>'}</div></section>
  <section style="margin-top:24px" id="apps"><div class="row between"><h3 class="serif" style="font-size:24px;margin:0">Connected apps</h3><div class="row" style="gap:6px">${S.editTiles ? '<button class="btn sm ghost" data-act="addtile">＋ Add app</button>' : ''}<button class="btn sm ${S.editTiles ? 'dark' : 'ghost'}" data-act="edittiles">${S.editTiles ? 'Done' : 'Edit'}</button></div></div>
    <div class="tiles">${tiles.map((t, k) => { const [pc, pl] = TILE_PILL[t.status] || TILE_PILL.manual; const href = t.url.startsWith('#') ? t.url : t.url;
      return `<a class="card tile ${t.hidden ? 'hid' : ''}" data-tile="${t.id}" href="${esc(href)}" ${href.startsWith('http') || href.endsWith('.html') ? 'target="_blank" rel="noopener"' : ''}><span class="ic">${esc(t.icon || '🔗')}</span><b>${esc(t.name)}</b><span class="stat">${tileStat(t)}</span><span class="pill ${pc}">${pl}</span>
      ${S.editTiles ? `<span class="edit"><button data-act="tileup" data-id="${t.id}" aria-label="Move up">↑</button><button data-act="tilehide" data-id="${t.id}" aria-label="Hide or show">${t.hidden ? '👁' : '⊘'}</button><button data-act="tileedit" data-id="${t.id}" aria-label="Edit">✎</button></span>` : ''}</a>`; }).join('')}</div></section>
  <section style="margin-top:24px" id="settings"><h3 class="serif" style="font-size:24px;margin:0">Settings &amp; tools</h3>
    <div class="tools">
      <a class="btn ghost" href="${shopHref()}" target="_blank" rel="noopener">🛍 Open the storefront ↗</a>
      <button class="btn ghost" data-act="integrations">⚙︎ Integrations &amp; sync</button>
      <button class="btn ghost" data-act="payments">💳 Payments &amp; checkout</button>
      <button class="btn ghost" data-act="admins">👥 Admin accounts</button>
      <button class="btn ghost" data-act="lookbook">✦ Lookbook slideshow</button>
      <button class="btn ghost" data-act="csvout">⬇︎ Export inventory (CSV)</button>
      <label class="btn ghost">⬆︎ Import inventory (CSV)<input type="file" accept=".csv,text/csv" class="hidden" id="csvin2"></label>
      <button class="btn ghost" data-act="feed">⬇︎ Product feed for Instagram/Google</button>
      <button class="btn ghost" data-act="delivery">🚚 Delivery options &amp; prices</button>
      <button class="btn ghost" data-act="a2hs">📲 Add to phone home screen</button>
      <button class="btn ghost" data-act="cleardemo">🧹 Clear sample pieces</button>
      ${live ? '<button class="btn ghost" data-act="signout">↩︎ Sign out</button>' : '<button class="btn ghost" data-act="resetdemo">↺ Reset sample data</button>'}
      <a class="btn ghost" href="${REPO_URL}" target="_blank" rel="noopener">🐙 Code &amp; versions (Gerard) ↗</a>
    </div></section>`;
  $('#csvin2').addEventListener('change', importCsv);
}
function tileSheet(t) {
  const isNew = !t;
  t = t || { name: '', url: 'https://', icon: '🔗', status: 'manual', note: '' };
  sheet(`<h3>${isNew ? 'Add an app' : 'Edit ' + esc(t.name)}</h3><div class="stack" style="margin-top:12px">
    <div class="grid2"><div><label class="f">Name</label><input class="in" id="tn" value="${esc(t.name)}" maxlength="40"></div><div><label class="f">Icon (emoji)</label><input class="in" id="ti" value="${esc(t.icon)}" maxlength="4"></div></div>
    <div><label class="f">Link (your shop or dashboard page)</label><input class="in" id="tu" value="${esc(t.url)}" inputmode="url"></div>
    <div><label class="f">Note</label><input class="in" id="tno" value="${esc(t.note || '')}" maxlength="60"></div>
    <button class="btn dark block" id="tok">Save</button>${isNew ? '' : '<button class="btn ghost block" id="tdel" style="color:var(--bad)">Remove tile</button>'}<button class="btn ghost block" data-close>Cancel</button></div>`, (el, close) => {
    $('#tok', el).addEventListener('click', async () => { const url = $('#tu', el).value.trim(); if (!/^https?:\/\/.+/.test(url) && !url.endsWith('.html')) return toast('Use a full https:// link'); await db.saveTile({ ...(isNew ? { sort: 1000 } : { id: t.id }), name: $('#tn', el).value.trim() || 'App', icon: $('#ti', el).value || '🔗', url, note: $('#tno', el).value.trim() }); close(); await refresh(); renderHome(); });
    $('#tdel', el)?.addEventListener('click', async () => { await db.deleteTile(t.id); close(); await refresh(); renderHome(); });
  });
}
function taskSheet() {
  sheet(`<h3>Add a to-do</h3><div class="stack" style="margin-top:12px">
    <div><label class="f">What needs doing</label><input class="in" id="kt" maxlength="160"></div>
    <div><label class="f">For</label><select class="in" id="kw"><option>Liz</option><option>Gerard</option><option>Either</option></select></div>
    <div><label class="f">Why (optional)</label><input class="in" id="ky"></div><div><label class="f">Link (optional)</label><input class="in" id="ku" inputmode="url"></div>
    <button class="btn dark block" id="kok">Add</button><button class="btn ghost block" data-close>Cancel</button></div>`, (el, close) => {
    $('#kok', el).addEventListener('click', async () => { if (!$('#kt', el).value.trim()) return; await db.saveTask({ title: $('#kt', el).value.trim(), who: $('#kw', el).value, why: $('#ky', el).value.trim(), action_url: $('#ku', el).value.trim(), action_label: $('#ku', el).value.trim() ? 'Open' : '' }); close(); await refresh(); renderHome(); });
  });
}
function paymentsSheet() {
  sheet(`<h3>Payments &amp; checkout</h3><p class="muted small">The shop has a full bag and checkout. Until a payment provider is connected it runs in test mode: orders go through and pieces mark sold, but no money moves.</p>
    <div class="stack" style="margin-top:12px">${Object.entries(PAYMENT_ADAPTERS).map(([k, a]) => `<div class="card adp"><div><b>${esc(a.name)}</b><div class="small muted">${esc(a.note)}</div></div><span class="pill ${k === ACTIVE_PAYMENT ? 'st-on' : 'st-off'}">${k === ACTIVE_PAYMENT ? 'Active' : 'Off'}</span></div>`).join('')}
    <button class="btn dark block" data-close>Close</button></div>`);
}
async function clearDemoFlow() {
  if (!confirm('Remove all the sample pieces? Your own pieces stay.')) return;
  await db.clearDemo(); ST = blankStudio(); await refresh(); renderTab(); toast('Samples cleared. Snap your first piece!');
}
function a2hsSheet() {
  sheet(`<h3>Add to your home screen</h3><p class="muted small">Opens like an app, with the Alluring Things icon.</p>
    <div class="stack" style="margin-top:12px"><div class="card adp"><div><b>iPhone (Safari)</b><div class="small muted">Tap the Share button (square with an arrow), scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>.</div></div></div>
    <div class="card adp"><div><b>Android (Chrome)</b><div class="small muted">Tap the ⋮ menu, then <b>Add to Home screen</b> (or <b>Install app</b>), then <b>Add</b>.</div></div></div>
    <button class="btn dark block" data-close>Got it</button></div>`);
}
async function deliverySheet() {
  const cur = (await db.getSetting('delivery')) || CONFIG.DELIVERY;
  sheet(`<h3>Delivery options &amp; prices</h3><p class="muted small">Shown to customers at checkout. Use 0 for free.</p>
    <div class="stack" style="margin-top:12px">
    <div class="grid2"><div><label class="f">Pick-up label</label><input class="in" id="dpl" value="${esc(cur.pickup.label)}"></div><div><label class="f">Pick-up price ($)</label><input class="in" id="dpf" type="number" inputmode="decimal" value="${cur.pickup.fee}"></div></div>
    <div class="grid2"><div><label class="f">Shipping label</label><input class="in" id="dsl" value="${esc(cur.ship.label)}"></div><div><label class="f">Shipping price ($)</label><input class="in" id="dsf" type="number" inputmode="decimal" value="${cur.ship.fee}"></div></div>
    <button class="btn dark block" id="dok">Save</button><button class="btn ghost block" data-close>Cancel</button></div>`, (el, close) => {
    $('#dok', el).addEventListener('click', async () => { await db.saveSetting('delivery', { pickup: { label: $('#dpl', el).value.trim() || 'Pick-up', fee: Number($('#dpf', el).value) || 0 }, ship: { label: $('#dsl', el).value.trim() || 'Shipping', fee: Number($('#dsf', el).value) || 0 } }); const t = S.tasks.find(t => !t.done && /^Set your delivery/.test(t.title)); if (t) await db.saveTask({ id: t.id, done: true }); close(); await refresh(); renderTab(); toast('Delivery options saved'); });
  });
}
function adminsSheet() {
  const live = store.backend.kind === 'live';
  sheet(`<h3>Admin accounts</h3><p class="muted small">Liz and Gerard both get full access to this control centre.</p>
    <div class="stack" style="margin-top:12px"><div class="card adp"><div><b>How sign-in works</b><div class="small muted">${live ? 'Sign in with your email and password, or ask for an email sign-in link. Only accounts on the admin list can open the control centre.' : 'Demo mode: no sign-in on this device. When the cloud database is connected, each of you gets your own login (no invite emails needed) and only admins can open this page.'}</div></div><span class="pill ${live ? 'st-on' : 'st-reserved'}">${live ? 'On' : 'After setup'}</span></div>
    ${live ? `<div class="card" style="padding:14px"><b>Add an admin (Liz or Gerard)</b><div class="small muted" style="margin:2px 0 10px">A brand-new admin signs in with the password set here. If the email already has a login, they keep their own password and are only given admin access. No email is sent, so pass any new password on privately.</div>
      <label class="f" for="ae">Email</label><input class="in" id="ae" type="email" autocomplete="off"><label class="f" for="ap" style="margin-top:8px">Password (10+ characters)</label><div class="row"><input class="in" id="ap" type="text" autocomplete="off"><button class="btn sm ghost" id="agen" type="button">Generate</button></div>
      <button class="btn dark block" id="aok" style="margin-top:10px">Create admin login</button><p class="small muted" id="amsg" style="margin:8px 0 0"></p></div>` : ''}
    <button class="btn dark block" data-close>Close</button></div>`, (el) => {
    const gen = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(14)), b => c[b % c.length]).join(''); };
    $('#agen', el)?.addEventListener('click', () => { $('#ap', el).value = gen(); });
    $('#aok', el)?.addEventListener('click', async () => { const em = $('#ae', el).value.trim(), pw = $('#ap', el).value; const r = await db.addAdmin(em, pw); $('#amsg', el).textContent = r.ok ? `Done for ${em}. If they're a brand-new admin, they sign in with the password set here. If they already had a login, they keep their own password and are only given admin access.` : r.error;
      if (r.ok) { const t = S.tasks.find(t => !t.done && /^Send Gerard your email/.test(t.title)); if (t) { await db.saveTask({ id: t.id, done: true }); await refresh(); } } });
  });
}

// ---------------- STUDIO ----------------
function profitHtml() {
  const p = Number(ST.f.price) || 0, c = Number(ST.f.cost_price) || 0;
  const web = net(p, c, 'Website'), eb = net(p, c, 'eBay');
  return `<div class="row between"><span class="kicker">Smart pricing &amp; net profit</span>${ST.band ? `<button type="button" class="pill band" data-act="applyband" title="Tap to use the suggested price">Suggested ${money(ST.band.low)}–${money(ST.band.high)} · use ${money(ST.band.mid)}</button>` : ''}</div>
    <div class="nums"><div class="n"><span class="small muted">Website net</span><b id="pWeb" style="color:${web < 0 ? 'var(--bad)' : 'inherit'}">${money(web, 2)}</b><span class="small muted">after ~1.75% + 30c</span></div>
    <div class="n"><span class="small muted">eBay net</span><b id="pEbay" style="color:${eb < 0 ? 'var(--bad)' : 'inherit'}">${money(eb, 2)}</b><span class="small muted">after ~13.4% + 30c</span></div></div>
    ${p && c ? `<p class="small muted" style="margin:8px 0 0">Margin on website: <b>${Math.round(web / p * 100)}%</b> · ${(p / c).toFixed(2)}× your cost</p>` : ''}`;
}
function renderStudio() {
  if (ST.published) return renderPublished();
  const f = ST.f, has = ST.photos.length > 0;
  const cover = ST.cover === 'staged' && ST.staged ? ST.staged : (ST.photos[ST.cover]?.src || ST.staged || '');
  main().innerHTML = `
  <div class="row between wraprow"><div><div class="kicker">One-step listing</div><h2 class="h2">Snap it. We’ll write it.</h2><p class="muted small" style="margin:4px 0 0">Photos → boutique display → details &amp; price drafted → publish to the shop in one tap.</p></div>
  <span class="pill ${aiAvailable() ? 'st-on' : 'st-info'} srcpill" title="${aiAvailable() ? 'Photos are read by the AI drafting function' : 'Turns on with the cloud project + AI key'}">${aiAvailable() ? '✨ AI vision drafting on' : '✨ Smart drafting (on-device)'}</span></div>
  <div class="studio">
    <section class="stack">
      ${has ? `
        <div class="card" style="padding:12px">
          <div class="preview">${img(cover, 'Cover photo')}<span class="pill tag" style="background:rgba(30,27,24,.75);color:#fff">${ST.cover === 'staged' ? 'Boutique cover · ' + PRESETS[ST.preset].label : 'Raw photo'}</span></div>
          <div class="thumbs">
            ${ST.staged ? `<div class="t ${ST.cover === 'staged' ? 'on' : ''}" data-act="cover" data-i="staged">${img(ST.staged)}<span class="lbl">Cover</span></div>` : ''}
            ${ST.photos.map((p, i) => `<div class="t ${ST.cover === i ? 'on' : ''}" data-act="cover" data-i="${i}">${img(p.src)}<button class="x" data-act="rmphoto" data-i="${i}" aria-label="Remove photo">✕</button><span class="lbl">Photo ${i + 1}</span></div>`).join('')}
            <label class="t" style="display:flex;align-items:center;justify-content:center;border:1.5px dashed #CDBFA8;font-size:22px" title="Add more photos">＋<input type="file" accept="image/*" multiple class="hidden" data-photo></label>
          </div>
          <label class="f" style="margin-top:12px">Boutique display</label>
          <div class="presets">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" class="preset ${ST.preset === k ? 'on' : ''}" data-act="preset" data-k="${k}">${p.icon} ${p.label}</button>`).join('')}</div>
          <p class="small muted" style="margin:8px 0 0">Your raw photos are kept as extra slides so buyers see true condition.</p>
        </div>` : `
        <div class="snapzone">
          <div class="big">📸</div><h3>Add a piece</h3>
          <p class="muted small" style="margin:0">Take 1–6 photos. Front first, then details, labels and any wear.</p>
          <div class="snapbtns">
            <label class="btn dark">Take photos<input type="file" accept="image/*" capture="environment" multiple class="hidden" data-photo></label>
            <label class="btn ghost">Choose photos<input type="file" accept="image/*" multiple class="hidden" data-photo id="filePick"></label>
          </div>
          <button type="button" class="btn sm ghost" style="margin-top:10px" data-act="sample">Try a sample photo</button>
        </div>`}
      <div class="card" style="padding:14px">
        <label class="f" for="hint">What is it? <span style="text-transform:none;letter-spacing:0;font-weight:500">(optional, helps the draft)</span></label>
        <input class="in" id="hint" data-k="hint" placeholder="e.g. Chanel black flap bag, gold hardware" value="${esc(ST.hint)}">
        <div class="grid2" style="margin-top:10px">
          <div><label class="f" for="fcost0">What you paid ($)</label><input class="in" id="fcost0" inputmode="decimal" type="number" data-f="cost_price" value="${esc(f.cost_price)}"></div>
          <div><label class="f" for="frrp0">Retail RRP ($) if known</label><input class="in" id="frrp0" inputmode="decimal" type="number" data-f="retail_price" value="${esc(f.retail_price)}"></div>
        </div>
        <button type="button" class="btn gold block" style="margin-top:12px" data-act="draft" ${has ? '' : 'disabled'}>✨ ${ST.draftSource ? 'Re-draft details & price' : 'Draft details & price'}</button>
      </div>
    </section>
    <section class="card stack" style="padding:16px" id="formcard">
      ${ST.drafting ? '<div class="drafting"><span class="spinner dark"></span>Reading your photos and drafting the listing…</div>' : ''}
      ${ST.draftSource && !ST.drafting ? `<div class="drafting" style="background:var(--ok-bg);border-color:#CFE4D6;color:var(--ok)">✓ Drafted ${ST.draftSource === 'ai' ? 'by AI from your photos' : 'from your photos and notes'}. Check it over, then publish.${ST.note ? ' <span class="muted">' + esc(ST.note) + '</span>' : ''}</div>` : ''}
      <div class="grid2">
        <div><label class="f" for="fbrand">Brand</label><input class="in" id="fbrand" data-f="brand" list="brandlist" value="${esc(f.brand)}" placeholder="e.g. Chanel"></div>
        <div><label class="f" for="fcat">Category</label><select class="in" id="fcat" data-f="category">${CATEGORIES.map(c => `<option ${f.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <div><label class="f" for="ftitle">Listing title</label><input class="in" id="ftitle" data-f="title" value="${esc(f.title)}" placeholder="e.g. Classic Double Flap Medium, Lambskin"></div>
      <div class="grid3">
        <div><label class="f" for="fcond">Condition</label><select class="in" id="fcond" data-f="condition">${CONDITIONS.map(c => `<option ${f.condition === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div><label class="f" for="fsize">Size</label><input class="in" id="fsize" data-f="size" value="${esc(f.size)}" placeholder="25 × 15 cm"></div>
        <div><label class="f" for="fcol">Colour</label><input class="in" id="fcol" data-f="colour" value="${esc(f.colour)}"></div>
      </div>
      <div class="profit" id="profitBox">${profitHtml()}</div>
      <div class="grid3">
        <div><label class="f" for="fcost">Cost ($)</label><input class="in" id="fcost" type="number" inputmode="decimal" data-f="cost_price" value="${esc(f.cost_price)}"></div>
        <div><label class="f" for="frrp">RRP ($)</label><input class="in" id="frrp" type="number" inputmode="decimal" data-f="retail_price" value="${esc(f.retail_price)}"></div>
        <div><label class="f" for="fprice">Price ($)</label><input class="in" id="fprice" type="number" inputmode="decimal" data-f="price" value="${esc(f.price)}" style="font-weight:700"></div>
      </div>
      <div><label class="f" for="fauth">Authentication &amp; inclusions</label><input class="in" id="fauth" data-f="auth_notes" value="${esc(f.auth_notes)}" placeholder="e.g. Entrupy certificate, dust bag, box"></div>
      <div class="grid2"><div><label class="f" for="fserial">Serial / date code</label><input class="in" id="fserial" data-f="serial_code" value="${esc(f.serial_code)}"></div><div><label class="f" for="fbin">Storage bin</label><input class="in" id="fbin" data-f="storage_bin" value="${esc(f.storage_bin)}" placeholder="e.g. Bin 3, wardrobe"></div></div>
      <div><label class="f" for="fdesc">Description</label><textarea class="in" id="fdesc" data-f="description" rows="3">${esc(f.description)}</textarea></div>
      <div><label class="f">Also list on (copy text ready)</label><div class="chips">
        ${['Website', 'eBay', 'Depop', 'Vinted', 'Facebook Marketplace'].map(c => `<label class="chk"><input type="checkbox" data-ch="${c}" ${f.channels.includes(c) ? 'checked' : ''} ${c === 'Website' ? 'disabled' : ''}> ${c === 'Facebook Marketplace' ? 'Facebook' : c}</label>`).join('')}
      </div></div>
      <div class="grid2">
        <button type="button" class="btn ghost" data-act="copytext">📋 Copy eBay / Depop text</button>
        <button type="button" class="btn ghost" data-act="savedraft">Save as draft</button>
      </div>
      <button type="button" class="btn dark block" data-act="publish" style="min-height:52px;font-size:15px">✓ Approve &amp; publish to shop</button>
    </section>
  </div>
  <datalist id="brandlist">${['Chanel', 'Hermès', 'Louis Vuitton', 'Dior', 'Gucci', 'Prada', 'Saint Laurent', 'Celine', 'Bottega Veneta', 'Cartier', 'Van Cleef & Arpels', 'Tiffany & Co.', 'Fendi', 'Loewe', 'Max Mara', 'Zimmermann'].map(b => `<option value="${b}">`).join('')}</datalist>`;
  bindStudio();
}
function bindStudio() {
  const m = main();
  $$('[data-photo]', m).forEach(inp => inp.addEventListener('change', async (e) => { const files = [...e.target.files].slice(0, 6); if (!files.length) return; await addPhotos(files); }));
  $$('[data-f]', m).forEach(inp => inp.addEventListener('input', () => {
    ST.f[inp.dataset.f] = inp.value;
    $$('[data-f="' + inp.dataset.f + '"]', m).forEach(o => { if (o !== inp) o.value = inp.value; });
    if (['price', 'cost_price', 'retail_price', 'brand', 'category', 'condition'].includes(inp.dataset.f)) { if (ST.draftSource) ST.band = suggestPrice({ brand: ST.f.brand, category: ST.f.category, condition: ST.f.condition, retail: ST.f.retail_price, cost: ST.f.cost_price }); $('#profitBox').innerHTML = profitHtml(); }
  }));
  $('#hint')?.addEventListener('input', (e) => { ST.hint = e.target.value; });
  $$('[data-ch]', m).forEach(c => c.addEventListener('change', () => { ST.f.channels = ['Website', ...$$('[data-ch]:checked', m).map(x => x.dataset.ch).filter(x => x !== 'Website')]; }));
}
async function addPhotos(files) {
  const first = ST.photos.length === 0;
  for (const file of files) { try { ST.photos.push({ src: await fileToDataUrl(file), name: file.name || '' }); } catch { toast('Couldn’t read one photo'); } }
  await restage(); renderStudio();
  if (first) runDraft(); // auto-draft straight away so Liz doesn't have to tap
}
async function restage() { if (!ST.photos.length) { ST.staged = null; return; } try { ST.staged = await stagePhoto(ST.photos[0].src, ST.preset); } catch (e) { console.warn(e); ST.staged = null; ST.cover = 0; } }
async function runDraft() {
  ST.drafting = true; renderStudio();
  try {
    const d = await draftListing({ photos: ST.photos.map(p => p.src), fileNames: ST.photos.map(p => p.name), hint: ST.hint, cost: Number(ST.f.cost_price) || 0, retail: Number(ST.f.retail_price) || 0 });
    const f = ST.f;
    Object.assign(f, { brand: d.brand || f.brand, category: d.category || f.category, title: d.title || f.title, condition: d.condition || f.condition, colour: d.colour || f.colour, size: d.size || f.size, description: d.description || f.description, auth_notes: d.auth_notes || f.auth_notes });
    if (!f.retail_price && d.retail_estimate) f.retail_price = d.retail_estimate;
    f.price = d.price_mid; ST.band = { low: d.price_low, mid: d.price_mid, high: d.price_high };
    ST.preset = f.category === 'Jewellery & Watches' ? 'velvet' : f.category === 'Ready-to-Wear' ? 'mannequin' : 'plinth';
    await restage();
    ST.draftSource = d.source; ST.note = d.notes || ''; ST.confidence = d.confidence ?? null;
  } catch (e) { console.error(e); toast('Drafting failed, fill in by hand'); }
  ST.drafting = false; renderStudio();
}
function studioItem(status) {
  const f = ST.f;
  const photos = [ST.staged, ...ST.photos.map(p => p.src)].filter(Boolean);
  if (ST.cover !== 'staged' && typeof ST.cover === 'number') { const raw = ST.photos[ST.cover].src; photos.splice(photos.indexOf(raw), 1); photos.unshift(raw); }
  return { brand: f.brand.trim(), category: f.category, title: f.title.trim(), condition: f.condition, size: f.size.trim(), colour: f.colour.trim(), retail_price: Number(f.retail_price) || 0, cost_price: Number(f.cost_price) || 0, price: Number(f.price) || 0, auth_notes: f.auth_notes.trim(), serial_code: f.serial_code.trim(), storage_bin: f.storage_bin.trim(), description: f.description.trim(), channels: f.channels, display_preset: ST.preset, draft_confidence: ST.draftSource ? (ST.confidence ?? null) : null, status, photos, listed_at: status === 'listed' ? new Date().toISOString() : null };
}
async function saveStudio(status) {
  const it = studioItem(status);
  if (!it.title) { toast('Add a title first'); $('#ftitle')?.focus(); return; }
  if (status === 'listed' && !it.price) { toast('Add a price first'); $('#fprice')?.focus(); return; }
  if (status === 'listed' && !it.photos.length) { toast('Add at least one photo'); return; }
  const btn = $('[data-act="publish"]'); if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Publishing…'; }
  try {
    it.photos = await Promise.all(it.photos.map(p => p.startsWith('data:') ? db.uploadPhoto(p) : p));
    const row = await db.insertItem(it);
    await refresh();
    if (status === 'listed') { ST = { ...blankStudio(), published: row }; renderStudio(); }
    else { ST = blankStudio(); toast('Saved to drafts: ' + row.sku); renderStudio(); }
  } catch (e) { console.error(e); toast('Couldn’t save: ' + (e.message || e)); if (btn) { btn.disabled = false; btn.textContent = '✓ Approve & publish to shop'; } }
}
function renderPublished() {
  const it = ST.published; const extra = (it.channels || []).filter(c => c !== 'Website');
  main().innerHTML = `<div class="card success" style="max-width:560px;margin:10px auto">
    <div class="ring">✓</div><div class="kicker">${esc(it.sku)} is live</div>
    <h2 class="h2" style="margin:4px 0">${esc(it.brand)} ${esc(it.title)}</h2>
    <p class="muted">It’s on your shop now at ${money(it.price)}.${extra.length ? ' Listing text for ' + extra.join(', ') + ' is ready to copy.' : ''}</p>
    <div style="max-width:220px;margin:12px auto;border-radius:14px;overflow:hidden">${img((it.photos || [])[0])}</div>
    <div class="grid2" style="margin-top:14px"><a class="btn ghost" href="${shopHref('#' + esc(it.sku))}" target="_blank" rel="noopener">View in shop ↗</a>${extra.length ? `<button class="btn ghost" data-act="copyfor" data-id="${it.id}">📋 Copy listing text</button>` : `<button class="btn ghost" data-act="tab" data-tab2="inventory">See inventory</button>`}</div>
    <button class="btn dark block" style="margin-top:10px;min-height:52px" data-act="next">📸 Snap the next piece</button></div>`;
}

// ---------------- INVENTORY ----------------
function renderInventory() {
  const q = S.q.toLowerCase();
  const list = S.items.filter(i => (S.filter === 'all' ? i.status !== 'sold' || true : i.status === S.filter) && (!q || [i.sku, i.brand, i.title, i.category].join(' ').toLowerCase().includes(q)));
  const delist = S.items.filter(i => (i.delist_needed || []).length);
  const count = (s) => S.items.filter(i => i.status === s).length;
  main().innerHTML = `
  <div class="row between wraprow"><div><div class="kicker">Single source of truth</div><h2 class="h2">Inventory</h2></div>
  <div class="row wraprow" style="gap:6px"><input class="in" style="max-width:260px" id="invq" placeholder="Search SKU, brand or title…" value="${esc(S.q)}">
    <button class="btn sm ghost" data-act="view">${S.view === 'table' ? '▦ Cards' : '☰ Table'}</button><button class="btn sm ghost" data-act="lookbook">✦ Lookbook</button>
    <button class="btn sm ghost" data-act="csvout">⬇︎ CSV</button><label class="btn sm ghost">⬆︎ Import CSV<input type="file" accept=".csv,text/csv" class="hidden" id="csvin"></label></div></div>
  ${delist.length ? `<div class="alert" id="delistAlert"><span style="font-size:20px">⚠️</span><div><b>Cross-platform delist alert</b><div class="small">${delist.length} sold piece${delist.length > 1 ? 's' : ''} still listed elsewhere: ${delist.map(d => `<b>${esc(d.sku)}</b> on ${esc(d.delist_needed.join(', '))}`).join('; ')}. Remove them there, then tick them off below.</div></div></div>` : ''}
  <div class="chips" style="margin-top:12px">${[['all', 'All', S.items.length], ['listed', 'Listed', count('listed')], ['reserved', 'Reserved', count('reserved')], ['sold', 'Sold', count('sold')], ['draft', 'Drafts', count('draft')]].map(([k, l, n]) => `<button class="chip ${S.filter === k ? 'on' : ''}" data-act="filter" data-k="${k}">${l} · ${n}</button>`).join('')}</div>
  ${S.view === 'table' ? tableView(list) : `<div class="items">${list.map(itemCard).join('') || '<p class="muted">Nothing here yet.</p>'}</div>`}`;
  $('#csvin').addEventListener('change', importCsv);
  $('#invq').addEventListener('input', (e) => { S.q = e.target.value; const pos = e.target.selectionStart; renderInventory(); const n = $('#invq'); n.focus(); n.setSelectionRange(pos, pos); });
}
function tableView(list) {
  return `<div class="card" style="margin-top:14px;overflow-x:auto"><table class="tbl" style="min-width:760px"><tr><th>SKU</th><th>Piece</th><th>Cond.</th><th class="r">Cost</th><th class="r">Price</th><th class="r">Profit</th><th>Status</th><th>Bin</th><th></th></tr>
  ${list.map(i => { const p = i.status === 'sold' ? i.sold_price : i.price; return `<tr data-sku="${esc(i.sku)}"><td>${esc(i.sku)}</td><td><b>${esc(i.brand)}</b> ${esc(i.title)}</td><td>${esc(i.condition || '')}</td><td class="r">${money(i.cost_price)}</td><td class="r">${money(p)}</td><td class="r">${money(net(p, i.cost_price, i.sold_channel || 'Website'))}</td><td>${statusPill(i.status)}</td><td>${esc(i.storage_bin || '')}</td><td><button class="btn sm ghost" data-act="edit" data-id="${i.id}">Edit</button></td></tr>`; }).join('')}</table></div>`;
}
const CSV_COLS = ['sku', 'brand', 'title', 'category', 'condition', 'size', 'colour', 'cost_price', 'retail_price', 'price', 'status', 'storage_bin', 'serial_code', 'auth_notes', 'description', 'sold_price', 'sold_channel', 'sold_at', 'photo'];
function exportCsv() {
  const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = S.items.map(i => CSV_COLS.map(c => q(c === 'photo' ? ((i.photos || [])[0] || '').startsWith('data:') ? '' : (i.photos || [])[0] : i[c])).join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[CSV_COLS.join(','), ...rows].join('\n')], { type: 'text/csv' })); a.download = 'alluring-things-inventory.csv'; a.click(); toast('Inventory exported');
}
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let k = 0; k < text.length; k++) { const ch = text[k];
    if (q) { if (ch === '"' && text[k + 1] === '"') { cur += '"'; k++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[k + 1] === '\n') k++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
async function importCsv(e) {
  const file = e.target.files[0]; if (!file) return;
  const rows = parseCsv(await file.text()); if (rows.length < 2) return toast('No rows found');
  const head = rows[0].map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
  let n = 0;
  for (const r of rows.slice(1)) {
    const o = Object.fromEntries(head.map((h, k) => [h, (r[k] || '').trim()]));
    if (!o.title) continue;
    const item = { brand: o.brand || '', title: o.title, category: o.category || 'Handbags', condition: o.condition || 'Excellent', size: o.size || '', colour: o.colour || o.color || '', cost_price: Number(o.cost_price || o.cost) || 0, retail_price: Number(o.retail_price || o.retail) || 0, price: Number(o.price || o.selling_price) || 0, status: ['draft', 'listed', 'reserved', 'sold'].includes(o.status) ? o.status : 'draft', storage_bin: o.storage_bin || '', serial_code: o.serial_code || '', auth_notes: o.auth_notes || '', description: o.description || '', photos: o.photo || o.image_url ? [o.photo || o.image_url] : [], channels: ['Website'] };
    if (item.status === 'listed') item.listed_at = new Date().toISOString();
    if (item.status === 'sold') Object.assign(item, { sold_price: Number(o.sold_price) || item.price, sold_channel: o.sold_channel || 'Other', sold_at: o.sold_at || new Date().toISOString() });
    await db.insertItem(item); n++;
  }
  await refresh(); renderInventory(); toast(`Imported ${n} piece${n === 1 ? '' : 's'}`);
}
function lookbook() {
  const list = S.items.filter(i => i.status === 'listed' && (i.photos || []).length); if (!list.length) return toast('No listed pieces yet');
  let k = 0; const bg = document.createElement('div');
  bg.style.cssText = 'position:fixed;inset:0;z-index:80;background:#1E1B18;color:#FAF8F5;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px';
  const draw = () => { const i = list[k]; bg.innerHTML = `<button data-lb="x" style="position:absolute;top:14px;right:16px;background:none;border:0;color:#FAF8F5;font-size:26px;cursor:pointer" aria-label="Exit lookbook">✕</button>
    <div style="font-family:var(--serif);font-style:italic;color:#C5A059;font-size:18px">Alluring Things by Liz · Lookbook</div>
    <div style="max-width:min(460px,86vw);width:100%;aspect-ratio:4/5;margin:14px 0;border-radius:16px;overflow:hidden;background:#2a2622">${img(i.photos[0], i.title)}</div>
    <div class="tiny" style="color:#C5A059">${esc(i.brand)}</div><div style="font-family:var(--serif);font-size:28px;text-align:center;line-height:1.15">${esc(i.title)}</div><div style="margin-top:4px">${money(i.price)} · ${esc(i.condition || '')}</div>
    <div class="row" style="margin-top:16px;gap:10px"><button class="btn sm" style="border-color:#C5A059;color:#FAF8F5" data-lb="p">‹ Prev</button><span class="small">${k + 1} / ${list.length}</span><button class="btn sm" style="border-color:#C5A059;color:#FAF8F5" data-lb="n">Next ›</button></div>`; };
  bg.addEventListener('click', (e) => { const a = e.target.closest('[data-lb]')?.dataset.lb; if (a === 'x') { bg.remove(); clearInterval(t); } if (a === 'n') { k = (k + 1) % list.length; draw(); } if (a === 'p') { k = (k - 1 + list.length) % list.length; draw(); } });
  const t = setInterval(() => { if (!document.body.contains(bg)) return clearInterval(t); k = (k + 1) % list.length; draw(); }, 5000);
  draw(); document.body.appendChild(bg);
}
function confetti() {
  const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; c.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:120'; document.body.appendChild(c);
  const g = c.getContext('2d'); const cols = ['#C5A059', '#1E1B18', '#E6DFD5', '#A6833E', '#FAF8F5'];
  const ps = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, s: 4 + Math.random() * 6, r: Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)] }));
  let f = 0; (function tick() { g.clearRect(0, 0, c.width, c.height); for (const p of ps) { p.vy += 0.38; p.x += p.vx; p.y += p.vy; p.r += 0.1; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); } if (++f < 110) requestAnimationFrame(tick); else c.remove(); })();
}
function itemCard(i) {
  const acts = {
    draft: `<button class="btn sm dark" data-act="publishItem" data-id="${i.id}">Publish</button>`,
    listed: `<button class="btn sm ghost" data-act="reserve" data-id="${i.id}">Reserve</button><button class="btn sm dark" data-act="sold" data-id="${i.id}">Mark sold</button>`,
    reserved: `<button class="btn sm dark" data-act="sold" data-id="${i.id}">Paid · mark sold</button><button class="btn sm ghost" data-act="release" data-id="${i.id}">Release</button>`,
    sold: `<button class="btn sm ghost" data-act="relist" data-id="${i.id}">Relist</button>`,
  }[i.status] || '';
  const profit = i.status === 'sold' ? net(i.sold_price, i.cost_price, i.sold_channel) : null;
  return `<article class="card item" data-sku="${esc(i.sku)}">
    <div class="ph">${img((i.photos || [])[0], i.title)}</div>
    <div style="min-width:0">
      <div class="row between"><span class="b">${esc(i.brand || '-')}</span>${statusPill(i.status)}</div>
      <div class="t">${esc(i.title)}</div>
      <div class="small muted">${esc(i.sku)}${i.storage_bin ? ' · 📦 ' + esc(i.storage_bin) : ''} · ${esc(i.condition || '')}${i.size ? ' · ' + esc(i.size) : ''}</div>
      <div class="small" style="margin-top:3px">${i.status === 'sold' ? `Sold <b>${money(i.sold_price)}</b> via ${esc(i.sold_channel || '-')} · profit <b style="color:var(--ok)">${money(profit)}</b>` : `<b>${money(i.price)}</b> <span class="muted">· cost ${money(i.cost_price)}</span>`}</div>
      <div class="small muted">${(i.channels || ['Website']).join(' · ')}</div>
      ${(i.delist_needed || []).map(c => `<button class="btn sm delist" style="margin-top:6px" data-act="delisted" data-id="${i.id}" data-c="${esc(c)}">⚠️ Removed from ${esc(c)}? Tick when done</button>`).join('')}
      <div class="acts">${acts}<button class="btn sm ghost" data-act="edit" data-id="${i.id}">Edit</button><button class="btn sm ghost" data-act="copyfor" data-id="${i.id}" title="Copy listing text">📋</button></div>
    </div></article>`;
}

// ---------------- ORDERS & ENQUIRIES ----------------
function renderOrders() {
  const nNew = S.enquiries.filter(e => e.status === 'new').length;
  main().innerHTML = `
  <div><div class="kicker">Simple orders · no payments taken online</div><h2 class="h2">Orders &amp; Ask Liz</h2></div>
  <div class="cols">
    <section><div class="row between"><h3 class="serif" style="font-size:22px;margin:0">Client enquiries</h3><span class="pill st-info">${nNew} new</span></div>
      <div class="stack" style="margin-top:10px">${S.enquiries.map(enqCard).join('') || '<p class="muted">No enquiries yet.</p>'}</div></section>
    <section><h3 class="serif" style="font-size:22px;margin:0">Orders</h3>
      <div class="stack" style="margin-top:10px">${S.orders.slice(0, 40).map(orderCard).join('') || '<p class="muted">No orders yet.</p>'}</div></section>
  </div>
  ${ticketsSection()}`;
  const tk = main().querySelector('#tkList');
  tk?.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-tk]'); if (!b) return;
    const id = b.dataset.id; const act = b.dataset.tk;
    try {
      if (act === 'resolve') { const note = prompt('Resolution note (shown here for Liz and Gerard):', (S.tickets.find(t => t.id === id) || {}).resolution_note || ''); if (note === null) return; await db.saveTicket(id, { status: 'resolved', resolution_note: note || null }); }
      else if (act === 'reopen') await db.saveTicket(id, { status: 'open' });
      else if (act === 'review') await db.saveTicket(id, { status: 'needs_review' });
      S.tickets = await db.tickets(); renderOrders(); toast('Ticket updated');
    } catch (e) { toast('Could not update the ticket'); }
  });
}
function ticketCard(t) {
  const st = { open: '<span class="pill st-reserved">Open</span>', needs_review: '<span class="pill st-info">Needs review</span>', resolved: '<span class="pill st-listed">Resolved</span>' }[t.status] || esc(t.status);
  const tr = Array.isArray(t.transcript) ? t.transcript : [];
  return `<article class="card enq" data-ticket="${esc(t.id)}">
    <div class="row between wraprow"><div><b>${esc(t.summary)}</b><div class="small muted">${t.source === 'admin' ? 'Command centre' : 'Storefront'} · ${esc(timeAgo(t.created_at))}${t.reporter_name ? ' · ' + esc(t.reporter_name) : ''}${t.reporter_email ? ' · ' + esc(t.reporter_email) : ''} · Ref ${esc(String(t.id).slice(0, 8).toUpperCase())}</div></div>${st}</div>
    ${tr.length ? `<details style="margin-top:6px"><summary class="small" style="cursor:pointer">Chat transcript (${tr.length})</summary><div class="small" style="margin-top:4px">${tr.map(m => `<p class="msg" style="margin:4px 0"><b>${m.role === 'user' ? 'User' : 'Help bot'}:</b> ${esc(m.content)}</p>`).join('')}</div></details>` : ''}
    ${t.resolution_note ? `<p class="msg" style="margin-top:6px">🛠 ${esc(t.resolution_note)}</p>` : ''}
    <div class="acts row wraprow" style="gap:6px;margin-top:8px">
      ${t.status !== 'resolved' ? `<button class="btn sm dark" data-tk="resolve" data-id="${esc(t.id)}">Mark resolved</button>` : `<button class="btn sm ghost" data-tk="reopen" data-id="${esc(t.id)}">Reopen</button>`}
      ${t.status === 'open' ? `<button class="btn sm ghost" data-tk="review" data-id="${esc(t.id)}">Needs review</button>` : ''}
    </div></article>`;
}
function ticketsSection() {
  const t = S.tickets || [];
  const nOpen = t.filter(x => x.status !== 'resolved').length;
  return `<section class="hc-tix" id="tkList"><div class="row between"><h3 class="serif" style="font-size:22px;margin:0">Help chatbox issues</h3><span class="pill ${nOpen ? 'st-reserved' : 'st-off'}">${nOpen} open</span></div>
    <p class="small muted" style="margin:4px 0 0">Issues reported from the Help button on the storefront and command centre. Fixes and notes appear here.</p>
    <div class="stack" style="margin-top:10px">${t.slice(0, 50).map(ticketCard).join('') || '<p class="muted">No issues reported yet.</p>'}</div></section>`;
}
function enqCard(e) {
  const it = itemById(e.item_id) || {};
  const isRes = e.kind === 'reserve';
  const contact = String(e.contact || ''); const isEmail = contact.includes('@'); const digits = contact.replace(/[^\d+]/g, '');
  const replyBody = `Hi ${(e.name || '').split(' ')[0]}, thank you for your message about the ${it.brand || ''} ${it.title || 'piece'}. `;
  const replyHref = isEmail ? `mailto:${contact}?subject=${encodeURIComponent('Alluring Things by Liz: ' + (it.brand || '') + ' ' + (it.title || ''))}&body=${encodeURIComponent(replyBody)}` : digits ? `sms:${digits}?&body=${encodeURIComponent(replyBody)}` : '';
  const st = { new: '<span class="pill st-reserved">New</span>', accepted: '<span class="pill st-listed">Reserved</span>', answered: '<span class="pill st-off">Answered</span>', declined: '<span class="pill st-off">Declined</span>' }[e.status] || '';
  return `<article class="card enq" data-enq="${e.id}">
    <div class="row between"><div class="mini">${img((it.photos || [])[0])}<div><b>${esc(e.name)}</b> <span class="small muted">${esc(contact)}</span><div class="small muted">${isRes ? '🔖 Reserve request' : '💬 Question'} · ${esc(it.sku || '')} ${esc(it.brand || '')} · ${timeAgo(e.created_at)}</div></div></div>${st}</div>
    <p class="msg">“${esc(e.message)}”</p>
    <div class="acts row wraprow" style="gap:6px">
      ${isRes && e.status === 'new' && it.status === 'listed' ? `<button class="btn sm dark" data-act="acceptres" data-id="${e.id}">Accept &amp; reserve</button><button class="btn sm ghost" data-act="enqstatus" data-s="declined" data-id="${e.id}">Decline</button>` : ''}
      ${isRes && e.status === 'new' && it.status && it.status !== 'listed' ? `<span class="small muted">Item is ${esc(it.status)}.</span><button class="btn sm ghost" data-act="enqstatus" data-s="declined" data-id="${e.id}">Decline</button>` : ''}
      ${replyHref ? `<a class="btn sm ghost" href="${esc(replyHref)}">Reply from my phone</a>` : ''}
      ${!isRes && e.status === 'new' ? `<button class="btn sm ghost" data-act="enqstatus" data-s="answered" data-id="${e.id}">Mark answered</button>` : ''}
    </div></article>`;
}
function orderCard(o) {
  const it = itemById(o.item_id) || {};
  const pill = { reserved: 'st-reserved', paid: 'st-listed', cancelled: 'st-off', refunded: 'st-off' }[o.status] || 'st-off';
  return `<article class="card order" data-order="${o.id}"><div class="mini">${img((it.photos || [])[0])}<div><b>${esc(o.order_number)}</b> · ${esc(o.customer_name || '-')}<div class="small muted">${esc(it.brand || '')} ${esc(it.title || '')} · ${esc(o.channel || '')} · ${timeAgo(o.created_at)}</div></div></div>
    <div style="text-align:right"><b class="serif" style="font-size:20px">${money(o.total)}</b><div><span class="pill ${pill}">${esc(o.status)}</span></div>
    ${o.status === 'reserved' && it.id ? `<div class="row" style="gap:6px;margin-top:6px;justify-content:flex-end"><button class="btn sm dark" data-act="sold" data-id="${it.id}">Paid</button><button class="btn sm ghost" data-act="release" data-id="${it.id}">Cancel</button></div>` : ''}</div></article>`;
}

// ---------------- INSIGHTS ----------------
function renderInsights() {
  const from = S.period === 'all' ? 0 : Date.now() - Number(S.period) * 864e5;
  const sold = S.items.filter(i => i.status === 'sold' && new Date(i.sold_at).getTime() >= from);
  const stock = S.items.filter(i => i.status === 'listed' || i.status === 'reserved');
  const revenue = sold.reduce((s, i) => s + Number(i.sold_price || 0), 0);
  const profit = sold.reduce((s, i) => s + net(i.sold_price, i.cost_price, i.sold_channel), 0);
  const stockVal = stock.reduce((s, i) => s + Number(i.price || 0), 0), stockCost = stock.reduce((s, i) => s + Number(i.cost_price || 0), 0);
  const days = sold.map(i => (new Date(i.sold_at) - new Date(i.listed_at || i.created_at)) / 864e5).filter(d => d >= 0);
  const avgDays = days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : 0;
  // last 6 months
  const months = []; const d0 = new Date(); d0.setDate(1);
  for (let k = 5; k >= 0; k--) { const d = new Date(d0.getFullYear(), d0.getMonth() - k, 1); months.push({ key: d.getFullYear() + '-' + d.getMonth(), label: d.toLocaleDateString('en-AU', { month: 'short' }), rev: 0, prof: 0 }); }
  for (const i of S.items.filter(i => i.status === 'sold')) { const d = new Date(i.sold_at); const m = months.find(m => m.key === d.getFullYear() + '-' + d.getMonth()); if (m) { m.rev += Number(i.sold_price || 0); m.prof += net(i.sold_price, i.cost_price, i.sold_channel); } }
  const max = Math.max(1, ...months.map(m => m.rev));
  const Wd = 640, Hd = 220, bw = Wd / months.length;
  const bars = months.map((m, k) => { const x = k * bw + bw * 0.18, w = bw * 0.3, hr = m.rev / max * 170, hp = Math.max(0, m.prof) / max * 170;
    return `<rect x="${x}" y="${190 - hr}" width="${w}" height="${hr}" rx="5" fill="#1E1B18"/><rect x="${x + w + 4}" y="${190 - hp}" width="${w}" height="${hp}" rx="5" fill="#C5A059"/><text x="${k * bw + bw / 2}" y="210" text-anchor="middle" font-size="12" fill="#6E655F">${m.label}</text>${m.rev ? `<text x="${x + w}" y="${184 - hr}" text-anchor="middle" font-size="10.5" fill="#1E1B18">${m.rev >= 1000 ? '$' + (m.rev / 1000).toFixed(1) + 'k' : '$' + Math.round(m.rev)}</text>` : ''}`; }).join('');
  const byBrand = {}; for (const i of sold) { const b = i.brand || 'Other'; byBrand[b] = byBrand[b] || { n: 0, rev: 0, prof: 0 }; byBrand[b].n++; byBrand[b].rev += Number(i.sold_price); byBrand[b].prof += net(i.sold_price, i.cost_price, i.sold_channel); }
  const byCh = {}; for (const i of sold) { const c = i.sold_channel || 'Other'; byCh[c] = (byCh[c] || 0) + Number(i.sold_price); }
  main().innerHTML = `
  <div class="row between wraprow"><div><div class="kicker">Sales &amp; profit</div><h2 class="h2">Profit insights</h2></div>
  <div class="chips">${[['all', 'All time'], ['90', '90 days'], ['30', '30 days']].map(([k, l]) => `<button class="chip ${S.period === k ? 'on' : ''}" data-act="period" data-k="${k}">${l}</button>`).join('')}</div></div>
  <div class="kpis">
    <div class="card kpi dark"><span class="small muted">Revenue</span><div class="v" id="kRevenue">${money(revenue)}</div><span class="small muted">${sold.length} sold</span></div>
    <div class="card kpi dark"><span class="small muted">Profit after fees</span><div class="v" id="kProfit">${money(profit)}</div><span class="small muted">${revenue ? Math.round(profit / revenue * 100) : 0}% margin</span></div>
    <div class="card kpi"><span class="small muted">Pieces sold</span><div class="v" id="kSold">${sold.length}</div><span class="small muted">avg ${avgDays} days to sell</span></div>
    <div class="card kpi"><span class="small muted">Stock value</span><div class="v" id="kStock">${money(stockVal)}</div><span class="small muted">${stock.length} pieces · cost ${money(stockCost)}</span></div>
  </div>
  <div class="card chartcard" id="simCard"><b class="serif" style="font-size:20px">Margin simulator</b><p class="small muted" style="margin:2px 0 10px">What should I charge? Enter what a piece cost and the margin you want after fees.</p>
    <div class="grid2"><div><label class="f" for="simCost">Item cost ($)</label><input class="in" id="simCost" type="number" value="${S.simCost}"></div><div><label class="f" for="simMargin">Target margin: <b id="simMv">${S.simMargin}%</b></label><input id="simMargin" type="range" min="10" max="80" value="${S.simMargin}" style="width:100%;accent-color:#C5A059;min-height:44px"></div></div>
    <div id="simOut" class="grid3" style="margin-top:10px"></div></div>
  <div class="card chartcard"><div class="row between wraprow"><b class="serif" style="font-size:20px">Last 6 months</b><div class="legend"><span><i style="background:#1E1B18"></i>Revenue</span><span><i style="background:#C5A059"></i>Profit</span></div></div>
    <svg class="bars" viewBox="0 0 ${Wd} ${Hd}" role="img" aria-label="Revenue and profit by month"><line x1="0" y1="190" x2="${Wd}" y2="190" stroke="#E6DFD5"/>${bars}</svg></div>
  <div class="cols">
    <div class="card" style="padding:14px"><b class="serif" style="font-size:20px">Best brands</b><table class="tbl"><tr><th>Brand</th><th class="r">Sold</th><th class="r">Revenue</th><th class="r">Profit</th></tr>
      ${Object.entries(byBrand).sort((a, b) => b[1].prof - a[1].prof).map(([b, v]) => `<tr><td>${esc(b)}</td><td class="r">${v.n}</td><td class="r">${money(v.rev)}</td><td class="r">${money(v.prof)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No sales in this period.</td></tr>'}</table></div>
    <div class="card" style="padding:14px"><b class="serif" style="font-size:20px">Where it sells</b><table class="tbl"><tr><th>Channel</th><th class="r">Revenue</th><th class="r">Share</th></tr>
      ${Object.entries(byCh).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<tr><td>${esc(c)}</td><td class="r">${money(v)}</td><td class="r">${Math.round(v / revenue * 100)}%</td></tr>`).join('') || '<tr><td colspan="3" class="muted">No sales in this period.</td></tr>'}
      <tr><td class="muted">Projected profit on current stock</td><td class="r" colspan="2"><b>${money(stock.reduce((s, i) => s + net(i.price, i.cost_price), 0))}</b></td></tr></table></div>
  </div>`;
  const sim = () => { S.simCost = Number($('#simCost').value) || 0; S.simMargin = Number($('#simMargin').value); $('#simMv').textContent = S.simMargin + '%';
    const m = S.simMargin / 100; const price = (ch) => { const f = { Website: [0.0175, 0.3], eBay: [0.132, 0], 'In person': [0, 0] }[ch]; return Math.ceil(((S.simCost + f[1]) / (1 - m - f[0])) / 5) * 5; };
    $('#simOut').innerHTML = ['Website', 'eBay', 'In person'].map(ch => { const p = price(ch); return `<div class="card kpi"><span class="small muted">${ch}</span><div class="v" style="font-size:24px">${money(p)}</div><span class="small muted">profit ${money(net(p, S.simCost, ch))}</span></div>`; }).join(''); };
  $('#simCost').addEventListener('input', sim); $('#simMargin').addEventListener('input', sim); sim();
}

// ---------------- sheets ----------------
function sheet(html, onMount) {
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-close]')) bg.remove(); });
  document.body.appendChild(bg); onMount && onMount(bg.firstElementChild, () => bg.remove()); return bg;
}
function soldSheet(it) {
  sheet(`<h3>Mark sold</h3><p class="muted small">${esc(it.sku)} · ${esc(it.brand)} ${esc(it.title)}</p>
    <div class="stack" style="margin-top:12px"><div class="grid2"><div><label class="f">Sold for ($)</label><input class="in" id="sp" type="number" inputmode="decimal" value="${it.price}"></div>
    <div><label class="f">Where</label><select class="in" id="sc">${SALE_CHANNELS.map(c => `<option>${c}</option>`).join('')}</select></div></div>
    <div><label class="f">Buyer (optional)</label><input class="in" id="sn" placeholder="Name"></div>
    <p class="small muted" id="sprof"></p>
    <button class="btn dark block" id="sok">Confirm sale</button><button class="btn ghost block" data-close>Cancel</button></div>`, (el, close) => {
    const upd = () => { $('#sprof', el).textContent = 'Profit after fees: ' + money(net(Number($('#sp', el).value), it.cost_price, $('#sc', el).value), 2); };
    $('#sp', el).addEventListener('input', upd); $('#sc', el).addEventListener('change', upd); upd();
    $('#sok', el).addEventListener('click', async () => { const delist = await ops.markSold(it, { price: Number($('#sp', el).value), channel: $('#sc', el).value, name: $('#sn', el).value }); close(); await refresh(); renderTab(); confetti(); toast(delist.length ? `Sold! Remember to remove it from ${delist.join(', ')}` : 'Sold! The shop now shows it as sold.'); });
  });
}
function reserveSheet(it) {
  sheet(`<h3>Reserve</h3><p class="muted small">${esc(it.sku)} · ${esc(it.brand)} ${esc(it.title)}</p>
    <div class="stack" style="margin-top:12px"><div class="grid2"><div><label class="f">Customer</label><input class="in" id="rn"></div><div><label class="f">Phone or email</label><input class="in" id="rc"></div></div>
    <div><label class="f">Agreed price ($)</label><input class="in" id="rp" type="number" value="${it.price}"></div>
    <button class="btn dark block" id="rok">Reserve it</button><button class="btn ghost block" data-close>Cancel</button></div>`, (el, close) => {
    $('#rok', el).addEventListener('click', async () => { await ops.reserve(it, { name: $('#rn', el).value, contact: $('#rc', el).value, total: Number($('#rp', el).value) }); close(); await refresh(); renderTab(); toast('Reserved. The shop shows it as reserved.'); });
  });
}
function editSheet(it) {
  const fld = (k, l, t = 'text') => `<div><label class="f">${l}</label><input class="in" data-e="${k}" type="${t}" value="${esc(it[k] ?? '')}"></div>`;
  sheet(`<h3>Edit ${esc(it.sku)}</h3><div class="stack" style="margin-top:12px">
    <div class="grid2">${fld('brand', 'Brand')}<div><label class="f">Category</label><select class="in" data-e="category">${CATEGORIES.map(c => `<option ${it.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div></div>
    ${fld('title', 'Title')}
    <div class="grid3"><div><label class="f">Condition</label><select class="in" data-e="condition">${CONDITIONS.map(c => `<option ${it.condition === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>${fld('size', 'Size')}${fld('colour', 'Colour')}</div>
    <div class="grid3">${fld('cost_price', 'Cost $', 'number')}${fld('retail_price', 'RRP $', 'number')}${fld('price', 'Price $', 'number')}</div>
    ${fld('auth_notes', 'Authentication & inclusions')}
    <div class="grid2">${fld('serial_code', 'Serial / date code')}${fld('storage_bin', 'Storage bin')}</div>
    <div><label class="f">Description</label><textarea class="in" data-e="description">${esc(it.description || '')}</textarea></div>
    <button class="btn dark block" id="eok">Save changes</button>
    <div class="grid2"><button class="btn ghost" data-close>Cancel</button><button class="btn ghost" id="edel" style="color:var(--bad);border-color:#E9C9C5">Delete</button></div></div>`, (el, close) => {
    $('#eok', el).addEventListener('click', async () => { const p = {}; $$('[data-e]', el).forEach(i => { p[i.dataset.e] = ['cost_price', 'retail_price', 'price'].includes(i.dataset.e) ? Number(i.value) || 0 : i.value; }); p.draft_confidence = null; await db.updateItem(it.id, p); close(); await refresh(); renderTab(); toast('Saved'); });
    $('#edel', el).addEventListener('click', async () => { if (!confirm('Delete ' + it.sku + ' for good?')) return; await db.deleteItem(it.id); close(); await refresh(); renderTab(); toast('Deleted'); });
  });
}
function copySheet(it) {
  const plats = [['depop', 'Depop'], ['vinted', 'Vinted'], ['ebay', 'eBay'], ['facebook', 'Facebook Marketplace']];
  const chName = (k) => plats.find(p => p[0] === k)[1];
  let cur = 'depop';
  const photos = (it.photos || []).filter(Boolean);
  sheet(`<h3>Post to another app</h3><p class="muted small">Depop and Vinted don’t let apps post for you yet, so this gets it to one tap: share the photos + text straight into the app, or copy and download.</p>
    <div class="chips" style="margin:10px 0">${plats.map(([k, l], n) => `<button class="chip ${n ? '' : 'on'}" data-p="${k}">${l === 'Facebook Marketplace' ? 'Facebook' : l}</button>`).join('')}</div>
    <textarea class="in" id="ctext" rows="9" style="font-size:13px">${esc(listingText(it, 'depop'))}</textarea>
    <div class="grid2" style="margin-top:10px"><button class="btn dark" id="cshare">📲 Share photos + text</button><button class="btn ghost" id="cok">📋 Copy text</button></div>
    <div class="grid2" style="margin-top:8px"><button class="btn ghost" id="cdl">⬇︎ Download ${photos.length} photo${photos.length === 1 ? '' : 's'}</button><a class="btn ghost" id="copen" href="${DEEP_LINKS.Depop.create}" target="_blank" rel="noopener">Open Depop ↗</a></div>
    ${it.id ? '<button class="btn gold block" id="cmark" style="margin-top:8px">✓ I’ve posted it on Depop</button>' : ''}
    <button class="btn ghost block" style="margin-top:8px" data-close>Done</button>`, (el, close) => {
    const setP = (k) => { cur = k; $('#ctext', el).value = listingText(it, k); const n = chName(k); $('#copen', el).href = (DEEP_LINKS[n] || {}).create || '#'; $('#copen', el).textContent = 'Open ' + (n === 'Facebook Marketplace' ? 'Facebook' : n) + ' ↗'; const m = $('#cmark', el); if (m) m.textContent = '✓ I’ve posted it on ' + (n === 'Facebook Marketplace' ? 'Facebook' : n); };
    $$('[data-p]', el).forEach(b => b.addEventListener('click', () => { $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); setP(b.dataset.p); }));
    $('#cok', el).addEventListener('click', async () => { const ok = await copyText($('#ctext', el).value); toast(ok ? 'Copied. Paste it into the app.' : 'Select the text and copy it'); });
    const files = async () => Promise.all(photos.map(async (p, k) => { const bl = await (await fetch(p)).blob(); return new File([bl], (it.sku || 'item') + '-' + (k + 1) + '.jpg', { type: bl.type || 'image/jpeg' }); }));
    $('#cshare', el).addEventListener('click', async () => {
      const text = $('#ctext', el).value; await copyText(text);
      try { const fs = await files(); if (navigator.canShare && navigator.canShare({ files: fs })) { await navigator.share({ files: fs, text }); return; } } catch (err) { if (err && err.name === 'AbortError') return; }
      toast('Text copied. Sharing photos works on phones; downloading instead.'); $('#cdl', el).click();
    });
    $('#cdl', el).addEventListener('click', async () => { try { for (const f of await files()) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); await new Promise(r => setTimeout(r, 250)); } } catch { toast('Couldn’t download photos'); } });
    $('#cmark', el)?.addEventListener('click', async () => { const n = chName(cur); const chs = [...new Set([...(it.channels || ['Website']), n])]; await db.updateItem(it.id, { channels: chs }); close(); await refresh(); renderTab(); toast('Marked as listed on ' + n + '. You’ll get a delist alert if it sells elsewhere.'); });
  });
}
function openIntegrations() {
  const live = store.backend.kind === 'live';
  sheet(`<h3>Integrations &amp; 3-way sync</h3>
    <p class="muted small">One inventory feeds everything. Marketplaces stay switched off until Liz has the accounts; nothing is ever posted without her.</p>
    <div class="stack" style="margin-top:12px">
      <div class="card adp"><div><b>Cloud database &amp; photo storage</b><div class="small muted">${live ? 'Connected. Admin and shop share live data.' : esc(store.reason) + '. Everything works on this device with sample data; the database setup is ready in the repo.'}</div></div><span class="pill ${live ? 'st-on' : 'st-reserved'}">${live ? 'Live' : 'Demo'}</span></div>
      <div class="card adp"><div><b>AI photo drafting</b><div class="small muted">${aiAvailable() ? 'Photos are read by a vision model through a private server function.' : 'Using on-device smart drafting. AI vision switches on with the cloud project (server key already available).'}</div></div><span class="pill ${aiAvailable() ? 'st-on' : 'st-off'}">${aiAvailable() ? 'On' : 'Off'}</span></div>
      ${ADAPTERS.map(a => `<div class="card adp" data-adapter="${a.id}"><div><b>${esc(a.name)}</b> <span class="small muted">· ${a.kind === 'api' ? 'API' : a.kind === 'feed' ? 'Product feed' : a.kind === 'native' ? 'Built in' : 'Copy & paste'}</span><div class="small muted">${esc(a.blurb)}</div>${a.needs ? `<div class="small" style="margin-top:3px"><b>To switch on:</b> ${esc(a.needs)}</div>` : ''}</div><span class="pill ${a.kind === 'native' ? 'st-on' : a.kind === 'assisted' ? 'st-info' : 'st-off'}">${esc(a.status)}</span></div>`).join('')}
      <button class="btn ghost block" id="feed">⬇︎ Download product feed (CSV)</button>
      ${!live ? '<div class="grid2"><button class="btn ghost" id="reset">Reset sample data</button><button class="btn ghost" id="fresh">Clear samples (start fresh)</button></div>' : '<button class="btn ghost block" id="out">Sign out</button>'}
      <button class="btn dark block" data-close>Close</button>
    </div>`, (el, close) => {
    $('#feed', el).addEventListener('click', () => { const csv = productFeedCsv(S.items, new URL('shop.html', location.href).href); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'alluring-things-feed.csv'; a.click(); toast('Feed downloaded'); });
    $('#reset', el)?.addEventListener('click', async () => { if (!confirm('Reset all demo data on this device?')) return; store.backend.reset(); close(); ST = blankStudio(); await refresh(); renderTab(); toast('Demo data reset'); });
    $('#fresh', el)?.addEventListener('click', async () => { if (!confirm('Remove all sample pieces, orders and enquiries on this device?')) return; store.backend.clear(); close(); ST = blankStudio(); await refresh(); renderTab(); toast('Clean slate. Snap your first piece!'); });
    $('#out', el)?.addEventListener('click', async () => { await db.signOut(); location.reload(); });
  });
}

// ---------------- actions ----------------
document.addEventListener('click', (e) => { const tl = e.target.closest('.tile'); if (tl && S.editTiles && !e.target.closest('[data-act]')) { e.preventDefault(); tileSheet(S.tiles.find(t => t.id === tl.dataset.tile)); } }, true);
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b || !main().contains(b) && !b.closest('.sheet')) return;
  const it = b.dataset.id ? itemById(b.dataset.id) : null; const act = b.dataset.act;
  try {
    if (act === 'sample') { b.disabled = true; const r = await fetch('https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80').then(r => r.blob()).catch(() => null); if (!r) return toast('Sample photo needs internet'); ST.hint = ST.hint || 'Gucci GG Marmont shoulder bag'; await addPhotos([new File([r], 'gucci-marmont-shoulder-bag.jpg', { type: r.type })]); }
    else if (act === 'draft') runDraft();
    else if (act === 'preset') { ST.preset = b.dataset.k; ST.cover = 'staged'; await restage(); renderStudio(); }
    else if (act === 'cover') { if (e.target.closest('[data-act="rmphoto"]')) return; ST.cover = b.dataset.i === 'staged' ? 'staged' : Number(b.dataset.i); renderStudio(); }
    else if (act === 'rmphoto') { ST.photos.splice(Number(b.dataset.i), 1); ST.cover = 'staged'; await restage(); renderStudio(); }
    else if (act === 'applyband') { ST.f.price = ST.band.mid; renderStudio(); }
    else if (act === 'copytext') copySheet({ sku: 'NEW', ...studioItem('draft') });
    else if (act === 'savedraft') saveStudio('draft');
    else if (act === 'publish') saveStudio('listed');
    else if (act === 'next') { ST = blankStudio(); renderStudio(); }
    else if (act === 'tab') go(b.dataset.tab2);
    else if (act === 'hash') { const h = b.dataset.h; if (h === '#apps') { S.editTiles = true; renderHome(); $('#apps').scrollIntoView({ behavior: 'smooth' }); } else if (h === '#admins') adminsSheet(); else if (h === '#a2hs') a2hsSheet(); else if (h === '#delivery') deliverySheet(); else if (h === '#cleardemo') clearDemoFlow(); else if (h === '#snap') go('studio'); else $(h)?.scrollIntoView({ behavior: 'smooth' }); }
    else if (act === 'delivery') deliverySheet();
    else if (act === 'a2hs') a2hsSheet();
    else if (act === 'gofilter') { S.filter = b.dataset.k; go('inventory'); }
    else if (act === 'integrations') openIntegrations();
    else if (act === 'payments') paymentsSheet();
    else if (act === 'admins') adminsSheet();
    else if (act === 'feed') { const csv = productFeedCsv(S.items, new URL('shop.html', location.href).href); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'alluring-things-feed.csv'; a.click(); toast('Feed downloaded'); }
    else if (act === 'resetdemo') { if (!confirm('Reset all sample data on this device?')) return; store.backend.reset(); ST = blankStudio(); await refresh(); renderTab(); toast('Sample data reset'); }
    else if (act === 'cleardemo') clearDemoFlow();
    else if (act === 'signout') { await db.signOut(); location.reload(); }
    else if (act === 'taskdone') { await db.saveTask({ id: b.dataset.id, done: true }); await refresh(); renderHome(); toast('Ticked off'); }
    else if (act === 'addtask') taskSheet();
    else if (act === 'alltodos') { S.allTodos = !S.allTodos; renderHome(); }
    else if (act === 'edittiles') { e.preventDefault(); S.editTiles = !S.editTiles; renderHome(); }
    else if (act === 'addtile') tileSheet(null);
    else if (act === 'tileedit') { e.preventDefault(); tileSheet(S.tiles.find(t => t.id === b.dataset.id)); }
    else if (act === 'tilehide') { e.preventDefault(); const t = S.tiles.find(t => t.id === b.dataset.id); await db.saveTile({ id: t.id, hidden: !t.hidden }); await refresh(); renderHome(); }
    else if (act === 'tileup') { e.preventDefault(); const k = S.tiles.findIndex(t => t.id === b.dataset.id); if (k > 0) { const a = S.tiles[k - 1], c = S.tiles[k]; await db.saveTile({ id: c.id, sort: a.sort - 1 }); const re = [...S.tiles]; re.splice(k, 1); re.splice(k - 1, 0, c); await Promise.all(re.map((t, n) => db.saveTile({ id: t.id, sort: n * 10 }))); await refresh(); renderHome(); } }
    else if (act === 'view') { S.view = S.view === 'table' ? 'cards' : 'table'; localStorage.setItem('at_v1_view', S.view); renderInventory(); }
    else if (act === 'lookbook') lookbook();
    else if (act === 'csvout') exportCsv();
    else if (act === 'filter') { S.filter = b.dataset.k; renderInventory(); }
    else if (act === 'period') { S.period = b.dataset.k; renderInsights(); }
    else if (act === 'publishItem') { await ops.publish(it.id); await refresh(); renderTab(); toast(it.sku + ' is live in the shop'); }
    else if (act === 'sold') soldSheet(it);
    else if (act === 'reserve') reserveSheet(it);
    else if (act === 'release') { await ops.release(it); await refresh(); renderTab(); toast('Released back to the shop'); }
    else if (act === 'relist') { await ops.relist(it); await refresh(); renderTab(); toast('Relisted'); }
    else if (act === 'delisted') { await ops.delistDone(it, b.dataset.c); await refresh(); renderTab(); toast('Ticked off'); }
    else if (act === 'edit') editSheet(it);
    else if (act === 'copyfor') copySheet(it || S.items.find(i => i.id === b.dataset.id));
    else if (act === 'acceptres') { const en = S.enquiries.find(x => x.id === b.dataset.id); const item = itemById(en.item_id); await ops.reserve(item, { name: en.name, contact: en.contact, enquiryId: en.id }); await refresh(); renderTab(); toast(item.sku + ' reserved for ' + en.name); }
    else if (act === 'enqstatus') { await db.updateEnquiry(b.dataset.id, { status: b.dataset.s }); await refresh(); renderTab(); }
  } catch (err) { console.error(err); toast('Something went wrong: ' + (err.message || err)); }
});
