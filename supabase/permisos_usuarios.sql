-- ════════════════════════════════════════════════════════════════
--  PERMISOS POR MÓDULO Y PANTALLA PARA CADA USUARIO
--  Configuración → Usuarios y permisos
--
--  Pegar UNA vez en Supabase → SQL Editor → New query → Run.
--  Se puede volver a ejecutar sin problema.
--  Para deshacer: supabase/permisos_usuarios_deshacer.sql
--
--  Qué hace:
--   0. Respaldo: copia "perfiles" y las funciones que se tocan al esquema
--      respaldo_20261216_permisos (el deshacer las restaura tal cual).
--   1. Nuevo tipo de acceso "personal" (= Acceso por permisos) y columna
--      perfiles.permisos con la lista de pantallas que puede ver, por
--      ejemplo {"cobros.facturas","cobros.historial","escuela.alumnos"}.
--   2. Funciones tiene_permiso() / es_personal().
--   3. Reglas en cada tabla: la persona con acceso por permisos solo lee y
--      cambia los datos de los módulos que tiene marcados.
--   4. Marketing, Recursos humanos y Contabilidad reconocen esos permisos.
--   5. Funciones usuarios_lista() y permisos_guardar() para la pantalla.
--
--  Lo que NO cambia:
--   - Administración completa (rol admin) sigue viendo y haciendo todo:
--     es_admin() no se toca.
--   - Docentes, Marketing (Nayeli) y Recursos humanos siguen igual.
--   - Nadie puede cambiar sus propios permisos (así nadie se quita el
--     acceso por error) y Configuración queda solo para administración
--     completa.
--   - No se borra ni se cambia ningún dato de la escuela.
-- ════════════════════════════════════════════════════════════════

-- 0. RESPALDO ------------------------------------------------------
create schema if not exists respaldo_20261216_permisos;

do $$
begin
  if to_regclass('respaldo_20261216_permisos.perfiles') is null then
    execute 'create table respaldo_20261216_permisos.perfiles as table public.perfiles';
  end if;
  if to_regclass('respaldo_20261216_permisos.funciones') is null then
    execute $q$
      create table respaldo_20261216_permisos.funciones as
      select p.proname as nombre, pg_get_functiondef(p.oid) as definicion
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname in ('es_marketing','es_rrhh','mi_maestro_id',
                          'contab_cerrar','contab_generar','contab_reabrir','contab_registrar')
    $q$;
  end if;
end $$;

revoke all on schema respaldo_20261216_permisos from public, anon, authenticated;

-- 1. TIPO DE ACCESO "personal" Y COLUMNA permisos -------------------
alter table public.perfiles add column if not exists permisos text[];

alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check
  check (rol in ('admin','docente','marketing','rrhh','personal'));

-- 2. FUNCIONES DE APOYO --------------------------------------------
-- es_personal(): la cuenta tiene "Acceso por permisos"
create or replace function public.es_personal() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where user_id = auth.uid() and rol = 'personal');
$$;

-- tiene_permiso('cobros') → tiene alguna pantalla de Cobros
-- tiene_permiso('cobros.facturas') → tiene esa pantalla
create or replace function public.tiene_permiso(p_clave text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.perfiles p, unnest(coalesce(p.permisos, '{}')) x
    where p.user_id = auth.uid() and p.rol = 'personal'
      and (x = p_clave or left(x, length(p_clave) + 1) = p_clave || '.')
  );
$$;

-- Alguna de varias claves
create or replace function public.tiene_alguno(p_claves text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from unnest(p_claves) c where public.tiene_permiso(c));
$$;

revoke execute on function public.es_personal(), public.tiene_permiso(text), public.tiene_alguno(text[]) from public, anon;
grant execute on function public.es_personal(), public.tiene_permiso(text), public.tiene_alguno(text[]) to authenticated;

-- Marketing y Recursos humanos reconocen a quien tiene esos permisos
create or replace function public.es_marketing() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where user_id = auth.uid() and rol = 'marketing')
      or public.tiene_permiso('marketing');
$$;

create or replace function public.es_rrhh() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where user_id = auth.uid() and rol = 'rrhh')
      or public.tiene_permiso('rrhh');
$$;

