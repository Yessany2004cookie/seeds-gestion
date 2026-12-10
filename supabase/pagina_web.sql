-- ════════════════════════════════════════════════════════════
-- PÁGINA WEB EDITABLE (Marketing y administración)
--
-- 1. web_contenido: el sitio completo (clave "sitio"): colores, letras,
--    datos de contacto, páginas y sus secciones (bloques). Lo edita el
--    constructor de Marketing → Página web.
-- 2. web_historial: copia de cada versión anterior (últimas 30), para poder volver
--    atrás si alguien borra algo por error.
-- 3. Carpeta de fotos "web" en Storage: cualquiera puede VER las fotos
--    (la página es pública); solo administración y marketing suben o
--    borran.
-- La página pública se sirve desde este mismo proyecto (sitio.html).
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
-- Todo el sitio es un solo documento (clave "sitio"): tema (colores,
-- letras, contacto) y páginas con sus secciones. Solo se pone si no
-- existe; nunca pisa lo que Marketing ya editó.
insert into public.web_contenido (clave, datos) values ('sitio', $sitio$
{
 "tema": {
  "nombre": "Seeds English School",
  "logo": "",
  "primario": "#D9641E",
  "secundario": "#1B2A4A",
  "fondo": "#FFFFFF",
  "fondo2": "#F6F3EF",
  "texto": "#1F2937",
  "letraTitulo": "Manrope",
  "letraTexto": "Inter",
  "redondeo": 14,
  "telefono": "(+504) 8976-6542",
  "whatsapp": "50489766542",
  "correo": "seedsenglishschoolcantarero@gmail.com",
  "direccion": "Calle Escuela Carías, hacia el este, Jesús de Otoro, Honduras",
  "lat": "14.480496",
  "lng": "-87.9799",
  "facebook": "https://www.facebook.com/profile.php?id=100064005106825",
  "instagram": "https://www.instagram.com/seeds_english_school2024/",
  "tiktok": "https://www.tiktok.com/@seedenglishschool",
  "botonMenu": "Inscríbete",
  "css": ""
 },
 "paginas": [
  {
   "id": "inicio",
   "titulo": "Inicio",
   "ruta": "",
   "enMenu": true,
   "secciones": [
    {
     "id": "kkpq90k",
     "tipo": "portada",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Clases de inglés para todas las edades, desde los 4 años hasta adultos, con la metodología Pearson.",
     "eti": "Seeds English School",
     "titulo": "¡Domina el inglés desde cualquier lugar o presencialmente!",
     "foto": "",
     "boton": "Inscríbete por WhatsApp",
     "enlace": "https://wa.me/50489766542",
     "boton2": "Ver niveles",
     "enlace2": "/niveles"
    },
    {
     "id": "aymduk3",
     "tipo": "tarjetas",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Elige la forma de aprender que mejor se adapta a ti.",
     "titulo": "Nuestros programas",
     "columnas": "4",
     "items": [
      {
       "visible": true,
       "titulo": "Inglés presencial",
       "texto": "Clases en Jesús de Otoro para niños, jóvenes y adultos, con la metodología Pearson.",
       "foto": "",
       "boton": "Más información",
       "enlace": "https://wa.me/50489766542"
      },
      {
       "visible": true,
       "titulo": "Seeds Online",
       "texto": "Aprende inglés desde cualquier lugar con clases en vivo.",
       "foto": "",
       "boton": "Más información",
       "enlace": "https://wa.me/50489766542"
      },
      {
       "visible": true,
       "titulo": "Seeds Tech",
       "eti": "Próximamente",
       "texto": "Computación y robótica con docentes ingenieros bilingües.",
       "foto": "",
       "boton": "Más información",
       "enlace": "https://wa.me/50489766542"
      },
      {
       "visible": true,
       "titulo": "Cursos vacacionales",
       "texto": "Aprovecha las vacaciones para avanzar en inglés.",
       "foto": "",
       "boton": "Más información",
       "enlace": "https://wa.me/50489766542"
      }
     ]
    },
    {
     "id": "ks6gdqo",
     "tipo": "texto",
     "visible": true,
     "estilo": {
      "fondo": "#1B2A4A",
      "texto": "#FFFFFF"
     },
     "descripcion": "No tiro basura. Cuidamos nuestra escuela y nuestra comunidad.",
     "eti": "Nuestro lema",
     "titulo": "I Don't Litter",
     "foto": "",
     "lado": "der",
     "boton": "Conoce nuestra historia",
     "enlace": "/conocenos"
    },
    {
     "id": "47hyh06",
     "tipo": "tarjetas",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Lo más reciente de la escuela.",
     "titulo": "Seeds Avisos",
     "columnas": "3",
     "items": [
      {
       "visible": true,
       "titulo": "Inscripciones abiertas",
       "texto": "Big Fun, Big English, Top Notch y Summit.",
       "boton": "Inscribirme",
       "enlace": "https://wa.me/50489766542"
      },
      {
       "visible": true,
       "titulo": "Cursos vacacionales",
       "texto": "Big English 1 al 3 y Top Notch 1 en noviembre y diciembre 2026 y enero 2027."
      },
      {
       "visible": true,
       "titulo": "Seeds Online",
       "texto": "Top Notch 1 online para jóvenes y adultos."
      },
      {
       "visible": true,
       "titulo": "Docentes certificados",
       "texto": "Nuestros docentes cuentan con certificación Pearson."
      },
      {
       "visible": true,
       "titulo": "Online y presencial",
       "texto": "Clases en Jesús de Otoro y desde cualquier lugar."
      },
      {
       "visible": true,
       "titulo": "¿Eres docente?",
       "texto": "Envíanos tu CV.",
       "boton": "Enviar CV",
       "enlace": "https://ewn5iy48.forms.app/formulario-sin-titulo"
      }
     ]
    },
    {
     "id": "35124y4",
     "tipo": "progreso",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Programación, robótica, diseño 3D, pensamiento computacional e inglés técnico, con docentes ingenieros bilingües.",
     "eti": "Próximamente",
     "titulo": "Seeds Tech",
     "avance": 60,
     "boton": "Pedir información",
     "enlace": "https://wa.me/50489766542"
    },
    {
     "id": "luys0oq",
     "tipo": "tarjetas",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "12 niveles de inglés con libros de Pearson.",
     "titulo": "Niveles",
     "columnas": "3",
     "items": [
      {
       "visible": true,
       "titulo": "Big English 1 al 6",
       "eti": "Niños",
       "texto": "Seis niveles de la serie Big English de Pearson. Cursos vacacionales de los niveles 1 al 3."
      },
      {
       "visible": true,
       "titulo": "Top Notch",
       "eti": "Jóvenes y adultos",
       "texto": "Fundamentals, 1, 2 y 3. Top Notch 1 también online y en vacaciones."
      },
      {
       "visible": true,
       "titulo": "Summit 1 y 2",
       "eti": "Avanzado",
       "texto": "Inglés avanzado para jóvenes que vienen de los niveles de Seeds y adultos bilingües."
      }
     ]
    },
    {
     "id": "g16j6e8",
     "tipo": "cifras",
     "visible": true,
     "estilo": {
      "fondo": "#D9641E",
      "texto": "#FFFFFF"
     },
     "descripcion": "",
     "titulo": "",
     "items": [
      {
       "visible": true,
       "auto": true,
       "numero": "97",
       "texto": "Alumnos activos"
      },
      {
       "visible": true,
       "numero": "12",
       "texto": "Niveles de inglés"
      },
      {
       "visible": true,
       "numero": "10",
       "texto": "Integrantes del equipo"
      }
     ]
    },
    {
     "id": "e25jgrb",
     "tipo": "equipo",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Docentes con certificación Pearson.",
     "titulo": "Nuestro equipo",
     "items": [
      {
       "visible": true,
       "nombre": "Mister Kerling Cantarero",
       "cargo": "Fundador",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Ing. Yessany Lizeth Lemus",
       "cargo": "Directora",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Ing. Nayeli Benitez",
       "cargo": "Editora",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Lic. Mayling Lizeth Cantarero",
       "cargo": "Pedagoga bilingüe",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Lic. Noemi Orellana",
       "cargo": "Pedagoga bilingüe",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Anny Reyes Andrade",
       "cargo": "Docente de inglés",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Mr. Edgardo Lemus Cantarero",
       "cargo": "Docente",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Abby Tosta",
       "cargo": "Docente de inglés",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Angelica Tosta",
       "cargo": "Asistente",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Jeally Cantarero",
       "cargo": "Docente de inglés",
       "foto": ""
      }
     ]
    },
    {
     "id": "pe0hd9p",
     "tipo": "galeria",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Momentos de nuestras clases y actividades.",
     "titulo": "Galería",
     "items": []
    },
    {
     "id": "513z4ik",
     "tipo": "contacto",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Estamos en Jesús de Otoro. Escríbenos y con gusto te atendemos.",
     "titulo": "Visítanos",
     "mapa": true
    }
   ]
  },
  {
   "id": "conocenos",
   "titulo": "Conócenos",
   "ruta": "conocenos",
   "enMenu": true,
   "secciones": [
    {
     "id": "fmxq1z0",
     "tipo": "portada",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Somos una escuela de inglés en Jesús de Otoro.",
     "eti": "Conócenos",
     "titulo": "Sembramos inglés para el futuro",
     "foto": "",
     "boton": "Escríbenos",
     "enlace": "https://wa.me/50489766542"
    },
    {
     "id": "wugbye3",
     "tipo": "texto",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Escriba aquí la historia de la escuela.",
     "eti": "Nuestra historia",
     "titulo": "Seeds English School",
     "foto": "",
     "lado": "der"
    },
    {
     "id": "px4b0li",
     "tipo": "equipo",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Docentes con certificación Pearson.",
     "titulo": "Nuestro equipo",
     "items": [
      {
       "visible": true,
       "nombre": "Mister Kerling Cantarero",
       "cargo": "Fundador",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Ing. Yessany Lizeth Lemus",
       "cargo": "Directora",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Ing. Nayeli Benitez",
       "cargo": "Editora",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Lic. Mayling Lizeth Cantarero",
       "cargo": "Pedagoga bilingüe",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Lic. Noemi Orellana",
       "cargo": "Pedagoga bilingüe",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Anny Reyes Andrade",
       "cargo": "Docente de inglés",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Mr. Edgardo Lemus Cantarero",
       "cargo": "Docente",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Abby Tosta",
       "cargo": "Docente de inglés",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Angelica Tosta",
       "cargo": "Asistente",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Jeally Cantarero",
       "cargo": "Docente de inglés",
       "foto": ""
      }
     ]
    }
   ]
  },
  {
   "id": "programas",
   "titulo": "Programas",
   "ruta": "programas",
   "enMenu": true,
   "secciones": [
    {
     "id": "m49bh29",
     "tipo": "tarjetas",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Elige la forma de aprender que mejor se adapta a ti.",
     "titulo": "Nuestros programas",
     "columnas": "4",
     "items": [
      {
       "visible": true,
       "titulo": "Inglés presencial",
       "texto": "Clases en Jesús de Otoro para niños, jóvenes y adultos, con la metodología Pearson.",
       "foto": "",
       "boton": "Más información",
       "enlace": "https://wa.me/50489766542"
      },
      {
       "visible": true,
       "titulo": "Seeds Online",
       "texto": "Aprende inglés desde cualquier lugar con clases en vivo.",
       "foto": "",
       "boton": "Más información",
       "enlace": "https://wa.me/50489766542"
      },
      {
       "visible": true,
       "titulo": "Seeds Tech",
       "eti": "Próximamente",
       "texto": "Computación y robótica con docentes ingenieros bilingües.",
       "foto": "",
       "boton": "Más información",
       "enlace": "https://wa.me/50489766542"
      },
      {
       "visible": true,
       "titulo": "Cursos vacacionales",
       "texto": "Aprovecha las vacaciones para avanzar en inglés.",
       "foto": "",
       "boton": "Más información",
       "enlace": "https://wa.me/50489766542"
      }
     ]
    },
    {
     "id": "n5q2kva",
     "tipo": "tarjetas",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "12 niveles de inglés con libros de Pearson.",
     "titulo": "Niveles",
     "columnas": "3",
     "items": [
      {
       "visible": true,
       "titulo": "Big English 1 al 6",
       "eti": "Niños",
       "texto": "Seis niveles de la serie Big English de Pearson. Cursos vacacionales de los niveles 1 al 3."
      },
      {
       "visible": true,
       "titulo": "Top Notch",
       "eti": "Jóvenes y adultos",
       "texto": "Fundamentals, 1, 2 y 3. Top Notch 1 también online y en vacaciones."
      },
      {
       "visible": true,
       "titulo": "Summit 1 y 2",
       "eti": "Avanzado",
       "texto": "Inglés avanzado para jóvenes que vienen de los niveles de Seeds y adultos bilingües."
      }
     ]
    }
   ]
  },
  {
   "id": "niveles",
   "titulo": "Niveles",
   "ruta": "niveles",
   "enMenu": false,
   "secciones": [
    {
     "id": "zi264q8",
     "tipo": "tarjetas",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "12 niveles de inglés con libros de Pearson.",
     "titulo": "Niveles",
     "columnas": "3",
     "items": [
      {
       "visible": true,
       "titulo": "Big English 1 al 6",
       "eti": "Niños",
       "texto": "Seis niveles de la serie Big English de Pearson. Cursos vacacionales de los niveles 1 al 3."
      },
      {
       "visible": true,
       "titulo": "Top Notch",
       "eti": "Jóvenes y adultos",
       "texto": "Fundamentals, 1, 2 y 3. Top Notch 1 también online y en vacaciones."
      },
      {
       "visible": true,
       "titulo": "Summit 1 y 2",
       "eti": "Avanzado",
       "texto": "Inglés avanzado para jóvenes que vienen de los niveles de Seeds y adultos bilingües."
      }
     ]
    }
   ]
  },
  {
   "id": "docentes",
   "titulo": "Docentes",
   "ruta": "docentes",
   "enMenu": true,
   "secciones": [
    {
     "id": "kf9p4dy",
     "tipo": "equipo",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Docentes con certificación Pearson.",
     "titulo": "Nuestro equipo",
     "items": [
      {
       "visible": true,
       "nombre": "Mister Kerling Cantarero",
       "cargo": "Fundador",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Ing. Yessany Lizeth Lemus",
       "cargo": "Directora",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Ing. Nayeli Benitez",
       "cargo": "Editora",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Lic. Mayling Lizeth Cantarero",
       "cargo": "Pedagoga bilingüe",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Lic. Noemi Orellana",
       "cargo": "Pedagoga bilingüe",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Anny Reyes Andrade",
       "cargo": "Docente de inglés",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Mr. Edgardo Lemus Cantarero",
       "cargo": "Docente",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Abby Tosta",
       "cargo": "Docente de inglés",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Angelica Tosta",
       "cargo": "Asistente",
       "foto": ""
      },
      {
       "visible": true,
       "nombre": "Miss Jeally Cantarero",
       "cargo": "Docente de inglés",
       "foto": ""
      }
     ]
    }
   ]
  },
  {
   "id": "galeria",
   "titulo": "Galería",
   "ruta": "galeria",
   "enMenu": true,
   "secciones": [
    {
     "id": "2rau1sy",
     "tipo": "galeria",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Momentos de nuestras clases y actividades.",
     "titulo": "Galería",
     "items": []
    }
   ]
  },
  {
   "id": "preguntas",
   "titulo": "Preguntas",
   "ruta": "preguntas",
   "enMenu": true,
   "secciones": [
    {
     "id": "q6w6ate",
     "tipo": "preguntas",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "",
     "titulo": "Preguntas frecuentes",
     "items": [
      {
       "visible": true,
       "pregunta": "¿Desde qué edad pueden estudiar?",
       "respuesta": "Desde los 4 años hasta adultos."
      },
      {
       "visible": true,
       "pregunta": "¿Tienen clases online?",
       "respuesta": "Sí, Seeds Online ofrece Top Notch 1 para jóvenes y adultos."
      },
      {
       "visible": true,
       "pregunta": "¿Cómo me inscribo?",
       "respuesta": "Escríbenos por WhatsApp al (+504) 8976-6542."
      }
     ]
    }
   ]
  },
  {
   "id": "contacto",
   "titulo": "Contacto",
   "ruta": "contacto",
   "enMenu": true,
   "secciones": [
    {
     "id": "c0e8evh",
     "tipo": "contacto",
     "visible": true,
     "estilo": {
      "fondo": "",
      "texto": ""
     },
     "descripcion": "Estamos en Jesús de Otoro. Escríbenos y con gusto te atendemos.",
     "titulo": "Visítanos",
     "mapa": true
    }
   ]
  }
 ]
}
$sitio$::jsonb)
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
