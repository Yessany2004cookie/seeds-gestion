// ════════════════════════════════════════════════════════════
// MARKETING RELACIONAL → INFORME DE LAS ENCUESTAS
//
// Lo ven administración (pestaña en Marketing relacional) y la cuenta de
// Marketing (menú lateral). Para la encuesta de satisfacción elegida arma:
//  - Reseña general de la escuela (cifras y un texto corto).
//  - Alertas: posibles desertores = familias que contestaron "No" o
//    "Aún no sé" a si inscribirán a su hijo el próximo año (decisión de la
//    usuaria, 15-dic-2026), aspectos con nota baja y calificaciones de 1-2.
//  - Puntos positivos.
//  - Por sección y por maestra: resumen, alertas, positivos y
//    recomendaciones automáticas (reglas de abajo) + una nota escrita que
//    queda guardada (tabla informe_encuestas_notas).
//  - Bloque aparte con las encuestas de salida de los alumnos dados de baja.
// Arriba va el resumen para los dueños (16-dic-2026, la usuaria pidió algo que
// se lea rápido): lo que dice la IA, gráficas, lo que hay que atender,
// comentarios de los padres para prestar atención y lo que sí funciona. Las
// cifras completas quedan en «Ver el detalle completo».
// Descarga en Excel y PDF con el formato de reportes (el PDF solo lleva el
// resumen; el Excel también las hojas de detalle).
// BD: supabase/informe_encuestas.sql (notas + informe_maestros()).
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "./supabaseClient";
import { BarraDescargas } from "./documentoFormal";
import { AlertTriangle, ThumbsUp, Lightbulb, Users, GraduationCap, UserMinus, ClipboardList, Save, Sparkles, BarChart3, MessageSquareText } from "lucide-react";
import { VentanaRespuestas, detalleSatisfaccion } from "./marketingNovedades";
import "./resumenMes.css";
import "./desercion.css";
import "./marketing.css";
import "./alertasFinanzas.css";
import "./inicioSoft.css";
import "./rrhh.css";
import "./marketingInforme.css";
import { usePestana } from "./recordar.js";

// ── Reglas ──
export const RESPUESTAS_RIESGO = ["No", "Aún no sé"]; // posible desertor
const BAJO = 4;     // promedio menor que esto = alerta
const ALTO = 4.5;   // promedio desde esto = punto positivo
const NOMBRES = {
  general: "Satisfacción general", docentes: "Trato de los maestros", comunicacion: "Comunicación con los padres",
  administracion: "Administración y pagos", instalaciones: "Instalaciones y limpieza", actividades: "Actividades y eventos",
};
// Recomendación cuando un aspecto sale bajo
const RECO_ASPECTO = {
  general: "Llamar a las familias que calificaron bajo para escuchar qué les preocupa.",
  docentes: "Conversar con la maestra sobre el trato a los alumnos y acompañar una de sus clases.",
  comunicacion: "Mandar a los padres un resumen semanal por WhatsApp: lo visto en clase, tareas y avisos.",
  administracion: "Revisar la atención en secretaría y pagos con las familias de este grupo.",
  instalaciones: "Revisar limpieza y seguridad del aula y los pasillos.",
  actividades: "Invitar a este grupo a más actividades y eventos de la escuela.",
};
// Recomendación según lo que escribieron en "qué mejorar" o comentarios
const RECO_TEXTO = [
  { clave: "comunicacion", re: /comunica/, txt: RECO_ASPECTO.comunicacion },
  { clave: "avance", re: /evalua|avance|progres|examen/, txt: "Compartir con los padres el avance de cada alumno (una evaluación o reporte corto cada mes)." },
  { clave: "horario", re: /horario|recreo|receso|hora fija|dia fijo|entrada|salida/, txt: "Fijar y avisar el horario de clase, recreo y salida, y cumplirlo." },
  { clave: "practica", re: /tarea|practi|dialogo|repaso/, txt: "Dejar práctica corta en casa (diálogos o tareas) para reforzar lo visto." },
  { clave: "instalaciones", re: /limpi|segur|pasillo|bano|aula/, txt: RECO_ASPECTO.instalaciones },
];
const VACIO = /^(nada|ninguno|ninguna|todo (esta |muy )?bien|todo excelente|no|n\/a|-)\.?$/;
const VOLVERIA = { si: "Sí", tal_vez: "Tal vez", no: "No" };

const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const prom = (xs) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : null);
const nombreAsp = (p) => NOMBRES[p.id] || p.texto;
const esTexto = (v) => v && !VACIO.test(norm(v));
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const lasFamilias = (n) => (n === 1 ? "la familia" : `las ${n} familias`);

