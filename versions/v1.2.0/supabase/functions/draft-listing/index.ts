// Supabase Edge Function: draft a listing from photos with a vision model.
// The API key stays server-side:  supabase secrets set OPENAI_API_KEY=...   (never in client code)
// Only signed-in admins can call it.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const SCHEMA = {
  name: 'listing', strict: true,
  schema: { type: 'object', additionalProperties: false, required: ['brand', 'title', 'category', 'condition', 'colour', 'size', 'description', 'auth_notes', 'retail_estimate', 'price_low', 'price_mid', 'price_high', 'confidence', 'notes'],
    properties: {
      brand: { type: 'string' }, title: { type: 'string', description: 'Model/style name and key detail, max 70 chars, no brand' },
      category: { type: 'string', enum: ['Handbags', 'Jewellery & Watches', 'Shoes', 'Accessories', 'Ready-to-Wear'] },
      condition: { type: 'string', enum: ['Pristine', 'Excellent', 'Very Good', 'Good'] },
      colour: { type: 'string' }, size: { type: 'string' },
      description: { type: 'string', description: '2-3 elegant sentences in Australian English. Honest about visible wear. No authenticity guarantees.' },
      auth_notes: { type: 'string', description: 'Visible inclusions/labels/serials only; empty if none seen' },
      retail_estimate: { type: 'number', description: 'Approx current AUD retail, 0 if unknown' },
      price_low: { type: 'number' }, price_mid: { type: 'number' }, price_high: { type: 'number' },
      confidence: { type: 'number' }, notes: { type: 'string', description: 'Anything Liz should double-check' },
    } },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = req.headers.get('Authorization') ?? '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: isAdmin } = await sb.rpc('is_admin');
    if (!isAdmin) return json({ error: 'Not authorised' }, 401);
    const key = Deno.env.get('OPENAI_API_KEY');
    if (!key) return json({ error: 'AI key not configured' }, 503);

    const { images = [], hint = '', cost = 0, retail = 0 } = await req.json();
    const content: unknown[] = [{ type: 'text', text: `You write listings for "Alluring Things by Liz", a Sydney pre-loved luxury boutique. Identify the item in the photos and draft the listing. Prices in AUD for the Australian pre-loved market. Owner's note: "${String(hint).slice(0, 300)}". Cost to owner: ${Number(cost) || 'unknown'}. Known RRP: ${Number(retail) || 'unknown'}. If unsure of the brand, leave brand empty and say so in notes.` }];
    for (const url of (images as string[]).slice(0, 3)) content.push({ type: 'image_url', image_url: { url, detail: 'low' } });

    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: Deno.env.get('DRAFT_MODEL') ?? 'gpt-4o-mini', messages: [{ role: 'user', content }], response_format: { type: 'json_schema', json_schema: SCHEMA }, max_tokens: 700 }),
    });
    if (!r.ok) return json({ error: 'AI request failed', status: r.status }, 502);
    const out = await r.json();
    return json(JSON.parse(out.choices[0].message.content));
  } catch (e) { return json({ error: String(e) }, 500); }
});
