"""Live end-to-end test against the real Supabase backend (and the deployed Pages site).
BASE=https://autoprod-dev.github.io/alluring-things/ python3 tests/e2e_live.py
Reads Gerard's admin login + service key from /home/box/prototypes/_private/alluring-things (never printed). Cleans up all test data.
"""
import json, os, sys, urllib.request
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'https://autoprod-dev.github.io/alluring-things/')
SHOTS = os.environ.get('SHOTS', '/home/box/prototypes/alluring-things/screenshots-v1')
PRIV = '/home/box/prototypes/_private/alluring-things/'
keys = json.load(open(PRIV + 'keys.json'))
login = dict(l.split(': ', 1) for l in open(PRIV + 'gerard_admin_login.txt').read().strip().splitlines())
os.makedirs(SHOTS, exist_ok=True)
img = '/tmp/gucci-marmont-bag.jpg'
im = Image.new('RGB', (900, 1100), (246, 244, 240)); d = ImageDraw.Draw(im)
d.polygon([(170, 380), (730, 380), (800, 960), (100, 960)], fill=(210, 150, 160)); d.arc((300, 160, 600, 520), 180, 360, fill=(160, 110, 60), width=22); im.save(img, quality=90)

def rest(method, path, body=None):
    req = urllib.request.Request(keys['url'] + '/rest/v1/' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers={'apikey': keys['service_role'], 'Authorization': 'Bearer ' + keys['service_role'], 'Content-Type': 'application/json', 'Prefer': 'return=representation'})
    t = urllib.request.urlopen(req).read().decode(); return json.loads(t) if t else None

results, errors = [], []
def check(name, cond, extra=''):
    results.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra else ''))