// ── Análisis de un grupo de respuestas (escuela, sección o maestra) ──
export function analizar(pregs, filas, quien) {
  const resp = filas.filter((f) => f.respondida_en && f.respuestas);
  const estrellas = pregs.filter((p) => p.tipo === "estrellas");
  const pNps = pregs.find((p) => p.tipo === "nps");
  const pSigue = pregs.find((p) => p.id === "continuara") || pregs.find((p) => p.tipo === "opcion" && /inscrib|próximo año|continu/i.test(p.texto));
  const abiertas = pregs.filter((p) => p.tipo === "abierta");
  const pGusta = abiertas.find((p) => p.id === "gusta") || abiertas[0];
  const pMejorar = abiertas.filter((p) => p !== pGusta);
  const val = (f, p) => f.respuestas?.[p.id];

  const aspectos = estrellas.map((p) => {
    const xs = resp.map((f) => Number(val(f, p))).filter((x) => x >= 1 && x <= 5);
    return { id: p.id, nombre: nombreAsp(p), n: xs.length, prom: prom(xs), bajos: xs.filter((x) => x <= 2).length };
  });
  const nps = (() => {
    if (!pNps) return null;
    const xs = resp.map((f) => val(f, pNps)).filter((x) => x !== undefined && x !== null && x !== "").map(Number);
    if (!xs.length) return null;
    const pro = xs.filter((x) => x >= 9).length, det = xs.filter((x) => x <= 6).length;
    return { n: xs.length, valor: Math.round(pct(pro, xs.length) - pct(det, xs.length)), pro, det, pas: xs.length - pro - det };
  })();
  const sigue = pSigue ? (pSigue.opciones || []).map((o) => [o, resp.filter((f) => val(f, pSigue) === o).length]) : [];
  const desertores = pSigue ? resp.filter((f) => RESPUESTAS_RIESGO.includes(val(f, pSigue))).map((f) => ({ fila: f, respuesta: val(f, pSigue) })) : [];
  const gusta = pGusta ? resp.map((f) => val(f, pGusta)).filter(esTexto) : [];
  const mejorar = resp.flatMap((f) => pMejorar.map((p) => val(f, p))).filter(esTexto);
  const general = aspectos.find((a) => a.id === "general") || aspectos[0];

  const alertas = [], positivos = [], recos = [];
  const reco = (clave, txt) => { if (!recos.some((r) => r.clave === clave)) recos.push({ clave, txt }); };
  if (desertores.length) {
    const no = desertores.filter((d) => d.respuesta === "No").length;
    alertas.push(`${plural(desertores.length, "posible desertor", "posibles desertores")}: ${[no && `${no} dijo «No»`, desertores.length - no && `${desertores.length - no} «Aún no sé»`].filter(Boolean).join(", ")} a inscribirse el próximo año.`);
    reco("desertores", `Llamar a ${lasFamilias(desertores.length)} en alerta antes de la matrícula del próximo año y preguntarles qué les haría quedarse.`);
  }
  aspectos.forEach((a) => {
    if (a.prom === null) return;
    if (a.prom < BAJO) { alertas.push(`${a.nombre}: ${a.prom.toFixed(1)} / 5.`); reco(a.id, RECO_ASPECTO[a.id] || `Revisar «${a.nombre}» con el equipo.`); }
    else if (a.prom >= ALTO) positivos.push(`${a.nombre}: ${a.prom.toFixed(1)} / 5.`);
    if (a.bajos) alertas.push(`${plural(a.bajos, "familia calificó", "familias calificaron")} ${a.nombre.toLowerCase()} con 1 o 2 estrellas.`);
  });
  if (nps) {
    if (nps.det) alertas.push(`${plural(nps.det, "familia no recomendaría", "familias no recomendarían")} la escuela (0 a 6).`);
    if (nps.pro && nps.valor >= 50) positivos.push(`${nps.pro} de ${nps.n} recomendarían Seeds a otra familia (NPS ${nps.valor}).`);
  }
  const si = sigue.find(([o]) => o === "Sí");
  if (si && si[1]) positivos.push(`${plural(si[1], "familia piensa", "familias piensan")} inscribir a su hijo el próximo año.`);
  const textoMejorar = norm(mejorar.join(" | "));
  RECO_TEXTO.forEach((r) => { if (r.re.test(textoMejorar)) reco(r.clave, r.txt); });
  const sinResp = filas.length - resp.length;
  if (filas.length && !resp.length) {
    alertas.push(`Ninguna familia ha respondido todavía (${filas.length} en el grupo).`);
    reco("faltan", `Mandar o recordar la encuesta a ${lasFamilias(filas.length)} de este grupo.`);
  } else if (filas.length && pct(resp.length, filas.length) < 50) {
    alertas.push(`Solo respondieron ${resp.length} de ${filas.length} familias: el resultado puede cambiar.`);
    reco("faltan", `Recordar la encuesta a ${lasFamilias(sinResp)} que no ha${sinResp === 1 ? "" : "n"} respondido.`);
  }
  if (resp.length && !recos.length) reco("mantener", `Mantener lo que se está haciendo${quien ? " y reconocer el trabajo de " + quien : ""}: las familias están contentas.`);

  // Reseña en palabras
  const conProm = aspectos.filter((a) => a.prom !== null && a.id !== "general");
  const mejor = [...conProm].sort((a, b) => b.prom - a.prom)[0];
  const peor = [...conProm].sort((a, b) => a.prom - b.prom)[0];
  const resena = !resp.length ? "Todavía no hay respuestas." : [
    `Respondieron ${resp.length} de ${filas.length} ${filas.length === 1 ? "familia" : "familias"} (${pct(resp.length, filas.length)}%).`,
    general?.prom != null && `La satisfacción general es ${general.prom.toFixed(1)} de 5${nps ? ` y el NPS es ${nps.valor}` : ""}.`,
    mejor && `Lo mejor valorado: ${mejor.nombre.toLowerCase()} (${mejor.prom.toFixed(1)}).`,
    peor && peor !== mejor && peor.prom < ALTO && `Lo que más baja: ${peor.nombre.toLowerCase()} (${peor.prom.toFixed(1)}).`,
    desertores.length ? `Hay ${plural(desertores.length, "posible desertor", "posibles desertores")}.` : "No hay posibles desertores.",
  ].filter(Boolean).join(" ");

  return { n: resp.length, total: filas.length, aspectos, general, nps, sigue, desertores, gusta, mejorar, alertas, positivos, recos: recos.map((r) => r.txt), resena };
}

// ── Datos ──
function useInforme(data) {
  const [campanas, setCampanas] = useState(null);
  const [sel, setSel] = useState("");
  const [filas, setFilas] = useState([]);
  const [bajas, setBajas] = useState([]);
  const [maestros, setMaestros] = useState(data.maestros || []);
  const [notas, setNotas] = useState(null); // null = falta activar la tabla
  const [ia, setIa] = useState(undefined); // undefined = cargando, null = sin análisis, false = falta la tabla
  useEffect(() => {
    (async () => {
      const [c, b, m] = await Promise.all([
        supabase.from("satisfaccion_campanas").select("*").order("created_at", { ascending: false }),
        supabase.from("encuestas_desercion").select("id,alumno_id,seccion_id,fecha_baja,enviada_en,respondida_en,motivo,satisfaccion,volveria,comentario"),
        supabase.rpc("informe_maestros"),
      ]);
      setCampanas(c.error ? false : c.data || []);
      setSel((s) => s || c.data?.[0]?.id || "");
      setBajas(b.data || []);
      if (!m.error && m.data) setMaestros(m.data);
    })();
  }, []);
  const cargarNotas = useCallback(async () => {
    if (!sel) return;
    const { data: n, error } = await supabase.from("informe_encuestas_notas").select("clave,nota,autor,updated_at").eq("campana_id", sel);
    setNotas(error ? null : Object.fromEntries((n || []).map((x) => [x.clave, x])));
  }, [sel]);
  useEffect(() => {
    if (!sel) return;
    supabase.from("satisfaccion_respuestas").select("*").eq("campana_id", sel).then(({ data: f }) => setFilas(f || []));
    cargarNotas();
    cargarIa();
  }, [sel, cargarNotas]); // eslint-disable-line react-hooks/exhaustive-deps
  const cargarIa = useCallback(async () => {
    if (!sel) return;
    const { data: r, error } = await supabase.from("informe_encuestas_ia").select("*").eq("campana_id", sel).maybeSingle();
    setIa(error ? false : r || null);
  }, [sel]);
  return { campanas, sel, setSel, filas, bajas, maestros, notas, cargarNotas, ia, setIa, cargarIa };
}

// Secciones de cada familia: por sus hijos (activos primero); si no, por el
// texto guardado en la encuesta.
function seccionesDeFila(f, data, porPadre) {
  const hijos = porPadre[f.padre_id] || [];
  const act = hijos.filter((a) => a.estado === "activo");
  const ids = [...new Set((act.length ? act : hijos).map((a) => a.seccion_id).filter(Boolean))];
  if (ids.length) return ids;
  const t = norm(f.secciones);
  return t ? data.secciones.filter((s) => t.includes(norm(s.nombre))).map((s) => s.id) : [];
}

