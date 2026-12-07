-- Reverses drizzle/migrations/0009_launch_lockdown.sql.
-- The first-account admin trigger stays off. Restoring it would reopen public signup promotion.
-- Catalog rows are not deleted.

begin;

revoke all on public.alert_signup_attempts from service_role;
drop table if exists public.alert_signup_attempts;

alter table public.clicks drop constraint if exists clicks_request_path_len;
alter table public.clicks drop column if exists request_path;

grant select on table public.prices to anon, authenticated;

commit;
