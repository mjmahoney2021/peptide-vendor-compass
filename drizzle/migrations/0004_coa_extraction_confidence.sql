-- Stores the PDF extraction score beside the certificate.
-- Null means the fields were typed in rather than read from a file.

begin;

alter table public.coa_documents
  add column if not exists extraction_confidence smallint;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'coa_documents_extraction_confidence_chk') then
    alter table public.coa_documents
      add constraint coa_documents_extraction_confidence_chk
      check (extraction_confidence is null or (extraction_confidence >= 0 and extraction_confidence <= 100));
  end if;
end $$;

comment on column public.coa_documents.extraction_confidence is
  '0-100 score from reading the COA PDF. Below 80 should be checked before verification.';

commit;
