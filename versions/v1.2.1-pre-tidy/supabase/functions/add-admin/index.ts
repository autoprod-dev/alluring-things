// Supabase Edge Function: an existing admin adds another admin (no invite email is sent).
// Uses the project's own service role (built-in env var), checks the caller is an admin first.
import { createClient } from 'jsr:@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: ok } = await caller.rpc('is_admin');
    if (!ok) return json({ error: 'Not authorised' }, 401);
    const { email, password } = await req.json();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '') || String(password || '').length < 10) return json({ error: 'Need a valid email and a password of 10+ characters' }, 400);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    let uid: string | undefined;
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) {
      if (!/already|registered|exists/i.test(created.error.message)) return json({ error: created.error.message }, 400);
      const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      uid = list?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
      if (uid) await admin.auth.admin.updateUserById(uid, { password, email_confirm: true });
    } else uid = created.data.user?.id;
    if (!uid) return json({ error: 'Could not find the user' }, 400);
    const { error } = await admin.from('admins').upsert({ user_id: uid });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  } catch (e) { return json({ error: String(e) }, 500); }
});
