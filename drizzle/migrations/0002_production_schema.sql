-- Production catalog schema.
-- Additive only: no DELETE, TRUNCATE, or rename of columns the app already reads.
-- Existing names kept for the current UI and redirect:
--   prices.price, prices.size, prices.affiliate_url, public.clicks
-- New canonical names are generated columns (list_price, size_label)
-- and the view public.affiliate_clicks.

begin;

-- Stop granting admin to whoever signs up first. Existing role rows stay.
drop trigger if exists on_auth_user_first_admin on auth.users;
revoke all on function public.handle_first_admin() from public, anon, authenticated;

alter table public.products
  add column form text not null default 'vial',
  add column published boolean not null default true,
  add column updated_at timestamptz not null default now();

alter table public.products
  add constraint products_form_chk
  check (form in ('vial', 'kit', 'spray', 'capsule', 'liquid'));

update public.products set updated_at = created_at;

alter table public.vendors
  add column shipping_flat numeric(10,2),
  add column free_shipping_at numeric(10,2),
  add column coupon_percent numeric(5,2),
  add column is_active boolean not null default true,
  add column listed_at timestamptz,
  add column updated_at timestamptz not null default now();

alter table public.vendors
  add constraint vendors_coupon_percent_chk
  check (coupon_percent is null or (coupon_percent >= 0 and coupon_percent <= 100));

update public.vendors
set listed_at = created_at,
    updated_at = created_at;

alter table public.vendors alter column listed_at set not null;

alter table public.blog_posts
  add column updated_at timestamptz not null default now();

update public.blog_posts set updated_at = coalesce(published_at, now());

create table public.laboratories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  website text not null default '',
  accreditation text,
  country text,
  created_at timestamptz not null default now()
);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete restrict,
  product_id uuid not null references public.products (id) on delete restrict,
  lot_code text not null,
  size_label text,
  manufactured_on date,
  expires_on date,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  constraint batches_status_chk check (status in ('active', 'superseded', 'recalled')),
  constraint batches_lot_unique unique (vendor_id, product_id, lot_code)
);

create table public.coa_documents (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete cascade,
  laboratory_id uuid not null references public.laboratories (id) on delete restrict,
  document_url text not null,
  issued_on date not null,
  identification boolean not null default false,
  net_content boolean not null default false,
  net_content_pct numeric(6,2),
  net_purity boolean not null default false,
  net_purity_pct numeric(6,2),
  endotoxin boolean not null default false,
  sterility_points numeric(2,1) not null default 0,
  heavy_metals boolean not null default false,
  conformity boolean not null default false,
  fentanyl_screen boolean not null default false,
  created_at timestamptz not null default now(),
  constraint coa_documents_sterility_chk check (sterility_points in (0, 0.5, 1))
);

create table public.vendor_scores (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  source_coa_id uuid references public.coa_documents (id) on delete set null,
  score numeric(3,1) not null,
  fentanyl_plus boolean not null default false,
  identification boolean not null default false,
  net_content boolean not null default false,
  net_purity boolean not null default false,
  endotoxin boolean not null default false,
  sterility_points numeric(2,1) not null default 0,
  heavy_metals boolean not null default false,
  conformity boolean not null default false,
  method_version text not null default 'v1',
  scored_at timestamptz not null default now(),
  constraint vendor_scores_score_chk check (score >= 0 and score <= 7),
  constraint vendor_scores_sterility_chk check (sterility_points in (0, 0.5, 1))
);

comment on table public.vendor_scores is
  'Append-only. Current score is the latest row per vendor. score is the 0-7 sum; fentanyl_plus is a bonus flag.';

alter table public.prices
  add column batch_id uuid references public.batches (id) on delete set null,
  add column size_mg numeric(12,3),
  add column pack_count integer not null default 1,
  add column currency char(3) not null default 'USD',
  add column last_checked_at timestamptz,
  add column list_price numeric(12,2) generated always as (price) stored,
  add column size_label text generated always as (size) stored;

alter table public.prices
  add constraint prices_pack_count_chk check (pack_count > 0);

update public.prices
set
  size_mg = (regexp_match(size, '^([0-9]+(?:\.[0-9]+)?)\s*mg$', 'i'))[1]::numeric,
  last_checked_at = updated_at
where true;

update public.prices
set last_checked_at = updated_at
where last_checked_at is null;

alter table public.prices alter column last_checked_at set not null;

do $$
declare
  dup_count integer;
begin
  select count(*) into dup_count
  from (
    select 1
    from public.prices
    group by vendor_id, product_id, size, pack_count
    having count(*) > 1
  ) d;
  if dup_count > 0 then
    raise exception
      'Refusing unique offer index: % duplicate (vendor, product, size, pack) groups. No data was committed.',
      dup_count;
  end if;
