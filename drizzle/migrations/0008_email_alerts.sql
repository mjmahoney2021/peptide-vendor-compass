-- Email alerts are confirmed before any price or lab-report message is sent.
-- Existing catalog rows are unchanged.

begin;

create table if not exists public.alert_subscriptions (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  product_id uuid references public.products (id) on delete cascade,
  vendor_id uuid references public.vendors (id) on delete cascade,
  price_drops boolean not null default true,
  new_coas boolean not null default true,
  status text not null default 'pending',
  confirm_token_hash text,
  confirm_expires_at timestamptz,
  confirmed_at timestamptz,
  unsubscribe_token text not null,
  unsubscribed_at timestamptz,
  last_email_at timestamptz,
  created_at timestamptz not null default now(),
  constraint alert_subscriptions_email_check check (
    email = lower(email)
    and char_length(email) between 6 and 254
    and email ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'
  ),
  constraint alert_subscriptions_target_check check (num_nonnulls(product_id, vendor_id) = 1),
  constraint alert_subscriptions_channel_check check (price_drops or new_coas),
  constraint alert_subscriptions_status_check check (status in ('pending', 'active', 'unsubscribed'))
);

create unique index if not exists alert_subscriptions_email_product_idx
  on public.alert_subscriptions (lower(email), product_id)
  where product_id is not null;

create unique index if not exists alert_subscriptions_email_vendor_idx
  on public.alert_subscriptions (lower(email), vendor_id)
  where vendor_id is not null;

create unique index if not exists alert_subscriptions_confirm_hash_idx
  on public.alert_subscriptions (confirm_token_hash)
  where confirm_token_hash is not null;

create unique index if not exists alert_subscriptions_unsubscribe_idx
  on public.alert_subscriptions (unsubscribe_token);

create index if not exists alert_subscriptions_active_idx
  on public.alert_subscriptions (created_at)
  where status = 'active';

create table if not exists public.alert_deliveries (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.alert_subscriptions (id) on delete cascade,
  kind text not null,
  dedupe_key text not null,
  to_email text not null,
  subject text not null,
  body text not null,
  status text not null default 'held',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  constraint alert_deliveries_kind_check check (kind in ('price_drop', 'new_coa')),
  constraint alert_deliveries_status_check check (status in ('sent', 'failed', 'held')),
  constraint alert_deliveries_dedupe_unique unique (subscription_id, dedupe_key)
);

create index if not exists alert_deliveries_retry_idx
  on public.alert_deliveries (created_at)
  where status in ('held', 'failed');

create table if not exists public.alert_dispatch (
  id text primary key,
  cursor_at timestamptz not null,
  updated_at timestamptz not null default now()
);

insert into public.alert_dispatch (id, cursor_at)
values ('main', now())
on conflict (id) do nothing;

alter table public.alert_subscriptions enable row level security;
alter table public.alert_deliveries enable row level security;
alter table public.alert_dispatch enable row level security;

drop policy if exists "admin read alert subscriptions" on public.alert_subscriptions;
create policy "admin read alert subscriptions" on public.alert_subscriptions
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin read alert deliveries" on public.alert_deliveries;
create policy "admin read alert deliveries" on public.alert_deliveries
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

revoke all on public.alert_subscriptions from public, anon;
revoke all on public.alert_deliveries from public, anon;
revoke all on public.alert_dispatch from public, anon, authenticated;

grant select on public.alert_subscriptions, public.alert_deliveries to authenticated;
grant all on public.alert_subscriptions, public.alert_deliveries, public.alert_dispatch to service_role;

commit;
