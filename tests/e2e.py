"""End-to-end test of Alluring Things v1 in Local Demo Mode.
Run:  python3 -m http.server 8765 (from repo root)  then  python3 tests/e2e.py
"""
import json, os, sys, time
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://127.0.0.1:18473/')
SHOTS = os.environ.get('SHOTS', '/home/box/prototypes/alluring-things/screenshots-v1')
os.makedirs(SHOTS, exist_ok=True)
img_path = '/tmp/louis-vuitton-neverfull.jpg'
im = Image.new('RGB', (900, 1100), (250, 250, 248)); d = ImageDraw.Draw(im)
d.polygon([(170, 380), (730, 380), (800, 960), (100, 960)], fill=(120, 78, 46)); d.arc((300, 160, 600, 520), 180, 360, fill=(160, 110, 60), width=22)
im.save(img_path, quality=90)
DOLLAR = chr(36)
def aud(n): return DOLLAR + '{:,.0f}'.format(n)

results, errors = [], []
def check(name, cond, extra=''):
    results.append((name, bool(cond), extra)); print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra else ''))

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    admin = ctx.new_page(); admin.on('pageerror', lambda e: errors.append('admin: ' + str(e)))
    admin.on('console', lambda m: m.type == 'error' and errors.append('admin console: ' + m.text))
    admin.goto(BASE + 'index.html'); admin.wait_for_selector('#pending')
    check('admin loads in Local Demo Mode', 'demo' in admin.get_attribute('#syncBadge', 'class'))
    check('home shows pending to-dos', int(admin.inner_text('#pendCount')) >= 5, admin.inner_text('#pendCount'))
    check('connected apps tiles', admin.locator('.tile').count() >= 10, admin.locator('.tile').count())
    admin.screenshot(path=f'{SHOTS}/00-admin-home-phone.png', full_page=True)
    admin.click('[data-tab=studio] >> visible=true'); admin.wait_for_selector('.snapzone')
    admin.screenshot(path=f'{SHOTS}/01-admin-studio-phone.png')

    admin.fill('#hint', 'Louis Vuitton Neverfull MM monogram tote')
    admin.fill('#fcost0', '900')
    admin.set_input_files('#filePick', img_path)
    admin.wait_for_selector('text=Drafted', timeout=15000)
    brand = admin.input_value('#fbrand'); title = admin.input_value('#ftitle'); price = admin.input_value('#fprice'); cat = admin.input_value('#fcat')
    check('photo flow drafts listing', brand == 'Louis Vuitton' and title and float(price or 0) > 900, f'{brand} | {title} | {cat} | {price}')
    check('boutique cover staged', admin.locator('.thumbs .t').count() >= 2)
    admin.screenshot(path=f'{SHOTS}/02-admin-drafted-phone.png', full_page=True)
    admin.click('[data-act=publish]'); admin.wait_for_selector('text=is live')
    sku = admin.inner_text('.success .kicker').split(' ')[0]
    check('publish creates SKU', sku.startswith('ALL-'), sku)
    admin.screenshot(path=f'{SHOTS}/03-admin-published.png')

    shop = ctx.new_page(); shop.set_viewport_size({'width': 1280, 'height': 900})
    shop.on('pageerror', lambda e: errors.append('shop: ' + str(e)))
    shop.goto(BASE + 'shop.html'); shop.wait_for_selector('.p[data-sku]')
    check('new item appears on storefront', shop.locator(f'.p[data-sku="{sku}"]').count() == 1)
    check('drafts hidden from storefront', shop.locator('.p[data-sku="ALL-012"]').count() == 0)
    shop.screenshot(path=f'{SHOTS}/04-shop-desktop.png')
    shop.click(f'.p[data-sku="{sku}"]'); shop.wait_for_selector('.sheet[data-sku]')
    shop.screenshot(path=f'{SHOTS}/05-shop-item.png')
    shop.click('[data-e=reserve]'); shop.fill('#en', 'Test Buyer'); shop.fill('#ec', 'test.buyer@example.com'); shop.click('#ef button[type=submit]')
    shop.wait_for_selector('text=Thank you'); check('enquiry sent from storefront', True)
    shop.goto(BASE + 'shop.html'); shop.wait_for_selector('.p[data-sku]')

    admin.click('[data-tab=orders] >> visible=true'); admin.wait_for_selector('text=Test Buyer')
    check('admin sees enquiry', 'Test Buyer' in admin.inner_text('#main'))
    card = admin.locator('.enq', has_text='Test Buyer'); card.locator('[data-act=acceptres]').click()
    admin.wait_for_timeout(500)
    st = admin.evaluate(f"JSON.parse(localStorage.getItem('at_v1_items')).find(i=>i.sku=='{sku}').status")
    check('accept reserves item', st == 'reserved', st)
    shop.wait_for_timeout(800)
    check('storefront shows Reserved live (no reload)', 'Reserved' in shop.inner_text(f'.p[data-sku="{sku}"]'))
    admin.screenshot(path=f'{SHOTS}/06-admin-orders-phone.png', full_page=True)

    admin.click('[data-tab=inventory] >> visible=true'); admin.wait_for_selector(f'.item[data-sku="{sku}"]')
    admin.locator(f'.item[data-sku="{sku}"] [data-act=sold]').click(); admin.wait_for_selector('#sok')
    admin.fill('#sp', '1500'); admin.select_option('#sc', 'Website'); admin.click('#sok'); admin.wait_for_timeout(600)
    it = admin.evaluate(f"JSON.parse(localStorage.getItem('at_v1_items')).find(i=>i.sku=='{sku}')")
    check('mark sold records sale', it['status'] == 'sold' and it['sold_price'] == 1500, (it['status'], it['sold_price']))
    orders = admin.evaluate("JSON.parse(localStorage.getItem('at_v1_orders'))")
    o = [x for x in orders if x['item_id'] == it['id']]
    check('reserved order becomes paid', len(o) == 1 and o[0]['status'] == 'paid', [x['status'] for x in o])
    shop.wait_for_timeout(800)
    check('storefront shows Sold live', 'Sold' in shop.inner_text(f'.p[data-sku="{sku}"]'))
    shop.screenshot(path=f'{SHOTS}/07-shop-after-sale.png')

    # checkout (test mode) on a sample piece that is also listed on Depop
    shop.goto(BASE + 'shop.html#ALL-003'); shop.wait_for_selector('.sheet[data-sku="ALL-003"]')
    shop.click('[data-e=buy]'); shop.wait_for_selector('#cf')
    shop.fill('#cn', 'Checkout Tester'); shop.fill('#cc', 'checkout@example.com')
    shop.click('input[name=dl][value=ship]'); shop.fill('#ca', '1 Test St, Sydney NSW 2000')
    check('shipping added to total', '655' in shop.inner_text('#ctot'), shop.inner_text('#ctot'))
    shop.screenshot(path=f'{SHOTS}/07b-shop-checkout.png')
    shop.click('#payBtn'); shop.wait_for_selector('text=confirmed')
    z = admin.evaluate("JSON.parse(localStorage.getItem('at_v1_items')).find(i=>i.sku=='ALL-003')")
    check('checkout marks item sold + flags Depop delist', z['status'] == 'sold' and z['sold_channel'] == 'Website' and z['delist_needed'] == ['Depop'], (z['status'], z['delist_needed']))
    zo = [o for o in admin.evaluate("JSON.parse(localStorage.getItem('at_v1_orders'))") if o['item_id'] == z['id']]
    check('checkout creates paid order', len(zo) == 1 and zo[0]['status'] == 'paid', [o['status'] for o in zo])
    shop.goto(BASE + 'shop.html'); shop.wait_for_selector('.p[data-sku]')
    check('storefront shows checkout item as Sold', 'Sold' in shop.inner_text('.p[data-sku="ALL-003"]'))
    admin.click('[data-tab=home] >> visible=true'); admin.wait_for_selector('#pending')
    check('home shows Depop delist to-do', admin.locator('.todo', has_text='from Depop').count() >= 1)
    admin.locator('.todo', has_text='Zimmermann').locator('[data-act=delisted]').click(); admin.wait_for_timeout(400)
    check('delist to-do clears', admin.locator('.todo', has_text='Zimmermann').count() == 0)

    admin.click('[data-tab=insights] >> visible=true'); admin.wait_for_selector('#kRevenue')
    items = admin.evaluate("JSON.parse(localStorage.getItem('at_v1_items'))")
    sold = [i for i in items if i['status'] == 'sold']
    rev = sum(i['sold_price'] for i in sold)
    fees = {'Website': (0.0175, 0.30), 'Shopify': (0.0175, 0.30), 'eBay': (0.134, 0.30), 'Depop': (0.026, 0.30)}
    prof = sum(i['sold_price'] - i['cost_price'] - (i['sold_price'] * fees.get(i['sold_channel'], (0, 0))[0] + fees.get(i['sold_channel'], (0, 0))[1]) for i in sold)
    shown_rev = admin.inner_text('#kRevenue'); shown_prof = admin.inner_text('#kProfit'); shown_sold = admin.inner_text('#kSold')
    check('dashboard revenue matches', shown_rev == aud(rev), (shown_rev, rev))
    check('dashboard profit matches', shown_prof == aud(prof), (shown_prof, round(prof, 2)))
    check('dashboard sold count matches', shown_sold == str(len(sold)), (shown_sold, len(sold)))
    admin.screenshot(path=f'{SHOTS}/08-admin-insights-phone.png', full_page=True)

    admin.click('#btnIntegrations'); admin.wait_for_selector('[data-adapter=ebay]')
    check('integrations show eBay off', 'Off' in admin.inner_text('[data-adapter=ebay]'))
    admin.screenshot(path=f'{SHOTS}/09-admin-integrations.png'); admin.click('.sheet button.btn.dark[data-close]')
    admin.click('[data-tab=inventory] >> visible=true'); admin.click('[data-act=view]'); check('table view renders', admin.locator('table.tbl tr').count() > 5)
    with admin.expect_download() as dl: admin.click('[data-act=csvout]')
    check('CSV export downloads', dl.value.suggested_filename.endswith('.csv'))
    admin.click('[data-act=view]')
    check('delist alert shown', admin.locator('#delistAlert').count() == 1)

    desk = b.new_context(viewport={'width': 1280, 'height': 900}).new_page()
    desk.on('pageerror', lambda e: errors.append('desk: ' + str(e)))
    desk.goto(BASE + 'index.html'); desk.wait_for_selector('#pending'); desk.wait_for_timeout(800); desk.screenshot(path=f'{SHOTS}/10-admin-desktop.png')
    mshop = ctx.new_page(); mshop.goto(BASE + 'shop.html'); mshop.wait_for_selector('.p[data-sku]'); mshop.wait_for_timeout(800); mshop.screenshot(path=f'{SHOTS}/11-shop-phone.png')
    b.close()

ok = all(r[1] for r in results)
print(f"\n{sum(r[1] for r in results)}/{len(results)} checks passed")
print('JS errors:', errors if errors else 'none')
sys.exit(0 if ok and not errors else 1)
