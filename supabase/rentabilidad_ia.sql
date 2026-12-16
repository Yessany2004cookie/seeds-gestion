-- ════════════════════════════════════════════════════════════
-- FINANZAS → RENTABILIDAD DE SECCIONES → ANÁLISIS CON IA
-- Guarda el último análisis con IA de cada sucursal, para que todos los
-- que ven la pantalla lean el mismo sin volver a gastar crédito.
-- El análisis no lleva nombres de maestros: van como M1, M2… y la
-- pantalla pone el nombre. No cambia ninguna tabla que ya existe
-- (por eso no hace falta respaldo).
-- Deshacer: rentabilidad_ia_deshacer.sql
-- ════════════════════════════════════════════════════════════

create table if not exists public.rentabilidad_ia (
  sucursal_id text primary key,
  resultado jsonb not null,
  maestros jsonb not null default '{}'::jsonb,   -- M1 → nombre del maestro
  cifras jsonb not null default '{}'::jsonb,     -- lo que tenía cada grupo al analizar (para avisar si cambió)
  modelo text,
  generado_por text,
  generado_en timestamptz not null default now()
);

alter table public.rentabilidad_ia enable row level security;
drop policy if exists admin_o_permiso on public.rentabilidad_ia;
create policy admin_o_permiso on public.rentabilidad_ia for all to authenticated
  using (public.es_admin() or public.tiene_permiso('finanzas.rentabilidad'))
  with check (public.es_admin() or public.tiene_permiso('finanzas.rentabilidad'));
revoke all on public.rentabilidad_ia from anon;
grant select, insert, update, delete on public.rentabilidad_ia to authenticated;
