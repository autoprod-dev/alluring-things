-- Help chatbox support tickets (inserted only by the help-chat Edge Function via service role)
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  source text not null default 'storefront' check (source in ('storefront','admin')),
  page_url text,
  reporter_name text,
  reporter_email text,
  summary text not null,
  category text not null default 'issue',
  status text not null default 'open' check (status in ('open','needs_review','resolved')),
  transcript jsonb not null default '[]'::jsonb,
  client_meta jsonb not null default '{}'::jsonb,
  resolution_note text
);
create index if not exists support_tickets_created_idx on public.support_tickets (created_at desc);
drop trigger if exists support_tickets_touch on public.support_tickets;
create trigger support_tickets_touch before update on public.support_tickets for each row execute function public.touch_updated_at();
alter table public.support_tickets enable row level security;
revoke all on public.support_tickets from anon;
grant select, update, delete on public.support_tickets to authenticated;
drop policy if exists "admin reads tickets" on public.support_tickets;
create policy "admin reads tickets" on public.support_tickets for select to authenticated using (public.is_admin());
drop policy if exists "admin updates tickets" on public.support_tickets;
create policy "admin updates tickets" on public.support_tickets for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin deletes tickets" on public.support_tickets;
create policy "admin deletes tickets" on public.support_tickets for delete to authenticated using (public.is_admin());
