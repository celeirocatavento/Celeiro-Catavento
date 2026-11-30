-- Prova o que cada papel consegue ler e gravar.
-- Rode no SQL Editor. O script desfaz tudo no final e não deixa dado novo.
-- Troque o UUID abaixo por um usuário que esteja em public.admins para o terceiro bloco.

begin;

-- Anônimo não lê nem grava a gestão.
set local role anon;
do $$
declare
  found int;
begin
  select count(*) into found from public.reservas;
  if found <> 0 then
    raise exception 'anon leu reservas';
  end if;
  select count(*) into found from public.despesas;
  if found <> 0 then
    raise exception 'anon leu despesas';
  end if;
  select count(*) into found from public.fotos;
  if found <> 0 then
    raise exception 'anon leu fotos';
  end if;
  select count(*) into found from public.admins;
  if found <> 0 then
    raise exception 'anon leu admins';
  end if;
exception
  when insufficient_privilege then
    null;
end $$;

do $$
begin
  insert into public.admins (user_id) values ('00000000-0000-0000-0000-000000000000');
  raise exception 'anon inseriu em admins';
exception
  when insufficient_privilege then null;
  when others then
    if sqlerrm = 'anon inseriu em admins' then
      raise;
    end if;
end $$;

-- Autenticado que não está em admins não grava e não se promove.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000000","role":"authenticated"}',
  true
);

do $$
declare
  found int;
begin
  select count(*) into found from public.reservas;
  if found <> 0 then
    raise exception 'usuario comum leu reservas';
  end if;
  select count(*) into found from public.admins;
  if found <> 0 then
    raise exception 'usuario comum leu a lista de admins';
  end if;
end $$;

do $$
begin
  insert into public.admins (user_id) values ('00000000-0000-0000-0000-000000000000');
  raise exception 'usuario comum virou admin';
exception
  when insufficient_privilege then null;
  when others then
    if sqlerrm = 'usuario comum virou admin' then
      raise;
    end if;
end $$;

do $$
begin
  insert into public.reservas (nome, tipo, dia) values ('teste', 'casamento', current_date);
  raise exception 'usuario comum gravou reserva';
exception
  when insufficient_privilege then null;
  when others then
    if sqlerrm = 'usuario comum gravou reserva' then
      raise;
    end if;
end $$;

-- Admin lê a própria linha e a função responde verdadeiro.
-- Substitua o UUID por um user_id presente em public.admins antes de rodar este bloco.
-- select set_config('request.jwt.claims', '{"sub":"UUID-DO-ADMIN","role":"authenticated"}', true);
-- do $$
-- begin
--   if not public.is_admin() then
--     raise exception 'admin nao foi reconhecido';
--   end if;
-- end $$;

rollback;