function armar(data, camp, filas, maestros) {
  const pregs = camp?.preguntas || [];
  const porPadre = {};
  data.alumnos.forEach((a) => { if (a.padre_id) (porPadre[a.padre_id] = porPadre[a.padre_id] || []).push(a); });
  const secDe = new Map(filas.map((f) => [f.id, seccionesDeFila(f, data, porPadre)]));
  const nomSec = (id) => (data.secciones.find((s) => s.id === id)?.nombre || "Sin sección").trim();
  const maestrasDe = (sid) => maestros.filter((m) => (m.secciones_ids || []).includes(sid)).map((m) => m.nombre.trim());
  const escuela = analizar(pregs, filas);
  const secciones = data.secciones
    .map((s) => { const fs = filas.filter((f) => secDe.get(f.id).includes(s.id)); const ms = maestrasDe(s.id); return { id: s.id, clave: "sec:" + s.id, nombre: s.nombre.trim(), maestras: ms, a: analizar(pregs, fs, ms.join(" y ")) }; })
    .filter((g) => g.a.total > 0)
    .sort((x, y) => y.a.n - x.a.n || x.nombre.localeCompare(y.nombre));
  const sinSec = filas.filter((f) => !secDe.get(f.id).length);
  if (sinSec.length) secciones.push({ id: "_", clave: "sec:_", nombre: "Sin sección", maestras: [], sinSec: true, a: analizar(pregs, sinSec) });
  const porMaestra = maestros
    .map((m) => { const ids = (m.secciones_ids || []); const fs = filas.filter((f) => secDe.get(f.id).some((x) => ids.includes(x))); return { id: m.id, clave: "mae:" + m.id, nombre: m.nombre.trim(), secciones: ids.map(nomSec).filter((x) => x !== "Sin sección"), a: analizar(pregs, fs, m.nombre.trim().split(" ")[0]) }; })
    .filter((g) => g.a.total > 0)
    .sort((x, y) => y.a.n - x.a.n || x.nombre.localeCompare(y.nombre));
  const familia = (f) => (camp?.anonima ? "Familia (anónima)" : data.padres?.find((p) => p.id === f.padre_id)?.nombre || "Familia");
  const desertores = escuela.desertores.map((d) => {
    const ids = secDe.get(d.fila.id);
    return { familia: familia(d.fila), alumnos: camp?.anonima ? "" : d.fila.alumnos || "", secciones: ids.map(nomSec).join(", ") || "Sin sección", maestras: [...new Set(ids.flatMap(maestrasDe))].join(", "), respuesta: d.respuesta, general: d.fila.respuestas?.general ?? "", mejorar: [d.fila.respuestas?.mejorar, d.fila.respuestas?.comentario].filter(esTexto).join(" · ") };
  });
  return { pregs, escuela, secciones, porMaestra, desertores, nomSec, secDe, maestrasDe, familia };
}

function resumenBajas(bajas, data, nomSec) {
  const al = Object.fromEntries(data.alumnos.map((a) => [a.id, a]));
  const grupos = {};
  bajas.forEach((b) => { const k = b.seccion_id || al[b.alumno_id]?.seccion_id || "_"; (grupos[k] = grupos[k] || []).push(b); });
  return Object.entries(grupos).map(([id, l]) => ({
    seccion: nomSec(id), total: l.length, resp: l.filter((b) => b.respondida_en).length,
    detalle: l.map((b) => ({ alumno: al[b.alumno_id]?.nombre || "Alumno", fecha: b.fecha_baja, motivo: b.motivo || "", volveria: VOLVERIA[b.volveria] || "", resp: !!b.respondida_en, comentario: b.comentario || "" })),
  })).sort((a, b) => a.seccion.localeCompare(b.seccion));
}

// ── Análisis con IA ──
// Arma los datos para la IA SIN nombres: cada familia que respondió va como
// F1, F2… (familias = código → id de la respuesta, para volver a poner el nombre).
export function datosParaIA(camp, filas, bajas, data, r) {
  const pregs = camp.preguntas || [];
  const resp = filas.filter((f) => f.respondida_en && f.respuestas).sort((a, b) => String(a.respondida_en).localeCompare(String(b.respondida_en)));
  const familias = {};
  const al = Object.fromEntries(data.alumnos.map((a) => [a.id, a]));
  const respuestas = resp.map((f, i) => {
    const codigo = "F" + (i + 1); familias[codigo] = f.id;
    const ids = r.secDe.get(f.id) || [];
    const contesto = {};
    pregs.forEach((p) => {
      const v = f.respuestas?.[p.id];
      if (v === undefined || v === null || v === "") return;
      contesto[p.tipo === "estrellas" ? `${nombreAsp(p)} (1 a 5 estrellas)` : p.tipo === "nps" ? "¿Recomendaría la escuela? (0 a 10)" : p.texto] = v;
    });
    return { familia: codigo, secciones: ids.map(r.nomSec), maestras: [...new Set(ids.flatMap(r.maestrasDe))], respuestas: contesto };
  });
  const secciones = r.secciones.map((g) => ({ seccion: g.nombre, maestras: g.maestras, familias_con_encuesta: g.a.total, respondieron: g.a.n }));
  const salidas = bajas.filter((b) => b.respondida_en).map((b) => ({ seccion: r.nomSec(b.seccion_id || al[b.alumno_id]?.seccion_id || "_"), motivo: b.motivo || "", satisfaccion_1a5: b.satisfaccion, volveria: VOLVERIA[b.volveria] || "", comentario: b.comentario || "" }));
  return {
    familias,
    datos: { encuesta: camp.nombre, total_familias: filas.length, respondieron: resp.length, secciones, respuestas, encuestas_de_salida_de_alumnos_dados_de_baja: salidas },
  };
}

const NIVEL = { urgente: ["rojo", "Urgente"], atencion: ["ambar", "Atención"] };
const ORDEN_NIVEL = { urgente: 0, atencion: 1 };
const BIEN_RE = /^(todo|hasta (el|ahora)|muy|excelente|gracias|muchas gracias|muy agradecid|estoy (muy |mas que )?agradecid|felicit)|todo (esta|está|va) (muy |super |súper )?bien|sin comentarios/;

// Nombres de familia en lugar de los códigos F1, F2… que usa la IA
function nombresIA(ia, filas, r) {
  const nombre = (c) => { const f = filas.find((x) => x.id === ia?.familias?.[c]); return f ? r.familia(f) : c; };
  return { nombre, conNombres: (t) => String(t || "").replace(/\bF(\d+)\b/g, (m) => nombre(m)) };
}

// Comentarios escritos que piden algo o se quejan (no los de solo agradecer),
// primero los de familias en alerta y los de calificación más baja.
export function comentariosAtencion(camp, filas, r) {
  const pregs = camp?.preguntas || [];
  const abiertas = pregs.filter((p) => p.tipo === "abierta");
  const pGusta = abiertas.find((p) => p.id === "gusta") || abiertas[0];
  const pSigue = pregs.find((p) => p.id === "continuara");
  const lista = [];
  filas.filter((f) => f.respondida_en && f.respuestas).forEach((f) => {
    abiertas.filter((p) => p !== pGusta).forEach((p) => {
      const t = String(f.respuestas[p.id] || "").trim();
      if (!esTexto(t) || BIEN_RE.test(norm(t))) return;
      const ids = r.secDe.get(f.id) || [];
      const sigue = pSigue ? f.respuestas[pSigue.id] : "";
      lista.push({ texto: t, pregunta: p.id === "mejorar" ? "Qué mejorar" : "Comentario", familia: r.familia(f), seccion: ids.map(r.nomSec).join(", ") || "Sin sección", general: Number(f.respuestas.general) || null, sigue, alerta: RESPUESTAS_RIESGO.includes(sigue) });
    });
  });
  return lista.sort((a, b) => (b.alerta - a.alerta) || ((a.general || 5) - (b.general || 5)));
}

