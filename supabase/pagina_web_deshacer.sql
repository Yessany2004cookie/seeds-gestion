-- DESHACER pagina_web.sql (borra el contenido editable de la página web,
-- su historial y las reglas de la carpeta de fotos "web").
-- Las fotos subidas quedan en Storage; bórrelas desde Storage → web si ya no las quiere.
drop policy if exists web_fotos_subir on storage.objects;
drop policy if exists web_fotos_cambiar on storage.objects;
drop policy if exists web_fotos_borrar on storage.objects;
drop policy if exists web_fotos_listar on storage.objects;
drop function if exists public.web_alumnos_activos();
drop table if exists public.web_historial;
drop table if exists public.web_contenido;
drop function if exists public.web_guardar_historial();
