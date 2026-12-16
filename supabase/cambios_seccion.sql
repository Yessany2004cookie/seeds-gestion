-- ════════════════════════════════════════════════════════════
-- MATRÍCULA: pasar alumnos a otra sección (cambio de sección)
--
-- 1. cambios_seccion: historial de cada cambio (fecha, de qué sección a
--    cuál, mensualidad antes y después, motivo y quién lo hizo).
-- 2. Disparador: cada vez que a un alumno ACTIVO se le cambia la sección
--    (desde el botón «Cambiar de sección» o desde «Editar alumno») se
--    guarda una fila en el historial. No toca el estado del alumno, así
--    que NO cuenta como baja ni crea encuesta de deserción.
-- 3. cambiar_seccion(): lo que usa el botón. Cambia la sección (y si se
--    pide, el precio especial) y guarda el motivo, todo de una vez.
--
-- No cambia facturas ni cobros ya creados: los cobros pendientes quedan
-- con su monto; desde el próximo cobro se usa la mensualidad nueva.
--
-- Respaldo previo: esquema respaldo_20261216_secciones (tabla alumnos).
-- Se puede correr varias veces sin problema.
-- ════════════════════════════════════════════════════════════

-- 0. RESPALDO ------------------------------------------------------
create schema if not exists respaldo_20261216_secciones;
do $$ begin
  if to_regclass('respaldo_20261216_secciones.alumnos') is null then
    create table respaldo_20261216_secciones.alumnos as table public.alumnos;
  end if;
end $$;
revoke all on schema respaldo_20261216_secciones from public, anon, authenticated;

-- 1. HISTORIAL -----------------------------------------------------
create table if not exists public.cambios_seccion (
  id uuid primary key default gen_random_uuid(),
  alumno_id text not null references public.alumnos(id) on delete cascade,
  de_seccion_id text references public.secciones(id) on delete set null,
  a_seccion_id text references public.secciones(id) on delete set null,
  de_seccion text,            -- nombre guardado por si la sección se borra
  a_seccion text,
  fecha date not null default current_date,
  mensualidad_antes numeric,
  mensualidad_despues numeric,
  motivo text,
  hecho_por uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists idx_cambios_seccion_alumno on public.cambios_seccion(alumno_id);
create index if not exists idx_cambios_seccion_fecha on public.cambios_seccion(fecha);

alter table public.cambios_seccion enable row level security;
drop policy if exists admin_todo on public.cambios_seccion;
create policy admin_todo on public.cambios_seccion for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- Cuentas con «Acceso por permisos»: ven el historial si tienen Alumnos o Secciones
drop policy if exists permiso_ver on public.cambios_seccion;
create policy permiso_ver on public.cambios_seccion for select to authenticated
  using (public.tiene_alguno('{escuela.alumnos,escuela.secciones}'::text[]));
revoke all on public.cambios_seccion from anon;

-- 2. DISPARADOR ----------------------------------------------------
create or replace function public.alumno_cambio_seccion() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m_antes numeric; m_despues numeric;
begin
  if new.seccion_id is distinct from old.seccion_id
     and old.seccion_id is not null and new.seccion_id is not null
     and coalesce(new.estado, 'activo') = 'activo' then
    select case when coalesce(old.beca, false) then 0
                when coalesce(old.monto_personalizado, 0) > 0 then old.monto_personalizado
                else coalesce(s.mensualidad, 0) end
      into m_antes from public.secciones s where s.id = old.seccion_id;
    select case when coalesce(new.beca, false) then 0
                when coalesce(new.monto_personalizado, 0) > 0 then new.monto_personalizado
                else coalesce(s.mensualidad, 0) end
      into m_despues from public.secciones s where s.id = new.seccion_id;
    insert into public.cambios_seccion
      (alumno_id, de_seccion_id, a_seccion_id, de_seccion, a_seccion, fecha,
       mensualidad_antes, mensualidad_despues, motivo)
    values
      (new.id, old.seccion_id, new.seccion_id,
       (select nombre from public.secciones where id = old.seccion_id),
       (select nombre from public.secciones where id = new.seccion_id),
       coalesce(nullif(current_setting('seeds.cambio_fecha', true), '')::date, current_date),
       m_antes, m_despues,
       nullif(current_setting('seeds.cambio_motivo', true), ''));
  end if;
  return new;
end $$;

drop trigger if exists trg_alumno_cambio_seccion on public.alumnos;
create trigger trg_alumno_cambio_seccion after update of seccion_id on public.alumnos
  for each row execute function public.alumno_cambio_seccion();

-- 3. FUNCIÓN DEL BOTÓN ---------------------------------------------
-- p_precio: null = no tocar el precio especial; 0 = usar el precio del
-- grupo nuevo; > 0 = precio especial nuevo.
create or replace function public.cambiar_seccion(
  p_alumnos text[], p_seccion text, p_motivo text default null,
  p_fecha date default null, p_precio numeric default null
) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not (public.es_admin() or public.tiene_alguno('{escuela.alumnos,escuela.secciones}'::text[])) then
    raise exception 'No tiene permiso para cambiar alumnos de sección.';
  end if;
  if not exists (select 1 from public.secciones where id = p_seccion) then
    raise exception 'La sección elegida no existe.';
  end if;
  perform set_config('seeds.cambio_motivo', coalesce(p_motivo, ''), true);
  perform set_config('seeds.cambio_fecha', coalesce(p_fecha::text, ''), true);
  update public.alumnos
     set seccion_id = p_seccion,
         monto_personalizado = case
           when p_precio is null or coalesce(beca, false) then monto_personalizado
           else p_precio end
   where id = any(p_alumnos) and estado = 'activo' and seccion_id is distinct from p_seccion;
  get diagnostics n = row_count;
  perform set_config('seeds.cambio_motivo', '', true);
  perform set_config('seeds.cambio_fecha', '', true);
  return n;
end $$;

revoke execute on function public.cambiar_seccion(text[], text, text, date, numeric) from public, anon;
grant execute on function public.cambiar_seccion(text[], text, text, date, numeric) to authenticated;
revoke execute on function public.alumno_cambio_seccion() from public, anon, authenticated;
