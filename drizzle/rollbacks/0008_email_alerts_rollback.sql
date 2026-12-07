-- Reverses drizzle/migrations/0008_email_alerts.sql.
-- Refuses to drop the tables while any subscription row exists.

begin;

do $$
begin
  if to_regclass('public.alert_subscriptions') is not null
     and exists (select 1 from public.alert_subscriptions) then
    raise exception 'Refusing to drop alert tables while subscriptions exist';
  end if;
end $$;

drop table if exists public.alert_deliveries;
drop table if exists public.alert_subscriptions;
drop table if exists public.alert_dispatch;

commit;
