# Changelog

## v1.2.3 (26 Dec 2026)
Admin accounts wording: the Add an admin help text and success message now say a brand-new admin signs in with the password set there, while someone who already has a login keeps their own password and is only given admin access. This matches add-admin v8 (v1.2.2), which never changes an existing login's password. Wording only, no behaviour change, and demo mode is unchanged. Previous files backed up in versions/v1.2.3-pre-wording/.

## v1.2.2 (26 Dec 2026)
add-admin Edge Function: if the email already has a login, it now only grants the admin role and never changes that login's password, metadata or email-confirm state (before, it reset the existing password). Re-adding an existing admin is a no-op success. The existing login is found by paging through all users, not just the first 200. A brand-new email is still created the same way (confirmed, no invite email). No password is returned or logged. Deployed as add-admin version 8 (verify_jwt on). Previous source backed up in versions/v1.2.2-pre-addadmin/.

## v1.2.1 (26 Dec 2026)
Check-and-tidy pass. In demo mode, storefront links from the command centre (header, Boutique storefront tile, Open the storefront, View in shop, pending-task links) now keep ?demo, so a demo visit can't land on the live shop and place a real test order. Smart Studio profit label changed from "Website / Shopify net" to "Website net" (Shopify isn't used). Saved the help-chat Edge Function source that was already deployed on 25 Dec (prompt-injection guardrails and per-IP rate limits) but not committed.

## v1.1.0 (14 Dec 2026)
Live backend: dedicated Supabase project (Sydney), RLS + storage + realtime, AI photo drafting (vision Edge Function, key server-side), add-admin function, admin sign-in. Sample pieces flagged and clearable, editable delivery options, Add-to-home-screen help, updated Pending from you list. Live end-to-end test (`tests/e2e_live.py`).

## v1.0.0 (14 Dec 2026)
Rebuilt from the Gemini drafts. Control centre (home to-dos, connected apps, studio with on-device smart drafting + boutique display covers, inventory with delist queue, table view, CSV import/export, lookbook, orders and enquiries, profit insights with margin simulator) and storefront (live collection, product pages, bag + test-mode checkout, reserve and Ask Liz). Supabase schema with proper RLS, AI drafting Edge Function, marketplace adapters (all off).
