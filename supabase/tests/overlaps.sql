-- Diagnóstico somente leitura. Não cria constraint e não altera linhas.
-- Rode no SQL Editor e guarde o resultado antes de qualquer EXCLUDE.

select a.id as reserva_a, a.nome as nome_a, a.dia as inicio_a, coalesce(a.dia_fim, a.dia) as fim_a, a.status as status_a,
       b.id as reserva_b, b.nome as nome_b, b.dia as inicio_b, coalesce(b.dia_fim, b.dia) as fim_b, b.status as status_b
from public.reservas a
join public.reservas b
  on a.id < b.id
 and a.status <> 'canc'
 and b.status <> 'canc'
 and daterange(a.dia, coalesce(a.dia_fim, a.dia), '[]')
     && daterange(b.dia, coalesce(b.dia_fim, b.dia), '[]')
order by a.dia, b.dia;

select r.id as reserva, r.nome, r.dia, coalesce(r.dia_fim, r.dia) as fim, r.status,
       d.id as bloqueio, d.motivo, d.data_inicio, d.data_fim
from public.reservas r
join public.datas_bloqueadas d
  on r.status <> 'canc'
 and daterange(r.dia, coalesce(r.dia_fim, r.dia), '[]')
     && daterange(d.data_inicio, d.data_fim, '[]')
order by r.dia;

select id, valor, pago
from public.reservas
where valor <> round(valor, 2) or pago <> round(pago, 2) or valor >= 10000000000 or pago >= 10000000000;

select id, valor
from public.despesas
where valor <> round(valor, 2) or valor >= 10000000000;

-- A constraint abaixo fica de fora até esses SELECT voltarem vazios.
-- create extension if not exists btree_gist;
-- alter table public.reservas drop constraint if exists reservas_sem_sobreposicao;
-- alter table public.reservas add constraint reservas_sem_sobreposicao
--   exclude using gist (
--     daterange(dia, coalesce(dia_fim, dia), '[]') with &&
--   ) where (status <> 'canc');
