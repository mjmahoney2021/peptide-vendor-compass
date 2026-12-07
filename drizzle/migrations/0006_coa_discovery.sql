-- Let a discovered PDF wait in coa_documents before every field is known.
-- A verified certificate still needs a product, lab, batch, test date, and purity.

begin;

alter table public.coa_documents
  add column if not exists discovered_at timestamptz,
  add column if not exists source_page text;

alter table public.vendors
  add column if not exists coa_scanned_at timestamptz;

alter table public.coa_documents alter column product_id drop not null;
alter table public.coa_documents alter column lab_name drop not null;
alter table public.coa_documents alter column batch_number drop not null;
alter table public.coa_documents alter column test_date drop not null;
alter table public.coa_documents alter column purity drop not null;

alter table public.coa_documents drop constraint if exists coa_documents_text_chk;
alter table public.coa_documents
  add constraint coa_documents_text_chk
  check (
    (lab_name is null or (length(btrim(lab_name)) > 0 and length(lab_name) <= 120))
    and (batch_number is null or (length(btrim(batch_number)) > 0 and length(batch_number) <= 80))
    and length(pdf_url) <= 2000
  );

alter table public.coa_documents drop constraint if exists coa_documents_source_page_chk;
alter table public.coa_documents
  add constraint coa_documents_source_page_chk
  check (source_page is null or (source_page ~ '^https://' and length(source_page) <= 2000));

create unique index if not exists coa_documents_vendor_pdf_unique
  on public.coa_documents (vendor_id, pdf_url);

create index if not exists coa_documents_discovered_idx
  on public.coa_documents (discovered_at desc)
  where discovered_at is not null and verification_status = 'pending';

comment on column public.coa_documents.discovered_at is
  'Set when a vendor-site search downloaded this PDF. The row stays pending for admin review.';
comment on column public.vendors.coa_scanned_at is
  'Last time the COA search read this vendor site.';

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

      if new.verification_status = 'verified'
        and (
          new.product_id is null
          or new.lab_name is null
          or btrim(new.lab_name) = ''
          or new.batch_number is null
          or btrim(new.batch_number) = ''
          or new.test_date is null
          or new.purity is null
          or new.pdf_url is null
        ) then
        raise exception 'Fill in the product, lab, batch, test date, and purity before verifying.'
          using errcode = '23514';
      end if;

      %s
      return new;
    end;
    $body$
  $fn$, legacy_fill);
end $$;

commit;
