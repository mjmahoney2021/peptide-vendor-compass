-- Reverses drizzle/migrations/0007_featured_vendors.sql.
-- Drops the sponsored placement flag. Vendor rows stay.

begin;

drop index if exists public.vendors_featured_idx;
alter table public.vendors drop column if exists featured;

commit;
