-- Demo pieces flag + public shop settings (delivery options) + add-admin support
alter table public.items add column if not exists is_demo boolean not null default false;
grant select (is_demo) on public.items to anon;

grant select on public.settings to anon;
create policy "public reads shop settings" on public.settings for select to anon using (key in ('delivery'));
insert into public.settings (key, value) values ('delivery', '{"pickup":{"label":"Pick-up in Sydney (by appointment)","fee":0},"ship":{"label":"Express insured shipping (Australia)","fee":15}}') on conflict do nothing;
