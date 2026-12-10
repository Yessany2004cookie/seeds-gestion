-- ════════════════════════════════════════════════════════════
-- PÁGINA WEB EDITABLE (Marketing y administración)
--
-- 1. web_contenido: una fila por sección de la página pública
--    (portada, avisos, programas, cifras, docentes, galería, niveles,
--    Seeds Tech, contacto). El contenido va en "datos" (jsonb).
-- 2. web_historial: copia de cada versión anterior, para poder volver
--    atrás si alguien borra algo por error.
-- 3. Carpeta de fotos "web" en Storage: cualquiera puede VER las fotos
--    (la página es pública); solo administración y marketing suben o
--    borran.
--
-- La página pública lee web_contenido SIN sesión (solo lectura).
-- Nadie sin sesión puede cambiar nada. No toca alumnos, cobros ni
-- finanzas. Tablas nuevas: no hace falta respaldo de datos existentes.
-- Se puede correr varias veces. Requiere marketing_relacional.sql
-- (función es_marketing).
-- Deshacer: supabase/pagina_web_deshacer.sql
-- ════════════════════════════════════════════════════════════

-- 1. CONTENIDO ------------------------------------------------
create table if not exists public.web_contenido (
  clave text primary key,
  datos jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_por text
);

-- 2. HISTORIAL (se llena solo) --------------------------------
create table if not exists public.web_historial (
  id bigint generated always as identity primary key,
  clave text not null,
  datos jsonb not null,
  guardado_en timestamptz not null,
  guardado_por text
);
create index if not exists web_historial_clave on public.web_historial (clave, id desc);

create or replace function public.web_guardar_historial() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.datos is distinct from new.datos then
    insert into public.web_historial (clave, datos, guardado_en, guardado_por)
    values (old.clave, old.datos, old.updated_at, old.updated_por);
    -- se guardan las últimas 30 versiones de cada sección
    delete from public.web_historial h where h.clave = old.clave and h.id not in (
      select id from public.web_historial where clave = old.clave order by id desc limit 30);
  end if;
  new.updated_at := now();
  new.updated_por := coalesce((select email from auth.users where id = auth.uid()), new.updated_por);
  return new;
end $$;
drop trigger if exists web_historial_trg on public.web_contenido;
create trigger web_historial_trg before update on public.web_contenido
  for each row execute function public.web_guardar_historial();

-- Permisos
alter table public.web_contenido enable row level security;
alter table public.web_historial enable row level security;
drop policy if exists web_leer_publico on public.web_contenido;
create policy web_leer_publico on public.web_contenido for select to anon, authenticated using (true);
drop policy if exists web_editar on public.web_contenido;
create policy web_editar on public.web_contenido for all to authenticated
  using (public.es_admin() or public.es_marketing()) with check (public.es_admin() or public.es_marketing());
drop policy if exists web_historial_ver on public.web_historial;
create policy web_historial_ver on public.web_historial for select to authenticated
  using (public.es_admin() or public.es_marketing());
revoke all on public.web_contenido, public.web_historial from anon;
grant select on public.web_contenido to anon;

-- 3. FOTOS ----------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('web', 'web', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists web_fotos_subir on storage.objects;
create policy web_fotos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'web' and (public.es_admin() or public.es_marketing()));
drop policy if exists web_fotos_cambiar on storage.objects;
create policy web_fotos_cambiar on storage.objects for update to authenticated
  using (bucket_id = 'web' and (public.es_admin() or public.es_marketing()));
drop policy if exists web_fotos_borrar on storage.objects;
create policy web_fotos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'web' and (public.es_admin() or public.es_marketing()));
drop policy if exists web_fotos_listar on storage.objects;
create policy web_fotos_listar on storage.objects for select to authenticated
  using (bucket_id = 'web' and (public.es_admin() or public.es_marketing()));

-- 4. CONTENIDO INICIAL (lo que hoy dice la página) ------------
-- Solo se pone si la sección no existe; nunca pisa lo que Nayeli ya editó.
insert into public.web_contenido (clave, datos) values
('portada', jsonb_build_object(
  'titulo', '¡Domina el inglés desde cualquier lugar o presencialmente!',
  'texto', 'Clases de inglés para todas las edades, desde los 4 años hasta adultos, con la metodología Pearson. Presencial en Jesús de Otoro u online.',
  'boton', 'Inscríbete por WhatsApp',
  'foto', '')),
