-- Reverses drizzle/migrations/0005_price_monitoring.sql.
-- Drops crawler jobs, logs, and alerts. Catalog prices and price_history stay.

begin;

drop policy if exists "admin read crawl alerts" on public.crawl_alerts;
drop policy if exists "admin read crawl observations" on public.crawl_observations;
drop policy if exists "admin read crawl logs" on public.crawl_logs;
drop policy if exists "admin read crawl runs" on public.crawl_runs;
drop policy if exists "admin read crawl schedule" on public.crawl_schedules;

drop table if exists public.crawl_alerts;
drop table if exists public.crawl_observations;
drop table if exists public.crawl_logs;
drop table if exists public.crawl_runs;
drop table if exists public.crawl_schedules;

drop function if exists public.apply_crawled_offer(uuid, numeric, boolean, boolean);

create or replace function public.record_price_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coupon text;
  v_percent numeric(5,2);
begin
  if tg_op = 'UPDATE'
     and new.price is not distinct from old.price
     and new.in_stock is not distinct from old.in_stock
     and new.size is not distinct from old.size
     and new.pack_count is not distinct from old.pack_count then
    return new;
  end if;

  select coupon_code, coupon_percent
  into v_coupon, v_percent
  from public.vendors
  where id = new.vendor_id;

  insert into public.price_history (
    price_id, list_price, effective_price, in_stock,
    coupon_code, coupon_percent, source, observed_at
  ) values (
    new.id, new.price, new.price, new.in_stock,
    v_coupon, v_percent, 'app', clock_timestamp()
  );
  return new;
end;
$$;

alter table public.vendors drop constraint if exists vendors_catalog_url_chk;
alter table public.vendors drop constraint if exists vendors_crawl_extractor_chk;
alter table public.vendors drop column if exists catalog_url;
alter table public.vendors drop column if exists crawl_extractor;

commit;
