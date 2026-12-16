-- ════════════════════════════════════════════════════════════
-- SECCIONES EN PAUSA
--
-- Poner una sección en pausa (con el motivo) y reactivarla después.
-- Mientras está en pausa la app no le crea cobros, no cuenta el salario
-- del maestro por ese grupo y no la toma en cuenta para repartir los
-- gastos de operación (mantenimiento, Disney, sueldos de oficina).
--
-- 1. secciones: columnas pausada, pausa_desde y pausa_motivo.
-- 2. secciones_pausas: historial (desde, hasta, motivo, nota al reactivar).
-- 3. pausar_seccion() y reactivar_seccion(): lo que usan los botones.
--
-- NO toca a los alumnos: siguen ACTIVOS, así que no cuentan como baja
-- ni se les manda encuesta de deserción. NO toca facturas ni cobros.
--
-- Respaldo previo: esquema respaldo_20261216_pausa (tabla secciones).
-- Se puede correr varias veces sin problema.
-- ════════════════════════════════════════════════════════════

-- 0. RESPALDO ------------------------------------------------------
create schema if not exists respaldo_20261216_pausa;
do $$ begin
  if to_regclass('respaldo_20261216_pausa.secciones') is null then
    create table respaldo_20261216_pausa.secciones as table public.secciones;
  end if;
end $$;
revoke all on schema respaldo_20261216_pausa from public, anon, authenticated;

-- 1. COLUMNAS EN SECCIONES -----------------------------------------
alter table public.secciones add column if not exists pausada boolean not null default false;
alter table public.secciones add column if not exists pausa_desde date;
alter table public.secciones add column if not exists pausa_motivo text;

-- 2. HISTORIAL -----------------------------------------------------
create table if not exists public.secciones_pausas (
  id uuid primary key default gen_random_uuid(),
  seccion_id text not null references public.secciones(id) on delete cascade,
  seccion text,               -- nombre guardado por si la sección se borra
  desde date not null,
  hasta date,                 -- vacío = sigue en pausa
  motivo text not null,
  nota_reactivar text,
  pausado_por uuid default auth.uid(),
  reactivado_por uuid,
  created_at timestamptz not null default now()
);
create index if not exists idx_secciones_pausas_seccion on public.secciones_pausas(seccion_id);

alter table public.secciones_pausas enable row level security;
drop policy if exists admin_todo on public.secciones_pausas;
create policy admin_todo on public.secciones_pausas for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- Cuentas con «Acceso por permisos»: ven el historial (lo usan Inicio, Cobros y Finanzas)
drop policy if exists permiso_ver on public.secciones_pausas;
create policy permiso_ver on public.secciones_pausas for select to authenticated
  using (public.es_personal());
revoke all on public.secciones_pausas from anon;

-- 3. FUNCIONES DE LOS BOTONES --------------------------------------
create or replace function public.pausar_seccion(
  p_seccion text, p_motivo text, p_fecha date default null
) returns void
language plpgsql security definer set search_path = public as $$
declare f date := coalesce(p_fecha, current_date);
begin
  if not (public.es_admin() or public.tiene_alguno('{escuela.secciones}'::text[])) then
    raise exception 'No tiene permiso para poner secciones en pausa.';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escriba el motivo de la pausa.';
  end if;
  if not exists (select 1 from public.secciones where id = p_seccion) then
    raise exception 'La sección no existe.';
  end if;
  if exists (select 1 from public.secciones where id = p_seccion and pausada) then
    raise exception 'La sección ya está en pausa.';
  end if;
  update public.secciones set pausada = true, pausa_desde = f, pausa_motivo = trim(p_motivo)
   where id = p_seccion;
  insert into public.secciones_pausas (seccion_id, seccion, desde, motivo)
  values (p_seccion, (select nombre from public.secciones where id = p_seccion), f, trim(p_motivo));
end $$;

create or replace function public.reactivar_seccion(
  p_seccion text, p_fecha date default null, p_nota text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare f date := coalesce(p_fecha, current_date);
begin
  if not (public.es_admin() or public.tiene_alguno('{escuela.secciones}'::text[])) then
    raise exception 'No tiene permiso para reactivar secciones.';
  end if;
  update public.secciones_pausas
     set hasta = greatest(f, desde), nota_reactivar = nullif(trim(coalesce(p_nota, '')), ''), reactivado_por = auth.uid()
   where seccion_id = p_seccion and hasta is null;
  update public.secciones set pausada = false, pausa_desde = null, pausa_motivo = null
   where id = p_seccion;
end $$;

revoke execute on function public.pausar_seccion(text, text, date) from public, anon;
grant execute on function public.pausar_seccion(text, text, date) to authenticated;
revoke execute on function public.reactivar_seccion(text, date, text) from public, anon;
grant execute on function public.reactivar_seccion(text, date, text) to authenticated;
