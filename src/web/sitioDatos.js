// ════════════════════════════════════════════════════════════
// PÁGINA WEB — cómo se guarda el sitio y qué bloques existen
//
// Todo el sitio es UN documento (web_contenido, clave "sitio"):
//   { tema: {colores, letras, logo, nombre, whatsapp, css},
//     paginas: [{ id, titulo, ruta, enMenu, secciones: [bloque…] }] }
// Cada bloque: { id, tipo, visible, titulo, descripcion, estilo:{fondo,texto}, …campos del tipo, items:[…] }
// Lo usan el editor (src/paginaWeb.jsx) y la página pública (src/web/Sitio.jsx),
// así la vista previa es idéntica a la página real.
// ════════════════════════════════════════════════════════════

export const nuevoId = () => Math.random().toString(36).slice(2, 9);

export const LETRAS = ["Manrope", "Inter", "Poppins", "Outfit", "Nunito", "Montserrat", "Playfair Display", "Merriweather"];

// Campos que se pueden editar por tipo de bloque.
// t: texto · parrafo · foto · enlace · numero · porcentaje · si · opcion
const CAB = [
  { k: "titulo", label: "Título de la sección", t: "texto" },
  { k: "descripcion", label: "Descripción", t: "parrafo" },
];
export const TIPOS = {
  portada: { label: "Portada", desc: "Título grande con foto de fondo y botones.", icon: "Home",
    campos: [{ k: "eti", label: "Frase pequeña arriba", t: "texto" }, ...CAB, { k: "foto", label: "Foto de fondo", t: "foto" },
      { k: "boton", label: "Botón principal", t: "texto" }, { k: "enlace", label: "Enlace del botón principal", t: "enlace", ph: "https://wa.me/504… o /contacto" },
      { k: "boton2", label: "Segundo botón (opcional)", t: "texto" }, { k: "enlace2", label: "Enlace del segundo botón", t: "enlace" }] },
  tarjetas: { label: "Tarjetas", desc: "Programas, avisos, niveles, servicios… con foto, texto y botón.", icon: "LayoutGrid",
    campos: [...CAB, { k: "columnas", label: "Tarjetas por fila", t: "opcion", opciones: [["2", "2"], ["3", "3"], ["4", "4"]] }],
    item: { titulo: "", texto: "", foto: "", boton: "", enlace: "", visible: true },
    itemCampos: [{ k: "titulo", label: "Título", t: "texto" }, { k: "texto", label: "Texto", t: "parrafo" }, { k: "foto", label: "Foto (opcional)", t: "foto" }, { k: "eti", label: "Etiqueta pequeña (opcional)", t: "texto", ph: "Nuevo, Próximamente…" }, { k: "boton", label: "Texto del botón (opcional)", t: "texto" }, { k: "enlace", label: "Enlace del botón", t: "enlace" }] },
  equipo: { label: "Equipo", desc: "Fotos redondas con nombre y cargo.", icon: "Users",
    campos: [...CAB], item: { nombre: "", cargo: "", foto: "", visible: true },
    itemCampos: [{ k: "foto", label: "Foto", t: "foto" }, { k: "nombre", label: "Nombre", t: "texto" }, { k: "cargo", label: "Cargo", t: "texto" }] },
  cifras: { label: "Cifras", desc: "Números grandes: alumnos, niveles, años…", icon: "BarChart3",
    campos: [...CAB], item: { numero: "", texto: "", auto: false, visible: true },
    itemCampos: [{ k: "auto", label: "Alumnos activos: tomar el número del sistema (se actualiza solo)", t: "si" }, { k: "numero", label: "Número", t: "texto", si: (x) => !x.auto }, { k: "texto", label: "Qué cuenta", t: "texto" }] },
  progreso: { label: "Avance de proyecto", desc: "Texto con barra de porcentaje (como Seeds Tech).", icon: "Cpu",
    campos: [{ k: "eti", label: "Frase pequeña arriba", t: "texto" }, ...CAB, { k: "avance", label: "Avance", t: "porcentaje" }, { k: "foto", label: "Foto (opcional)", t: "foto" }, { k: "boton", label: "Botón (opcional)", t: "texto" }, { k: "enlace", label: "Enlace del botón", t: "enlace" }] },
  texto: { label: "Texto con foto", desc: "Historia, lema, misión… Foto a un lado.", icon: "AlignLeft",
    campos: [{ k: "eti", label: "Frase pequeña arriba", t: "texto" }, ...CAB, { k: "foto", label: "Foto (opcional)", t: "foto" }, { k: "lado", label: "Foto a la", t: "opcion", opciones: [["der", "Derecha"], ["izq", "Izquierda"]] }, { k: "boton", label: "Botón (opcional)", t: "texto" }, { k: "enlace", label: "Enlace del botón", t: "enlace" }] },
  galeria: { label: "Galería", desc: "Cuadrícula de fotos.", icon: "Images",
    campos: [...CAB], item: { foto: "", texto: "", visible: true },
    itemCampos: [{ k: "foto", label: "Foto", t: "foto" }, { k: "texto", label: "Descripción (opcional)", t: "texto" }] },
  preguntas: { label: "Preguntas frecuentes", desc: "Pregunta y respuesta que se abre al tocar.", icon: "HelpCircle",
    campos: [...CAB], item: { pregunta: "", respuesta: "", visible: true },
    itemCampos: [{ k: "pregunta", label: "Pregunta", t: "texto" }, { k: "respuesta", label: "Respuesta", t: "parrafo" }] },
  contacto: { label: "Contacto y mapa", desc: "Teléfono, correo, dirección, redes y mapa.", icon: "Phone",
    campos: [...CAB, { k: "mapa", label: "Mostrar mapa", t: "si" }] },
  boton: { label: "Llamado a la acción", desc: "Franja con frase y botón grande.", icon: "MousePointerClick",
    campos: [...CAB, { k: "boton", label: "Botón", t: "texto" }, { k: "enlace", label: "Enlace", t: "enlace" }] },
  html: { label: "Código HTML", desc: "Para un desarrollador: HTML libre (videos, formularios, mapas).", icon: "Code2",
    campos: [{ k: "codigo", label: "HTML", t: "codigo" }] },
};

