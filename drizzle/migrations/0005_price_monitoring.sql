-- Daily price monitoring: scheduled runs, logs, and failure alerts.
-- Accepted price and stock updates still go through public.prices.
-- Requires 0002 (prices.last_checked_at and price_history).

begin;

alter table public.vendors
  add column catalog_url text,
  add column crawl_extractor text not null default 'firecrawl';

alter table public.vendors
  add constraint vendors_catalog_url_chk
    check (catalog_url is null or (char_length(catalog_url) <= 2000 and catalog_url ~ '^https://')),
  add constraint vendors_crawl_extractor_chk
    check (crawl_extractor in ('firecrawl', 'playwright'));

comment on column public.vendors.catalog_url is
  'Https page the daily scan reads. When empty, the scan uses website.';
comment on column public.vendors.crawl_extractor is
  'firecrawl reads the page as text. playwright is used when the page needs a browser.';

create or replace function public.record_price_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coupon text;
  v_percent numeric(5,2);
  v_source text;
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

  v_source := coalesce(nullif(current_setting('app.price_source', true), ''), 'app');
  if v_source not in ('manual', 'sync', 'app', 'backfill') then
    v_source := 'app';
  end if;

  insert into public.price_history (
    price_id, list_price, effective_price, in_stock,
    coupon_code, coupon_percent, source, observed_at
  ) values (
    new.id, new.price, new.price, new.in_stock,
    v_coupon, v_percent, v_source, clock_timestamp()
  );
  return new;
end;
$$;

