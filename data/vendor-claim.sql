-- Shop claims and sponsored payment notes.
-- Does not change prices, coupons, or the Featured flag.
-- Run once in the Lovable SQL editor. Safe to run again.

begin;

create table if not exists public.vendor_applications (
  id uuid primary key default gen_random_uuid(),
  shop_name text not null,
  website text not null,
  whatsapp text not null,
  coupon_code text,
  certificate_url text,
  note text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  constraint vendor_applications_status_check check (status in ('pending', 'accepted', 'rejected')),
  constraint vendor_applications_website_https check (website ~ '^https://'),
  constraint vendor_applications_certificate_https check (certificate_url is null or certificate_url ~ '^https://')
);

create table if not exists public.vendor_sponsorships (
  vendor_id uuid primary key references public.vendors (id) on delete cascade,
  payment_url text,
  sponsored_until date,
  dashboard_token text,
  updated_at timestamptz not null default now(),
  constraint vendor_sponsorships_payment_https check (payment_url is null or payment_url ~ '^https://'),
  constraint vendor_sponsorships_token_check check (dashboard_token is null or dashboard_token ~ '^[a-f0-9]{32}$')
);

create unique index if not exists vendor_sponsorships_token_idx
  on public.vendor_sponsorships (dashboard_token)
  where dashboard_token is not null;

alter table public.vendor_applications enable row level security;
alter table public.vendor_sponsorships enable row level security;

grant select, update on public.vendor_applications to authenticated;
grant select, insert, update on public.vendor_sponsorships to authenticated;
grant all on public.vendor_applications, public.vendor_sponsorships to service_role;

drop policy if exists "admin read vendor applications" on public.vendor_applications;
create policy "admin read vendor applications"
  on public.vendor_applications for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin update vendor applications" on public.vendor_applications;
create policy "admin update vendor applications"
  on public.vendor_applications for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin read vendor sponsorships" on public.vendor_sponsorships;
create policy "admin read vendor sponsorships"
  on public.vendor_sponsorships for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin insert vendor sponsorships" on public.vendor_sponsorships;
create policy "admin insert vendor sponsorships"
  on public.vendor_sponsorships for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin update vendor sponsorships" on public.vendor_sponsorships;
create policy "admin update vendor sponsorships"
  on public.vendor_sponsorships for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

commit;