// Datos de las gráficas (los mismos para pantalla, Excel y PDF)
const TONO_ASP = (p) => (p == null ? "neutro" : p < BAJO ? "mal" : p >= ALTO ? "bien" : "parcial");
const COLOR = { bien: "#2F6B4F", mal: "#A33A3A", parcial: "#E9A26F", neutro: "#9AA4B2", ing: "#D9641E" };
export function datosGraficas(r) {
  const e = r.escuela;
  const cuenta = (o) => e.sigue.find(([x]) => x === o)?.[1] || 0;
  const inscripcion = [
    { etiqueta: "Sí se inscriben", valor: cuenta("Sí"), tono: "bien" },
    { etiqueta: "Aún no saben", valor: cuenta("Aún no sé"), tono: "parcial" },
    { etiqueta: "No se inscriben", valor: cuenta("No"), tono: "mal" },
  ];
  const recomiendan = e.nps ? [
    { etiqueta: "Sí la recomiendan (9-10)", valor: e.nps.pro, tono: "bien" },
    { etiqueta: "Neutrales (7-8)", valor: e.nps.pas, tono: "neutro" },
    { etiqueta: "No la recomiendan (0-6)", valor: e.nps.det, tono: "mal" },
  ] : [];
  const aspectos = e.aspectos.filter((a) => a.prom != null).map((a) => ({ etiqueta: a.nombre, valor: a.prom, tono: TONO_ASP(a.prom) }));
  const secciones = r.secciones.filter((g) => g.a.n > 0).map((g) => ({ etiqueta: g.nombre, valor: g.a.general?.prom ?? null, tono: TONO_ASP(g.a.general?.prom), n: g.a.n, total: g.a.total, desertores: g.a.desertores.length, maestras: g.maestras }))
    .sort((a, b) => (a.valor ?? 9) - (b.valor ?? 9));
  return { inscripcion, recomiendan, aspectos, secciones };
}

// ── Gráficas en HTML simple (mismas clases que Recursos humanos) ──
function Barras({ filas, max, formato = (v) => v, extra }) {
  if (!filas.length) return <p className="rh-vacio">Sin datos todavía.</p>;
  const tope = max || Math.max(1, ...filas.map((f) => f.valor || 0));
  return <div className="rh-barras" role="list">
    {filas.map((f, i) => <div key={i} className="rh-barra-fila" role="listitem" title={`${f.etiqueta}: ${f.valor == null ? "—" : formato(f.valor)}`}>
      <span className="rh-barra-etq">{f.etiqueta}{extra && extra(f)}</span>
      <span className="rh-barra-pista"><span className={"rh-barra rh-" + (f.tono || "ing")} style={{ width: Math.max(0, Math.min(100, ((f.valor || 0) / tope) * 100)) + "%" }} /></span>
      <span className="rh-barra-val">{f.valor == null ? "—" : formato(f.valor)}</span>
    </div>)}
  </div>;
}
function Partes({ partes }) {
  const total = partes.reduce((a, p) => a + p.valor, 0);
  if (!total) return <p className="rh-vacio">Sin respuestas todavía.</p>;
  return <div>
    <div className="rh-partes">{partes.filter((p) => p.valor).map((p) => <span key={p.etiqueta} className={"rh-parte rh-" + p.tono} style={{ flexGrow: p.valor }} title={`${p.etiqueta}: ${p.valor}`}>{pct(p.valor, total) >= 12 ? <em>{pct(p.valor, total)}%</em> : null}</span>)}</div>
    <div className="rh-claves">{partes.map((p) => <span key={p.etiqueta}><i className={"rh-punto rh-" + p.tono} />{p.etiqueta} <b className="rh-cifra">{p.valor}</b></span>)}</div>
  </div>;
}
function Panel({ titulo, sub, children, derecha, clase = "" }) {
  return <section className={"af-panel ie-panel " + clase}>
    <div className="af-panel-cab"><div><h3 className="af-h">{titulo}</h3>{sub && <div className="af-sub">{sub}</div>}</div>{derecha}</div>
    {children}
  </section>;
}

function Graficas({ r }) {
  const g = useMemo(() => datosGraficas(r), [r]);
  const e = r.escuela;
  return <div className="ie-graficas">
    <div className="ie-dos">
      <Panel titulo="¿Se inscriben el próximo año?" sub={`${e.n} familias respondieron`}><Partes partes={g.inscripcion} /></Panel>
      <Panel titulo="¿Recomendarían Seeds a otra familia?" sub="del 0 al 10">{g.recomiendan.length ? <Partes partes={g.recomiendan} /> : <p className="rh-vacio">Esta encuesta no tiene esa pregunta.</p>}</Panel>
    </div>
    <div className="ie-dos">
      <Panel titulo="Calificación por tema" sub="promedio de 1 a 5 estrellas · rojo = menos de 4"><Barras filas={g.aspectos} max={5} formato={(v) => v.toFixed(1)} /></Panel>
      <Panel titulo="Satisfacción por sección" sub="promedio de 1 a 5 · la más baja arriba">
        <Barras filas={g.secciones} max={5} formato={(v) => v.toFixed(1)} extra={(f) => <>{" "}<span className="ie-n">({f.n})</span>{f.desertores > 0 && <span className="ie-chip rojo ie-chip-mini" title="Posibles desertores">{f.desertores} en alerta</span>}</>} />
      </Panel>
    </div>
  </div>;
}

function Comentarios({ lista }) {
  const [todos, setTodos] = useState(false);
  const ver = todos ? lista : lista.slice(0, 4);
  return <Panel titulo="Comentarios de los padres para prestar atención" sub={lista.length ? `${lista.length} ${lista.length === 1 ? "comentario pide" : "comentarios piden"} algo o señalan un problema · primero los de familias en alerta` : "Lo que escribieron en «qué mejorar» y «comentarios»"}>
    {!lista.length ? <p className="af-vacio">✓ Ningún comentario con quejas o pedidos.</p> : <>
      <ul className="ie-coment">{ver.map((c, i) => <li key={i} className={c.alerta ? "alerta" : ""}>
        <p>“{c.texto}”</p>
        <div className="chico">{c.seccion} · {c.familia}{c.general ? ` · ${c.general}★ en general` : ""}{c.alerta && <span className={"ie-chip ie-chip-mini " + (c.sigue === "No" ? "rojo" : "ambar")}>{c.sigue === "No" ? "No se inscribe" : "Aún no sabe si sigue"}</span>}</div>
      </li>)}</ul>
      {lista.length > 4 && <button className="ie-mas" onClick={() => setTodos(!todos)}>{todos ? "Ver menos" : `Ver los ${lista.length} comentarios`}</button>}
    </>}
  </Panel>;
}

