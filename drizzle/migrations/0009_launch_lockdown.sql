-- Launch lockdown. Safe on the 0000 catalog and after 0002–0008.
-- Does not delete products, vendors, prices, posts, or clicks.

begin;

drop trigger if exists on_auth_user_first_admin on auth.users;

revoke insert, update, delete on
  public.vendors,
  public.products,
  public.prices,
  public.blog_posts,
  public.clicks
from anon;

-- Table-level SELECT includes every column. Replace it with column grants that omit affiliate_url.
revoke select on table public.prices from anon, authenticated;

do $$
declare
  col text;
begin
  for col in
    select column_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'prices'
      and column_name <> 'affiliate_url'
  loop
    execute format('grant select (%I) on table public.prices to anon, authenticated', col);
  end loop;
end $$;

alter table public.clicks
  add column if not exists request_path text;

alter table public.clicks
  drop constraint if exists clicks_request_path_len;

alter table public.clicks
  add constraint clicks_request_path_len
  check (request_path is null or char_length(request_path) <= 500);

create table if not exists public.alert_signup_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  constraint alert_signup_attempts_hash_chk check (ip_hash ~ '^[a-f0-9]{64}$')
);

create index if not exists alert_signup_attempts_ip_idx
  on public.alert_signup_attempts (ip_hash, created_at desc);

alter table public.alert_signup_attempts enable row level security;

revoke all on public.alert_signup_attempts from public, anon, authenticated;
grant all on public.alert_signup_attempts to service_role;
grant usage, select on sequence public.alert_signup_attempts_id_seq to service_role;

commit;
