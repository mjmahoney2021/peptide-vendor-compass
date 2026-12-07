-- Reverses drizzle/migrations/0002_production_schema.sql.
-- Run only after that migration has committed.
-- Does not delete products, vendors, prices, blog posts, role rows, or clicks.
-- If any click has a null price_id, the script stops and commits nothing.
-- Reattach those rows to a price, or archive them, then run this again.

begin;

drop view if exists public.affiliate_clicks;
drop view if exists public.prices_public;

drop trigger if exists prices_record_history on public.prices;
drop trigger if exists clicks_fill_targets on public.clicks;
drop trigger if exists price_history_append_only on public.price_history;

drop function if exists public.record_price_history();
drop function if exists public.fill_click_targets();
drop function if exists public.reject_price_history_mutation();

drop table if exists public.price_alerts;
drop table if exists public.email_subscribers;
drop table if exists public.vendor_scores;
drop table if exists public.coa_documents;

-- prices.batch_id points at batches, so the column goes before the table.
alter table public.prices drop column if exists batch_id;

drop table if exists public.batches;
drop table if exists public.laboratories;
drop table if exists public.price_history;

do $$
declare
  orphan_count integer;
begin
  select count(*) into orphan_count from public.clicks where price_id is null;
  if orphan_count > 0 then
    raise exception
      'Rollback stopped: % click rows have a null price_id and cannot return to the old NOT NULL column. No changes were committed.',
      orphan_count;
  end if;
end $$;

drop index if exists public.clicks_vendor_created_idx;
drop index if exists public.clicks_product_created_idx;

alter table public.clicks drop constraint if exists clicks_price_id_fkey;
alter table public.clicks alter column price_id set not null;
alter table public.clicks
  add constraint clicks_price_id_fkey
  foreign key (price_id) references public.prices (id) on delete cascade;

alter table public.clicks
  drop column if exists vendor_id,
  drop column if exists product_id,
  drop column if exists utm_source,
  drop column if exists utm_medium,
  drop column if exists utm_campaign,
  drop column if exists utm_content,
  drop column if exists user_agent_hash;

drop index if exists public.prices_offer_unique;
drop index if exists public.prices_compare_idx;
drop index if exists public.prices_last_checked_idx;
drop index if exists public.products_published_name_idx;
drop index if exists public.vendors_active_name_idx;
drop index if exists public.blog_posts_published_idx;

alter table public.prices
  drop column if exists size_mg,
  drop column if exists pack_count,
  drop column if exists currency,
  drop column if exists last_checked_at,
  drop column if exists list_price,
  drop column if exists size_label;

alter table public.vendors
  drop constraint if exists vendors_coupon_percent_chk;

alter table public.vendors
  drop column if exists shipping_flat,
  drop column if exists free_shipping_at,
  drop column if exists coupon_percent,
  drop column if exists is_active,
  drop column if exists listed_at,
  drop column if exists updated_at;

alter table public.products
  drop constraint if exists products_form_chk;

alter table public.products
  drop column if exists form,
  drop column if exists published,
  drop column if exists updated_at;

alter table public.blog_posts
  drop column if exists updated_at;

-- The first-account admin trigger stays off. Assign admins with a manual user_roles insert.
-- Existing admin rows are untouched.

commit;