('avisos', jsonb_build_object('lista', jsonb_build_array(
  jsonb_build_object('titulo','Inscripciones abiertas','texto','Big Fun, Big English, Top Notch y Summit. ¡Escríbenos por WhatsApp!','foto','','enlace','','visible',true),
  jsonb_build_object('titulo','Cursos vacacionales','texto','Big English 1 al 3 y Top Notch 1 en noviembre y diciembre 2026 y enero 2027.','foto','','enlace','','visible',true),
  jsonb_build_object('titulo','Seeds Online','texto','Top Notch 1 online para jóvenes y adultos.','foto','','enlace','','visible',true),
  jsonb_build_object('titulo','¿Eres docente?','texto','Envíanos tu CV.','foto','','enlace','https://ewn5iy48.forms.app/formulario-sin-titulo','visible',true)))),
('programas', jsonb_build_object('lista', jsonb_build_array(
  jsonb_build_object('titulo','Inglés presencial','texto','Clases en Jesús de Otoro para niños, jóvenes y adultos.','foto',''),
  jsonb_build_object('titulo','Seeds Online','texto','Aprende inglés desde cualquier lugar.','foto',''),
  jsonb_build_object('titulo','Seeds Tech','texto','Computación y robótica con docentes ingenieros bilingües.','foto',''),
  jsonb_build_object('titulo','Cursos vacacionales','texto','Aprovecha las vacaciones para avanzar en inglés.','foto','')))),
('tech', jsonb_build_object(
  'texto', 'Programación, robótica, diseño 3D, pensamiento computacional e inglés técnico, con docentes ingenieros bilingües.',
  'avance', 60)),
('cifras', jsonb_build_object('alumnos_auto', true, 'alumnos', 97, 'niveles', 12, 'equipo', 10)),
('niveles', jsonb_build_object('lista', jsonb_build_array(
  jsonb_build_object('nombre','Big English 1 al 6','texto','Seis niveles de la serie Big English de Pearson para niños. Cursos vacacionales de los niveles 1 al 3.'),
  jsonb_build_object('nombre','Top Notch','texto','Fundamentals, 1, 2 y 3 para jóvenes y adultos. Top Notch 1 también online y en vacaciones.'),
  jsonb_build_object('nombre','Summit 1 y 2','texto','Inglés avanzado para jóvenes que vienen de los niveles de Seeds y adultos bilingües.')))),
('docentes', jsonb_build_object('lista', jsonb_build_array(
  jsonb_build_object('nombre','Mister Kerling Cantarero','cargo','Fundador','foto',''),
  jsonb_build_object('nombre','Ing. Yessany Lizeth Lemus','cargo','Directora','foto',''),
  jsonb_build_object('nombre','Ing. Nayeli Benitez','cargo','Editora','foto',''),
  jsonb_build_object('nombre','Lic. Mayling Lizeth Cantarero','cargo','Pedagoga bilingüe','foto',''),
  jsonb_build_object('nombre','Lic. Noemi Orellana','cargo','Pedagoga bilingüe','foto',''),
  jsonb_build_object('nombre','Miss Anny Reyes Andrade','cargo','Docente de inglés','foto',''),
  jsonb_build_object('nombre','Mr. Edgardo Lemus Cantarero','cargo','Docente','foto',''),
  jsonb_build_object('nombre','Miss Abby Tosta','cargo','Docente de inglés','foto',''),
  jsonb_build_object('nombre','Miss Angelica Tosta','cargo','Asistente','foto',''),
  jsonb_build_object('nombre','Miss Jeally Cantarero','cargo','Docente de inglés','foto','')))),
('galeria', jsonb_build_object('lista', '[]'::jsonb)),
('contacto', jsonb_build_object(
  'telefono', '(+504) 8976-6542',
  'whatsapp', '50489766542',
  'correo', 'seedsenglishschoolcantarero@gmail.com',
  'direccion', 'Calle Escuela Carías, hacia el este, Jesús de Otoro, Honduras',
  'facebook', 'https://www.facebook.com/profile.php?id=100064005106825',
  'instagram', 'https://www.instagram.com/seeds_english_school2024/',
  'tiktok', 'https://www.tiktok.com/@seedenglishschool'))
on conflict (clave) do nothing;

-- 5. ALUMNOS ACTIVOS PARA LA CIFRA AUTOMÁTICA -----------------
-- La página pública solo puede saber CUÁNTOS alumnos activos hay (un número),
-- nunca nombres ni datos.
create or replace function public.web_alumnos_activos() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.alumnos where coalesce(estado, 'activo') = 'activo';
$$;
revoke execute on function public.web_alumnos_activos() from public;
grant execute on function public.web_alumnos_activos() to anon, authenticated;

-- Comprobar
select clave, updated_at from public.web_contenido order by clave;
