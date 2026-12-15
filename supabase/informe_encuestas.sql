-- ════════════════════════════════════════════════════════════
-- MARKETING RELACIONAL → INFORME DE LAS ENCUESTAS
--
-- 1. informe_encuestas_notas: la nota escrita que administración o
--    Marketing dejan en el informe, por encuesta y por sección o maestra
--    (clave 'sec:<id>' o 'mae:<id>'). Las recomendaciones automáticas no
--    se guardan: se calculan solas con las respuestas.
-- 2. informe_maestros(): nombre y secciones de cada maestra, para que
--    Marketing agrupe el informe por maestra SIN ver salarios ni datos
--    personales de la tabla maestros.
--
-- No cambia ninguna tabla que ya existe. Se puede correr varias veces.
-- Deshacer: informe_encuestas_deshacer.sql
-- ════════════════════════════════════════════════════════════

create table if not exists public.informe_encuestas_notas (
  campana_id uuid not null references public.satisfaccion_campanas(id) on delete cascade,
  clave text not null check (clave ~ '^(sec|mae):'),
  nota text not null default '',
  autor text,
  updated_at timestamptz not null default now(),
  primary key (campana_id, clave)
);

alter table public.informe_encuestas_notas enable row level security;
drop policy if exists admin_marketing on public.informe_encuestas_notas;
create policy admin_marketing on public.informe_encuestas_notas for all to authenticated
  using (public.es_admin() or public.es_marketing())
  with check (public.es_admin() or public.es_marketing());
revoke all on public.informe_encuestas_notas from anon;
grant select, insert, update, delete on public.informe_encuestas_notas to authenticated;

create or replace function public.informe_maestros()
returns table (id text, nombre text, secciones_ids jsonb)
language sql stable security definer set search_path = public as $$
  select m.id, m.nombre, coalesce(m.secciones_ids, '[]'::jsonb)
  from public.maestros m
  where public.es_admin() or public.es_marketing()
  order by m.nombre;
$$;
revoke execute on function public.informe_maestros() from public, anon;
grant execute on function public.informe_maestros() to authenticated;