export const bloqueNuevo = (tipo) => ({
  id: nuevoId(), tipo, visible: true, titulo: TIPOS[tipo].label, descripcion: "", estilo: { fondo: "", texto: "" },
  ...(TIPOS[tipo].item ? { items: [{ ...TIPOS[tipo].item }] } : {}),
  ...(tipo === "tarjetas" ? { columnas: "3" } : {}), ...(tipo === "progreso" ? { avance: 50 } : {}),
  ...(tipo === "contacto" ? { mapa: true } : {}), ...(tipo === "html" ? { titulo: "", codigo: "<div style=\"text-align:center;padding:40px\">Hola</div>" } : {}),
});

// ── Sitio con el contenido que hoy tiene la página ──
const b = (tipo, x) => ({ id: nuevoId(), tipo, visible: true, estilo: { fondo: "", texto: "" }, descripcion: "", ...x });
const it = (x) => ({ visible: true, ...x });
const WA = "https://wa.me/50489766542";
const PROGRAMAS = b("tarjetas", { titulo: "Nuestros programas", descripcion: "Elige la forma de aprender que mejor se adapta a ti.", columnas: "4", items: [
  it({ titulo: "Inglés presencial", texto: "Clases en Jesús de Otoro para niños, jóvenes y adultos, con la metodología Pearson.", foto: "", boton: "Más información", enlace: WA }),
  it({ titulo: "Seeds Online", texto: "Aprende inglés desde cualquier lugar con clases en vivo.", foto: "", boton: "Más información", enlace: WA }),
  it({ titulo: "Seeds Tech", eti: "Próximamente", texto: "Computación y robótica con docentes ingenieros bilingües.", foto: "", boton: "Más información", enlace: WA }),
  it({ titulo: "Cursos vacacionales", texto: "Aprovecha las vacaciones para avanzar en inglés.", foto: "", boton: "Más información", enlace: WA }),
] });
const EQUIPO = b("equipo", { titulo: "Nuestro equipo", descripcion: "Docentes con certificación Pearson.", items: [
  ["Mister Kerling Cantarero", "Fundador"], ["Ing. Yessany Lizeth Lemus", "Directora"], ["Ing. Nayeli Benitez", "Editora"],
  ["Lic. Mayling Lizeth Cantarero", "Pedagoga bilingüe"], ["Lic. Noemi Orellana", "Pedagoga bilingüe"], ["Miss Anny Reyes Andrade", "Docente de inglés"],
  ["Mr. Edgardo Lemus Cantarero", "Docente"], ["Miss Abby Tosta", "Docente de inglés"], ["Miss Angelica Tosta", "Asistente"], ["Miss Jeally Cantarero", "Docente de inglés"],
].map(([nombre, cargo]) => it({ nombre, cargo, foto: "" })) });
const NIVELES = b("tarjetas", { titulo: "Niveles", descripcion: "12 niveles de inglés con libros de Pearson.", columnas: "3", items: [
  it({ titulo: "Big English 1 al 6", eti: "Niños", texto: "Seis niveles de la serie Big English de Pearson. Cursos vacacionales de los niveles 1 al 3." }),
  it({ titulo: "Top Notch", eti: "Jóvenes y adultos", texto: "Fundamentals, 1, 2 y 3. Top Notch 1 también online y en vacaciones." }),
  it({ titulo: "Summit 1 y 2", eti: "Avanzado", texto: "Inglés avanzado para jóvenes que vienen de los niveles de Seeds y adultos bilingües." }),
] });
const GALERIA = b("galeria", { titulo: "Galería", descripcion: "Momentos de nuestras clases y actividades.", items: [] });
const CONTACTO = b("contacto", { titulo: "Visítanos", descripcion: "Estamos en Jesús de Otoro. Escríbenos y con gusto te atendemos.", mapa: true });
const PREGUNTAS = b("preguntas", { titulo: "Preguntas frecuentes", items: [
  it({ pregunta: "¿Desde qué edad pueden estudiar?", respuesta: "Desde los 4 años hasta adultos." }),
  it({ pregunta: "¿Tienen clases online?", respuesta: "Sí, Seeds Online ofrece Top Notch 1 para jóvenes y adultos." }),
  it({ pregunta: "¿Cómo me inscribo?", respuesta: "Escríbenos por WhatsApp al (+504) 8976-6542." }),
] });

