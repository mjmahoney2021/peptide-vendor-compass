-- Certificate of analysis records.
-- A new upload stays pending. Editing the document sends it back to pending.
-- Visitors can read and download only verified rows.

begin;

do $$
begin
  if to_regclass('public.coa_documents') is null then
    create table public.coa_documents (
      id uuid primary key default gen_random_uuid(),
      product_id uuid not null references public.products (id) on delete cascade,
      vendor_id uuid not null references public.vendors (id) on delete cascade,
      lab_name text not null,
      batch_number text not null,
      test_date date not null,
      purity numeric(5,2) not null,
      pdf_url text not null,
      verification_status text not null default 'pending',
      verified_at timestamptz,
      verified_by uuid,
      rejection_note text,
      created_at timestamptz not null default now()
    );
  else
    alter table public.coa_documents
      add column if not exists product_id uuid references public.products (id) on delete cascade,
      add column if not exists vendor_id uuid references public.vendors (id) on delete cascade,
      add column if not exists lab_name text,
      add column if not exists batch_number text,
      add column if not exists test_date date,
      add column if not exists purity numeric(5,2),
      add column if not exists pdf_url text,
      add column if not exists verification_status text not null default 'pending',
      add column if not exists verified_at timestamptz,
      add column if not exists verified_by uuid,
      add column if not exists rejection_note text;

    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'coa_documents' and column_name = 'batch_id'
    ) then
      alter table public.coa_documents alter column batch_id drop not null;
      alter table public.coa_documents alter column laboratory_id drop not null;
    end if;
  end if;
end $$;

alter table public.coa_documents
  alter column product_id set not null,
  alter column vendor_id set not null,
  alter column lab_name set not null,
  alter column batch_number set not null,
  alter column test_date set not null,
  alter column purity set not null,
  alter column pdf_url set not null,
  alter column verification_status set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'coa_documents_status_chk') then
    alter table public.coa_documents
      add constraint coa_documents_status_chk
      check (verification_status in ('pending', 'verified', 'rejected'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'coa_documents_purity_chk') then
    alter table public.coa_documents
      add constraint coa_documents_purity_chk
      check (purity >= 0 and purity <= 100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'coa_documents_pdf_url_chk') then
    alter table public.coa_documents
      add constraint coa_documents_pdf_url_chk
      check (pdf_url ~ '^https://');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'coa_documents_test_date_chk') then
    alter table public.coa_documents
      add constraint coa_documents_test_date_chk
      check (test_date <= (current_date + 1));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'coa_documents_rejection_note_chk') then
    alter table public.coa_documents
      add constraint coa_documents_rejection_note_chk
      check (
        verification_status <> 'rejected'
        or (rejection_note is not null and length(btrim(rejection_note)) > 0)
      );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'coa_documents_text_chk') then
    alter table public.coa_documents
      add constraint coa_documents_text_chk
      check (
        length(btrim(lab_name)) > 0
        and length(lab_name) <= 120
        and length(btrim(batch_number)) > 0
        and length(batch_number) <= 80
        and length(pdf_url) <= 2000
      );
  end if;
end $$;

create unique index if not exists coa_documents_identity_unique
  on public.coa_documents (vendor_id, product_id, batch_number, test_date);

create index if not exists coa_documents_product_public_idx
  on public.coa_documents (product_id, test_date desc)
  where verification_status = 'verified';

create index if not exists coa_documents_vendor_public_idx
  on public.coa_documents (vendor_id, test_date desc)
  where verification_status = 'verified';

create index if not exists coa_documents_status_idx
  on public.coa_documents (verification_status, created_at desc);

do $$
declare
  legacy_fill text := '';
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'coa_documents' and column_name = 'document_url'
  ) then
    legacy_fill := 'new.document_url := new.pdf_url; new.issued_on := new.test_date;';
  end if;

  execute format($fn$
    create or replace function public.coa_apply_review()
    returns trigger
    language plpgsql
    set search_path = public
    as $body$
    begin
      if tg_op = 'INSERT' then
        new.verification_status := 'pending';
        new.rejection_note := null;
        new.verified_at := null;
        new.verified_by := null;
      elsif tg_op = 'UPDATE'
        and (
          new.lab_name is distinct from old.lab_name
          or new.batch_number is distinct from old.batch_number
          or new.test_date is distinct from old.test_date
          or new.purity is distinct from old.purity
          or new.pdf_url is distinct from old.pdf_url
          or new.product_id is distinct from old.product_id
          or new.vendor_id is distinct from old.vendor_id
        ) then
        new.verification_status := 'pending';
        new.rejection_note := null;
        new.verified_at := null;
        new.verified_by := null;
      end if;

      if tg_op = 'UPDATE'
        and new.verification_status = 'verified'
        and old.verification_status is distinct from 'verified' then
        new.verified_at := now();
        new.verified_by := auth.uid();
      elsif new.verification_status is distinct from 'verified' then
        new.verified_at := null;
        new.verified_by := null;
      end if;

      if new.verification_status is distinct from 'rejected' then
        new.rejection_note := null;
      end if;

      %s
      return new;
    end;
    $body$
  $fn$, legacy_fill);
end $$;

revoke all on function public.coa_apply_review() from public, anon, authenticated;

drop trigger if exists coa_apply_review on public.coa_documents;
create trigger coa_apply_review
before insert or update on public.coa_documents
for each row
execute function public.coa_apply_review();

comment on table public.coa_documents is
  'Lab certificates. New and edited documents stay pending until an admin verifies them.';

alter table public.coa_documents enable row level security;

drop policy if exists "read coa documents" on public.coa_documents;
drop policy if exists "read verified coa documents" on public.coa_documents;
create policy "read verified coa documents" on public.coa_documents
  for select to anon, authenticated
  using (
    verification_status = 'verified'
    or (select public.has_role((select auth.uid()), 'admin'))
  );

drop policy if exists "admin ins coa documents" on public.coa_documents;
create policy "admin ins coa documents" on public.coa_documents
  for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin upd coa documents" on public.coa_documents;
create policy "admin upd coa documents" on public.coa_documents
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "admin del coa documents" on public.coa_documents;
create policy "admin del coa documents" on public.coa_documents
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

grant select on public.coa_documents to anon, authenticated;
grant insert, update, delete on public.coa_documents to authenticated;
grant all on public.coa_documents to service_role;

commit;