create or replace function public.apply_crawled_offer(
  _price_id uuid,
  _price numeric,
  _in_stock boolean,
  _set_stock boolean
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('app.price_source', 'sync', true);
  if _set_stock then
    update public.prices
    set price = _price,
        in_stock = _in_stock,
        last_checked_at = clock_timestamp(),
        updated_at = clock_timestamp()
    where id = _price_id;
  else
    update public.prices
    set price = _price,
        last_checked_at = clock_timestamp(),
        updated_at = clock_timestamp()
    where id = _price_id;
  end if;
  if not found then
    raise exception 'offer not found' using errcode = 'P0002';
  end if;
end;
$$;

comment on function public.apply_crawled_offer(uuid, numeric, boolean, boolean) is
  'Service-role price and stock write. Sets history source to sync in the same transaction.';

revoke all on function public.apply_crawled_offer(uuid, numeric, boolean, boolean) from public, anon, authenticated;
grant execute on function public.apply_crawled_offer(uuid, numeric, boolean, boolean) to service_role;

create table public.crawl_schedules (
  id text primary key,
  enabled boolean not null default true,
  run_hour_utc smallint not null default 0,
  last_enqueued_on date,
  updated_at timestamptz not null default now(),
  constraint crawl_schedules_hour_chk check (run_hour_utc between 0 and 23)
);

insert into public.crawl_schedules (id, enabled, run_hour_utc)
values ('daily', true, 0);

comment on table public.crawl_schedules is
  'One daily job. The host calls /api/cron/crawl; the first call at or after run_hour_utc queues active vendors.';

create table public.crawl_runs (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  scan_date date not null,
  status text not null default 'queued',
  attempt integer not null default 1,
  extractor text not null,
  pages_attempted integer not null default 0,
  pages_ok integer not null default 0,
  error_class text,
  error_detail text,
  apify_run_id text,
  next_retry_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  constraint crawl_runs_status_chk
    check (status in ('queued', 'running', 'success', 'partial', 'failed', 'retrying')),
  constraint crawl_runs_attempt_chk check (attempt between 1 and 3),
  constraint crawl_runs_extractor_chk check (extractor in ('firecrawl', 'playwright')),
  constraint crawl_runs_pages_chk
    check (pages_attempted >= 0 and pages_ok >= 0 and pages_ok <= pages_attempted),
  constraint crawl_runs_error_class_chk
    check (
      error_class is null
      or error_class in (
        'fetch_timeout', 'fetch_blocked', 'parse_empty', 'parse_ambiguous',
        'stock_unknown', 'match_unresolved', 'price_jump', 'currency',
        'apply_error', 'config_missing'
      )
    ),
  constraint crawl_runs_error_detail_chk
    check (error_detail is null or char_length(error_detail) <= 1000),
  constraint crawl_runs_attempt_unique unique (vendor_id, scan_date, attempt)
);

create index crawl_runs_due_idx
  on public.crawl_runs (status, next_retry_at, created_at);

create index crawl_runs_vendor_date_idx
  on public.crawl_runs (vendor_id, scan_date desc);

create table public.crawl_logs (
  id bigint generated always as identity primary key,
  run_id uuid not null references public.crawl_runs (id) on delete cascade,
  level text not null,
  event text not null,
  message text not null,
  source_url text,
  created_at timestamptz not null default now(),
  constraint crawl_logs_level_chk check (level in ('info', 'warn', 'error')),
  constraint crawl_logs_event_chk check (char_length(event) between 1 and 40),
  constraint crawl_logs_message_chk check (char_length(message) between 1 and 500),
  constraint crawl_logs_url_chk check (source_url is null or char_length(source_url) <= 2000)
);

create index crawl_logs_run_idx
  on public.crawl_logs (run_id, id);

create table public.crawl_observations (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.crawl_runs (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  source_url text,
  product_name text,
  size_label text,
  pack_count integer,
  price numeric(12,2),
  currency char(3),
  in_stock boolean,
  stock_signal text,
  match_method text,
  match_score numeric(4,3),
  price_id uuid references public.prices (id) on delete set null,
  action text not null,
  error_class text,
  created_at timestamptz not null default now(),
  constraint crawl_observations_action_chk
    check (action in ('update', 'unchanged', 'hold')),
  constraint crawl_observations_signal_chk
    check (stock_signal is null or stock_signal in ('in_stock', 'out_of_stock', 'unknown')),
  constraint crawl_observations_method_chk
    check (match_method is null or match_method in ('url', 'name')),
  constraint crawl_observations_score_chk
    check (match_score is null or (match_score >= 0 and match_score <= 1)),
  constraint crawl_observations_pack_chk
    check (pack_count is null or pack_count > 0),
  constraint crawl_observations_error_class_chk
    check (
      error_class is null
      or error_class in (
        'fetch_timeout', 'fetch_blocked', 'parse_empty', 'parse_ambiguous',
        'stock_unknown', 'match_unresolved', 'price_jump', 'currency',
        'apply_error', 'config_missing'
      )
    )
);

create index crawl_observations_run_idx
  on public.crawl_observations (run_id, created_at);

create table public.crawl_alerts (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.crawl_runs (id) on delete set null,
  vendor_id uuid references public.vendors (id) on delete cascade,
  severity text not null,
  alert_class text not null,
  message text not null,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by uuid,
  constraint crawl_alerts_severity_chk check (severity in ('warning', 'critical')),
  constraint crawl_alerts_class_chk check (char_length(alert_class) between 1 and 40),
  constraint crawl_alerts_message_chk check (char_length(message) between 1 and 500)
);

create index crawl_alerts_open_idx
  on public.crawl_alerts (created_at desc)
  where acknowledged_at is null;

alter table public.crawl_schedules enable row level security;
alter table public.crawl_runs enable row level security;
alter table public.crawl_logs enable row level security;
alter table public.crawl_observations enable row level security;
alter table public.crawl_alerts enable row level security;

create policy "admin read crawl schedule" on public.crawl_schedules
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "admin read crawl runs" on public.crawl_runs
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "admin read crawl logs" on public.crawl_logs
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "admin read crawl observations" on public.crawl_observations
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "admin read crawl alerts" on public.crawl_alerts
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

grant select on public.crawl_schedules, public.crawl_runs, public.crawl_logs, public.crawl_observations, public.crawl_alerts to authenticated;
grant all on public.crawl_schedules, public.crawl_runs, public.crawl_logs, public.crawl_observations, public.crawl_alerts to service_role;
grant usage, select on sequence public.crawl_logs_id_seq to service_role;

commit;