export function sitioInicial() {
  return {
    tema: {
      nombre: "Seeds English School", logo: "", primario: "#D9641E", secundario: "#1B2A4A", fondo: "#FFFFFF", fondo2: "#F6F3EF", texto: "#1F2937",
      letraTitulo: "Manrope", letraTexto: "Inter", redondeo: 14,
      telefono: "(+504) 8976-6542", whatsapp: "50489766542", correo: "seedsenglishschoolcantarero@gmail.com",
      direccion: "Calle Escuela Carías, hacia el este, Jesús de Otoro, Honduras", lat: "14.480496", lng: "-87.9799",
      facebook: "https://www.facebook.com/profile.php?id=100064005106825", instagram: "https://www.instagram.com/seeds_english_school2024/", tiktok: "https://www.tiktok.com/@seedenglishschool",
      botonMenu: "Inscríbete", css: "",
    },
    paginas: [
      { id: "inicio", titulo: "Inicio", ruta: "", enMenu: true, secciones: [
        b("portada", { eti: "Seeds English School", titulo: "¡Domina el inglés desde cualquier lugar o presencialmente!", descripcion: "Clases de inglés para todas las edades, desde los 4 años hasta adultos, con la metodología Pearson.", foto: "", boton: "Inscríbete por WhatsApp", enlace: WA, boton2: "Ver niveles", enlace2: "/niveles" }),
        PROGRAMAS,
        b("texto", { eti: "Nuestro lema", titulo: "I Don't Litter", descripcion: "No tiro basura. Cuidamos nuestra escuela y nuestra comunidad.", foto: "", lado: "der", boton: "Conoce nuestra historia", enlace: "/conocenos", estilo: { fondo: "#1B2A4A", texto: "#FFFFFF" } }),
        b("tarjetas", { titulo: "Seeds Avisos", descripcion: "Lo más reciente de la escuela.", columnas: "3", items: [
          it({ titulo: "Inscripciones abiertas", texto: "Big Fun, Big English, Top Notch y Summit.", boton: "Inscribirme", enlace: WA }),
          it({ titulo: "Cursos vacacionales", texto: "Big English 1 al 3 y Top Notch 1 en noviembre y diciembre 2026 y enero 2027." }),
          it({ titulo: "Seeds Online", texto: "Top Notch 1 online para jóvenes y adultos." }),
          it({ titulo: "Docentes certificados", texto: "Nuestros docentes cuentan con certificación Pearson." }),
          it({ titulo: "Online y presencial", texto: "Clases en Jesús de Otoro y desde cualquier lugar." }),
          it({ titulo: "¿Eres docente?", texto: "Envíanos tu CV.", boton: "Enviar CV", enlace: "https://ewn5iy48.forms.app/formulario-sin-titulo" }),
        ] }),
        b("progreso", { eti: "Próximamente", titulo: "Seeds Tech", descripcion: "Programación, robótica, diseño 3D, pensamiento computacional e inglés técnico, con docentes ingenieros bilingües.", avance: 60, boton: "Pedir información", enlace: WA }),
        NIVELES,
        b("cifras", { titulo: "", items: [it({ auto: true, numero: "97", texto: "Alumnos activos" }), it({ numero: "12", texto: "Niveles de inglés" }), it({ numero: "10", texto: "Integrantes del equipo" })], estilo: { fondo: "#D9641E", texto: "#FFFFFF" } }),
        { ...EQUIPO, id: nuevoId() },
        { ...GALERIA, id: nuevoId() },
        { ...CONTACTO, id: nuevoId() },
      ] },
      { id: "conocenos", titulo: "Conócenos", ruta: "conocenos", enMenu: true, secciones: [
        b("portada", { eti: "Conócenos", titulo: "Sembramos inglés para el futuro", descripcion: "Somos una escuela de inglés en Jesús de Otoro.", foto: "", boton: "Escríbenos", enlace: WA }),
        b("texto", { eti: "Nuestra historia", titulo: "Seeds English School", descripcion: "Escriba aquí la historia de la escuela.", foto: "", lado: "der" }),
        { ...EQUIPO, id: nuevoId() },
      ] },
      { id: "programas", titulo: "Programas", ruta: "programas", enMenu: true, secciones: [{ ...PROGRAMAS, id: nuevoId() }, { ...NIVELES, id: nuevoId() }] },
      { id: "niveles", titulo: "Niveles", ruta: "niveles", enMenu: false, secciones: [{ ...NIVELES, id: nuevoId() }] },
      { id: "docentes", titulo: "Docentes", ruta: "docentes", enMenu: true, secciones: [{ ...EQUIPO, id: nuevoId() }] },
      { id: "galeria", titulo: "Galería", ruta: "galeria", enMenu: true, secciones: [{ ...GALERIA, id: nuevoId() }] },
      { id: "preguntas", titulo: "Preguntas", ruta: "preguntas", enMenu: true, secciones: [PREGUNTAS] },
      { id: "contacto", titulo: "Contacto", ruta: "contacto", enMenu: true, secciones: [{ ...CONTACTO, id: nuevoId() }] },
    ],
  };
}