function AnalisisIA({ camp, filas, bajas, data, r, ia, setIa, showToast, children }) {
  const [cargando, setCargando] = useState(false);
  const [todas, setTodas] = useState(false);
  const nResp = filas.filter((f) => f.respondida_en).length;
  const { nombre, conNombres } = nombresIA(ia, filas, r);

  const analizar = async () => {
    if (cargando) return;
    if (!nResp) { showToast("Todavía no hay respuestas para analizar", "error"); return; }
    setCargando(true);
    try {
      const { familias, datos } = datosParaIA(camp, filas, bajas, data, r);
      const { data: ses } = await supabase.auth.getSession();
      const resp = await fetch("/api/analisis-encuestas", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${ses?.session?.access_token || ""}` }, body: JSON.stringify({ datos }) });
      const txt = await resp.text();
      let j = null; try { j = JSON.parse(txt); } catch (e) { /* respuesta que no es JSON (p. ej. tiempo agotado en Vercel) */ }
      if (!resp.ok || !j?.resultado) {
        const motivo = j?.error
          || (resp.status === 404 ? "el análisis con IA todavía no está publicado"
          : resp.status === 504 || /TIMEOUT/i.test(txt) ? "la IA tardó más de 1 minuto; intente de nuevo"
          : `error ${resp.status}${txt ? ": " + txt.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) : ""}`);
        throw new Error("No se pudo analizar con IA: " + motivo);
      }
      const { data: u } = await supabase.auth.getUser();
      const fila = { campana_id: camp.id, resultado: j.resultado, familias, n_respuestas: nResp, modelo: j.modelo || null, generado_por: u?.user?.email || null, generado_en: new Date().toISOString() };
      if (ia !== false) {
        const { error } = await supabase.from("informe_encuestas_ia").upsert(fila);
        if (error) showToast("El análisis salió, pero no se pudo guardar: " + error.message, "error");
      }
      setIa(fila);
      showToast("✓ Análisis listo");
    } catch (e) { showToast(e.message, "error"); }
    finally { setCargando(false); }
  };

  const res = ia?.resultado;
  const alertas = [...(res?.alertas || [])].sort((a, b) => (ORDEN_NIVEL[a.nivel] ?? 1) - (ORDEN_NIVEL[b.nivel] ?? 1));
  const nUrg = alertas.filter((x) => x.nivel === "urgente").length;
  const nuevas = ia ? nResp - (ia.n_respuestas || 0) : 0;
  const boton = <button className="dm-btn nar" onClick={analizar} disabled={cargando}><Sparkles size={15} />{cargando ? "Analizando… (hasta 1 minuto)" : res ? "Volver a analizar" : "Analizar con IA"}</button>;
  return (
    <div className="af ia">
      <section className="af-panel ia-resumen">
        <div className="af-panel-cab">
          <div><h3 className="af-h"><Sparkles size={16} /> Lo que dice el análisis con IA</h3>
            <div className="af-sub">{res ? `Analizó ${ia.n_respuestas} respuestas y sus comentarios el ${new Date(ia.generado_en).toLocaleDateString("es-HN", { day: "numeric", month: "long" })}` : "La IA lee las respuestas y los comentarios de los padres y resume qué está bien, qué está mal y qué hacer"}</div></div>
          {boton}
        </div>
        {ia === false && <div className="rm-frase ambar" style={{ marginBottom: 12 }}>Para guardar el análisis falta activar supabase/informe_encuestas_ia.sql. Puede analizar igual, pero no quedará guardado.</div>}
        {nuevas > 0 && <div className="rm-frase ambar" style={{ marginBottom: 12 }}><span>Hay <b>{nuevas}</b> {nuevas === 1 ? "respuesta nueva" : "respuestas nuevas"} desde este análisis. Toque «Volver a analizar» para incluirlas.</span></div>}
        {res ? <p className="ia-pocas">{conNombres(res.en_pocas_palabras)}</p>
          : <p className="af-vacio ia-vacio">{ia === undefined ? "Cargando…" : nResp ? `Toque «Analizar con IA» para revisar las ${nResp} respuestas.` : "Cuando las familias respondan, aquí podrá analizarlas con IA."}</p>}
      </section>

      {children}
      {res && <section className="af-panel">
        <div className="af-panel-cab"><div><h3 className="af-h">Lo que hay que atender</h3>
          <div className="af-sub">{alertas.length ? `${nUrg} ${nUrg === 1 ? "urgente" : "urgentes"} y ${alertas.length - nUrg} para prestar atención` : "Sin alertas"}</div></div></div>
        {alertas.length === 0 ? <p className="af-vacio">✓ Sin alertas</p> : <><ol className="ia-lista">{(todas ? alertas : alertas.slice(0, Math.max(4, nUrg))).map((x, i) => {
          const [cls, txt] = NIVEL[x.nivel] || NIVEL.atencion;
          const fams = (x.familias || []).map(nombre);
          return <li key={i} className={"ia-n-" + cls}>
            <div className="ia-l-cab"><span className={`af-est ${cls}`}>{txt}</span><b>{x.tipo}</b><span className="chico">· {x.seccion}</span></div>
            <p>{conNombres(x.que_pasa)}</p>
            {x.cita && <p className="ia-cita">“{x.cita}”</p>}
            <p className="ia-hacer"><b>Qué hacer:</b> {conNombres(x.que_hacer)} <span className="chico">({x.quien})</span></p>
            {fams.length > 0 && <div className="chico" title={fams.join(", ")}>{fams.length > 3 ? `${fams.slice(0, 3).join(", ")} y ${fams.length - 3} más` : fams.join(", ")}</div>}
          </li>;
        })}</ol>
        {alertas.length > Math.max(4, nUrg) && <button className="ie-mas" onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver las ${alertas.length} alertas`}</button>}</>}
      </section>}
    </div>
  );
}

function LoQueFunciona({ ia, filas, r }) {
  const res = ia?.resultado;
  const { conNombres } = nombresIA(ia, filas, r);
  const items = res?.lo_que_funciona?.length ? res.lo_que_funciona.map(conNombres) : r.escuela.positivos;
  if (!items.length) return null;
  return <div className="af"><section className="af-panel ia-bien">
    <div className="af-panel-cab"><div><h3 className="af-h verde"><ThumbsUp size={15} /> Lo que sí funciona</h3></div></div>
    <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
    <p className="af-nota"><b>Posible desertor:</b> contestó «No» o «Aún no sé» a si inscribirá a su hijo el próximo año. <b>Urgente:</b> dijo que no se inscribe o es una queja seria o repetida. La IA recibe las respuestas sin nombres; revise antes de actuar.</p>
  </section></div>;
}