-- Si la cuenta con permisos es también de un maestro, conserva su portal docente
create or replace function public.mi_maestro_id() returns text
language sql stable security definer set search_path = public as $$
  select maestro_id from public.perfiles where user_id = auth.uid() and rol in ('docente','marketing','rrhh','personal');
$$;

-- Contabilidad: las funciones aceptan también a quien tiene el módulo
do $$
declare r record; d text;
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('contab_cerrar','contab_generar','contab_reabrir','contab_registrar')
  loop
    d := pg_get_functiondef(r.oid);
    if position('tiene_permiso(''contabilidad'')' in d) = 0 then
      d := replace(d, 'if not public.es_admin() then', 'if not (public.es_admin() or public.tiene_permiso(''contabilidad'')) then');
      execute d;
    end if;
  end loop;
end $$;

-- 3. REGLAS POR TABLA ----------------------------------------------
-- Para cada tabla: "permiso_ver" (leer) y "permiso_editar" (crear, cambiar
-- y borrar). Solo aplican a cuentas con Acceso por permisos; las reglas de
-- administración, docentes y marketing que ya existen no se tocan.
do $$
declare
  r record;
begin
  for r in select * from (values
    -- tabla,                 leer (cualquiera de estas),                                       editar (cualquiera de estas)
    ('sucursales',            '{*}',                                                             '{}'),
    ('secciones',             '{*}',                                                             '{escuela.secciones}'),
    ('alumnos',               '{*}',                                                             '{escuela.alumnos,escuela.secciones}'),
    ('padres',                '{*}',                                                             '{escuela.alumnos}'),
    ('maestros',              '{inicio,escuela,finanzas,contabilidad}',                          '{escuela.maestros,escuela.secciones}'),
    ('facturas',              '{inicio,escuela.alumnos,cobros,finanzas,contabilidad}',           '{cobros.facturas,cobros.historial}'),
    ('materiales',            '{inicio,cobros,finanzas,contabilidad,escuela.secciones}',         '{cobros.materiales}'),
    ('ventas_material',       '{inicio,cobros,finanzas,contabilidad,escuela.secciones}',         '{cobros.materiales,escuela.secciones}'),
    ('conceptos_graduacion',  '{inicio,cobros,finanzas,contabilidad}',                           '{cobros.graduacion}'),
    ('cobros_graduacion',     '{inicio,cobros,finanzas,contabilidad}',                           '{cobros.graduacion}'),
    ('gastos_graduacion',     '{inicio,cobros.graduacion,finanzas,contabilidad}',                '{cobros.graduacion,finanzas}'),
    ('recordatorios_enviados','{inicio,cobros,finanzas}',                                        '{cobros,finanzas}'),
    ('gastos',                '{inicio,finanzas,contabilidad}',                                  '{finanzas}'),
    ('otros_ingresos',        '{inicio,finanzas,contabilidad}',                                  '{finanzas}'),
    ('deudas',                '{inicio,finanzas,contabilidad}',                                  '{finanzas}'),
    ('cuentas_por_pagar',     '{inicio,finanzas,contabilidad}',                                  '{finanzas}'),
    ('alertas_ignoradas',     '{inicio,finanzas}',                                               '{finanzas}'),
    ('ajustes_sistema',       '{*}',                                                             '{finanzas}'),
    ('contab_asientos',       '{inicio,finanzas,contabilidad}',                                  '{contabilidad}'),
    ('contab_lineas',         '{inicio,finanzas,contabilidad}',                                  '{contabilidad}'),
    ('contab_cuentas',        '{inicio,finanzas,contabilidad}',                                  '{contabilidad}'),
    ('contab_periodos',       '{inicio,finanzas,contabilidad}',                                  '{contabilidad}'),
    ('contab_config',         '{inicio,finanzas,contabilidad}',                                  '{contabilidad}'),
    ('asistencias',           '{inicio,escuela.docentes}',                                       '{escuela.docentes}'),
    ('reflections',           '{escuela.docentes}',                                              '{escuela.docentes}'),
    ('reportes_clase',        '{escuela.docentes}',                                              '{escuela.docentes}'),
    ('solicitudes',           '{escuela.docentes}',                                              '{escuela.docentes}'),
    ('bitacora',              '{escuela.docentes}',                                              '{escuela.docentes}'),
    ('formularios',           '{escuela.docentes}',                                              '{escuela.docentes}'),
    ('marcas_docentes',       '{rrhh}',                                                          '{rrhh.rrhh}'),
    ('encuestas_desercion',   '{escuela.alumnos}',                                               '{escuela.alumnos}')
  ) as t(tabla, leer, editar)
  loop
    if to_regclass('public.' || r.tabla) is null then continue; end if;
    execute format('drop policy if exists permiso_ver on public.%I', r.tabla);
    execute format('drop policy if exists permiso_editar on public.%I', r.tabla);
    if r.leer = '{*}' then
      execute format('create policy permiso_ver on public.%I for select to authenticated using (public.es_personal())', r.tabla);
    else
      execute format('create policy permiso_ver on public.%I for select to authenticated using (public.tiene_alguno(%L::text[]))', r.tabla, r.leer);
    end if;
    if r.editar <> '{}' then
      execute format('create policy permiso_editar on public.%I for all to authenticated using (public.tiene_alguno(%L::text[])) with check (public.tiene_alguno(%L::text[]))', r.tabla, r.editar, r.editar);
    end if;
  end loop;
