-- Restringe a função de admin e o bucket de fotos.
-- Pode rodar de novo. Não apaga linhas.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.foto_publicada(nome text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.fotos
    where publica
      and path = nome
  );
$$;

revoke all on function public.foto_publicada(text) from public;
grant execute on function public.foto_publicada(text) to anon, authenticated;

drop policy if exists fotos_public_read on storage.objects;
create policy fotos_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'fotos' and public.foto_publicada(name));

drop policy if exists fotos_admin_write on storage.objects;
create policy fotos_admin_write on storage.objects
  for all to authenticated
  using (bucket_id = 'fotos' and public.is_admin())
  with check (bucket_id = 'fotos' and public.is_admin());
