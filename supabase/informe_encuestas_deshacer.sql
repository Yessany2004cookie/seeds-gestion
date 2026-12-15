-- Deshace supabase/informe_encuestas.sql (borra las notas escritas del informe).
drop function if exists public.informe_maestros();
drop table if exists public.informe_encuestas_notas;
