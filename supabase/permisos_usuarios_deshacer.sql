-- ════════════════════════════════════════════════════════════════
--  DESHACER: permisos por módulo y pantalla (permisos_usuarios.sql)
--  Deja todo como estaba antes, usando el respaldo
--  respaldo_20261216_permisos. No toca datos de la escuela.
--  Las cuentas que tenían "Acceso por permisos" vuelven al tipo de acceso
--  que tenían antes; si no tenían perfil, se quedan sin acceso.
-- ════════════════════════════════════════════════════════════════

-- 1. Quitar las reglas nuevas
do $$
declare t text;
begin
  for t in select distinct tablename from pg_policies
           where schemaname = 'public' and policyname in ('permiso_ver','permiso_editar','permiso_ubicacion')
  loop
    execute format('drop policy if exists permiso_ver on public.%I', t);
    execute format('drop policy if exists permiso_editar on public.%I', t);
    execute format('drop policy if exists permiso_ubicacion on public.%I', t);
  end loop;
end $$;

-- 2. Restaurar las funciones tal como estaban
do $$
declare r record;
begin
  for r in select definicion from respaldo_20261216_permisos.funciones loop
    execute r.definicion;
  end loop;
end $$;

-- 3. Devolver cada cuenta a su tipo de acceso anterior
update public.perfiles p set rol = b.rol
from respaldo_20261216_permisos.perfiles b
where b.user_id = p.user_id and p.rol is distinct from b.rol;

delete from public.perfiles p
where not exists (select 1 from respaldo_20261216_permisos.perfiles b where b.user_id = p.user_id)
  and p.rol = 'personal';

-- 4. Quitar la columna, el tipo "personal" y las funciones nuevas
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check
  check (rol in ('admin','docente','marketing','rrhh'));
alter table public.perfiles drop column if exists permisos;

drop function if exists public.permisos_guardar(uuid, text, text[]);
drop function if exists public.usuarios_lista();
drop function if exists public.tiene_alguno(text[]);
drop function if exists public.tiene_permiso(text);
drop function if exists public.es_personal();

-- El respaldo se puede borrar cuando ya no haga falta:
-- drop schema respaldo_20261216_permisos cascade;
