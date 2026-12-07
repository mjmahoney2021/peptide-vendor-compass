drop policy "log clicks" on public.clicks;
revoke insert on public.clicks from anon, authenticated;