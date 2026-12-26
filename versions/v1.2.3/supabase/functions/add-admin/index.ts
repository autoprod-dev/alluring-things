// Supabase Edge Function: an existing admin adds another admin (no invite email is sent).
// Uses the project's own service role (built-in env var), checks the caller is an admin first.
// v1.2.2: if the email already has a login, only the admin role is granted. The existing
// password, metadata and email-confirm state are never changed. Never returns or logs a password.
import { createClient } from 'jsr:@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Find a login by email, paging through every user (the project is shared, so there may be many).
async function findUserByEmail(admin: any, email: string): Promise<string | undefined> {
  const want = email.toLowerCase();
  const perPage = 200;
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const hit = data?.users.find((u: any) => u.email?.toLowerCase() === want);
    if (hit) return hit.id;
    if (!data?.users || data.users.length < perPage) return undefined;
  }
  return undefined;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: ok } = await caller.rpc('is_admin');
    if (!ok) return json({ error: 'Not authorised' }, 401);
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email ?? '').trim();
    const password = String(body?.password ?? '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Need a valid email' }, 400);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

    let uid = await findUserByEmail(admin, email);
    let created = false;
    if (!uid) {
      // Brand-new email: same create behaviour as before (confirmed login, no invite email).
      if (password.length < 10) return json({ error: 'Need a valid email and a password of 10+ characters' }, 400);
      const res = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (res.error) {
        if (!/already|registered|exists/i.test(res.error.message)) return json({ error: res.error.message }, 400);
        // Created by someone else in between: treat as an existing login, change nothing on it.
        uid = await findUserByEmail(admin, email);
      } else { uid = res.data.user?.id; created = true; }
    }
    if (!uid) return json({ error: 'Could not find the user' }, 400);

    // Existing login: only grant the admin role. Never update the user.
    const { data: row, error: readErr } = await admin.from('admins').select('user_id').eq('user_id', uid).maybeSingle();
    if (readErr) return json({ error: readErr.message }, 400);
    if (row) return json({ ok: true, created, already_admin: true });
    const { error } = await admin.from('admins').upsert({ user_id: uid }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true, created, already_admin: false });
  } catch (_e) { return json({ error: 'Could not add the admin' }, 500); }
});
