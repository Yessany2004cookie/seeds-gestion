-- Deshace supabase/secciones_pausa.sql: todas las secciones vuelven a estar
-- activas y se borra el historial de pausas. Alumnos y cobros no se tocan.
-- La tabla secciones como estaba antes queda en respaldo_20261216_pausa.secciones.
drop function if exists public.pausar_seccion(text, text, date);
drop function if exists public.reactivar_seccion(text, date, text);
drop table if exists public.secciones_pausas;
alter table public.secciones drop column if exists pausa_motivo;
alter table public.secciones drop column if exists pausa_desde;
alter table public.secciones drop column if exists pausada;
