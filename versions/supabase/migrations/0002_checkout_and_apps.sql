-- Checkout (test mode) + Connected Apps launcher

-- ---------- settings (admin-only, non-secret flags) ----------
create table if not exists public.settings (key text primary key, value jsonb not null, updated_at timestamptz default now());
alter table public.settings enable row level security;
create policy "admin manages settings" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
insert into public.settings (key, value) values ('test_checkout_enabled', 'true'), ('payment_adapter', '"test"') on conflict do nothing;

-- ---------- simulated checkout: customers can't write items directly, so this tightly-scoped function does it ----------
-- Only runs while test_checkout_enabled = true. Real payments would instead go through the Stripe webhook Edge Function.
create or replace function public.checkout_test(p_item_ids uuid[], p_name text, p_contact text, p_delivery text default 'pickup')
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_enabled boolean; v_item record; v_orders text[] := '{}'; v_no text; v_total numeric := 0;
begin
  select (value)::text::boolean into v_enabled from settings where key = 'test_checkout_enabled';
  if not coalesce(v_enabled, false) then raise exception 'Test checkout is switched off'; end if;
  if coalesce(array_length(p_item_ids, 1), 0) = 0 or array_length(p_item_ids, 1) > 10 then raise exception 'Cart must have 1-10 items'; end if;
  if char_length(coalesce(p_name, '')) not between 1 and 80 or char_length(coalesce(p_contact, '')) not between 3 and 120 then raise exception 'Name and contact required'; end if;
  -- lock and check every item is still available
  for v_item in select * from items where id = any(p_item_ids) for update loop
    if v_item.status <> 'listed' then raise exception 'Sorry, % has just been reserved or sold', v_item.title; end if;
  end loop;
  if (select count(*) from items where id = any(p_item_ids)) <> array_length(p_item_ids, 1) then raise exception 'Item not found'; end if;
  for v_item in select * from items where id = any(p_item_ids) loop
    -- reserve, then mark sold, flagging other channels for delisting
    update items set status = 'reserved', reserved_at = now() where id = v_item.id;
    update items set status = 'sold', sold_price = v_item.price, sold_channel = 'Website', sold_at = now(),
      delist_needed = coalesce((select jsonb_agg(c) from jsonb_array_elements_text(v_item.channels) c where c <> 'Website'), '[]') where id = v_item.id;
    insert into orders (item_id, customer_name, contact, total, channel, status, paid_at)
      values (v_item.id, p_name, p_contact || case when p_delivery = 'ship' then ' (ship)' else ' (pickup)' end, v_item.price, 'Website', 'paid', now())
      returning order_number into v_no;
    v_orders := v_orders || v_no; v_total := v_total + v_item.price;
  end loop;
  return jsonb_build_object('orders', v_orders, 'total', v_total, 'test', true);
end $$;
revoke all on function public.checkout_test(uuid[], text, text, text) from public;
grant execute on function public.checkout_test(uuid[], text, text, text) to anon, authenticated;

-- ---------- Connected Apps launcher tiles (Liz can add / edit / reorder / hide) ----------
create table if not exists public.app_tiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  url text not null check (url ~* '^https?://' or url like '/%' or url like '%.html%'),
  icon text default '🔗', channel text, status text default 'manual' check (status in ('connected','off','setup','manual','assisted')),
  note text default '', sort int not null default 100, hidden boolean not null default false,
  created_at timestamptz default now()
);
alter table public.app_tiles enable row level security;
create policy "admin manages app tiles" on public.app_tiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- "Pending from you" manual tasks (auto tasks are computed in the app) ----------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  who text not null default 'Either' check (who in ('Liz','Gerard','Either')),
  title text not null check (char_length(title) between 1 and 160), why text default '',
  action_label text default '', action_url text default '',
  done boolean not null default false, created_at timestamptz default now()
);
alter table public.tasks enable row level security;
create policy "admin manages tasks" on public.tasks for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- AI draft confidence (low-confidence drafts show up as a to-do until Liz checks them)
alter table public.items add column if not exists draft_confidence numeric;

alter publication supabase_realtime add table public.app_tiles, public.tasks;
