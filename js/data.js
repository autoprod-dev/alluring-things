// Data layer: ONE inventory as the single source of truth.
// Two interchangeable backends with the same API:
//   live  -> Supabase (auth, Postgres + RLS, Storage, Realtime)
//   demo  -> Local Demo Mode (sample data in this browser's localStorage, shared between admin + storefront tabs)
import { CONFIG } from './config.js';
import { uid, nowIso, daysAgo } from './util.js';

const PUBLIC_COLS = 'id,is_demo,sku,brand,title,category,size,condition,colour,description,auth_notes,retail_price,price,status,photos,display_preset,listed_at,sold_at,created_at';
const LS = { tickets: 'at_v1_tickets', items: 'at_v1_items', enq: 'at_v1_enquiries', orders: 'at_v1_orders', tiles: 'at_v1_tiles', tasks: 'at_v1_tasks', ping: 'at_v1_ping' };
const U = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=80`;

export function seed() {
  const it = (o) => ({ id: uid(), is_demo: true, channels: ['Website'], delist_needed: [], display_preset: 'plinth', colour: '', retail_price: 0, sold_price: null, sold_channel: null, sold_at: null, reserved_at: null, created_at: daysAgo(o.age || 30), updated_at: daysAgo(1), listed_at: o.status === 'draft' ? null : daysAgo((o.age || 30) - 1), ...o });
  const items = [
    it({ sku: 'ALL-001', brand: 'Chanel', title: 'Classic Double Flap Medium, Lambskin', category: 'Handbags', size: '25.5 × 15.5 × 6.5 cm', condition: 'Excellent', colour: 'Black', cost_price: 6800, retail_price: 15800, price: 9450, status: 'listed', channels: ['Website', 'eBay'], auth_notes: 'Series 24 • Entrupy certified • Box and dust bag', description: 'The forever bag. Quilted lambskin with gold-tone CC turn-lock and the signature interwoven chain. Corners clean, structure holds beautifully.', photos: [U('1584917865442-de89df76afd3')], age: 40 }),
    it({ sku: 'ALL-002', brand: 'Cartier', title: 'Love Bracelet, 18k Yellow Gold (Size 17)', category: 'Jewellery & Watches', size: '17 cm', condition: 'Pristine', colour: 'Gold', cost_price: 6900, retail_price: 11200, price: 8650, status: 'listed', display_preset: 'velvet', auth_notes: 'Original screwdriver, certificate and red box', description: 'An icon of modern jewellery in warm 18k yellow gold, with original screwdriver and papers.', photos: [U('1611591437281-460bfbe1220a')], age: 33 }),
    it({ sku: 'ALL-003', brand: 'Zimmermann', title: 'Luminosity Silk Linen Midi Dress', category: 'Ready-to-Wear', size: 'AU 8 / Size 1', condition: 'Pristine', colour: 'Ivory', cost_price: 340, retail_price: 1150, price: 640, status: 'listed', display_preset: 'mannequin', channels: ['Website', 'Depop'], auth_notes: 'Original swing tags and belt included', description: 'Romantic silk-linen midi with Zimmermann’s signature volume. Never worn, tags attached.', photos: [U('1595777457583-95e059d581b8')], age: 21 }),
    it({ sku: 'ALL-004', brand: 'Louis Vuitton', title: 'Pochette Métis, Monogram Canvas', category: 'Handbags', size: '25 × 19 × 7 cm', condition: 'Excellent', colour: 'Brown', cost_price: 2100, retail_price: 4150, price: 2980, status: 'reserved', reserved_at: daysAgo(1), channels: ['Website', 'eBay'], auth_notes: 'Even vachetta patina • Entrupy verified', description: 'The most-wanted everyday LV. Clean canvas, even honey patina, crisp hardware.', photos: [U('1591561954557-26941169b49e')], age: 18 }),
    it({ sku: 'ALL-005', brand: 'Van Cleef & Arpels', title: 'Vintage Alhambra 5-Motif Onyx Bracelet', category: 'Jewellery & Watches', size: '19 cm', condition: 'Pristine', colour: 'Black', cost_price: 5100, retail_price: 7850, price: 6490, status: 'sold', sold_price: 6490, sold_channel: 'Website', sold_at: daysAgo(3), channels: ['Website', 'eBay'], delist_needed: ['eBay'], display_preset: 'velvet', auth_notes: 'Boutique receipt and box included', description: 'Onyx and yellow gold, the quiet signature of VCA.', photos: [U('1535632066927-ab7c9ab60908')], age: 50 }),
    it({ sku: 'ALL-006', brand: 'Max Mara', title: 'Manuela Belted Coat, Camel Hair', category: 'Ready-to-Wear', size: 'IT 38 / AU 8', condition: 'Excellent', colour: 'Camel', cost_price: 1450, retail_price: 4490, price: 2350, status: 'listed', display_preset: 'mannequin', auth_notes: '100% camel hair • Made in Italy', description: 'The Manuela: wrap, belt, walk out the door. Pure camel hair, beautifully kept.', photos: [U('1539533018447-63fcce2678e3')], age: 12 }),
    it({ sku: 'ALL-007', brand: 'Gucci', title: 'Horsebit 1955 Shoulder Bag', category: 'Handbags', size: '25 × 18 × 8 cm', condition: 'Very Good', colour: 'Beige', cost_price: 1250, retail_price: 4400, price: 2190, status: 'sold', sold_price: 2100, sold_channel: 'Instagram', sold_at: daysAgo(38), auth_notes: 'Serial tag present • Dust bag', description: '', photos: [U('1548036328-c9fa89d128fa')], age: 70 }),
    it({ sku: 'ALL-008', brand: 'Saint Laurent', title: 'Opyum Slingback Heels', category: 'Shoes', size: 'EU 38', condition: 'Excellent', colour: 'Black', cost_price: 380, retail_price: 1590, price: 760, status: 'sold', sold_price: 720, sold_channel: 'Depop', sold_at: daysAgo(66), auth_notes: 'Box included', description: '', photos: [U('1543163521-1bf539c55dd2')], age: 95 }),
    it({ sku: 'ALL-009', brand: 'Bottega Veneta', title: 'Mini Jodie, Intrecciato Leather', category: 'Handbags', size: '23 × 14 × 9 cm', condition: 'Pristine', colour: 'Green', cost_price: 1900, retail_price: 4500, price: 3150, status: 'sold', sold_price: 3150, sold_channel: 'Website', sold_at: daysAgo(97), auth_notes: 'Receipt included', description: '', photos: [U('1566150905458-1bf1fc113f0d')], age: 120 }),
    it({ sku: 'ALL-010', brand: 'Hermès', title: 'Clic H Bracelet, Rose Gold Plated', category: 'Jewellery & Watches', size: 'PM', condition: 'Excellent', colour: 'White', cost_price: 520, retail_price: 1150, price: 890, status: 'sold', sold_price: 860, sold_channel: 'In person', sold_at: daysAgo(130), display_preset: 'velvet', auth_notes: 'Box and pouch', description: '', photos: [U('1617038220319-276d3cfab638')], age: 150 }),
    it({ sku: 'ALL-011', brand: 'Prada', title: 'Re-Edition 2005 Re-Nylon', category: 'Handbags', size: '22 × 18 × 6.5 cm', condition: 'Excellent', colour: 'Black', cost_price: 950, retail_price: 2550, price: 1690, status: 'sold', sold_price: 1650, sold_channel: 'eBay', sold_at: daysAgo(152), auth_notes: 'Authenticity card', description: '', photos: [U('1594223274512-ad4803739b7c')], age: 170 }),
    it({ sku: 'ALL-012', brand: 'Celine', title: 'Triomphe Sunglasses', category: 'Accessories', size: 'One size', condition: 'Very Good', colour: 'Tortoiseshell', cost_price: 180, retail_price: 690, price: 390, status: 'draft', auth_notes: '', description: '', photos: [U('1511499767150-a48a237f0083')], age: 2 }),
  ];
  const byS = Object.fromEntries(items.map(i => [i.sku, i]));
  const enquiries = [
    { id: uid(), item_id: byS['ALL-001'].id, kind: 'question', name: 'Claire M.', contact: 'claire.m@example.com', message: 'Hi Liz! Does this come with the original Entrupy certificate and the Chanel box?', status: 'new', created_at: daysAgo(0.2) },
    { id: uid(), item_id: byS['ALL-003'].id, kind: 'question', name: 'Sophia R.', contact: '0412 555 890', message: 'Could you confirm the waist measurement flat-lay in cm?', status: 'new', created_at: daysAgo(0.9) },
    { id: uid(), item_id: byS['ALL-006'].id, kind: 'reserve', name: 'Mia T.', contact: 'mia.t@example.com', message: 'I’d love to reserve the Manuela. Can pick up in Parramatta this weekend.', status: 'new', created_at: daysAgo(0.05) },
    { id: uid(), item_id: byS['ALL-004'].id, kind: 'reserve', name: 'Jess K.', contact: '0433 222 019', message: 'Please hold for me, paying Friday.', status: 'accepted', created_at: daysAgo(1.1) },
  ];
  const orders = [
    { id: uid(), order_number: 'AT-1001', item_id: byS['ALL-004'].id, customer_name: 'Jess K.', contact: '0433 222 019', total: 2980, channel: 'Website', status: 'reserved', created_at: daysAgo(1), paid_at: null },
    ...items.filter(i => i.status === 'sold').map((i, n) => ({ id: uid(), order_number: 'AT-' + (900 + n), item_id: i.id, customer_name: ['Elena V.', 'Ava L.', 'Grace P.', 'Chloe W.', 'Isla B.', 'Ruby S.'][n % 6], contact: '', total: i.sold_price, channel: i.sold_channel, status: 'paid', created_at: i.sold_at, paid_at: i.sold_at })),
  ];
  return { items, enquiries, orders };
}

// ---------- Demo backend ----------
const demo = {
  kind: 'demo',
  _get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  _set(k, v) { localStorage.setItem(k, JSON.stringify(v)); localStorage.setItem(LS.ping, String(Date.now())); emit(); },
  init() { if (!this._get(LS.items)) { const s = seed(); localStorage.setItem(LS.items, JSON.stringify(s.items)); localStorage.setItem(LS.enq, JSON.stringify(s.enquiries)); localStorage.setItem(LS.orders, JSON.stringify(s.orders)); } },
  reset() { [LS.items, LS.enq, LS.orders].forEach(k => localStorage.removeItem(k)); this.init(); this._set(LS.ping, Date.now()); },
  clear() { localStorage.setItem(LS.items, '[]'); localStorage.setItem(LS.enq, '[]'); localStorage.setItem(LS.orders, '[]'); this._set(LS.ping, Date.now()); },
  async session() { return { user: { email: 'demo@alluring.local' }, admin: true }; },
  async signIn() { return { ok: true }; }, async magicLink() { return { ok: true }; }, async signOut() {},
  async items() { return this._get(LS.items) || []; },
  async publicItems() { const cutoff = Date.now() - CONFIG.SOLD_VISIBLE_DAYS * 864e5; return (await this.items()).filter(i => i.status === 'listed' || i.status === 'reserved' || (i.status === 'sold' && new Date(i.sold_at).getTime() > cutoff)).map(({ cost_price, sold_price, sold_channel, channels, delist_needed, ...pub }) => pub); },
  async nextSku() { const n = (await this.items()).map(i => parseInt(String(i.sku).replace(/\D/g, ''), 10) || 0); return 'ALL-' + String(Math.max(0, ...n) + 1).padStart(3, '0'); },
  async insertItem(item) { const all = await this.items(); const row = { id: uid(), sku: await this.nextSku(), created_at: nowIso(), updated_at: nowIso(), channels: ['Website'], delist_needed: [], photos: [], ...item }; all.unshift(row); this._set(LS.items, all); return row; },
  async updateItem(id, patch) { const all = await this.items(); const i = all.findIndex(x => x.id === id); if (i < 0) throw new Error('Item not found'); all[i] = { ...all[i], ...patch, updated_at: nowIso() }; this._set(LS.items, all); return all[i]; },
  async deleteItem(id) { this._set(LS.items, (await this.items()).filter(x => x.id !== id)); },
  async uploadPhoto(dataUrl) { return dataUrl; }, // demo keeps the (downsized) image inline
  async enquiries() { return (this._get(LS.enq) || []).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
  async tickets() { return (this._get(LS.tickets) || []).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
  async saveTicket(id, patch) { const all = this._get(LS.tickets) || []; const i = all.findIndex(x => x.id === id); if (i >= 0) { all[i] = { ...all[i], ...patch, updated_at: nowIso() }; this._set(LS.tickets, all); } return all[i]; },
  async addEnquiry(e) { const all = this._get(LS.enq) || []; const row = { id: uid(), status: 'new', created_at: nowIso(), ...e }; all.unshift(row); this._set(LS.enq, all); return { ok: true }; },
  async updateEnquiry(id, patch) { const all = this._get(LS.enq) || []; const i = all.findIndex(x => x.id === id); all[i] = { ...all[i], ...patch }; this._set(LS.enq, all); return all[i]; },
  async orders() { return (this._get(LS.orders) || []).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
  async addOrder(o) { const all = this._get(LS.orders) || []; const nums = all.map(x => parseInt(String(x.order_number).replace(/\D/g, ''), 10) || 0); const row = { id: uid(), order_number: 'AT-' + (Math.max(1000, ...nums) + 1), created_at: nowIso(), ...o }; all.unshift(row); this._set(LS.orders, all); return row; },
  async updateOrder(id, patch) { const all = this._get(LS.orders) || []; const i = all.findIndex(x => x.id === id); all[i] = { ...all[i], ...patch }; this._set(LS.orders, all); return all[i]; },
  async getSetting(k) { return (this._get('at_v1_settings') || {})[k] ?? null; },
  async saveSetting(k, v) { const s = this._get('at_v1_settings') || {}; s[k] = v; this._set('at_v1_settings', s); },
  async seedDemo() {},
  async publicSetting(k) { return this.getSetting(k); },
  async clearDemo() { this._set(LS.items, (await this.items()).filter(i => !i.is_demo)); },
  async addAdmin() { return { ok: false, error: 'Admin logins are created once the cloud database is connected.' }; },
  async tiles() { return (this._get(LS.tiles) || []).sort((a, b) => a.sort - b.sort); },
  async saveTile(t) { const all = this._get(LS.tiles) || []; const i = all.findIndex(x => x.id === t.id); if (i >= 0) all[i] = { ...all[i], ...t }; else all.push({ id: uid(), sort: 100, hidden: false, ...t }); this._set(LS.tiles, all); },
  async deleteTile(id) { this._set(LS.tiles, (this._get(LS.tiles) || []).filter(x => x.id !== id)); },
  async tasks() { return this._get(LS.tasks) || []; },
  async saveTask(t) { const all = this._get(LS.tasks) || []; const i = all.findIndex(x => x.id === t.id); if (i >= 0) all[i] = { ...all[i], ...t }; else all.push({ id: uid(), done: false, created_at: nowIso(), ...t }); this._set(LS.tasks, all); },
  async seedTasks(defs) { if (!this._get(LS.tasks)) this._set(LS.tasks, defs.map(t => ({ id: uid(), done: false, created_at: nowIso(), ...t }))); },
  async seedTiles(defs) { if (!this._get(LS.tiles)) this._set(LS.tiles, defs.map((t, k) => ({ id: uid(), sort: k * 10, hidden: false, ...t }))); },
  async checkout(ids, name, contact, delivery) {
    const all = await this.items(); const its = ids.map(id => all.find(i => i.id === id));
    const bad = its.find(i => !i || i.status !== 'listed'); if (bad) return { ok: false, error: 'Sorry, ' + (bad ? bad.title : 'an item') + ' has just been reserved or sold.' };
    const orders = [];
    for (const it of its) { await ops.reserve(it, { name, contact: contact + (delivery === 'ship' ? ' (ship)' : ' (pickup)') }); await ops.markSold({ ...it, status: 'reserved' }, { channel: 'Website', name, contact }); const o = (await this.orders()).find(o => o.item_id === it.id && o.status === 'paid'); orders.push(o.order_number); }
    return { ok: true, orders, total: its.reduce((s, i) => s + Number(i.price), 0), test: true };
  },
  subscribe() { window.addEventListener('storage', (e) => { if (e.key === LS.ping || e.key === LS.items || e.key === LS.enq || e.key === LS.tiles || e.key === LS.tasks) emit(); }); },
};

// ---------- Supabase backend ----------
const live = {
  kind: 'live', sb: null,
  async init() {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    this.sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });
    const { error } = await this.sb.from('items').select('id', { head: true, count: 'exact' }).limit(1);
    if (error && /fetch|network/i.test(error.message)) throw error;
  },
  _chk({ data, error }) { if (error) throw error; return data; },
  async session() { const { data } = await this.sb.auth.getSession(); const user = data.session?.user || null; if (!user) return { user: null, admin: false }; const { data: a } = await this.sb.rpc('is_admin'); return { user, admin: !!a }; },
  async signIn(email, password) { const { error } = await this.sb.auth.signInWithPassword({ email, password }); return error ? { ok: false, error: error.message } : { ok: true }; },
  async magicLink(email) { const { error } = await this.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0], shouldCreateUser: false } }); return error ? { ok: false, error: error.message } : { ok: true }; },
  async signOut() { await this.sb.auth.signOut(); },
  async items() { return this._chk(await this.sb.from('items').select('*').order('created_at', { ascending: false })); },
  async publicSetting(k) { try { return await this.getSetting(k); } catch { return null; } },
  async publicItems() { const cutoff = Date.now() - CONFIG.SOLD_VISIBLE_DAYS * 864e5; const rows = this._chk(await this.sb.from('items').select(PUBLIC_COLS).in('status', ['listed', 'reserved', 'sold']).order('listed_at', { ascending: false })); return rows.filter(i => i.status !== 'sold' || new Date(i.sold_at).getTime() > cutoff); },
  async insertItem(item) { return this._chk(await this.sb.from('items').insert(item).select().single()); },
  async updateItem(id, patch) { return this._chk(await this.sb.from('items').update(patch).eq('id', id).select().single()); },
  async deleteItem(id) { this._chk(await this.sb.from('items').delete().eq('id', id)); },
  async uploadPhoto(dataUrl) {
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${new Date().toISOString().slice(0, 7)}/${uid()}.jpg`;
    this._chk(await this.sb.storage.from(CONFIG.PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
    return this.sb.storage.from(CONFIG.PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  },
  async tickets() { try { return this._chk(await this.sb.from('support_tickets').select('*').order('created_at', { ascending: false }).limit(100)); } catch (e) { console.warn('tickets', e); return []; } },
  async saveTicket(id, patch) { return this._chk(await this.sb.from('support_tickets').update(patch).eq('id', id).select().single()); },
  async enquiries() { return this._chk(await this.sb.from('enquiries').select('*').order('created_at', { ascending: false })); },
  async addEnquiry(e) { const { error } = await this.sb.from('enquiries').insert(e); return error ? { ok: false, error: error.message } : { ok: true }; },
  async updateEnquiry(id, patch) { return this._chk(await this.sb.from('enquiries').update(patch).eq('id', id).select().single()); },
  async orders() { return this._chk(await this.sb.from('orders').select('*').order('created_at', { ascending: false })); },
  async addOrder(o) { return this._chk(await this.sb.from('orders').insert(o).select().single()); },
  async updateOrder(id, patch) { return this._chk(await this.sb.from('orders').update(patch).eq('id', id).select().single()); },
  async getSetting(k) { const { data } = await this.sb.from('settings').select('value').eq('key', k).maybeSingle(); return data ? data.value : null; },
  async saveSetting(k, v) { this._chk(await this.sb.from('settings').upsert({ key: k, value: v, updated_at: new Date().toISOString() })); },
  async seedDemo() {
    if (await this.getSetting('demo_seeded')) return;
    const { count } = await this.sb.from('items').select('id', { count: 'exact', head: true });
    if (!count) {
      const rows = seed().items.map(({ id, sku, age, delist_needed, ...r }) => ({ ...r, delist_needed: [], status: r.status === 'draft' ? 'listed' : r.status }));
      this._chk(await this.sb.from('items').insert(rows));
    }
    await this.saveSetting('demo_seeded', true);
  },
  async clearDemo() { this._chk(await this.sb.from('items').delete().eq('is_demo', true)); },
  async addAdmin(email, password) { const { data, error } = await this.sb.functions.invoke('add-admin', { body: { email, password } }); if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch {} return { ok: false, error: m }; } return data && data.ok ? { ok: true } : { ok: false, error: (data && data.error) || 'Failed' }; },
  async tiles() { return this._chk(await this.sb.from('app_tiles').select('*').order('sort')); },
  async saveTile(t) { if (t.id) this._chk(await this.sb.from('app_tiles').update(t).eq('id', t.id)); else this._chk(await this.sb.from('app_tiles').insert(t)); },
  async deleteTile(id) { this._chk(await this.sb.from('app_tiles').delete().eq('id', id)); },
  async tasks() { return this._chk(await this.sb.from('tasks').select('*').order('created_at')); },
  async saveTask(t) { if (t.id) this._chk(await this.sb.from('tasks').update(t).eq('id', t.id)); else this._chk(await this.sb.from('tasks').insert(t)); },
  async seedTasks(defs) { const cur = await this.tasks(); if (!cur.length) this._chk(await this.sb.from('tasks').insert(defs)); },
  async seedTiles(defs) { const cur = await this.tiles(); if (!cur.length) this._chk(await this.sb.from('app_tiles').insert(defs.map((t, k) => ({ sort: k * 10, ...t })))); },
  async checkout(ids, name, contact, delivery) { const { data, error } = await this.sb.rpc('checkout_test', { p_item_ids: ids, p_name: name, p_contact: contact, p_delivery: delivery }); return error ? { ok: false, error: error.message } : { ok: true, ...data }; },
  async invokeDraft(payload) { const { data, error } = await this.sb.functions.invoke(CONFIG.DRAFT_FUNCTION, { body: payload }); if (error) throw error; return data; },
  subscribe() {
    this.sb.channel('at-live').on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, emit)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, emit)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, emit).on('postgres_changes', { event: '*', schema: 'public', table: 'app_tiles' }, emit).on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, emit).on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, emit).subscribe();
    setInterval(emit, 30000); // safety net if realtime drops
  },
};

