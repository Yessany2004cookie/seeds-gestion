-- Deshace supabase/marcas_docentes.sql
-- OJO: borra las marcas de entrada y salida que se hayan hecho.
drop function if exists public.marcar_docente(text, double precision, double precision, double precision, text);
drop table if exists public.marcas_docentes;
alter table public.sucursales drop column if exists lat;
alter table public.sucursales drop column if exists lng;
alter table public.sucursales drop column if exists radio_m;
-- El respaldo queda en respaldo_20261209_marcas.sucursales (se puede borrar con:
-- drop schema respaldo_20261209_marcas cascade;)
