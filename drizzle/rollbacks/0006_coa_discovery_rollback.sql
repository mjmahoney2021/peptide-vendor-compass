-- Reverses drizzle/migrations/0006_coa_discovery.sql.
-- Stops if a discovered certificate is still missing a required field.

begin;

do $$
begin
  if exists (
    select 1
    from public.coa_documents
    where product_id is null
      or lab_name is null
      or batch_number is null
      or test_date is null
      or purity is null
  ) then
    raise exception 'COA discovery rollback stopped: some certificates are missing fields. No data was committed.';
  end if;
end $$;

drop index if exists public.coa_documents_discovered_idx;
drop index if exists public.coa_documents_vendor_pdf_unique;

alter table public.coa_documents drop constraint if exists coa_documents_source_page_chk;
alter table public.coa_documents drop column if exists source_page;
alter table public.coa_documents drop column if exists discovered_at;
alter table public.vendors drop column if exists coa_scanned_at;

alter table public.coa_documents alter column product_id set not null;
alter table public.coa_documents alter column lab_name set not null;
alter table public.coa_documents alter column batch_number set not null;
alter table public.coa_documents alter column test_date set not null;
alter table public.coa_documents alter column purity set not null;

alter table public.coa_documents drop constraint if exists coa_documents_text_chk;
alter table public.coa_documents
  add constraint coa_documents_text_chk
  check (
    length(btrim(lab_name)) > 0
    and length(lab_name) <= 120
    and length(btrim(batch_number)) > 0
    and length(batch_number) <= 80
    and length(pdf_url) <= 2000
  );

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

commit;
