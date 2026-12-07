-- Featured vendors are a sponsored homepage placement.
-- Existing vendor rows stay unfeatured.

begin;

alter table public.vendors
  add column if not exists featured boolean not null default false;

comment on column public.vendors.featured is
  'Sponsored homepage placement. Price order and vendor scores are independent of this flag.';

create index if not exists vendors_featured_idx
  on public.vendors (name)
  where featured;

commit;
