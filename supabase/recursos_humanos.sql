-- ════════════════════════════════════════════════════════════
-- RECURSOS HUMANOS (tablero con gráficas + acceso de solo lectura)
--
-- 1. Nuevo rol "rrhh" en perfiles: SOLO VE el tablero de Recursos
--    humanos. No puede cambiar nada, y no ve cobros, finanzas,
--    salarios, teléfonos ni nombres de familias.
--    Si su cuenta está enlazada a un maestro, conserva su portal
--    docente (sus grupos), igual que un docente.
-- 2. rrhh_datos(desde, hasta): entrada y salida de docentes y las
--    clases con lista, para un rango de fechas.
-- 3. rrhh_marketing(): resultados de las encuestas de satisfacción y de
--    los alumnos dados de baja, sin enlaces ni nombres de familias.
-- Las dos funciones solo responden a administración y a rrhh, y solo
-- leen: no hay ninguna regla que deje a rrhh escribir en una tabla.
--
-- Antes: correr supabase/marcas_docentes.sql (Entrada y salida). Si aún
-- no está, esto funciona igual y la parte de marcas sale vacía.
-- Respaldo previo: esquema respaldo_20261209_rrhh (tabla perfiles).
-- Se puede correr varias veces sin problema. No borra ningún dato.
-- Deshacer: supabase/recursos_humanos_deshacer.sql
-- ════════════════════════════════════════════════════════════

-- 0. RESPALDO -------------------------------------------------
create schema if not exists respaldo_20261209_rrhh;
do $$ begin
  if to_regclass('respaldo_20261209_rrhh.perfiles') is null then
    create table respaldo_20261209_rrhh.perfiles as table public.perfiles;
  end if;
end $$;
revoke all on schema respaldo_20261209_rrhh from public, anon, authenticated;

-- 1. ROL ------------------------------------------------------
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('admin','docente','marketing','rrhh'));

create or replace function public.es_rrhh() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where user_id = auth.uid() and rol = 'rrhh');
$$;
revoke execute on function public.es_rrhh() from public, anon;
grant execute on function public.es_rrhh() to authenticated;

-- RRHH enlazado a un maestro conserva su portal docente (sus grupos)
create or replace function public.mi_maestro_id() returns text
language sql stable security definer set search_path = public as $$
  select maestro_id from public.perfiles where user_id = auth.uid() and rol in ('docente','marketing','rrhh');
$$;

-- 2. ENTRADA Y SALIDA + CLASES CON LISTA ------------------------
create or replace function public.rrhh_datos(p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v jsonb;
  v_marcas jsonb := null;
begin
  if not (public.es_admin() or public.es_rrhh()) then raise exception 'SIN_PERMISO'; end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 400 then raise exception 'RANGO_INVALIDO'; end if;

  -- Solo id, nombre y grupos del maestro (sin salario, teléfono ni correo)
  select jsonb_build_object(
    'maestros', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nombre', m.nombre, 'secciones_ids', coalesce(m.secciones_ids, '[]'::jsonb)) order by m.nombre) from public.maestros m), '[]'::jsonb),
    'secciones', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre, 'horario', s.horario, 'activa', s.activa, 'sucursal_id', s.sucursal_id, 'creada', (s.created_at at time zone 'America/Tegucigalpa')::date) order by s.nombre) from public.secciones s), '[]'::jsonb),
    'sucursales', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre)) from public.sucursales x), '[]'::jsonb),
    -- Una fila por clase con lista: grupo, fecha, alumnos marcados, presentes y quién la pasó
    'clases', coalesce((select jsonb_agg(c order by c->>'fecha') from (
        select jsonb_build_object('seccion_id', a.seccion_id, 'fecha', a.fecha, 'alumnos', count(*),
                                  'presentes', count(*) filter (where a.estado in ('presente','tarde')),
                                  'maestro_id', min(a.maestro_id)) c
        from public.asistencias a where a.fecha between p_desde and p_hasta
        group by a.seccion_id, a.fecha) q), '[]'::jsonb)
  ) into v;

  if to_regclass('public.marcas_docentes') is not null then
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object('maestro_id', m.maestro_id, 'tipo', m.tipo, 'marcado_at', m.marcado_at, 'fecha', m.fecha,
               'sucursal_id', m.sucursal_id, 'distancia_m', m.distancia_m, 'precision_m', m.precision_m) order by m.marcado_at), '[]'::jsonb)
      from public.marcas_docentes m where m.fecha between $1 and $2 $q$
      into v_marcas using p_desde, p_hasta;
  end if;
  return v || jsonb_build_object('marcas', v_marcas);
end $$;
revoke execute on function public.rrhh_datos(date, date) from public, anon;
grant execute on function public.rrhh_datos(date, date) to authenticated;

-- 3. RESULTADOS DE MARKETING RELACIONAL ---------------------------
-- Sin enlaces (token), sin padre ni nombre de alumno: solo respuestas.
create or replace function public.rrhh_marketing() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_camp jsonb := '[]'::jsonb;
  v_bajas jsonb := '[]'::jsonb;
begin
  if not (public.es_admin() or public.es_rrhh()) then raise exception 'SIN_PERMISO'; end if;
  if to_regclass('public.satisfaccion_campanas') is not null then
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'nombre', c.nombre, 'preguntas', c.preguntas, 'cerrada', c.cerrada, 'created_at', c.created_at,
        'familias', (select count(*) from public.satisfaccion_respuestas r where r.campana_id = c.id),
        'enviadas', (select count(*) from public.satisfaccion_respuestas r where r.campana_id = c.id and (r.enviada_en is not null or r.respondida_en is not null)),
        'respuestas', coalesce((select jsonb_agg(r.respuestas order by r.respondida_en) from public.satisfaccion_respuestas r where r.campana_id = c.id and r.respondida_en is not null), '[]'::jsonb)
      ) order by c.created_at desc), '[]'::jsonb)
      from public.satisfaccion_campanas c $q$ into v_camp;
  end if;
  if to_regclass('public.encuestas_desercion') is not null then
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object(
        'fecha_baja', e.fecha_baja, 'seccion_id', e.seccion_id, 'enviada', e.enviada_en is not null, 'respondida', e.respondida_en is not null,
        'motivo', e.motivo, 'satisfaccion', e.satisfaccion, 'volveria', e.volveria, 'comentario', e.comentario
      ) order by e.fecha_baja), '[]'::jsonb)
      from public.encuestas_desercion e $q$ into v_bajas;
  end if;
  return jsonb_build_object('campanas', v_camp, 'bajas', v_bajas);
end $$;
revoke execute on function public.rrhh_marketing() from public, anon;
grant execute on function public.rrhh_marketing() to authenticated;

