create type public.app_role as enum ('admin','user');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role app_role not null, unique(user_id, role));
grant select on public.user_roles to authenticated; grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));
create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
create or replace function public.handle_first_admin() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role='admin') then insert into public.user_roles(user_id, role) values (new.id,'admin'); end if;
  return new;
end $$;
create trigger on_auth_user_first_admin after insert on auth.users for each row execute function public.handle_first_admin();

create table public.vendors (id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, description text not null default '', website text not null default '', rating numeric(2,1) not null default 4.0, ships_from text not null default '', coupon_code text, created_at timestamptz not null default now());
create table public.products (id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, category text not null default '', description text not null default '', created_at timestamptz not null default now());
create table public.prices (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade, vendor_id uuid not null references public.vendors(id) on delete cascade, size text not null default '', price numeric(10,2) not null, affiliate_url text not null, in_stock boolean not null default true, updated_at timestamptz not null default now());
create index prices_product_idx on public.prices(product_id); create index prices_vendor_idx on public.prices(vendor_id);
create table public.blog_posts (id uuid primary key default gen_random_uuid(), slug text unique not null, title text not null, excerpt text not null default '', body text not null default '', published boolean not null default true, published_at timestamptz not null default now());
create table public.clicks (id uuid primary key default gen_random_uuid(), price_id uuid not null references public.prices(id) on delete cascade, referrer text, created_at timestamptz not null default now());
create index clicks_price_idx on public.clicks(price_id, created_at desc);

grant select on public.vendors, public.products, public.prices, public.blog_posts to anon, authenticated;
grant insert, update, delete on public.vendors, public.products, public.prices, public.blog_posts to authenticated;
grant insert on public.clicks to anon, authenticated; grant select on public.clicks to authenticated;
grant all on public.vendors, public.products, public.prices, public.blog_posts, public.clicks to service_role;
alter table public.vendors enable row level security; alter table public.products enable row level security; alter table public.prices enable row level security; alter table public.blog_posts enable row level security; alter table public.clicks enable row level security;

create policy "read vendors" on public.vendors for select to anon, authenticated using (true);
create policy "read products" on public.products for select to anon, authenticated using (true);
create policy "read prices" on public.prices for select to anon, authenticated using (true);
create policy "read posts" on public.blog_posts for select to anon using (published);
create policy "read posts auth" on public.blog_posts for select to authenticated using (published or (select public.has_role((select auth.uid()),'admin')));
create policy "admin ins vendors" on public.vendors for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "admin upd vendors" on public.vendors for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "admin del vendors" on public.vendors for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "admin ins products" on public.products for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "admin upd products" on public.products for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "admin del products" on public.products for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "admin ins prices" on public.prices for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "admin upd prices" on public.prices for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "admin del prices" on public.prices for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "admin ins posts" on public.blog_posts for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "admin upd posts" on public.blog_posts for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "admin del posts" on public.blog_posts for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "log clicks" on public.clicks for insert to anon, authenticated with check (true);
create policy "admin read clicks" on public.clicks for select to authenticated using ((select public.has_role((select auth.uid()),'admin')));

insert into public.vendors (id, slug, name, description, website, rating, ships_from, coupon_code) values
('10000000-0000-0000-0000-000000000001','northpeak-labs','Northpeak Labs','Third-party tested lyophilized peptides with COA on every batch.','https://example.com/northpeak',4.7,'USA','PEAK10'),
('10000000-0000-0000-0000-000000000002','helix-research','Helix Research','Research-grade compounds with fast domestic shipping.','https://example.com/helix',4.5,'USA',null),
('10000000-0000-0000-0000-000000000003','aurora-peptides','Aurora Peptides','HPLC-verified purity above 99%, EU warehouse.','https://example.com/aurora',4.3,'EU','AURORA5'),
('10000000-0000-0000-0000-000000000004','vector-bio','Vector Bio','Bulk pricing and wholesale options for labs.','https://example.com/vector',4.1,'Canada',null);
insert into public.products (id, slug, name, category, description) values
('20000000-0000-0000-0000-000000000001','bpc-157','BPC-157','Recovery','A 15-amino-acid peptide fragment studied for tissue repair.'),
('20000000-0000-0000-0000-000000000002','tb-500','TB-500','Recovery','Synthetic fragment of thymosin beta-4 studied in wound healing research.'),
('20000000-0000-0000-0000-000000000003','semaglutide','Semaglutide','Metabolic','GLP-1 receptor agonist widely studied in metabolic research.'),
('20000000-0000-0000-0000-000000000004','tirzepatide','Tirzepatide','Metabolic','Dual GIP/GLP-1 receptor agonist under active research.'),
('20000000-0000-0000-0000-000000000005','ipamorelin','Ipamorelin','Growth','Selective growth hormone secretagogue.'),
('20000000-0000-0000-0000-000000000006','ghk-cu','GHK-Cu','Cosmetic','Copper peptide studied for skin and collagen research.');
insert into public.prices (product_id, vendor_id, size, price, affiliate_url, in_stock) values
('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','5mg',42.00,'https://example.com/northpeak/bpc-157',true),
('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','5mg',38.50,'https://example.com/helix/bpc-157',true),
('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003','5mg',45.00,'https://example.com/aurora/bpc-157',true),
('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000004','5mg',35.99,'https://example.com/vector/bpc-157',false),
('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','5mg',55.00,'https://example.com/northpeak/tb-500',true),
('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003','5mg',49.00,'https://example.com/aurora/tb-500',true),
('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','5mg',89.00,'https://example.com/northpeak/sema',true),
('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000002','5mg',79.00,'https://example.com/helix/sema',true),
('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000004','5mg',74.50,'https://example.com/vector/sema',true),
('20000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000002','10mg',129.00,'https://example.com/helix/tirz',true),
('20000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000003','10mg',139.00,'https://example.com/aurora/tirz',true),
('20000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000001','5mg',36.00,'https://example.com/northpeak/ipa',true),
('20000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000004','5mg',31.00,'https://example.com/vector/ipa',true),
('20000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000003','50mg',29.00,'https://example.com/aurora/ghk',true),
('20000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000002','50mg',33.00,'https://example.com/helix/ghk',true);
insert into public.blog_posts (slug, title, excerpt, body) values
('how-to-compare-peptide-vendors','How to compare peptide vendors','Price is only one factor. Here is what else to check.','When comparing vendors, look beyond the sticker price.\n\nCheck for third-party certificates of analysis, HPLC purity reports, shipping origin and handling, and customer reviews.\n\nA slightly higher price from a vendor with verified testing is often the better value.'),
('understanding-price-per-mg','Understanding price per mg','Normalize prices across vial sizes to find the real deal.','Vendors sell different vial sizes, so the headline price can mislead.\n\nDivide the price by the milligrams to get price per mg, then compare like for like.');