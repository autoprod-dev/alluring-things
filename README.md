# Alluring Things by Liz

Boutique storefront and control centre for Lizbelle's pre-loved luxury resale business (Sydney).

- **Control centre** (`index.html`): phone-first hub for Liz and Gerard. Home (Pending from you, Connected apps, Settings & tools), Smart Studio & Auto-Lister (snap photos, draft listing + price, boutique display covers, publish), Inventory & Delist queue, Orders & "Ask Liz" enquiries, Profit insights (charts, margin simulator).
- **Storefront** (`shop.html`): live collection, product pages with gallery + lightbox, bag and checkout (test mode), reserve requests and "Ask Liz" enquiries. Reserved/sold status flows through automatically.

## How it runs
Static HTML/JS (GitHub Pages) + Supabase (auth, Postgres with RLS, Storage, Realtime, Edge Functions).
With no Supabase URL/anon key in `js/config.js` it runs in **Local Demo Mode** (sample data in the browser; admin and shop share it on the same device).

## Going live (one-off)
1. Create a free Supabase project. Run `supabase/migrations/0001_init.sql` then `0002_checkout_and_apps.sql` (SQL editor).
2. Put the project URL and **anon** key in `js/config.js` (never the service-role key).
3. Auth > Users > Add user for Liz and Gerard (password, no invite email), then run `supabase/seed_admins.sql` with their emails.
4. AI photo drafting: deploy `supabase/functions/draft-listing` and `supabase secrets set OPENAI_API_KEY=...`.
5. Real payments: Liz opens a Stripe account; add a checkout + webhook Edge Function and switch `ACTIVE_PAYMENT` in `js/payments.js`. Until then checkout is simulated (`checkout_test`), no money moves.

## Channels ("all-way sync")
Supabase inventory is the single source of truth; every channel goes through `js/adapters.js`.
- Website: built in.
- Depop: Selling API is private/partner-only, so for now it's assisted: share photos + text to the app, deep link, "I've posted it" marks the channel, delist alerts when sold elsewhere. API adapter stub ready.
- Vinted: official Vinted Pro Integrations API is allowlisted Pro businesses only (EU/UK), so assisted as above.
- eBay (Sell Inventory API), Square, Shopify: API adapters, off until accounts/keys exist.
- Instagram/Facebook Shops, Google: product feed CSV.

## Tests
`python3 -m http.server 18473` from the repo root, then `python3 tests/e2e.py` (Playwright).

## Versions
- `gemini-original` tag/branch: Gemini's single-file build (before v1).
- `v1.0.0`: this rebuild.