end $$;

create unique index prices_offer_unique
  on public.prices (vendor_id, product_id, size, pack_count);

create index prices_compare_idx
  on public.prices (product_id, in_stock, price);

create index prices_last_checked_idx
  on public.prices (last_checked_at);

create index products_published_name_idx
  on public.products (name)
  where published;

create index vendors_active_name_idx
  on public.vendors (name)
  where is_active;

create index batches_product_status_idx
  on public.batches (product_id, status);

create index coa_documents_batch_issued_idx
  on public.coa_documents (batch_id, issued_on desc);

create index coa_documents_laboratory_idx
  on public.coa_documents (laboratory_id);

create index vendor_scores_vendor_scored_idx
  on public.vendor_scores (vendor_id, scored_at desc);

create index blog_posts_published_idx
  on public.blog_posts (published_at desc)
  where published;

create table public.price_history (
  id bigint generated always as identity primary key,
  price_id uuid not null references public.prices (id) on delete cascade,
  list_price numeric(12,2) not null,
  effective_price numeric(12,2) not null,
  in_stock boolean not null,
  coupon_code text,
  coupon_percent numeric(5,2),
  source text not null,
  observed_at timestamptz not null default now(),
  constraint price_history_source_chk
    check (source in ('manual', 'sync', 'app', 'backfill')),
  constraint price_history_coupon_percent_chk
    check (coupon_percent is null or (coupon_percent >= 0 and coupon_percent <= 100))
);

comment on table public.price_history is
  'Append-only. effective_price equals the sticker price until coupon math is applied in the app.';

insert into public.price_history (
  price_id, list_price, effective_price, in_stock,
  coupon_code, coupon_percent, source, observed_at
)
select
  p.id, p.price, p.price, p.in_stock,
  v.coupon_code, v.coupon_percent, 'backfill', p.updated_at
from public.prices p
join public.vendors v on v.id = p.vendor_id;

create index price_history_price_observed_idx
  on public.price_history (price_id, observed_at desc);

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

revoke all on function public.record_price_history() from public, anon;
grant execute on function public.record_price_history() to authenticated, service_role;

create trigger prices_record_history
after insert or update of price, in_stock, size, pack_count
on public.prices
for each row
execute function public.record_price_history();

-- Reject UPDATE and DELETE, including from the table owner, so a later write cannot replace a past price.
create or replace function public.reject_price_history_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'price_history is append-only' using errcode = '55000';
end;
$$;

revoke all on function public.reject_price_history_mutation() from public, anon, authenticated;

create trigger price_history_append_only
before update or delete on public.price_history
for each row
execute function public.reject_price_history_mutation();

-- Keep public.clicks so the redirect and admin query keep working.
-- vendor_id and product_id are copied at insert time and set null if the
-- parent row is deleted, so an admin delete still succeeds and the click remains.
alter table public.clicks
  add column vendor_id uuid references public.vendors (id) on delete set null,
  add column product_id uuid references public.products (id) on delete set null,
  add column utm_source text,
  add column utm_medium text,
  add column utm_campaign text,
  add column utm_content text,
  add column user_agent_hash text;

update public.clicks c
set vendor_id = p.vendor_id,
    product_id = p.product_id
from public.prices p
where p.id = c.price_id;

do $$
declare
  cname text;
begin
  select con.conname into cname
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace nsp on nsp.oid = rel.relnamespace
  join pg_class frel on frel.oid = con.confrelid
  where nsp.nspname = 'public'
    and rel.relname = 'clicks'
    and con.contype = 'f'
    and frel.relname = 'prices';

  if cname is null then
    raise exception 'clicks foreign key to prices was not found; migration stopped.';
  end if;

  execute format('alter table public.clicks drop constraint %I', cname);
end $$;

alter table public.clicks alter column price_id drop not null;

alter table public.clicks
  add constraint clicks_price_id_fkey
  foreign key (price_id) references public.prices (id) on delete set null;

create index clicks_vendor_created_idx
  on public.clicks (vendor_id, created_at desc);

create index clicks_product_created_idx
  on public.clicks (product_id, created_at desc);

create or replace function public.fill_click_targets()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.price_id is not null and (new.vendor_id is null or new.product_id is null) then
    select p.vendor_id, p.product_id
    into new.vendor_id, new.product_id
    from public.prices p
    where p.id = new.price_id;
  end if;
  return new;
end;
$$;

revoke all on function public.fill_click_targets() from public, anon, authenticated;
grant execute on function public.fill_click_targets() to service_role;

create trigger clicks_fill_targets
before insert on public.clicks
for each row
execute function public.fill_click_targets();

