-- DESHACER recursos_humanos.sql
-- Quita el tablero de Recursos humanos y el rol rrhh. Las cuentas con
-- rol rrhh pasan a "docente" para que el cambio de regla no falle
-- (si no tenían maestro enlazado, quedan sin acceso a nada).
drop function if exists public.rrhh_marketing();
drop function if exists public.rrhh_datos(date, date);

create or replace function public.mi_maestro_id() returns text
language sql stable security definer set search_path = public as $$
  select maestro_id from public.perfiles where user_id = auth.uid() and rol in ('docente','marketing');
$$;
drop function if exists public.es_rrhh();

update public.perfiles set rol = 'docente' where rol = 'rrhh';
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('admin','docente','marketing'));
-- El respaldo (esquema respaldo_20261209_rrhh) se deja por seguridad.
