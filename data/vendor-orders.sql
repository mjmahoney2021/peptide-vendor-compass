-- Orders that used a shop code, reported by checkout or pasted in Admin.
-- Does not change prices, clicks, or coupons.
-- Run once in the Lovable SQL editor. Safe to run again.

begin;

create table if not exists public.vendor_order_keys (
  vendor_id uuid primary key references public.vendors (id) on delete cascade,
  report_token text not null,
  created_at timestamptz not null default now(),
  constraint vendor_order_keys_token_check check (report_token ~ '^[a-f0-9]{32}$')
);

create unique index if not exists vendor_order_keys_token_idx
  on public.vendor_order_keys (report_token);

create table if not exists public.vendor_orders (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  external_order_id text not null,
  coupon_code text not null,
  product_total numeric(14, 2) not null,
  currency text not null default 'COP',
  ordered_at date not null,
  source text not null default 'shop',
  created_at timestamptz not null default now(),
  constraint vendor_orders_total_check check (product_total >= 0 and product_total <= 1000000000),
  constraint vendor_orders_currency_check check (currency in ('COP', 'USD')),
  constraint vendor_orders_source_check check (source in ('shop', 'import')),
  constraint vendor_orders_id_check check (external_order_id ~ '^[A-Za-z0-9-]{1,40}$'),
  constraint vendor_orders_code_check check (coupon_code ~ '^[A-Za-z0-9-]{2,32}$'),
  constraint vendor_orders_unique unique (vendor_id, external_order_id)
);

create index if not exists vendor_orders_vendor_date_idx
  on public.vendor_orders (vendor_id, ordered_at desc);

alter table public.vendor_order_keys enable row level security;
alter table public.vendor_orders enable row level security;

grant select, insert, update, delete on public.vendor_order_keys to authenticated;
grant select, insert, update, delete on public.vendor_orders to authenticated;
grant all on public.vendor_order_keys, public.vendor_orders to service_role;

drop policy if exists "admin read vendor order keys" on public.vendor_order_keys;
create policy "admin read vendor order keys"
  on public.vendor_order_keys for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin insert vendor order keys" on public.vendor_order_keys;
create policy "admin insert vendor order keys"
  on public.vendor_order_keys for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin update vendor order keys" on public.vendor_order_keys;
create policy "admin update vendor order keys"
  on public.vendor_order_keys for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin read vendor orders" on public.vendor_orders;
create policy "admin read vendor orders"
  on public.vendor_orders for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin insert vendor orders" on public.vendor_orders;
create policy "admin insert vendor orders"
  on public.vendor_orders for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin update vendor orders" on public.vendor_orders;
create policy "admin update vendor orders"
  on public.vendor_orders for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin delete vendor orders" on public.vendor_orders;
create policy "admin delete vendor orders"
  on public.vendor_orders for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

commit;
