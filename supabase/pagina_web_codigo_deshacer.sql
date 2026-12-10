-- Deshacer supabase/pagina_web_codigo.sql (permiso del modo código de la página web)
drop trigger if exists web_revisar_codigo_trg on public.web_contenido;
drop function if exists public.web_revisar_codigo();
drop function if exists public.puede_codigo_web();
alter table public.perfiles drop column if exists puede_codigo;
-- El respaldo queda en el esquema respaldo_20261210_web (se puede borrar con:
-- drop schema respaldo_20261210_web cascade;)
