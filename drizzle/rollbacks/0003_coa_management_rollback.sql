-- Reverses drizzle/migrations/0003_coa_management.sql.
-- Stops when any certificate row exists, so documents are not deleted.

begin;

do $$
begin
  if to_regclass('public.coa_documents') is not null
     and exists (select 1 from public.coa_documents) then
    raise exception
      'Rollback stopped: coa_documents has rows. No changes were committed.';
  end if;
end $$;

drop trigger if exists coa_apply_review on public.coa_documents;
drop function if exists public.coa_apply_review();

drop index if exists public.coa_documents_identity_unique;
drop index if exists public.coa_documents_product_public_idx;
drop index if exists public.coa_documents_vendor_public_idx;
drop index if exists public.coa_documents_status_idx;

do $$
begin
  if to_regclass('public.coa_documents') is null then
    return;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'coa_documents' and column_name = 'batch_id'
  ) then
    alter table public.coa_documents
      drop column if exists product_id cascade,
      drop column if exists vendor_id cascade,
      drop column if exists lab_name cascade,
      drop column if exists batch_number cascade,
      drop column if exists test_date cascade,
      drop column if exists purity cascade,
      drop column if exists pdf_url cascade,
      drop column if exists verification_status cascade,
      drop column if exists verified_at cascade,
      drop column if exists verified_by cascade,
      drop column if exists rejection_note cascade;

    alter table public.coa_documents alter column batch_id set not null;
    alter table public.coa_documents alter column laboratory_id set not null;

    drop policy if exists "read verified coa documents" on public.coa_documents;
    create policy "read coa documents" on public.coa_documents
      for select to anon, authenticated using (true);
  else
    drop table public.coa_documents;
  end if;
end $$;

commit;