// ── Excel / PDF ──
// Primero el resumen para los dueños (lo que sale en el PDF); después, solo en
// el Excel, las hojas con el detalle.
function reporteInforme(camp, r, bajasSec, notas, ia, filas, coment) {
  const e = r.escuela;
  const res = ia?.resultado;
  const { nombre, conNombres: nom } = nombresIA(ia, filas, r);
  const g = datosGraficas(r);
  const nota = (k) => notas?.[k]?.nota || "";
  const NIV = { urgente: "Urgente", atencion: "Atención" };
  const alertas = [...(res?.alertas || [])].sort((a, b) => (ORDEN_NIVEL[a.nivel] ?? 1) - (ORDEN_NIVEL[b.nivel] ?? 1));
  const filaPartes = (l) => { const t = l.reduce((a, p) => a + p.valor, 0); return l.map((p) => ({ colorBarra: COLOR[p.tono], c: [p.etiqueta, p.valor, pct(p.valor, t)] })); };
  const cifras = [
    `Respondieron ${e.n} de ${e.total} familias (${pct(e.n, e.total)}%).`,
    e.general?.prom != null && `Satisfacción general: ${e.general.prom.toFixed(1)} de 5.`,
    e.nps && `${e.nps.pro} de ${e.nps.n} recomendarían la escuela (9 o 10).`,
    `Posibles desertores: ${e.desertores.length}.`,
  ].filter(Boolean).join(" ");
  const hojas = [
    { nombre: "Resumen", titulo: "En pocas palabras", sangria: false, intro: (res ? nom(res.en_pocas_palabras) : e.resena) + "\n\n" + cifras,
      columnas: [{ t: "Respuesta" }, { t: "Familias", ent: true, ancho: 70 }, { t: "% de las que respondieron", barra: 100, pct: true }],
      filas: [{ tipo: "sec", c: ["¿Se inscriben el próximo año?", "", ""] }, ...filaPartes(g.inscripcion), ...(g.recomiendan.length ? [{ tipo: "sec", c: ["¿Recomendarían Seeds a otra familia?", "", ""] }, ...filaPartes(g.recomiendan)] : [])] },
    { nombre: "Gráficas", titulo: "Calificación por tema y por sección", sangria: false,
      columnas: [{ t: "Tema o sección" }, { t: "Respondieron", ent: true, ancho: 80 }, { t: "Promedio de 1 a 5", barra: 5, dec: 1 }, { t: "Posibles desertores", ent: true, ancho: 80 }],
      filas: [
        { tipo: "sec", c: ["Por tema (toda la escuela)", "", "", ""] },
        ...g.aspectos.map((a) => ({ colorBarra: COLOR[a.tono], c: [a.etiqueta, e.n, a.valor, ""] })),
        { tipo: "sec", c: ["Satisfacción general por sección", "", "", ""] },
        ...g.secciones.map((s) => ({ colorBarra: COLOR[s.tono], c: [s.etiqueta, s.n, s.valor ?? "—", s.desertores] })),
      ],
      pie: "Rojo: promedio menor que 4. Verde: 4.5 o más. Posible desertor: contestó «No» o «Aún no sé» a si inscribirá a su hijo el próximo año." },
    ...(res ? [{ nombre: "Atender", titulo: "Lo que hay que atender (análisis con IA)", sangria: false,
      columnas: [{ t: "Estado", ancho: 64 }, { t: "Qué pasa" }, { t: "Qué hacer" }],
      filas: alertas.map((x) => ({ c: [NIV[x.nivel] || x.nivel, `${x.tipo} · ${x.seccion}\n${nom(x.que_pasa)}${x.cita ? `\n“${x.cita}”` : ""}`, `${nom(x.que_hacer)} (${x.quien})${x.familias?.length ? `\nFamilias: ${x.familias.map(nombre).join(", ")}` : ""}`] })),
      pie: `Análisis con IA del ${new Date(ia.generado_en).toLocaleDateString("es-HN", { day: "numeric", month: "long", year: "numeric" })} con ${ia.n_respuestas} respuestas. La IA recibe las respuestas sin nombres. Urgente: dijo que no se inscribe o es una queja seria o repetida.` }] : []),
    { nombre: "Comentarios", titulo: "Comentarios de los padres para prestar atención", sangria: false, salto: coment.length > 4,
      columnas: [{ t: "Sección" }, { t: "Comentario" }, { t: "General /5", ent: true, ancho: 60 }, { t: "¿Se inscribe?", ancho: 80 }],
      filas: coment.length ? coment.map((c) => ({ c: [`${c.seccion}\n${c.familia}`, `“${c.texto}”`, c.general ?? "", c.sigue || ""] })) : [{ c: ["Ningún comentario con quejas o pedidos", "", "", ""] }] },
    { nombre: "Lo que funciona", titulo: "Lo que sí funciona", sangria: false, columnas: [{ t: "Punto positivo" }],
      filas: (res?.lo_que_funciona?.length ? res.lo_que_funciona.map(nom) : e.positivos).map((t) => ({ c: [t] })) },
    // ── Detalle (solo Excel) ──
    { soloExcel: true, nombre: "Desertores", titulo: "Posibles desertores", sangria: false, columnas: [{ t: "Familia" }, { t: "Sección" }, { t: "Maestra(s)" }, { t: "¿Se inscribe?" }, { t: "General", ent: true, ancho: 55 }, { t: "Qué pidió mejorar" }],
      filas: r.desertores.length ? r.desertores.map((d) => ({ c: [d.familia, d.secciones, d.maestras, d.respuesta, d.general, d.mejorar] })) : [{ c: ["Ninguna familia dijo «No» o «Aún no sé»", "", "", "", "", ""] }] },
    { soloExcel: true, nombre: "Por sección", titulo: "Resumen por sección", sangria: false, columnas: [{ t: "Sección" }, { t: "Maestra(s)" }, { t: "Respondieron", ancho: 90 }, { t: "General /5", ent: true, ancho: 70 }, { t: "NPS", ent: true, ancho: 50 }, { t: "Posibles desertores", ent: true, ancho: 80 }],
      filas: r.secciones.map((x) => ({ c: [x.nombre, x.maestras.join(", "), `${x.a.n} de ${x.a.total}`, x.a.general?.prom != null ? x.a.general.prom.toFixed(1) : "—", x.a.nps ? x.a.nps.valor : "—", x.a.desertores.length] })) },
    { soloExcel: true, nombre: "Por maestra", titulo: "Resumen por maestra", sangria: false, columnas: [{ t: "Maestra" }, { t: "Secciones" }, { t: "Respondieron", ancho: 90 }, { t: "General /5", ent: true, ancho: 70 }, { t: "NPS", ent: true, ancho: 50 }, { t: "Posibles desertores", ent: true, ancho: 80 }],
      filas: r.porMaestra.map((x) => ({ c: [x.nombre, x.secciones.join(", "), `${x.a.n} de ${x.a.total}`, x.a.general?.prom != null ? x.a.general.prom.toFixed(1) : "—", x.a.nps ? x.a.nps.valor : "—", x.a.desertores.length] })) },
    { soloExcel: true, nombre: "Recomendaciones", titulo: "Recomendaciones por sección y por maestra", sangria: false, columnas: [{ t: "Tipo" }, { t: "Recomendación" }],
      filas: [...r.secciones, ...r.porMaestra].flatMap((x) => [{ tipo: "sec", c: [x.nombre, ""] }, ...x.a.recos.map((t) => ({ c: ["Automática", t] })), ...(nota(x.clave) ? [{ c: ["Nota escrita", nota(x.clave)] }] : [])]) },
    { soloExcel: true, nombre: "Bajas", titulo: "Encuestas de salida (alumnos dados de baja)", sangria: false, columnas: [{ t: "Sección" }, { t: "Alumno" }, { t: "Fecha de baja" }, { t: "Motivo" }, { t: "¿Volvería?" }, { t: "Comentario" }],
      filas: bajasSec.length ? bajasSec.flatMap((x) => x.detalle.map((d) => ({ c: [x.seccion, d.alumno, d.fecha || "", d.resp ? d.motivo : "Sin responder", d.volveria, d.comentario] }))) : [{ c: ["Sin bajas registradas", "", "", "", "", ""] }] },
  ];
  return { titulo: "Informe de las encuestas", periodo: camp.nombre.replace(/^.*·\s*/, ""), modulo: "Marketing relacional", moneda: false, hojas };
}

// ── Piezas de pantalla ──
function Lista({ icon: I, tit, items, clase, vacio }) {
  return (
    <div className={"ie-lista " + clase}>
      <div className="ie-lista-t"><I size={15} />{tit}</div>
      {items.length ? <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="dm-nota">{vacio}</p>}
    </div>
  );
}

