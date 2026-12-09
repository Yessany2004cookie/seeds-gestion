-- ════════════════════════════════════════════════════════════
-- ENTRADA Y SALIDA DE DOCENTES CON UBICACIÓN
--
-- 1. Cada sede guarda su ubicación (latitud, longitud) y un radio en
--    metros. Administración la guarda desde el sistema, parada en la
--    escuela, con el botón "Usar mi ubicación actual".
-- 2. Tabla marcas_docentes: cada entrada o salida con la hora del
--    SERVIDOR (no la del teléfono), la ubicación, la distancia a la sede
--    y la precisión del GPS.
-- 3. marcar_docente(): lo único con lo que un docente puede marcar. Revisa
--    en la base de datos que esté dentro del radio de una sede y que no
--    marque dos entradas o dos salidas seguidas. El docente solo puede
--    VER sus marcas; no puede cambiarlas ni borrarlas.
--
-- Respaldo previo: esquema respaldo_20261209_marcas (tabla sucursales).
-- Se puede correr varias veces sin problema. No borra ningún dato.
-- Deshacer: supabase/marcas_docentes_deshacer.sql
-- ════════════════════════════════════════════════════════════

-- 0. RESPALDO -------------------------------------------------
create schema if not exists respaldo_20261209_marcas;
do $$ begin
  if to_regclass('respaldo_20261209_marcas.sucursales') is null then
    create table respaldo_20261209_marcas.sucursales as table public.sucursales;
  end if;
end $$;
revoke all on schema respaldo_20261209_marcas from public, anon, authenticated;

-- 1. UBICACIÓN DE CADA SEDE -----------------------------------
alter table public.sucursales add column if not exists lat double precision;
alter table public.sucursales add column if not exists lng double precision;
alter table public.sucursales add column if not exists radio_m integer not null default 150;

-- 2. MARCAS ---------------------------------------------------
create table if not exists public.marcas_docentes (
  id uuid primary key default gen_random_uuid(),
  maestro_id text not null references public.maestros(id) on delete cascade,
  tipo text not null check (tipo in ('entrada','salida')),
  marcado_at timestamptz not null default now(),
  fecha date not null default (now() at time zone 'America/Tegucigalpa')::date,
  sucursal_id text references public.sucursales(id) on delete set null,
  lat double precision,
  lng double precision,
  precision_m integer,
  distancia_m integer,
  dispositivo text,
  user_id uuid default auth.uid()
);
create index if not exists marcas_docentes_maestro_fecha on public.marcas_docentes (maestro_id, fecha);
create index if not exists marcas_docentes_fecha on public.marcas_docentes (fecha);

alter table public.marcas_docentes enable row level security;
drop policy if exists admin_todo on public.marcas_docentes;
create policy admin_todo on public.marcas_docentes for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- El docente solo ve sus propias marcas (no inserta directo: usa marcar_docente)
drop policy if exists docente_ver_marcas on public.marcas_docentes;
create policy docente_ver_marcas on public.marcas_docentes for select to authenticated
  using (maestro_id = (select p.maestro_id from public.perfiles p where p.user_id = auth.uid()));

-- 3. MARCAR ---------------------------------------------------
create or replace function public.marcar_docente(p_tipo text, p_lat double precision, p_lng double precision, p_precision double precision, p_dispositivo text default null)
returns public.marcas_docentes
language plpgsql security definer set search_path = public as $$
declare
  v_maestro text;
  v_fecha date := (now() at time zone 'America/Tegucigalpa')::date;
  v_ultima text;
  v_suc record;
  v_tolerancia double precision;
  v_fila public.marcas_docentes;
begin
  select maestro_id into v_maestro from public.perfiles where user_id = auth.uid() and maestro_id is not null;
  if v_maestro is null then raise exception 'SIN_MAESTRO'; end if;
  if p_tipo not in ('entrada','salida') then raise exception 'TIPO_INVALIDO'; end if;
  if p_lat is null or p_lng is null or abs(p_lat) > 90 or abs(p_lng) > 180 then raise exception 'SIN_UBICACION'; end if;

  -- Entrada y salida se alternan en el día (evita marcar dos veces por doble toque)
  select tipo into v_ultima from public.marcas_docentes
    where maestro_id = v_maestro and fecha = v_fecha order by marcado_at desc limit 1;
  if p_tipo = 'entrada' and v_ultima = 'entrada' then raise exception 'YA_ENTRADA'; end if;
  if p_tipo = 'salida' and coalesce(v_ultima, 'salida') = 'salida' then raise exception 'SIN_ENTRADA'; end if;

  -- Sede más cercana que tenga ubicación guardada (distancia en metros)
  select s.id, s.radio_m,
         round(2 * 6371000 * asin(sqrt(
           power(sin(radians(p_lat - s.lat) / 2), 2) +
           cos(radians(s.lat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - s.lng) / 2), 2))))::int as dist
    into v_suc
    from public.sucursales s
    where s.lat is not null and s.lng is not null and coalesce(s.activa, true)
    order by dist limit 1;
  if v_suc.id is null then raise exception 'ESCUELA_SIN_UBICACION'; end if;

  -- Se perdona hasta 50 m de imprecisión del GPS
  v_tolerancia := least(coalesce(p_precision, 0), 50);
  if v_suc.dist - v_tolerancia > v_suc.radio_m then raise exception 'LEJOS:%', v_suc.dist; end if;

  insert into public.marcas_docentes (maestro_id, tipo, fecha, sucursal_id, lat, lng, precision_m, distancia_m, dispositivo)
  values (v_maestro, p_tipo, v_fecha, v_suc.id, p_lat, p_lng, round(p_precision)::int, v_suc.dist, left(p_dispositivo, 200))
  returning * into v_fila;
  return v_fila;
end $$;
revoke execute on function public.marcar_docente(text, double precision, double precision, double precision, text) from public, anon;
grant execute on function public.marcar_docente(text, double precision, double precision, double precision, text) to authenticated;