end $$;

-- La ubicación de la sede (Recursos humanos → Ubicación y código QR)
drop policy if exists permiso_ubicacion on public.sucursales;
create policy permiso_ubicacion on public.sucursales for update to authenticated
  using (public.tiene_permiso('rrhh.rh_ubicacion')) with check (public.tiene_permiso('rrhh.rh_ubicacion'));

-- 4. FUNCIONES PARA LA PANTALLA ------------------------------------
-- Lista de cuentas que pueden entrar al sistema (con o sin acceso todavía)
create or replace function public.usuarios_lista()
returns table (user_id uuid, email text, rol text, maestro_id text, maestro text,
               permisos text[], ultimo_ingreso timestamptz, creado timestamptz)
language sql stable security definer set search_path = public as $$
  select u.id, coalesce(p.email, u.email)::text, p.rol, p.maestro_id, m.nombre,
         p.permisos, u.last_sign_in_at, u.created_at
  from auth.users u
  left join public.perfiles p on p.user_id = u.id
  left join public.maestros m on m.id = p.maestro_id
  where public.es_admin()
  order by (p.rol is null), coalesce(m.nombre, p.email, u.email);
$$;

-- Guardar el tipo de acceso y los permisos de una cuenta
create or replace function public.permisos_guardar(p_user uuid, p_rol text, p_permisos text[])
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_maestro text;
  v_existe boolean;
  v_lista text[];
begin
  if not public.es_admin() then raise exception 'Solo administración completa puede dar permisos.'; end if;
  if p_user is null then raise exception 'Falta la cuenta.'; end if;
  if p_user = auth.uid() then raise exception 'No puede cambiar sus propios permisos. Pídaselo a otra persona de administración.'; end if;
  if p_rol not in ('admin','personal','docente','marketing','rrhh') then raise exception 'Tipo de acceso no válido.'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'Esa cuenta no existe.'; end if;

  select true, maestro_id into v_existe, v_maestro from public.perfiles where user_id = p_user;
  if p_rol in ('docente','marketing','rrhh') and v_maestro is null then
    raise exception 'Ese tipo de acceso necesita una cuenta enlazada a un maestro (Maestros → Dar acceso).';
  end if;

  if p_rol = 'personal' then
    select coalesce(array_agg(distinct x order by x), '{}') into v_lista
    from unnest(coalesce(p_permisos, '{}')) x
    where x ~ '^[a-z_]+\.[a-z_]+$' and split_part(x, '.', 1) <> 'configuracion';
  else
    v_lista := null;
  end if;

  if coalesce(v_existe, false) then
    update public.perfiles set rol = p_rol, permisos = v_lista where user_id = p_user;
  else
    insert into public.perfiles (user_id, rol, email, permisos)
    select u.id, p_rol, u.email, v_lista from auth.users u where u.id = p_user;
  end if;
end $$;

revoke execute on function public.usuarios_lista(), public.permisos_guardar(uuid, text, text[]) from public, anon;
grant execute on function public.usuarios_lista(), public.permisos_guardar(uuid, text, text[]) to authenticated;

-- Comprobación: debe mostrar las cuentas y su tipo de acceso
select rol, count(*) from public.perfiles group by rol order by rol;