create view public.affiliate_clicks
with (security_invoker = true) as
select
  id,
  price_id,
  vendor_id,
  product_id,
  referrer,
  utm_source,
  utm_medium,
  utm_campaign,
  utm_content,
  user_agent_hash,
  created_at
from public.clicks;

comment on view public.affiliate_clicks is
  'Read model over public.clicks. Inserts stay on clicks so the existing redirect keeps working.';

create view public.prices_public
with (security_invoker = true) as
select
  id,
  product_id,
  vendor_id,
  batch_id,
  size,
  size_label,
  size_mg,
  pack_count,
  currency,
  price,
  list_price,
  in_stock,
  updated_at,
  last_checked_at
from public.prices;

comment on view public.prices_public is
  'Public price rows without affiliate_url.';

create table public.email_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  status text not null default 'pending',
  confirm_token_hash text,
  source text,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint email_subscribers_status_chk
    check (status in ('pending', 'confirmed', 'unsubscribed'))
);

create unique index email_subscribers_email_key
  on public.email_subscribers (lower(email));

create index email_subscribers_status_idx
  on public.email_subscribers (status);

create table public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  subscriber_id uuid references public.email_subscribers (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  vendor_id uuid references public.vendors (id) on delete cascade,
  size_label text,
  alert_kind text not null,
  threshold_price numeric(12,2),
  is_active boolean not null default true,
  last_notified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint price_alerts_owner_chk
    check (user_id is not null or subscriber_id is not null),
  constraint price_alerts_kind_chk
    check (alert_kind in ('below_price', 'any_drop', 'back_in_stock')),
  constraint price_alerts_threshold_chk
    check (alert_kind <> 'below_price' or threshold_price is not null)
);

create index price_alerts_product_active_idx
  on public.price_alerts (product_id)
  where is_active;

create index price_alerts_user_idx
  on public.price_alerts (user_id)
  where user_id is not null;

create index price_alerts_subscriber_idx
  on public.price_alerts (subscriber_id)
  where subscriber_id is not null;

-- Row level security. Catalog reads match the existing public tables.
alter table public.laboratories enable row level security;
alter table public.batches enable row level security;
alter table public.coa_documents enable row level security;
alter table public.vendor_scores enable row level security;
alter table public.price_history enable row level security;
alter table public.email_subscribers enable row level security;
alter table public.price_alerts enable row level security;

grant select on public.laboratories, public.batches, public.coa_documents, public.vendor_scores, public.price_history
  to anon, authenticated;
grant insert, update, delete on public.laboratories, public.batches, public.coa_documents, public.vendor_scores
  to authenticated;
grant all on public.laboratories, public.batches, public.coa_documents, public.vendor_scores
  to service_role;
grant select, insert on public.price_history to service_role;

grant select on public.prices_public to anon, authenticated;
grant select on public.affiliate_clicks to authenticated;
grant all on public.prices_public, public.affiliate_clicks to service_role;

grant select, insert, update, delete on public.email_subscribers, public.price_alerts to authenticated;
grant all on public.email_subscribers, public.price_alerts to service_role;

grant usage, select on sequence public.price_history_id_seq to service_role;

create policy "read laboratories" on public.laboratories
  for select to anon, authenticated using (true);
create policy "admin ins laboratories" on public.laboratories
  for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin upd laboratories" on public.laboratories
  for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin del laboratories" on public.laboratories
  for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "read batches" on public.batches
  for select to anon, authenticated using (true);
create policy "admin ins batches" on public.batches
  for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin upd batches" on public.batches
  for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin del batches" on public.batches
  for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "read coa documents" on public.coa_documents
  for select to anon, authenticated using (true);
create policy "admin ins coa documents" on public.coa_documents
  for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin upd coa documents" on public.coa_documents
  for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin del coa documents" on public.coa_documents
  for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "read vendor scores" on public.vendor_scores
  for select to anon, authenticated using (true);
create policy "admin ins vendor scores" on public.vendor_scores
  for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin upd vendor scores" on public.vendor_scores
  for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin del vendor scores" on public.vendor_scores
  for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "read price history" on public.price_history
  for select to anon, authenticated using (true);

create policy "admin read subscribers" on public.email_subscribers
  for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin ins subscribers" on public.email_subscribers
  for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin upd subscribers" on public.email_subscribers
  for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin del subscribers" on public.email_subscribers
  for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "read own alerts" on public.price_alerts
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.has_role((select auth.uid()), 'admin'))
  );
create policy "insert own alerts" on public.price_alerts
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "update own alerts" on public.price_alerts
  for update to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.has_role((select auth.uid()), 'admin'))
  );
create policy "delete own alerts" on public.price_alerts
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.has_role((select auth.uid()), 'admin'))
  );

commit;
