-- ════════════════════════════════════════════════════════════
-- INFORME DE LAS ENCUESTAS → ANÁLISIS CON IA
-- Guarda el último análisis con IA de cada encuesta, para que
-- administración y Marketing vean el mismo sin volver a gastar crédito.
-- El análisis no lleva nombres: las familias van como F1, F2… y la
-- pantalla pone el nombre. No cambia ninguna tabla que ya existe.
-- Deshacer: informe_encuestas_ia_deshacer.sql
-- ════════════════════════════════════════════════════════════

create table if not exists public.informe_encuestas_ia (
  campana_id uuid primary key references public.satisfaccion_campanas(id) on delete cascade,
  resultado jsonb not null,
  familias jsonb not null default '{}'::jsonb,   -- F1 → id de la respuesta
  n_respuestas int not null default 0,
  modelo text,
  generado_por text,
  generado_en timestamptz not null default now()
);

alter table public.informe_encuestas_ia enable row level security;
drop policy if exists admin_marketing on public.informe_encuestas_ia;
create policy admin_marketing on public.informe_encuestas_ia for all to authenticated
  using (public.es_admin() or public.es_marketing())
  with check (public.es_admin() or public.es_marketing());
revoke all on public.informe_encuestas_ia from anon;
grant select, insert, update, delete on public.informe_encuestas_ia to authenticated;