// ---------- Public store ----------
const listeners = new Set();
let emitTimer;
function emit() { clearTimeout(emitTimer); emitTimer = setTimeout(() => listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }), 60); }
export const store = { backend: demo, reason: '' };
export const onChange = (f) => listeners.add(f);

export async function initStore() {
  const forceDemo = new URLSearchParams(location.search).has('demo');
  if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY && !forceDemo) {
    try { await live.init(); store.backend = live; live.subscribe(); return store; }
    catch (e) { console.warn('Supabase unreachable, using Local Demo Mode', e); store.reason = 'Cloud unreachable, showing this device’s demo data'; }
  } else store.reason = forceDemo ? 'Demo forced by ?demo' : 'No cloud project connected yet';
  demo.init(); demo.subscribe(); store.backend = demo; return store;
}
export const db = new Proxy({}, { get: (_, k) => { const b = store.backend; const v = b[k]; return typeof v === 'function' ? v.bind(b) : v; } });

// ---------- Workflow operations (status flows through everywhere automatically) ----------
const otherChannels = (item) => (item.channels || []).filter(c => c !== 'Website');
export const ops = {
  async publish(id) { return db.updateItem(id, { status: 'listed', listed_at: nowIso() }); },
  async reserve(item, { name = '', contact = '', total = null, channel = 'Website', enquiryId = null } = {}) {
    await db.updateItem(item.id, { status: 'reserved', reserved_at: nowIso() });
    const order = await db.addOrder({ item_id: item.id, customer_name: name || 'Walk-in', contact, total: total ?? item.price, channel, status: 'reserved' });
    if (enquiryId) await db.updateEnquiry(enquiryId, { status: 'accepted' });
    return order;
  },
  async markSold(item, { price = null, channel = 'Website', name = '', contact = '' } = {}) {
    const sold_price = Number(price ?? item.price) || 0;
    const delist = otherChannels(item).filter(c => c !== channel);
    await db.updateItem(item.id, { status: 'sold', sold_price, sold_channel: channel, sold_at: nowIso(), delist_needed: delist });
    const open = (await db.orders()).find(o => o.item_id === item.id && o.status === 'reserved');
    if (open) await db.updateOrder(open.id, { status: 'paid', paid_at: nowIso(), total: sold_price, channel });
    else await db.addOrder({ item_id: item.id, customer_name: name || '-', contact, total: sold_price, channel, status: 'paid', paid_at: nowIso() });
    return delist;
  },
  async release(item) {
    await db.updateItem(item.id, { status: 'listed', reserved_at: null });
    const open = (await db.orders()).find(o => o.item_id === item.id && o.status === 'reserved');
    if (open) await db.updateOrder(open.id, { status: 'cancelled' });
  },
  async relist(item) {
    await db.updateItem(item.id, { status: 'listed', sold_price: null, sold_channel: null, sold_at: null, delist_needed: [] });
    for (const o of (await db.orders()).filter(o => o.item_id === item.id && o.status === 'paid')) await db.updateOrder(o.id, { status: 'refunded' });
  },
  async delistDone(item, channel) { return db.updateItem(item.id, { delist_needed: (item.delist_needed || []).filter(c => c !== channel) }); },
};
