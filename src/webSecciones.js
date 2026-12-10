// ════════════════════════════════════════════════════════════
// Biblioteca de secciones listas para agregar a la página web
// (como en SITE123). Usan el mismo estilo de la página (SECCIONES_CSS en
// webAplicar.js) y fotos de la propia página; todo se puede cambiar
// después tocándolo en el editor.
// Cada sección queda como <section class="seeds-sec" data-seeds="id">.
// ════════════════════════════════════════════════════════════
const F = "/wp-content/uploads/2026/10/";
// Silueta para poner la foto de la persona después
const LOGO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#dfe6f3"/><circle cx="60" cy="46" r="22" fill="#9fb0cf"/><path d="M18 120c4-26 22-40 42-40s38 14 42 40z" fill="#9fb0cf"/></svg>');
const WA = "https://wa.me/50489766542";
const sec = (id, tipo, nombre, cuerpo) => `<section class="seeds-sec seeds-sec--${tipo}" data-seeds="${id}" data-seeds-nombre="${nombre}">${cuerpo}</section>`;
const cab = (eti, tit, txt) => `<div class="ss-cab"><p class="ss-eti">${eti}</p><h2 class="ss-tit">${tit}</h2>${txt ? `<p class="ss-txt">${txt}</p>` : ""}</div>`;