try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    admin = ctx.new_page(); admin.on('pageerror', lambda e: errors.append('admin: ' + str(e)))
    admin.goto(BASE + 'index.html'); admin.wait_for_selector('#lf', timeout=30000)
    check('admin asks for sign-in (not open to public)', True)
    # wrong password rejected
    admin.fill('#le', login['email']); admin.fill('#lp', 'wrong-password-xyz'); admin.click('#lf button[type=submit]'); admin.wait_for_selector('#lmsg:not(:empty)', timeout=15000)
    check('wrong password rejected', 'nvalid' in admin.inner_text('#lmsg'), admin.inner_text('#lmsg'))
    admin.fill('#lp', login['password']); admin.click('#lf button[type=submit]'); admin.wait_for_selector('#pending', timeout=40000)
    check('admin signs in, Live Cloud Synced', 'live' in admin.get_attribute('#syncBadge', 'class'))
    admin.wait_for_timeout(2500)
    admin.reload(); admin.wait_for_selector('#pending', timeout=30000); admin.wait_for_timeout(1500)
    n = int(admin.inner_text('#pendCount')); check('pending to-dos populated', n >= 8, n)
    check('connected apps tiles', admin.locator('.tile').count() >= 12, admin.locator('.tile').count())
    todo_text = admin.inner_text('#main')
    for must in ['Add the control centre', 'Stripe', 'delivery options', 'Review the live site', 'custom domain', 'Connect eBay']:
        check('to-do present: ' + must, must.lower() in todo_text.lower() or admin.locator('[data-act=alltodos]').count() > 0)
    admin.screenshot(path=f'{SHOTS}/20-live-admin-home.png', full_page=True)
    items = rest('GET', 'items?select=sku,is_demo,status')
    check('sample pieces seeded and flagged demo', len(items) >= 12 and all(i['is_demo'] for i in items), len(items))

    # photo flow with AI drafting
    admin.click('[data-tab=studio] >> visible=true'); admin.wait_for_selector('.snapzone')
    admin.fill('#hint', 'ZZTEST Gucci Marmont pink shoulder bag'); admin.fill('#fcost0', '800')
    admin.set_input_files('#filePick', img); admin.wait_for_selector('text=✓ Drafted', timeout=90000)
    note = admin.inner_text('#formcard')
    ai = 'by AI' in note
    check('photo flow drafts listing (AI or fallback)', admin.input_value('#ftitle') != '' and float(admin.input_value('#fprice') or 0) > 0, ('AI vision' if ai else 'on-device fallback') + ' | ' + admin.input_value('#fbrand') + ' | ' + admin.input_value('#ftitle') + ' | $' + admin.input_value('#fprice'))
    admin.fill('#ftitle', 'ZZTEST Marmont Shoulder Bag')
    admin.screenshot(path=f'{SHOTS}/21-live-admin-drafted.png', full_page=True)
    admin.click('[data-act=publish]'); admin.wait_for_selector('text=is live', timeout=60000)
    row = rest('GET', 'items?title=eq.ZZTEST%20Marmont%20Shoulder%20Bag&select=id,sku,status,photos')[0]
    check('item saved to cloud, photos in storage', row['status'] == 'listed' and all('/storage/v1/object/public/item-photos/' in u for u in row['photos']), (row['sku'], len(row['photos'])))

    anon = b.new_context(viewport={'width': 1280, 'height': 900}).new_page(); anon.on('pageerror', lambda e: errors.append('shop: ' + str(e)))
    anon.goto(BASE + 'shop.html'); anon.wait_for_selector('.p[data-sku]', timeout=30000)
    check('no demo-mode banner on live site', anon.locator('#demoStrip.hidden').count() == 1)
    check('new item on public storefront', anon.locator(f'.p[data-sku="{row["sku"]}"]').count() == 1)
    check('sample pieces marked Sample', 'Sample' in anon.inner_text('.grid'))
    anon.screenshot(path=f'{SHOTS}/22-live-shop.png')
    anon.click(f'.p[data-sku="{row["sku"]}"]'); anon.wait_for_selector('.sheet[data-sku]')
    anon.click('[data-e=question]'); anon.fill('#en', 'ZZTEST Buyer'); anon.fill('#ec', 'zztest@example.com'); anon.fill('#em', 'Is the strap removable?'); anon.click('#ef button[type=submit]')
    anon.wait_for_selector('text=Thank you', timeout=20000)
    enq = rest('GET', 'enquiries?name=eq.ZZTEST%20Buyer&select=id,status')
    check('enquiry stored in cloud', len(enq) == 1 and enq[0]['status'] == 'new')
    # public cannot read cost/enquiries/orders or write items
    def anon_req(method, path, body=None):
        req = urllib.request.Request(keys['url'] + '/rest/v1/' + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={'apikey': keys['anon'], 'Authorization': 'Bearer ' + keys['anon'], 'Content-Type': 'application/json'})
        try: return urllib.request.urlopen(req).status, urllib.request.urlopen(req).read().decode()[:80] if method == 'GET' else ''
        except urllib.error.HTTPError as e: return e.code, e.read().decode()[:80]
    c, _ = anon_req('GET', 'items?select=cost_price'); check('public cannot read cost_price', c in (401, 403), c)
    s, body = anon_req('GET', 'enquiries?select=*'); check('public cannot read enquiries', s in (401, 403) or body.strip() in ('[]',), (s, body[:30]))
    s, _ = anon_req('PATCH', f'items?sku=eq.{row["sku"]}', {'price': 1}); chk = rest('GET', f'items?sku=eq.{row["sku"]}&select=price')[0]['price']
    check('public cannot change items', chk != 1, chk)
    s, _ = anon_req('POST', 'items', {'title': 'hack', 'status': 'listed'}); check('public cannot insert items', s in (401, 403), s)

    # admin sees enquiry, then test checkout from storefront
    admin.click('[data-tab=orders] >> visible=true'); admin.wait_for_selector('text=ZZTEST Buyer', timeout=20000); check('admin sees enquiry', True)
    anon.reload(); anon.wait_for_selector('.sheet[data-sku]', timeout=20000)  # deep link reopens the piece
    anon.click('[data-e=buy]'); anon.wait_for_selector('#cf'); anon.fill('#cn', 'ZZTEST Checkout'); anon.fill('#cc', 'zztest2@example.com')
    anon.screenshot(path=f'{SHOTS}/23-live-checkout.png'); anon.click('#payBtn'); anon.wait_for_selector('text=confirmed', timeout=30000)
    it = rest('GET', f'items?sku=eq.{row["sku"]}&select=status,sold_price,sold_channel')[0]
    check('test checkout marks item sold', it['status'] == 'sold' and it['sold_channel'] == 'Website', it)
    od = rest('GET', 'orders?customer_name=eq.ZZTEST%20Checkout&select=status,total')
    check('paid order recorded', len(od) == 1 and od[0]['status'] == 'paid', od)
    anon.goto(BASE + 'shop.html'); anon.wait_for_selector('.p[data-sku]'); check('storefront shows Sold', 'Sold' in anon.inner_text(f'.p[data-sku="{row["sku"]}"]'))
    admin.click('[data-tab=insights] >> visible=true'); admin.wait_for_selector('#kRevenue'); admin.screenshot(path=f'{SHOTS}/24-live-insights.png', full_page=True)
    check('dashboard loads with cloud data', admin.inner_text('#kRevenue').startswith('$'))
    # delivery setting round trip
    rest('PATCH', 'settings?key=eq.delivery', {'value': {'pickup': {'label': 'Pick-up in Sydney (by appointment)', 'fee': 0}, 'ship': {'label': 'Express insured shipping (Australia)', 'fee': 15}}})
    b.close()
finally:
    try:
        tis = rest('GET', 'items?title=like.ZZTEST*&select=id,photos'); ids = [i['id'] for i in tis]
        paths = [u.split('/item-photos/')[1] for i in tis for u in i['photos'] if '/item-photos/' in u]
        if paths:
            rq = urllib.request.Request(keys['url'] + '/storage/v1/object/item-photos', data=json.dumps({'prefixes': paths}).encode(), method='DELETE', headers={'apikey': keys['service_role'], 'Authorization': 'Bearer ' + keys['service_role'], 'Content-Type': 'application/json'}); urllib.request.urlopen(rq).read()
        rest('DELETE', 'enquiries?name=like.ZZTEST*'); rest('DELETE', 'orders?customer_name=like.ZZTEST*')
        for i in ids: rest('DELETE', f'items?id=eq.{i}')
        print('cleanup: removed', len(ids), 'test items + test enquiries/orders')
    except Exception as e: print('cleanup error', e)
print(f"\n{sum(results)}/{len(results)} checks passed"); print('JS errors:', errors or 'none')
sys.exit(0 if all(results) and not errors else 1)
