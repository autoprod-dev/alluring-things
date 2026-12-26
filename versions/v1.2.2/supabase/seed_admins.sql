-- Make Liz and Gerard admins (run once, after creating their logins in Auth > Users > "Add user" with a password; no invite email needed).
insert into public.admins (user_id)
select id from auth.users where lower(email) in (lower('LIZ_EMAIL_HERE'), lower('GERARD_EMAIL_HERE'))
on conflict do nothing;
