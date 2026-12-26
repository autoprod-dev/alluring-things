-- Alluring Things by Liz: schema + row level security
-- Public (anon): read listed / reserved / recently sold items (no cost or sale data), and send enquiries. Nothing else.
-- Admin (Liz, listed in public.admins): full read/write.

create extension if not exists pgcrypto;

-- ---------- admins ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
create policy "admins see themselves" on public.admins for select to authenticated using (user_id = auth.uid());

-- ---------- items: the single source of truth ----------
create sequence if not exists public.item_sku_seq start 1;
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null default ('ALL-' || lpad(nextval('public.item_sku_seq')::text, 3, '0')),
  brand text not null default '' check (char_length(brand) <= 80),
  title text not null check (char_length(title) between 1 and 160),
  category text not null default 'Handbags',
  size text default '', condition text default 'Excellent', colour text default '',
  description text default '' check (char_length(description) <= 4000),
  auth_notes text default '', serial_code text default '', storage_bin text default '',
  cost_price numeric(10,2) not null default 0, retail_price numeric(10,2) not null default 0, price numeric(10,2) not null default 0,
  status text not null default 'draft' check (status in ('draft','listed','reserved','sold')),
  channels jsonb not null default '["Website"]', delist_needed jsonb not null default '[]',
  display_preset text default 'plinth', photos jsonb not null default '[]',
  sold_price numeric(10,2), sold_channel text, sold_at timestamptz, reserved_at timestamptz, listed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists items_status_idx on public.items (status, listed_at desc);
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before update on public.items for each row execute function public.touch_updated_at();

alter table public.items enable row level security;
-- anon may only see public columns (no cost / sale price / channels / bins)
revoke all on public.items from anon;
grant select (id, sku, brand, title, category, size, condition, colour, description, auth_notes, retail_price, price, status, photos, display_preset, listed_at, sold_at, created_at) on public.items to anon;
create policy "public reads shop items" on public.items for select to anon
  using (status in ('listed','reserved') or (status = 'sold' and sold_at > now() - interval '14 days'));
create policy "admin reads all items" on public.items for select to authenticated using (public.is_admin());
create policy "admin inserts items" on public.items for insert to authenticated with check (public.is_admin());
create policy "admin updates items" on public.items for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes items" on public.items for delete to authenticated using (public.is_admin());

-- ---------- enquiries ("Ask Liz" + reserve requests) ----------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.items(id) on delete set null,
  kind text not null default 'question' check (kind in ('question','reserve')),
  name text not null check (char_length(name) between 1 and 80),
  contact text not null check (char_length(contact) between 3 and 120),
  message text not null check (char_length(message) between 1 and 1000),
  status text not null default 'new' check (status in ('new','accepted','answered','declined')),
  created_at timestamptz not null default now()
);
alter table public.enquiries enable row level security;
revoke all on public.enquiries from anon;
grant insert (item_id, kind, name, contact, message) on public.enquiries to anon;
create policy "public sends enquiries" on public.enquiries for insert to anon with check (status = 'new');
create policy "admin manages enquiries" on public.enquiries for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- orders (no online payments; Liz records them) ----------
create sequence if not exists public.order_no_seq start 1001;
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null default ('AT-' || nextval('public.order_no_seq')::text),
  item_id uuid references public.items(id) on delete set null,
  customer_name text default '', contact text default '',
  total numeric(10,2) not null default 0, channel text default 'Website',
  status text not null default 'reserved' check (status in ('reserved','paid','cancelled','refunded')),
  created_at timestamptz not null default now(), paid_at timestamptz
);
alter table public.orders enable row level security;
revoke all on public.orders from anon;
create policy "admin manages orders" on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- realtime ----------
alter publication supabase_realtime add table public.items, public.enquiries, public.orders;

-- ---------- photo storage: public read, admin write ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('item-photos', 'item-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
  on conflict (id) do nothing;
create policy "public reads item photos" on storage.objects for select using (bucket_id = 'item-photos');
create policy "admin uploads item photos" on storage.objects for insert to authenticated with check (bucket_id = 'item-photos' and public.is_admin());
create policy "admin updates item photos" on storage.objects for update to authenticated using (bucket_id = 'item-photos' and public.is_admin());
create policy "admin deletes item photos" on storage.objects for delete to authenticated using (bucket_id = 'item-photos' and public.is_admin());

-- After Liz signs up once (Auth > Users), make her the admin:
-- insert into public.admins (user_id) select id from auth.users where email = 'LIZ_EMAIL_HERE';
