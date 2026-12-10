-- ════════════════════════════════════════════════════════════
-- PÁGINA WEB: PERMISO DEL MODO CÓDIGO (solo desarrollador)
--
-- 1. perfiles.puede_codigo: administración marca qué cuenta de Marketing
--    es desarrollador (Marketing → Página web → Permisos). Por defecto NO.
--    Solo administración puede cambiarlo (perfiles ya solo lo edita admin).
-- 2. La base de datos no deja que una cuenta sin ese permiso cambie el
--    CSS o el HTML propio de la página (aunque lo intente por fuera).
--
-- No toca alumnos, cobros ni finanzas. Respaldo de perfiles antes del
-- cambio en respaldo_20261210_web. Se puede correr varias veces.
-- Deshacer: supabase/pagina_web_codigo_deshacer.sql
-- ════════════════════════════════════════════════════════════

-- Respaldo
create schema if not exists respaldo_20261210_web;
do $$ begin
  if not exists (select 1 from information_schema.tables where table_schema = 'respaldo_20261210_web' and table_name = 'perfiles') then
    create table respaldo_20261210_web.perfiles as table public.perfiles;
  end if;
  if not exists (select 1 from information_schema.tables where table_schema = 'respaldo_20261210_web' and table_name = 'web_contenido') then
    create table respaldo_20261210_web.web_contenido as table public.web_contenido;
  end if;
end $$;

-- 1. Permiso
alter table public.perfiles add column if not exists puede_codigo boolean not null default false;

create or replace function public.puede_codigo_web() returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin() or coalesce((select p.puede_codigo from public.perfiles p where p.user_id = auth.uid()), false);
$$;

-- 2. Candado en la base de datos
create or replace function public.web_revisar_codigo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.clave = 'ediciones' and not public.puede_codigo_web() then
    if coalesce(new.datos->>'css', '') is distinct from coalesce(case when tg_op = 'UPDATE' then old.datos->>'css' end, '')
       or coalesce(new.datos->>'html', '') is distinct from coalesce(case when tg_op = 'UPDATE' then old.datos->>'html' end, '') then
      raise exception 'Solo un desarrollador con permiso puede cambiar el código (CSS/HTML) de la página web';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists web_revisar_codigo_trg on public.web_contenido;
create trigger web_revisar_codigo_trg before insert or update on public.web_contenido
  for each row execute function public.web_revisar_codigo();

-- Verificación: debe salir puede_codigo = false para todos
select user_id, rol, email, puede_codigo from public.perfiles order by rol;