export const SECCIONES = [
  {
    tipo: "testimonios", nombre: "Testimonios", icono: "💬", texto: "Lo que dicen los padres y alumnos de Seeds.",
    html: (id) => sec(id, "testimonios", "Testimonios", cab("Testimonios", "Lo que dicen nuestras familias", "Padres y alumnos cuentan su experiencia aprendiendo inglés con nosotros.") +
      `<div class="ss-grid">${[["Mi hijo perdió el miedo a hablar inglés. Ahora practica en casa y nos enseña palabras nuevas.", "Mamá de alumno", "Inglés presencial"], ["Los docentes tienen mucha paciencia y las clases son dinámicas. Se nota el avance cada mes.", "Papá de alumna", "Big English"], ["Me gusta venir a Seeds porque aprendemos jugando y con amigos.", "Alumno", "Top Notch"]].map(([t, n, r]) =>
        `<div class="ss-tarjeta"><div class="ss-cita">“</div><p>${t}</p><div class="ss-persona"><img src="${LOGO}" alt=""><div><b>${n}</b><small>${r}</small></div></div></div>`).join("")}</div>`),
  },
  {
    tipo: "vivencias", nombre: "Vivencias", icono: "📸", texto: "Momentos y experiencias con foto y una frase.",
    html: (id) => sec(id, "vivencias", "Vivencias", cab("Vivencias", "Momentos que vivimos en Seeds", "Actividades, entregas de diplomas y días especiales con nuestros alumnos.") +
      `<div class="ss-grid">${[["seeds-entrega-2026-02-768x1024.jpg", "Entrega de diplomas", "Celebramos el esfuerzo de cada alumno al terminar su nivel."], ["seeds-alumnos-2024-04-1024x768.jpg", "Clases en grupo", "Aprendemos inglés hablando, jugando y trabajando en equipo."], ["seeds-grupos-2024-01.jpg", "Días especiales", "Actividades culturales para practicar lo aprendido."]].map(([f, t, p]) =>
        `<div class="ss-tarjeta ss-vivencia"><img class="ss-foto" src="${F}${f}" alt=""><div><h3>${t}</h3><p>${p}</p></div></div>`).join("")}</div>`),
  },
  {
    tipo: "texto-foto", nombre: "Texto con foto", icono: "🖼️", texto: "Un título, un texto, un botón y una foto al lado.",
    html: (id) => sec(id, "texto-foto", "Texto con foto", `<div class="ss-caja ss-dos"><img class="ss-foto" src="${F}seeds-alumnos-2024-05-1024x768.jpg" alt=""><div><p class="ss-eti">Sobre nosotros</p><h2 class="ss-tit">Aprender inglés con confianza</h2><p class="ss-txt">Escriba aquí un texto corto sobre lo que quiere contar: un programa, una actividad o una novedad de la escuela.</p><div class="ss-btns"><a class="ss-btn ss-pri" href="${WA}">Escríbenos por WhatsApp</a></div></div></div>`),
  },
  {
    tipo: "llamado", nombre: "Llamado a la acción", icono: "📣", texto: "Banda llamativa con un mensaje y botón (ej. inscripciones).",
    html: (id) => sec(id, "llamado", "Llamado a la acción", `<div class="ss-banda"><p class="ss-eti">Inscripciones abiertas</p><h2 class="ss-tit">¡Reserva tu cupo para el próximo periodo!</h2><p class="ss-txt">Cupos limitados por sección. Escríbenos y te damos toda la información.</p><div class="ss-btns"><a class="ss-btn ss-pri" href="${WA}">Inscríbete por WhatsApp</a><a class="ss-btn" href="/programas/">Ver programas</a></div></div>`),
  },
  {
    tipo: "aviso", nombre: "Aviso o anuncio", icono: "📌", texto: "Un aviso destacado: fechas, eventos o cambios.",
    html: (id) => sec(id, "aviso", "Aviso", `<div class="ss-caja ss-aviso"><div class="ss-ico">📌</div><div><p class="ss-eti">Aviso importante</p><h3 class="ss-h3">Escriba aquí el título del aviso</h3><p class="ss-txt">Y aquí los detalles: fecha, hora, lugar o lo que las familias deben saber.</p></div></div>`),
  },
  {
    tipo: "cifras", nombre: "Números de la escuela", icono: "🔢", texto: "Datos que dan confianza: alumnos, años, niveles.",
    html: (id) => sec(id, "cifras", "Números", cab("Seeds en números", "Crecemos junto a nuestras familias", "") +
      `<div class="ss-grid ss-cifras">${[["+100", "Alumnos"], ["8", "Docentes"], ["4", "Programas"], ["+5", "Años enseñando"]].map(([n, t]) => `<div class="ss-tarjeta"><div class="ss-num">${n}</div><p>${t}</p></div>`).join("")}</div>`),
  },
  {
    tipo: "servicios", nombre: "Programas o servicios", icono: "🎓", texto: "Tarjetas con título y descripción de cada programa.",
    html: (id) => sec(id, "servicios", "Programas", cab("Programas", "Lo que ofrecemos", "Elige el programa que mejor se adapta a ti.") +
      `<div class="ss-grid">${[["seeds-alumnos-2024-02-1024x768.jpg", "Inglés presencial", "Clases en Jesús de Otoro con la metodología de Pearson."], ["seeds-movil-programas.jpg", "Inglés online", "Aprende desde casa con la misma calidad."], ["seeds-tech-ninos.jpg", "Seeds Tech", "Computación y robótica para niños y jóvenes."]].map(([f, t, p]) =>
        `<div class="ss-tarjeta"><img class="ss-foto" src="${F}${f}" alt=""><h3>${t}</h3><p>${p}</p></div>`).join("")}</div>`),
  },
  {
    tipo: "preguntas", nombre: "Preguntas frecuentes", icono: "❓", texto: "Preguntas que se abren al tocarlas.",
    html: (id) => sec(id, "preguntas", "Preguntas", cab("Preguntas", "Preguntas frecuentes", "") +
      `<div class="ss-preg">${[["¿Desde qué edad pueden estudiar?", "Recibimos alumnos desde los 4 años hasta adultos."], ["¿Cuánto dura cada nivel?", "Escriba aquí la respuesta."], ["¿Cómo me inscribo?", "Escríbenos por WhatsApp y te explicamos los pasos."]].map(([q, r]) => `<details><summary>${q}</summary><p>${r}</p></details>`).join("")}</div>`),
  },
  {
    tipo: "galeria", nombre: "Galería de fotos", icono: "🖼", texto: "Varias fotos en cuadrícula.",
    html: (id) => sec(id, "galeria", "Galería", cab("Galería", "Nuestra comunidad", "") +
      `<div class="ss-galeria">${["seeds-alumnos-2024-01-1024x768.jpg", "seeds-alumnos-2024-04-1024x768.jpg", "seeds-entrega-2026-01-768x1024.jpg", "seeds-grupos-2024-02.jpg", "seeds-big-english-2024-06.jpg", "seeds-alumnos-2024-05-1024x768.jpg"].map((f) => `<img src="${F}${f}" alt="">`).join("")}</div>`),
  },
  {
    tipo: "equipo", nombre: "Equipo", icono: "👩‍🏫", texto: "Fotos con nombre y cargo de las personas.",
    html: (id) => sec(id, "equipo", "Equipo", cab("Nuestro equipo", "Las personas detrás de Seeds", "") +
      `<div class="ss-grid ss-equipo">${[["Miss", "Nombre y apellido"], ["Mister", "Nombre y apellido"], ["Lic.", "Nombre y apellido"], ["Ing.", "Nombre y apellido"]].map(([t, n]) => `<div class="ss-tarjeta"><img src="${LOGO}" alt=""><small>${t}</small><h3>${n}</h3></div>`).join("")}</div>`),
  },
  {
    tipo: "video", nombre: "Video", icono: "🎬", texto: "Un video de YouTube dentro de la página.",
    html: (id) => sec(id, "video", "Video", cab("Video", "Conoce Seeds en un minuto", "") +
      `<div class="ss-video"><iframe src="https://www.youtube.com/embed/" title="Video" allowfullscreen loading="lazy"></iframe></div>`),
  },
  {
    tipo: "contacto", nombre: "Contacto", icono: "📞", texto: "Teléfono, WhatsApp, correo y horario.",
    html: (id) => sec(id, "contacto", "Contacto", cab("Contacto", "Estamos para ayudarte", "") +
      `<div class="ss-grid ss-contacto">${[["WhatsApp", "(+504) 8976-6542", WA], ["Correo", "seedsenglishschoolcantarero@gmail.com", "mailto:seedsenglishschoolcantarero@gmail.com"], ["Horario", "Lunes a sábado", "#"]].map(([e, t, h]) => `<div class="ss-tarjeta"><small>${e}</small><a href="${h}">${t}</a></div>`).join("")}</div>`),
  },
  {
    tipo: "texto", nombre: "Solo texto", icono: "📝", texto: "Un título y un párrafo, sin fotos.",
    html: (id) => sec(id, "texto", "Texto", `<div class="ss-caja">${cab("Título pequeño", "Escriba aquí el título", "Y aquí el texto. Puede ser tan largo como necesite.").replace('class="ss-cab"', 'class="ss-cab" style="margin-bottom:0"')}</div>`),
  },
];
export const nuevoId = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