function Aspectos({ a }) {
  return (
    <div className="ie-asp">
      {a.aspectos.map((x) => (
        <div key={x.id} className={x.prom == null ? "" : x.prom < BAJO ? "bajo" : x.prom >= ALTO ? "alto" : ""}>
          <span title={x.nombre}>{x.nombre}</span>
          <div className="dm-barra"><i style={{ width: (x.prom || 0) * 20 + "%" }} /></div>
          <em>{x.prom != null ? x.prom.toFixed(1) : "—"}</em>
        </div>
      ))}
    </div>
  );
}

function Nota({ campId, clave, notas, recargar, showToast }) {
  const actual = notas?.[clave]?.nota || "";
  const [txt, setTxt] = useState(actual);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => setTxt(actual), [actual]);
  if (notas === null) return <p className="dm-nota">Para escribir notas propias falta activar la tabla del informe (supabase/informe_encuestas.sql).</p>;
  const guardar = async () => {
    setGuardando(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("informe_encuestas_notas").upsert({ campana_id: campId, clave, nota: txt.trim(), autor: u?.user?.email || null, updated_at: new Date().toISOString() });
    setGuardando(false);
    if (error) showToast("No se pudo guardar: " + error.message, "error"); else { showToast("✓ Nota guardada"); recargar(); }
  };
  const n = notas?.[clave];
  return (
    <div className="ie-nota">
      <label>Nota escrita {n?.autor && <span>· {n.autor.split("@")[0]}, {new Date(n.updated_at).toLocaleDateString("es-HN", { day: "numeric", month: "short" })}</span>}</label>
      <textarea value={txt} onChange={(e) => setTxt(e.target.value)} rows={2} maxLength={1500} placeholder="Escriba aquí su propia recomendación o lo que se acordó con la maestra…" />
      {txt.trim() !== actual && <button className="dm-btn nar" onClick={guardar} disabled={guardando}><Save size={14} />{guardando ? "Guardando…" : "Guardar nota"}</button>}
    </div>
  );
}

function TarjetaGrupo({ g, sub, campId, notas, recargar, showToast }) {
  const a = g.a;
  return (
    <div className="rm ie-grupo">
      <div className="ie-grupo-cab">
        <div><div className="ie-grupo-t">{g.nombre}</div><div className="ie-grupo-s">{sub}</div></div>
        <div className="ie-cifras">
          <span><b>{a.n}</b>/{a.total} resp.</span>
          <span><b>{a.general?.prom != null ? a.general.prom.toFixed(1) : "—"}</b> general</span>
          <span className={a.desertores.length ? "rojo" : ""}><b>{a.desertores.length}</b> en alerta</span>
        </div>
      </div>
      <p className="ie-resena">{a.resena}</p>
      {a.n > 0 && a.n < 3 && <p className="dm-nota" style={{ marginTop: 0 }}>Pocas respuestas: tómelo como una señal, no como conclusión.</p>}
      {a.n > 0 && <Aspectos a={a} />}
      <div className="ie-tres">
        <Lista icon={AlertTriangle} tit="Alertas" clase="rojo" items={a.alertas} vacio="Sin alertas." />
        <Lista icon={ThumbsUp} tit="Puntos positivos" clase="verde" items={[...a.positivos, ...a.gusta.slice(0, 3).map((t) => `“${t}”`)]} vacio="Aún sin datos." />
        <Lista icon={Lightbulb} tit="Recomendaciones" clase="ambar" items={a.recos} vacio="Aún sin datos." />
      </div>
      <Nota campId={campId} clave={g.clave} notas={notas} recargar={recargar} showToast={showToast} />
    </div>
  );
}

const PESTANAS = [
  { id: "resumen", label: "Reseña y alertas", icon: ClipboardList },
  { id: "seccion", label: "Por sección", icon: Users },
  { id: "maestra", label: "Por maestra", icon: GraduationCap },
  { id: "bajas", label: "Bajas", icon: UserMinus },
];

