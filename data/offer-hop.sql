-- Shop visit links record a click and read the destination with the public key.
-- The hosted site still injects the old service-role key, so the hop cannot use it.
-- Run once in the Supabase SQL editor. Safe to run again.
-- Does not change prices, shops, or existing clicks.

begin;

create or replace function public.record_public_click(
  offer_id uuid,
  referrer text,
  request_path text,
  user_agent_hash text
)
returns table (
  affiliate_url text,
  product_id uuid,
  vendor_id uuid,
  coupon_code text,
  outcome text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  found_price record;
  shop_code text;
begin
  select p.id, p.affiliate_url, p.product_id, p.vendor_id, p.in_stock
  into found_price
  from public.prices p
  where p.id = offer_id;

  if not found then
    return query select null::text, null::uuid, null::uuid, null::text, 'missing'::text;
    return;
  end if;

  if found_price.in_stock is not true then
    return query select null::text, null::uuid, null::uuid, null::text, 'out_of_stock'::text;
    return;
  end if;

  if found_price.affiliate_url is null
    or found_price.affiliate_url !~ '^https://'
    or found_price.affiliate_url ~ '://[^/]*@' then
    return query select null::text, null::uuid, null::uuid, null::text, 'unavailable'::text;
    return;
  end if;

  select v.coupon_code
  into shop_code
  from public.vendors v
  where v.id = found_price.vendor_id
    and v.is_active is true;

  if not found then
    return query select null::text, null::uuid, null::uuid, null::text, 'missing'::text;
    return;
  end if;

  insert into public.clicks (
    price_id,
    referrer,
    vendor_id,
    product_id,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    user_agent_hash,
    request_path
  ) values (
    found_price.id,
    nullif(left(coalesce(referrer, ''), 500), ''),
    found_price.vendor_id,
    found_price.product_id,
    'compara-peptidos',
    'affiliate',
    'price-comparison',
    found_price.product_id::text,
    nullif(left(coalesce(user_agent_hash, ''), 64), ''),
    nullif(left(coalesce(request_path, ''), 500), '')
  );

  return query
  select found_price.affiliate_url, found_price.product_id, found_price.vendor_id, shop_code, 'ok'::text;
end;
$$;

revoke all on function public.record_public_click(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.record_public_click(uuid, text, text, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

commit;
