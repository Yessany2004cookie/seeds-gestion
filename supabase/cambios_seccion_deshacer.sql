-- Deshace supabase/cambios_seccion.sql (borra el historial de cambios de sección).
-- Los alumnos se quedan en la sección donde están ahora; si hace falta
-- volver atrás, el respaldo está en respaldo_20261216_secciones.alumnos.
drop function if exists public.cambiar_seccion(text[], text, text, date, numeric);
drop trigger if exists trg_alumno_cambio_seccion on public.alumnos;
drop function if exists public.alumno_cambio_seccion();
drop table if exists public.cambios_seccion;