export function InformeEncuestas({ data, showToast }) {
  const s = useInforme(data);
  const [pest, setPest] = usePestana("informe_encuestas", "resumen");
  const [detalle, setDetalle] = useState(false);
  const [verResp, setVerResp] = useState(false); // ventana con lo que contestó cada familia
  const camp = (s.campanas || []).find((c) => c.id === s.sel);
  const r = useMemo(() => (camp ? armar(data, camp, s.filas, s.maestros) : null), [data, camp, s.filas, s.maestros]);
  const bajasSec = useMemo(() => (r ? resumenBajas(s.bajas, data, r.nomSec) : []), [s.bajas, data, r]);
  const coment = useMemo(() => (r ? comentariosAtencion(camp, s.filas, r) : []), [camp, s.filas, r]);

  if (s.campanas === null) return <p className="dm-nota">Cargando…</p>;
  if (s.campanas === false) return <div className="rm dm"><div className="rm-cuerpo"><div className="rm-frase ambar">Falta activar las encuestas de satisfacción en la base de datos.</div></div></div>;
  if (!camp) return <div className="rm dm"><div className="rm-cuerpo"><p className="dm-nota" style={{ marginTop: 0 }}>Todavía no hay encuestas de satisfacción. Cree una en «Satisfacción de la escuela» y aquí saldrá su informe.</p></div></div>;
  const e = r.escuela;
  const npsColor = !e.nps ? "var(--rm-suave)" : e.nps.valor >= 30 ? "var(--rm-verde)" : e.nps.valor >= 0 ? "var(--rm-ambar)" : "var(--rm-rojo)";
  const respondidas = s.filas.filter((f) => f.respondida_en).sort((a, b) => new Date(b.respondida_en) - new Date(a.respondida_en));
  const props = { campId: camp.id, notas: s.notas, recargar: s.cargarNotas, showToast };

  return (
    <div className="ie">
      <div className="rm dm">
        <div className="rm-cab">
          <div>
            <div className="rm-eti">Informe de las encuestas{camp.anonima && " · anónima"}</div>
            {s.campanas.length > 1 ? (
              <select className="mk-sel-tit" value={s.sel} onChange={(ev) => s.setSel(ev.target.value)} aria-label="Encuesta">
                {s.campanas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            ) : <div className="rm-tit">{camp.nombre}</div>}
          </div>
          <div className="dm-cab-der">
            {respondidas.length > 0 && <button className="dm-btn nar" onClick={() => setVerResp(true)}><MessageSquareText size={15} />Ver respuestas ({respondidas.length})</button>}
            <BarraDescargas compacto showToast={showToast} reporte={() => reporteInforme(camp, r, bajasSec, s.notas, s.ia, s.filas, coment)} />
          </div>
        </div>
        <div className="rm-cuerpo">
          <div className="rm-fila mk-fila4">
            <div className="rm-k" style={{ "--rm-c": "var(--rm-azul)" }}><div className="rm-k-t">Respondieron</div><div className="rm-k-v">{e.n} <span className="dm-pct">de {e.total}</span></div><div className="rm-k-s">{pct(e.n, e.total)}% de las familias</div></div>
            <div className="rm-k" style={{ "--rm-c": "var(--rm-naranja)" }}><div className="rm-k-t">Satisfacción general</div><div className="rm-k-v">{e.general?.prom != null ? e.general.prom.toFixed(1) : "—"}<span className="dm-pct"> / 5</span></div><div className="rm-k-s">promedio de la escuela</div></div>
            <div className="rm-k" style={{ "--rm-c": npsColor }}><div className="rm-k-t">Recomendarían Seeds</div><div className="rm-k-v">{e.nps ? e.nps.pro : "—"} <span className="dm-pct">de {e.nps?.n ?? 0}</span></div><div className="rm-k-s">{e.nps ? `${e.nps.det} no la recomendarían` : "sin esa pregunta"}</div></div>
            <div className="rm-k" style={{ "--rm-c": e.desertores.length ? "var(--rm-rojo)" : "var(--rm-verde)" }}><div className="rm-k-t">Posibles desertores</div><div className="rm-k-v">{e.desertores.length}</div><div className="rm-k-s">dijeron «No» o «Aún no sé»</div></div>
          </div>
          {!s.ia?.resultado && s.ia !== undefined && <div className="rm-frase"><span><span className="ie-resena-t">Reseña general.</span> {e.resena}</span></div>}
        </div>
      </div>

      <AnalisisIA camp={camp} filas={s.filas} bajas={s.bajas} data={data} r={r} ia={s.ia} setIa={s.setIa} showToast={showToast}>
        {e.n > 0 && <Graficas r={r} />}
      </AnalisisIA>
      {e.n > 0 && <div className="af"><Comentarios lista={coment} /></div>}
      <LoQueFunciona ia={s.ia} filas={s.filas} r={r} />

      <button className="ie-detalle-btn" onClick={() => setDetalle(!detalle)} aria-expanded={detalle}><BarChart3 size={16} />{detalle ? "Ocultar el detalle" : "Ver el detalle completo (por sección, por maestra, bajas y notas)"}</button>
      {detalle && <>
      <div className="pestanas ie-pestanas" role="tablist">
        {PESTANAS.map(({ id, label, icon: I }) => (
          <button key={id} role="tab" aria-selected={pest === id} className={"pestana" + (pest === id ? " on" : "")} onClick={() => setPest(id)}><I size={15} />{label}</button>
        ))}
      </div>

      {pest === "resumen" && (
        <div className="rm dm"><div className="rm-cuerpo">
          <Aspectos a={e} />
          <div className="ie-tres">
            <Lista icon={AlertTriangle} tit="Alertas de la escuela" clase="rojo" items={e.alertas} vacio="Sin alertas." />
            <Lista icon={ThumbsUp} tit="Puntos positivos" clase="verde" items={e.positivos} vacio="Aún sin datos." />
            <Lista icon={Lightbulb} tit="Recomendaciones generales" clase="ambar" items={e.recos} vacio="Aún sin datos." />
          </div>
          <div className="rm-grupo" style={{ marginTop: 18 }}>Posibles desertores ({r.desertores.length})</div>
          {r.desertores.length ? (
            <div className="dm-tabla-env ie-tabla-w"><table className="dm-tabla ie-tabla">
              <thead><tr><th>Familia</th><th>Sección</th><th>Maestra(s)</th><th>¿Se inscribe?</th><th className="num">General</th><th>Qué pidió mejorar</th></tr></thead>
              <tbody>{r.desertores.map((d, i) => (
                <tr key={i}><td><b>{d.familia}</b>{d.alumnos && <em>{d.alumnos}</em>}</td><td>{d.secciones}</td><td>{d.maestras || "—"}</td><td><span className={"ie-chip " + (d.respuesta === "No" ? "rojo" : "ambar")}>{d.respuesta}</span></td><td className="num">{d.general ? d.general + "★" : "—"}</td><td>{d.mejorar || "—"}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <p className="dm-nota">Ninguna familia dijo «No» o «Aún no sé».</p>}
          {e.gusta.length > 0 && <>
            <div className="rm-grupo" style={{ marginTop: 18 }}>Lo que más les gusta</div>
            <ul className="mk-textos">{e.gusta.map((t, i) => <li key={i}>“{t}”</li>)}</ul>
          </>}
          {e.mejorar.length > 0 && <>
            <div className="rm-grupo" style={{ marginTop: 14 }}>Lo que piden mejorar y otros comentarios</div>
            <ul className="mk-textos ie-mejorar">{e.mejorar.map((t, i) => <li key={i}>“{t}”</li>)}</ul>
          </>}
        </div></div>
      )}

      {pest === "seccion" && <div className="ie-grupos">
        {r.secciones.map((g) => <TarjetaGrupo key={g.clave} g={g} sub={g.sinSec ? "Alumnos activos que todavía no tienen sección asignada" : g.maestras.length ? "Maestra(s): " + g.maestras.join(", ") : "Sin maestra asignada"} {...props} />)}
      </div>}

      {pest === "maestra" && <div className="ie-grupos">
        {r.porMaestra.length ? r.porMaestra.map((g) => <TarjetaGrupo key={g.clave} g={g} sub={"Secciones: " + (g.secciones.join(", ") || "—")} {...props} />)
          : <div className="rm dm"><div className="rm-cuerpo"><p className="dm-nota" style={{ marginTop: 0 }}>No se pudieron leer las maestras. Falta activar supabase/informe_encuestas.sql.</p></div></div>}
        <p className="dm-nota">Los padres califican la sección completa: si una sección tiene varias maestras, sus respuestas cuentan para cada una.</p>
      </div>}

      {pest === "bajas" && (
        <div className="rm dm"><div className="rm-cuerpo">
          <div className="rm-fila">
            <div className="rm-k" style={{ "--rm-c": "var(--rm-rojo)" }}><div className="rm-k-t">Alumnos dados de baja</div><div className="rm-k-v">{s.bajas.length}</div><div className="rm-k-s">con encuesta de salida</div></div>
            <div className="rm-k" style={{ "--rm-c": "var(--rm-verde)" }}><div className="rm-k-t">Respondieron</div><div className="rm-k-v">{s.bajas.filter((b) => b.respondida_en).length}</div><div className="rm-k-s">familias que contestaron</div></div>
            <div className="rm-k" style={{ "--rm-c": "var(--rm-ambar)" }}><div className="rm-k-t">Volverían</div><div className="rm-k-v">{s.bajas.filter((b) => b.volveria === "si" || b.volveria === "tal_vez").length}</div><div className="rm-k-s">dijeron «Sí» o «Tal vez»</div></div>
          </div>
          {bajasSec.length ? bajasSec.map((g) => (
            <div key={g.seccion} className="ie-baja">
              <div className="rm-grupo">{g.seccion} · {plural(g.total, "baja", "bajas")}, {g.resp} respondida{g.resp === 1 ? "" : "s"}</div>
              <ul className="ie-baja-l">{g.detalle.map((d, i) => (
                <li key={i}><b>{d.alumno}</b><span>{d.resp ? d.motivo || "Sin motivo" : "Aún no responde"}</span>{d.volveria && <span className={"ie-chip " + (d.volveria === "No" ? "rojo" : "verde")}>Volvería: {d.volveria}</span>}{d.comentario && <em>“{d.comentario}”</em>}</li>
              ))}</ul>
            </div>
          )) : <p className="dm-nota">No hay bajas con encuesta todavía.</p>}
          <p className="dm-nota">Las bajas anteriores al 25 de noviembre no tienen encuesta de salida.</p>
        </div></div>
      )}
      </>}
      {verResp && <VentanaRespuestas titulo="Lo que contestaron las familias" lista={respondidas.map((f) => detalleSatisfaccion(f, camp, data))} inicio={0} onCerrar={() => setVerResp(false)} />}
    </div>
  );
}
