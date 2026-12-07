-- Reverses drizzle/migrations/0004_coa_extraction_confidence.sql.
-- Drops the score only. Certificate rows stay in place.

begin;

alter table public.coa_documents drop constraint if exists coa_documents_extraction_confidence_chk;
alter table public.coa_documents drop column if exists extraction_confidence;

commit;
