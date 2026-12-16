// ════════════════════════════════════════════════════════════
// MARKETING RELACIONAL
//
// Acceso propio (rol "marketing" en perfiles) para quien lleva la relación
// con las familias. Solo ve:
//  - Alumnos dados de baja y su encuesta de deserción (enviarla por
//    WhatsApp y ver lo que respondió el padre).
//  - Encuestas de satisfacción a toda la escuela: se crea una encuesta,
//    el sistema hace un enlace por familia con alumnos activos y se manda
//    por WhatsApp. El padre la abre sin sesión: ?satisfaccion=<token>.
// Nada de cobros, finanzas ni contabilidad (lo asegura la base de datos:
// supabase/marketing_relacional.sql). Administración ve lo mismo en
// Escuela y alumnado → Marketing relacional.
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "./supabaseClient";
import { BarraDescargas } from "./documentoFormal";
import { useMarca } from "./marca";
import { SelectorFondo } from "./fondo";
import { MembreteEncuesta, PreguntaEncuesta, EncuestasDesercion, useEncuestas, reporteMatricula, linkWhatsApp } from "./desercion";
import { DocenteApp } from "./docentes";
import { qrPendiente } from "./marcasDocentes";
import { LogOut, RefreshCw, GraduationCap, UserMinus, UserPlus, Smile, Plus, Bell, Menu as MenuIcon, ChevronLeft as AtrasIcon, Newspaper, Globe, FileBarChart, MessageSquareText } from "lucide-react";
import { Novedades, VentanaRespuestas, detalleSatisfaccion } from "./marketingNovedades";
import { PaginaWeb } from "./paginaWeb";
import { InformeEncuestas } from "./marketingInforme";
import { Avisos, Bienvenida, useMarketingDatos, nuevosSinBienvenida, DIAS_ENCUESTA_GENERAL } from "./marketingAvisos";
import "./resumenMes.css";
import "./desercion.css";
import "./marketing.css";
import { paginaGuardada, usePestana } from "./recordar.js";

// ── Preguntas que se pueden usar en la encuesta de satisfacción ──
// tipo: estrellas (1 a 5) · nps (0 a 10) · opcion (una de varias) · abierta (texto)
export const PREGUNTAS_BASE = [
  { id: "general", tipo: "estrellas", texto: "¿Qué tan satisfecho está, en general, con Seeds English?", obligatoria: true },
  { id: "docentes", tipo: "estrellas", texto: "Trato y atención de los maestros" },
  { id: "comunicacion", tipo: "estrellas", texto: "Comunicación de la escuela con los padres" },
  { id: "administracion", tipo: "estrellas", texto: "Atención en administración (secretaría y pagos)" },
  { id: "instalaciones", tipo: "estrellas", texto: "Limpieza, seguridad e instalaciones" },
  { id: "actividades", tipo: "estrellas", texto: "Actividades y eventos de la escuela" },
  { id: "recomendaria", tipo: "nps", texto: "Del 0 al 10, ¿qué tanto recomendaría Seeds a otra familia?" },
  { id: "continuara", tipo: "opcion", texto: "¿Piensa inscribir a su hijo(a) el próximo año?", opciones: ["Sí", "No", "Aún no sé"] },
  { id: "medio", tipo: "opcion", texto: "¿Por qué medio prefiere recibir avisos?", opciones: ["WhatsApp", "Llamada", "Correo", "Agenda del alumno"] },
  { id: "gusta", tipo: "abierta", texto: "¿Qué es lo que más le gusta de la escuela?" },
  { id: "mejorar", tipo: "abierta", texto: "¿Qué deberíamos mejorar?" },
  { id: "comentario", tipo: "abierta", texto: "¿Algún comentario o sugerencia adicional?" },
];
const TIPOS = { estrellas: "Estrellas (1 a 5)", nps: "Del 0 al 10", opcion: "Opciones", abierta: "Respuesta abierta" };

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const prom = (xs) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : null);
const fechaC = (f) => (f ? new Date(f).toLocaleDateString("es-HN", { day: "numeric", month: "short" }) : "—");
const saludo = () => { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 18 ? "Buenas tardes" : "Buenas noches"; };
export const enlaceSatisfaccion = (token) => `${window.location.origin}/?satisfaccion=${token}`;
const mensajeSatisfaccion = (padre, token) =>
  `${saludo()}${padre ? ", " + padre.split(" ")[0] : ""}. 🌱\n\n` +
  `En Seeds English queremos seguir mejorando para su familia. ¿Nos regala 2 minutos para contarnos cómo le ha parecido el servicio?\n\n` +
  `${enlaceSatisfaccion(token)}\n\n¡Muchas gracias por su confianza!`;

// NPS: % promotores (9-10) − % detractores (0-6)
const nps = (xs) => (xs.length ? Math.round(pct(xs.filter((x) => x >= 9).length, xs.length) - pct(xs.filter((x) => x <= 6).length, xs.length)) : null);

// Resumen de una pregunta a partir de las respuestas
function resumenPregunta(p, resp) {
  const vals = resp.map((r) => r.respuestas?.[p.id]).filter((v) => v !== undefined && v !== null && v !== "");
  if (p.tipo === "estrellas") return { n: vals.length, prom: prom(vals.map(Number)), dist: [5, 4, 3, 2, 1].map((k) => [k, vals.filter((v) => Number(v) === k).length]) };
  if (p.tipo === "nps") { const xs = vals.map(Number); return { n: xs.length, prom: prom(xs), nps: nps(xs), prom9: xs.filter((x) => x >= 9).length, pas: xs.filter((x) => x >= 7 && x <= 8).length, det: xs.filter((x) => x <= 6).length }; }
  if (p.tipo === "opcion") return { n: vals.length, dist: (p.opciones || []).map((o) => [o, vals.filter((v) => v === o).length]) };
  return { n: vals.length, textos: vals };
}

// ── Datos de la encuesta de satisfacción ──
function useSatisfaccion() {
  const [campanas, setCampanas] = useState(null); // null = cargando, false = falta activar en la BD
  const [filas, setFilas] = useState([]);
  const [sel, setSel] = useState("");
  const cargar = useCallback(async (elegir) => {
    const { data, error } = await supabase.from("satisfaccion_campanas").select("*").order("created_at", { ascending: false });
    if (error) { setCampanas(false); return; }
    setCampanas(data || []);
    setSel((s) => elegir || (data || []).some((c) => c.id === s) ? elegir || s : data?.[0]?.id || "");
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const cargarFilas = useCallback(async () => {
    if (!sel) { setFilas([]); return; }
    const { data } = await supabase.from("satisfaccion_respuestas").select("*").eq("campana_id", sel).order("created_at");
    setFilas(data || []);
  }, [sel]);
  useEffect(() => { cargarFilas(); }, [cargarFilas]);
  return { campanas, filas, sel, setSel, cargar, cargarFilas };
}

// ── Panel principal (lo usan Marketing y administración) ──
// Estado compartido de Marketing (avisos, bienvenidas, encuestas) y conteos
export function useMarketingEstado(data) {
  const encuestas = useEncuestas();
  const md = useMarketingDatos();
  const nNuevos = md.falta ? 0 : nuevosSinBienvenida(data, md).length;
  const nBajas = (encuestas.lista || []).filter((e) => !e.enviada_en && !e.respondida_en).length;
  const tocaGeneral = md.listo && (!md.ultimaEncuesta || Date.now() - new Date(md.ultimaEncuesta).getTime() >= DIAS_ENCUESTA_GENERAL * 86400000);
  const recargar = () => { md.cargar(); encuestas.recargar(); };
  return { encuestas, md, recargar, cuentas: { avisos: nNuevos + nBajas + (tocaGeneral ? 1 : 0), bienvenida: nNuevos, bajas: nBajas, satisfaccion: 0 } };
}

export const PAGINAS_MARKETING = [
  { id: "avisos", label: "Avisos", icon: Bell },
  { id: "bienvenida", label: "Bienvenida", icon: UserPlus },
  { id: "satisfaccion", label: "Satisfacción de la escuela", icon: Smile },
  { id: "bajas", label: "Alumnos dados de baja", icon: UserMinus },
  { id: "informe", label: "Informe de las encuestas", icon: FileBarChart, texto: "Resumen y análisis de las encuestas por sección y por maestra: alertas, posibles desertores, puntos positivos y recomendaciones." },
  { id: "web", label: "Página web", icon: Globe, texto: "Su misma página web: toque cualquier texto, foto o enlace para cambiarlo y publíquelo." },
];

// Panel de Marketing. Administración lo ve con pestañas arriba; la cuenta de
// Marketing lo ve con el menú lateral (tab y onTab vienen de MarketingApp).
export function MarketingPanel({ data, showToast, estado, tab: tabExt, onTab }) {
  const [tabInt, setTabInt] = usePestana("marketing", "novedades", ["novedades", ...PAGINAS_MARKETING.map((p) => p.id)]);
  const propio = useMarketingEstado(data);
  const { encuestas, md, cuentas, recargar } = estado || propio;
  const tab = tabExt || tabInt;
  const irA = (t) => { (onTab || setTabInt)(t); if (t === "avisos") recargar(); };
  return (
    <div className="mk">
      {!tabExt && <div className="mk-tabs" role="tablist">
        {[{ id: "novedades", label: "Novedades", icon: Newspaper }, ...PAGINAS_MARKETING].map(({ id, icon: I, label }) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => irA(id)}><I size={16} />{label}{cuentas[id] > 0 && <span className="mk-cont alerta">{cuentas[id]}</span>}</button>
        ))}
      </div>}
      {tab === "novedades" && <Novedades data={data} />}
      {tab === "avisos" && <Avisos data={data} md={md} encuestas={encuestas} irA={irA} />}
      {tab === "bienvenida" && <Bienvenida data={data} md={md} showToast={showToast} />}
      {tab === "bajas" && (
        <>
          <div className="rm dm">
            <div className="rm-cab">
              <div><div className="rm-eti">Deserción</div><div className="rm-tit">Encuesta a las familias que se fueron</div></div>
              <BarraDescargas compacto showToast={showToast} reporte={() => reporteMatricula(data, "", "todo", encuestas.lista || [])} />
            </div>
            <div className="rm-cuerpo"><p className="dm-nota" style={{ marginTop: 0 }}>Cada vez que administración da de baja a un alumno se crea su encuesta y le aparece un aviso. Toque <b>Enviar</b> para mandarla al padre por WhatsApp; su respuesta aparece aquí.</p></div>
          </div>
          <EncuestasDesercion data={data} filterSec="" encuestas={encuestas} abiertoInicial />
        </>
      )}
      {tab === "satisfaccion" && <Satisfaccion data={data} showToast={showToast} />}
      {tab === "informe" && <InformeEncuestas data={data} showToast={showToast} />}
      {tab === "web" && <PaginaWeb showToast={showToast} />}
    </div>
  );
}

function Satisfaccion({ data, showToast }) {
  const s = useSatisfaccion();
  const [nueva, setNueva] = useState(false);
  const [abrirTextos, setAbrirTextos] = useState({});
  const [verTodas, setVerTodas] = useState(false); // ventana con lo que contestó cada familia
  const camp = (s.campanas || []).find((c) => c.id === s.sel);

  if (s.campanas === null) return <p className="dm-nota">Cargando…</p>;
  if (s.campanas === false) return <div className="rm dm"><div className="rm-cuerpo"><div className="rm-frase ambar">Falta activar las encuestas de satisfacción en la base de datos (archivo supabase/marketing_relacional.sql).</div></div></div>;

  const resp = s.filas.filter((f) => f.respondida_en);
  const enviadas = s.filas.filter((f) => f.enviada_en || f.respondida_en);
  const pregs = camp?.preguntas || [];
  const general = pregs.find((p) => p.tipo === "estrellas");
  const recom = pregs.find((p) => p.tipo === "nps");
  const rG = general && resumenPregunta(general, resp);
  const rN = recom && resumenPregunta(recom, resp);
  const cerrar = async () => {
    if (!confirm(camp.cerrada ? "¿Volver a abrir esta encuesta? Las familias podrán responder de nuevo." : "¿Cerrar esta encuesta? Las familias que no han respondido ya no podrán hacerlo.")) return;
    const { error } = await supabase.from("satisfaccion_campanas").update({ cerrada: !camp.cerrada }).eq("id", camp.id);
    if (error) showToast("No se pudo: " + error.message, "error"); else { showToast(camp.cerrada ? "Encuesta abierta" : "Encuesta cerrada"); s.cargar(camp.id); }
  };

  return (
    <>
      <div className="rm dm">
        <div className="rm-cab">
          <div>
            <div className="rm-eti">Encuesta de satisfacción {camp?.cerrada && "· cerrada"}{camp?.anonima && " · anónima"}</div>
            {s.campanas.length > 1 ? (
              <select className="mk-sel-tit" value={s.sel} onChange={(e) => s.setSel(e.target.value)} aria-label="Encuesta">
                {s.campanas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            ) : <div className="rm-tit">{camp?.nombre || "Todavía no hay encuestas"}</div>}
          </div>
          <div className="dm-cab-der">
            {camp && resp.length > 0 && <button className="dm-btn nar" onClick={() => setVerTodas(true)}><MessageSquareText size={15} />Ver respuestas ({resp.length})</button>}
            {camp && <BarraDescargas compacto showToast={showToast} reporte={() => reporteSatisfaccion(camp, s.filas, data)} />}
            {camp && <button className="dm-btn sec" onClick={cerrar}>{camp.cerrada ? "Volver a abrir" : "Cerrar encuesta"}</button>}
            <button className="dm-btn nar" onClick={() => setNueva(true)}><Plus size={15} />Nueva encuesta</button>
          </div>
        </div>
        {!camp ? (
          <div className="rm-cuerpo"><p className="dm-nota" style={{ marginTop: 0 }}>Cree la primera encuesta con <b>Nueva encuesta</b>. Después la manda a cada familia desde la lista de alumnos de abajo, igual que las facturas.</p></div>
        ) : (
          <div className="rm-cuerpo">
            <div className="rm-fila mk-fila4">
              <div className="rm-k" style={{ "--rm-c": "var(--rm-azul)" }}><div className="rm-k-t">Familias</div><div className="rm-k-v">{s.filas.length}</div><div className="rm-k-s">{enviadas.length} ya recibieron el enlace</div></div>
              <div className="rm-k" style={{ "--rm-c": "var(--rm-verde)" }}><div className="rm-k-t">Respondieron</div><div className="rm-k-v">{resp.length} <span className="dm-pct">{pct(resp.length, s.filas.length)}%</span></div><div className="rm-k-s">{pct(resp.length, enviadas.length)}% de las que la recibieron</div></div>
              <div className="rm-k" style={{ "--rm-c": "var(--rm-naranja)" }}><div className="rm-k-t">Satisfacción general</div><div className="rm-k-v">{rG?.prom ?? "—"}<span className="dm-pct"> / 5</span></div><div className="rm-k-s">{rG?.prom ? "★".repeat(Math.round(rG.prom)) : "sin respuestas aún"}</div></div>
              {rN && <div className="rm-k" style={{ "--rm-c": rN.nps === null ? "var(--rm-suave)" : rN.nps >= 30 ? "var(--rm-verde)" : rN.nps >= 0 ? "var(--rm-ambar)" : "var(--rm-rojo)" }}><div className="rm-k-t">Recomendación (NPS)</div><div className="rm-k-v">{rN.nps ?? "—"}</div><div className="rm-k-s">{rN.n ? `${rN.prom9} recomiendan · ${rN.det} no` : "de −100 a 100"}</div></div>}
            </div>

            {resp.length > 0 && <>
              <div className="rm-grupo">Resultados por pregunta</div>
              <div className="mk-preguntas">
                {pregs.map((p) => { const r = resumenPregunta(p, resp); return (
                  <div key={p.id} className="mk-preg">
                    <div className="mk-preg-t">{p.texto}<span>{r.n} {r.n === 1 ? "respuesta" : "respuestas"}</span></div>
                    {p.tipo === "estrellas" && <div className="mk-est"><b>{r.prom ?? "—"}</b><span className="mk-star">★</span><div className="mk-dist">{r.dist.map(([k, n]) => <div key={k}><span>{k}★</span><div className="dm-barra"><i style={{ width: pct(n, r.n) + "%" }} /></div><em>{n}</em></div>)}</div></div>}
                    {p.tipo === "nps" && <div className="mk-nps"><div><b>{r.nps ?? "—"}</b> NPS</div><div className="mk-nps-b"><i className="v" style={{ flex: r.prom9 }} /><i className="a" style={{ flex: r.pas }} /><i className="r" style={{ flex: r.det }} /></div><div className="mk-nps-l"><span className="v">{r.prom9} recomiendan (9-10)</span><span className="a">{r.pas} neutrales (7-8)</span><span className="r">{r.det} no recomiendan (0-6)</span></div></div>}
                    {p.tipo === "opcion" && <div className="mk-dist op">{r.dist.map(([o, n]) => <div key={o}><span>{o}</span><div className="dm-barra"><i style={{ width: pct(n, r.n) + "%" }} /></div><em>{n}</em></div>)}</div>}
                    {p.tipo === "abierta" && (r.textos.length ? <>
                      <ul className="mk-textos">{(abrirTextos[p.id] ? r.textos : r.textos.slice(0, 3)).map((t, i) => <li key={i}>“{t}”</li>)}</ul>
                      {r.textos.length > 3 && <button className="rm-link" onClick={() => setAbrirTextos({ ...abrirTextos, [p.id]: !abrirTextos[p.id] })}>{abrirTextos[p.id] ? "Ver menos" : `Ver las ${r.textos.length}`}</button>}
                    </> : <p className="dm-nota">Sin comentarios aún.</p>)}
                  </div>
                ); })}
              </div>
            </>}

            {camp.anonima && <p className="dm-nota">Encuesta anónima: se ve quién respondió, pero no qué respondió cada familia.</p>}
          </div>
        )}
      </div>
      <ListaEnvio data={data} camp={camp} filas={s.filas} recargar={s.cargarFilas} general={general} showToast={showToast} onNueva={() => setNueva(true)} />
      {verTodas && camp && <VentanaRespuestas titulo="Lo que contestaron las familias" lista={[...resp].sort((a, b) => new Date(b.respondida_en) - new Date(a.respondida_en)).map((f) => detalleSatisfaccion(f, camp, data))} inicio={0} onCerrar={() => setVerTodas(false)} />}
      {nueva && <NuevaEncuesta onCerrar={() => setNueva(false)} showToast={showToast} onCreada={(id) => { setNueva(false); s.cargar(id); }} />}
    </>
  );
}

// ── Lista de alumnos por sección para mandar la encuesta (como Facturas) ──
// El enlace es por familia: si dos hermanos están en la lista, comparten el
// mismo enlace y el mismo estado.
function ListaEnvio({ data, camp, filas, recargar, general, showToast, onNueva }) {
  const [filtro, setFiltro] = useState("todas");
  const [sec, setSec] = useState("");
  const [buscar, setBuscar] = useState("");
  const [ver, setVer] = useState(null); // id de la fila de respuesta que se está viendo
  const activos = useMemo(() => data.alumnos.filter((a) => a.estado === "activo"), [data.alumnos]);
  const filaDe = (a) => filas.find((f) => f.padre_id === a.padre_id);
  const padre = (id) => data.padres.find((p) => p.id === id);

  // Familias que se matricularon después de crear la encuesta: se les prepara su enlace
  useEffect(() => {
    if (!camp || camp.cerrada || !filas.length) return;
    const tienen = new Set(filas.map((f) => f.padre_id));
    const faltan = [...new Set(activos.filter((a) => a.padre_id && !tienen.has(a.padre_id)).map((a) => a.padre_id))];
    if (!faltan.length) return;
    const nombreSec = (id) => (data.secciones.find((x) => x.id === id)?.nombre || "").trim();
    const nuevas = faltan.map((pid) => { const hs = activos.filter((a) => a.padre_id === pid); return { campana_id: camp.id, padre_id: pid, alumnos: hs.map((a) => a.nombre).join(", "), secciones: [...new Set(hs.map((a) => nombreSec(a.seccion_id)).filter(Boolean))].join(", ") }; });
    supabase.from("satisfaccion_respuestas").upsert(nuevas, { onConflict: "campana_id,padre_id", ignoreDuplicates: true }).then(({ error }) => { if (!error) recargar(); });
  }, [camp, filas, activos, data.secciones, recargar]);

  const estado = (f) => (!f ? "sin" : f.respondida_en ? "resp" : f.enviada_en ? "enviada" : "sin");
  const pasa = (a) => {
    if (sec && (a.seccion_id || "_") !== sec) return false;
    if (filtro !== "todas" && estado(filaDe(a)) !== filtro) return false;
    if (buscar) { const q = buscar.toLowerCase(); if (!(a.nombre + " " + (padre(a.padre_id)?.nombre || "")).toLowerCase().includes(q)) return false; }
    return true;
  };
  const grupos = [...data.secciones.map((x) => ({ id: x.id, nombre: x.nombre.trim() })), { id: "_", nombre: "Sin sección" }]
    .map((g) => ({ ...g, todos: activos.filter((a) => (a.seccion_id || "_") === g.id) }))
    .filter((g) => g.todos.length);
  const cuenta = (v) => activos.filter((a) => v === "todas" || estado(filaDe(a)) === v).length;

  // Para el visor tipo Google Forms: las familias que respondieron, en el orden de la lista
  const respondidas = [];
  grupos.forEach((g) => g.todos.filter(pasa).forEach((a) => { const f = filaDe(a); if (f?.respondida_en && !respondidas.includes(f)) respondidas.push(f); }));

  const marcar = async (f) => {
    await supabase.from("satisfaccion_respuestas").update({ enviada_en: new Date().toISOString() }).eq("id", f.id);
    recargar();
  };

  return (
    <div className="rm dm">
      <div className="rm-cab">
        <div><div className="rm-eti">Enviar la encuesta</div><div className="rm-tit">Alumnos por sección</div></div>
        <div className="dm-cab-der"><span className="dm-sub">{activos.length} alumnos activos · {new Set(activos.map((a) => a.padre_id)).size} familias</span></div>
      </div>
      <div className="rm-cuerpo">
        {!camp && <div className="rm-frase ambar" style={{ marginBottom: 14 }}><span>Para poder enviar, primero cree la encuesta.</span> <button className="dm-btn nar chico" onClick={onNueva}><Plus size={13} />Nueva encuesta</button></div>}
        {camp?.cerrada && <div className="rm-frase ambar" style={{ marginBottom: 14 }}>Esta encuesta está cerrada: ya no se puede enviar.</div>}
        <div className="mk-filtros">
          {(camp ? [["todas", "Todos"], ["sin", "Sin enviar"], ["enviada", "Enviada, sin respuesta"], ["resp", "Respondieron"]] : [["todas", "Todos"]]).map(([v, t]) => (
            <button key={v} className={filtro === v ? "on" : ""} onClick={() => setFiltro(v)}>{t} <span>{cuenta(v)}</span></button>
          ))}
          <select value={sec} onChange={(e) => setSec(e.target.value)} aria-label="Sección"><option value="">Todas las secciones</option>{grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}</select>
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar alumno o padre" />
        </div>
        {grupos.map((g) => {
          const vis = g.todos.filter(pasa);
          if (!vis.length) return null;
          const env = g.todos.filter((a) => estado(filaDe(a)) !== "sin").length;
          const res = g.todos.filter((a) => estado(filaDe(a)) === "resp").length;
          return (
            <div key={g.id} className="mk-seccion">
              <div className="mk-sec-cab"><b>{g.nombre}</b><span>{g.todos.length} alumnos{camp ? ` · ${env} enviadas · ${res} respondieron` : ""}</span></div>
              <div className="dm-tabla-env">
                <table className="dm-tabla mk-tabla">
                  <thead><tr><th>Alumno</th><th>Padre / encargado</th><th>Estado</th>{camp && <th className="n">General</th>}<th></th></tr></thead>
                  <tbody>
                    {vis.map((a) => { const p = padre(a.padre_id); const f = filaDe(a); const g1 = general && f?.respuestas?.[general.id]; return (
                      <tr key={a.id}>
                        <td><b>{a.nombre}</b></td>
                        <td>{p?.nombre || "—"}{p?.telefono && <div className="dm-sub">{p.telefono}</div>}</td>
                        <td>{!camp ? <span className="dm-sub">—</span> : !f ? <span className="dm-sub">Preparando enlace…</span> : f.respondida_en ? <button className="mk-ok mk-ok-btn" onClick={() => setVer(f.id)}>Respondió {fechaC(f.respondida_en)}</button> : f.enviada_en ? <span className="dm-pend">Enviada {fechaC(f.enviada_en)}</span> : <span className="dm-sub">Sin enviar</span>}</td>
                        {camp && <td className="n">{camp.anonima ? (f?.respondida_en ? "✓" : "—") : g1 ? "★".repeat(g1) : "—"}</td>}
                        <td className="mk-acc">{camp && f?.respondida_en && <button className="dm-btn sec chico" onClick={() => setVer(f.id)}>Ver respuestas</button>}{camp && f && !f.respondida_en && !camp.cerrada && (p?.telefono
                          ? <a className="dm-btn wa chico" href={linkWhatsApp(p.telefono, mensajeSatisfaccion(p.nombre, f.token))} target="_blank" rel="noreferrer" onClick={() => marcar(f)}>{f.enviada_en ? "Reenviar" : "Enviar por WhatsApp"}</a>
                          : <button className="dm-btn sec chico" onClick={async () => { try { await navigator.clipboard.writeText(mensajeSatisfaccion(p?.nombre, f.token)); await marcar(f); showToast("✓ Mensaje copiado (el padre no tiene teléfono guardado)"); } catch { /* sin portapapeles */ } }}>Copiar enlace</button>)}</td>
                      </tr>
                    ); })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
        {!grupos.some((g) => g.todos.some(pasa)) && <p className="dm-nota">No hay alumnos con ese filtro.</p>}
      </div>
      {ver && (() => {
        const lista = respondidas.map((f) => detalleSatisfaccion(f, camp, data));
        const k = Math.max(0, respondidas.findIndex((f) => f.id === ver));
        return <VentanaRespuestas key={ver} titulo="Lo que contestaron las familias" lista={lista} inicio={k} onCerrar={() => setVer(null)} />;
      })()}
    </div>
  );
}

// ── Ventana: crear una encuesta nueva ──
function NuevaEncuesta({ onCerrar, onCreada, showToast }) {
  const mes = new Date().toLocaleDateString("es-HN", { month: "long", year: "numeric" });
  const [nombre, setNombre] = useState("Satisfacción de las familias · " + mes);
  const [pregs, setPregs] = useState(PREGUNTAS_BASE.map((p) => ({ ...p, usar: true })));
  const [anonima, setAnonima] = useState(false);
  const [nuevaP, setNuevaP] = useState({ texto: "", tipo: "estrellas", opciones: "" });
  const [ocupado, setOcupado] = useState(false);
  const agregar = () => {
    if (!nuevaP.texto.trim()) return;
    const ops = nuevaP.opciones.split(",").map((x) => x.trim()).filter(Boolean);
    if (nuevaP.tipo === "opcion" && ops.length < 2) { showToast("Escriba al menos 2 opciones separadas por coma", "error"); return; }
    setPregs([...pregs, { id: "p" + Date.now().toString(36), tipo: nuevaP.tipo, texto: nuevaP.texto.trim(), ...(nuevaP.tipo === "opcion" ? { opciones: ops } : {}), usar: true }]);
    setNuevaP({ texto: "", tipo: "estrellas", opciones: "" });
  };
  const crear = async () => {
    const elegidas = pregs.filter((p) => p.usar).map(({ usar, ...p }) => p);
    if (!elegidas.length) { showToast("Elija al menos una pregunta", "error"); return; }
    setOcupado(true);
    const { data, error } = await supabase.rpc("satisfaccion_crear", { p_nombre: nombre, p_preguntas: elegidas, p_anonima: anonima });
    setOcupado(false);
    if (error) showToast("No se pudo crear: " + error.message, "error");
    else { showToast("✓ Encuesta creada: ya puede enviarla a las familias"); onCreada(data); }
  };
  return (
    <div className="dm-velo" onClick={onCerrar}>
      <div className="dm-ventana mk-ventana" role="dialog" aria-modal="true" aria-label="Nueva encuesta" onClick={(e) => e.stopPropagation()}>
        <div className="dm-v-cab"><h3>Nueva encuesta de satisfacción</h3><button onClick={onCerrar} aria-label="Cerrar">✕</button></div>
        <label className="mk-lab">Nombre de la encuesta</label>
        <input className="ep-input" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} />
        <label className="mk-lab">Preguntas <span>({pregs.filter((p) => p.usar).length} elegidas)</span></label>
        <div className="mk-lista">
          {pregs.map((p, i) => (
            <label key={p.id} className={"mk-item" + (p.usar ? " sel" : "")}>
              <input type="checkbox" checked={p.usar} onChange={() => setPregs(pregs.map((x, j) => (j === i ? { ...x, usar: !x.usar } : x)))} />
              <span>{p.texto}<em>{TIPOS[p.tipo]}{p.opciones ? ": " + p.opciones.join(" / ") : ""}</em></span>
            </label>
          ))}
        </div>
        <div className="mk-agregar">
          <input className="ep-input" placeholder="Agregar otra pregunta" value={nuevaP.texto} onChange={(e) => setNuevaP({ ...nuevaP, texto: e.target.value })} maxLength={200} />
          <div className="mk-agregar-f">
            <select value={nuevaP.tipo} onChange={(e) => setNuevaP({ ...nuevaP, tipo: e.target.value })}>{Object.entries(TIPOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            {nuevaP.tipo === "opcion" && <input className="ep-input" placeholder="Opciones separadas por coma" value={nuevaP.opciones} onChange={(e) => setNuevaP({ ...nuevaP, opciones: e.target.value })} />}
            <button className="dm-btn sec" onClick={agregar}><Plus size={14} />Agregar</button>
          </div>
        </div>
        <label className="mk-item mk-anon"><input type="checkbox" checked={anonima} onChange={() => setAnonima(!anonima)} /><span>Anónima<em>Se ve quién respondió, pero no qué respondió cada familia.</em></span></label>
        <div className="dm-acciones" style={{ justifyContent: "flex-end", marginTop: 14 }}>
          <button className="dm-btn sec" onClick={onCerrar}>Cancelar</button>
          <button className="dm-btn nar" disabled={ocupado} onClick={crear}>{ocupado ? "Creando…" : "Crear y preparar envíos"}</button>
        </div>
        <p className="dm-nota">Se prepara un enlace para cada familia con alumnos activos. Las familias no reciben nada hasta que usted toque Enviar.</p>
      </div>
    </div>
  );
}

// ── Reporte para descargar (Excel y PDF, formato de reportes) ──
export function reporteSatisfaccion(camp, filas, data) {
  const resp = filas.filter((f) => f.respondida_en);
  const pregs = camp.preguntas || [];
  const padre = (id) => data.padres.find((p) => p.id === id);
  const enviadas = filas.filter((f) => f.enviada_en || f.respondida_en).length;
  const filasRes = [];
  pregs.forEach((p) => {
    const r = resumenPregunta(p, resp);
    if (p.tipo === "estrellas") filasRes.push({ c: [p.texto, r.n, r.prom != null ? r.prom.toFixed(1) + " / 5" : "—"] });
    else if (p.tipo === "nps") filasRes.push({ c: [p.texto, r.n, r.nps != null ? `NPS ${r.nps} · ${r.prom9} recomiendan, ${r.pas} neutrales, ${r.det} no` : "—"] });
    else if (p.tipo === "opcion") filasRes.push({ c: [p.texto, r.n, r.dist.map(([o, n]) => `${o}: ${n}`).join(" · ")] });
  });
  const hojas = [
    { nombre: "Resumen", titulo: "Resumen de la encuesta", sangria: false,
      columnas: [{ t: "Indicador" }, { t: "Valor", ent: true, ancho: 110 }],
      filas: [{ c: ["Familias con alumnos activos", filas.length] }, { c: ["Recibieron el enlace", enviadas] }, { c: ["Respondieron", resp.length] }, { tipo: "gran", c: ["% de respuesta", pct(resp.length, filas.length) + "%"] }] },
    { nombre: "Por pregunta", titulo: "Resultados por pregunta", sangria: false,
      columnas: [{ t: "Pregunta" }, { t: "Respuestas", ent: true, ancho: 90 }, { t: "Resultado" }],
      filas: filasRes.length ? filasRes : [{ c: ["Sin preguntas de calificación"] }] },
  ];
  const abiertas = pregs.filter((p) => p.tipo === "abierta");
  if (abiertas.length) hojas.push({ nombre: "Comentarios", titulo: "Lo que escribieron las familias", sangria: false,
    columnas: [{ t: "Pregunta" }, ...(camp.anonima ? [] : [{ t: "Familia" }]), { t: "Respuesta" }],
    filas: abiertas.flatMap((p) => resp.filter((f) => f.respuestas?.[p.id]).map((f) => ({ c: [p.texto, ...(camp.anonima ? [] : [padre(f.padre_id)?.nombre || ""]), f.respuestas[p.id]] }))) });
  if (!camp.anonima) hojas.push({ nombre: "Respuestas", titulo: "Respuestas por familia", sangria: false,
    columnas: [{ t: "Familia" }, { t: "Alumnos" }, { t: "Estado" }, ...pregs.map((p) => ({ t: p.texto, ...(p.tipo === "estrellas" || p.tipo === "nps" ? { ent: true, ancho: 80 } : {}) }))],
    filas: filas.map((f) => ({ c: [padre(f.padre_id)?.nombre || "", f.alumnos || "", f.respondida_en ? "Respondió" : f.enviada_en ? "Enviada, sin respuesta" : "Sin enviar", ...pregs.map((p) => f.respuestas?.[p.id] ?? "")] })) });
  return { titulo: camp.nombre, periodo: new Date(camp.created_at).toLocaleDateString("es-HN", { month: "long", year: "numeric" }), modulo: "Marketing relacional", moneda: false, hojas };
}

// ── App propia del rol Marketing relacional ──
// Mismo diseño que el panel de administración: menú lateral con el logo,
// cabecera con título, fondo, actualizar y correo, y menú deslizable en celular.
export function MarketingApp({ session, perfil }) {
  const marca = useMarca();
  const [datos, setDatos] = useState(null);
  const [vistaDocente, setVistaDocente] = useState(() => !!perfil?.maestro_id && qrPendiente()); // escaneó el QR: directo al portal docente
  const [toast, setToast] = useState(null);
  const [menu, setMenu] = useState(false);
  const [page, setPageRaw] = useState(() => paginaGuardada("seedsMk", "avisos")); // al recargar sigue en la misma pantalla
  const escritorio = typeof window !== "undefined" && window.innerWidth > 768;
  // Historial: botón "atrás" del teléfono vuelve a la página anterior
  const setPage = useCallback((p) => { setPageRaw((act) => { if (p !== act) history.pushState({ seedsMk: p }, ""); return p; }); }, []);
  useEffect(() => {
    if (!history.state?.seedsMk) history.replaceState({ ...history.state, seedsMk: "avisos" }, "");
    const volver = (e) => setPageRaw(e.state?.seedsMk || "avisos");
    window.addEventListener("popstate", volver); return () => window.removeEventListener("popstate", volver);
  }, []);
  const avisar = (msg, type = "success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };
  const cargar = useCallback(async () => {
    const [s, a, p] = await Promise.all([
      supabase.from("secciones").select("id,nombre").order("nombre"),
      supabase.from("alumnos").select("id,nombre,padre_id,seccion_id,estado,fecha_ingreso,fecha_baja").order("nombre"),
      supabase.from("padres").select("id,nombre,telefono"),
    ]);
    const err = s.error || a.error || p.error;
    if (err) { avisar("Error cargando datos: " + err.message, "error"); return; }
    setDatos({ secciones: s.data || [], alumnos: a.data || [], padres: p.data || [] });
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const estado = useMarketingEstado(datos || { alumnos: [], secciones: [], padres: [] });
  if (vistaDocente) return <DocenteApp session={session} perfil={perfil} onVolver={() => setVistaDocente(false)} />;
  const actual = PAGINAS_MARKETING.find((n) => n.id === page) || PAGINAS_MARKETING[0];
  const ir = (id) => { setPage(id); setMenu(false); if (id === "avisos") estado.recargar(); };
  return (
    <div style={{ display: "flex", height: "100vh", background: "transparent" }}>
      {menu && <div onClick={() => setMenu(false)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.25)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)", zIndex: 40 }} />}
      <aside className="vidrio-menu" style={{ position: "fixed", left: menu ? 10 : -280, top: 10, bottom: 10, width: 240, color: "#fff", zIndex: 50, transition: "left 0.25s cubic-bezier(.2,.8,.2,1)", display: "flex", flexDirection: "column", borderRadius: 6, overflow: "hidden", ...(escritorio ? { position: "relative", left: 0, top: 0, bottom: 0, margin: 0, borderRadius: 0 } : {}) }}>
        <div style={{ padding: "20px 16px", borderBottom: "1px solid rgba(255,255,255,.08)", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <div style={{ background: "#fff", borderRadius: 4, padding: 6 }}><img src={marca.logoSrc} alt={marca.nombreO("Seeds English")} style={{ width: 96, height: 96, objectFit: "contain", display: "block" }} /></div>
          <div style={{ textAlign: "center" }}>
            <div className="titulo-marca" style={{ fontWeight: 700, fontSize: 17, color: "#fff", letterSpacing: .3 }}>{marca.nombreO("Seeds English")}</div>
            <div style={{ fontSize: 10.5, color: "#F0A46A", textTransform: "uppercase", letterSpacing: 1.4, marginTop: 3, fontWeight: 600 }}>Marketing relacional</div>
          </div>
        </div>
        <nav style={{ flex: 1, padding: "10px 10px", overflowY: "auto" }}>
          {PAGINAS_MARKETING.map((n) => { const Icon = n.icon; const a = page === n.id; const c = estado.cuentas[n.id]; return (
            <button key={n.id} className={"menu-item" + (a ? " activo" : "")} onClick={() => ir(n.id)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", marginBottom: 2, border: "none", borderLeft: a ? "3px solid #D9641E" : "3px solid transparent", borderRadius: 3, cursor: "pointer", background: a ? "rgba(255,255,255,.09)" : "transparent", color: a ? "#fff" : "#B8C2D3", fontSize: 13, fontWeight: a ? 600 : 400, textAlign: "left", fontFamily: "inherit" }}>
              <Icon size={15} /><span style={{ flex: 1 }}>{n.label}</span>{c > 0 && <span className="mk-menu-cont">{c}</span>}
            </button>
          ); })}
        </nav>
        {perfil.maestro_id && <button className="menu-vista-docente" onClick={() => { setMenu(false); setVistaDocente(true); }} style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 20px", border: "none", borderTop: "1px solid rgba(255,255,255,.08)", background: "transparent", color: "#F0A46A", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}><GraduationCap size={16} />Cambiar a portal docente</button>}
        <button onClick={() => supabase.auth.signOut()} style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 20px", border: "none", borderTop: "1px solid rgba(255,255,255,.08)", background: "transparent", color: "#FCA5A5", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}><LogOut size={16} />Cerrar sesión</button>
      </aside>
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header className="vidrio-barra barra-app" style={{ padding: "10px 20px", margin: 0, borderRadius: 0, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {!escritorio && page !== "avisos" && <button onClick={() => history.back()} title="Atrás" aria-label="Atrás" className="boton-atras"><AtrasIcon size={20} /></button>}
            {!escritorio && <button onClick={() => setMenu(true)} aria-label="Abrir menú" title="Menú" className="boton-menu"><MenuIcon size={22} /></button>}
            <h1 className="titulo-barra" style={{ fontSize: 18, fontWeight: 600, color: "#1B2A4A", margin: 0 }}>{actual.label}</h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {perfil.maestro_id && <button className="boton-vista-docente" onClick={() => setVistaDocente(true)} title="Cambiar al portal docente" aria-label="Portal docente" style={{ display: "flex", alignItems: "center", gap: 6, background: "#fff", border: "1px solid #E7B48F", borderRadius: 4, cursor: "pointer", padding: "5px 10px", color: "#C2571A", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}><GraduationCap size={14} /><span className="txt-vista-docente">Portal docente</span></button>}
            <SelectorFondo />
            <button className="boton-refrescar" onClick={() => { cargar(); estado.recargar(); avisar("Datos actualizados"); }} title="Refrescar datos" aria-label="Refrescar datos" style={{ background: "#fff", border: "1px solid #CDD3DC", borderRadius: 4, cursor: "pointer", padding: "5px 8px", display: "flex", alignItems: "center" }}><RefreshCw size={14} color="#64748B" /></button>
            <div style={{ fontSize: 12, color: "#64748B" }} className="hide-mobile">{session.user.email}</div>
          </div>
        </header>
        <div style={{ flex: 1, overflow: "auto", padding: 20 }}>{datos ? <MarketingPanel data={datos} showToast={avisar} estado={estado} tab={actual.id} onTab={ir} /> : <p className="dm-nota">Cargando…</p>}</div>
      </main>
      {toast && <div className="vidrio-ahumado aviso-flotante" role="status">
        <span className="aviso-icono" style={{ background: toast.type === "success" ? "#10B981" : "#EF4444" }}>{toast.type === "success" ? "✓" : "!"}</span>
        <span>{toast.msg}</span>
      </div>}
    </div>
  );
}

// ── Página pública que abre el padre ──
const AYUDA_TIPO = {
  estrellas: "Toque las estrellas: 1 es muy malo y 5 es excelente.",
  nps: "0 es nada probable y 10 es muy probable.",
  opcion: "Elija una opción.",
  abierta: "Es opcional. Escriba con sus palabras.",
};
export function SatisfaccionPublica({ token }) {
  const [info, setInfo] = useState(undefined);
  const [r, setR] = useState({});
  const [estado, setEstado] = useState("");
  useEffect(() => {
    document.title = "Encuesta · Seeds English";
    supabase.rpc("satisfaccion_ver", { p_token: token }).then(({ data, error }) => setInfo(error ? null : data));
  }, [token]);
  const pregs = useMemo(() => info?.preguntas || [], [info]);
  const enviar = async (ev) => {
    ev.preventDefault();
    if (pregs.some((p) => p.obligatoria && (r[p.id] === undefined || r[p.id] === ""))) { setEstado("falta"); return; }
    setEstado("enviando");
    const limpio = {}; pregs.forEach((p) => { const v = r[p.id]; if (v !== undefined && v !== "") limpio[p.id] = typeof v === "string" ? v.trim().slice(0, 1500) : v; });
    const { data, error } = await supabase.rpc("satisfaccion_responder", { p_token: token, p_respuestas: limpio });
    setEstado(error ? "error" : data ? "listo" : "ya");
  };
  let cuerpo;
  const formulario = info && !info.cerrada && !(info.respondida || estado === "listo" || estado === "ya");
  if (info === undefined) cuerpo = <p className="ep-txt">Cargando…</p>;
  else if (!info) cuerpo = <p className="ep-txt">Este enlace no es válido. Si cree que es un error, escríbanos por WhatsApp.</p>;
  else if (info.respondida || estado === "listo" || estado === "ya") cuerpo = <div className="ep-fin"><div className="ep-ok">✓</div><h2>¡Muchas gracias!</h2><p className="ep-txt">Recibimos su respuesta. Su opinión nos ayuda a seguir mejorando para su familia.</p></div>;
  else if (info.cerrada) cuerpo = <p className="ep-txt">Esta encuesta ya se cerró. ¡Gracias por su interés!</p>;
  else cuerpo = (
    <form onSubmit={enviar}>
      {pregs.map((p, i) => (
        <PreguntaEncuesta key={p.id} n={i + 1} texto={p.texto} obligatoria={p.obligatoria} ayuda={AYUDA_TIPO[p.tipo]}>
          {p.tipo === "estrellas" && <div className="ep-estrellas">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={n + " de 5"} className={n <= (r[p.id] || 0) ? "on" : ""} onClick={() => setR({ ...r, [p.id]: n })}>★</button>)}</div>}
          {p.tipo === "nps" && <><div className="mk-escala">{Array.from({ length: 11 }, (_, n) => <button type="button" key={n} className={r[p.id] === n ? "on" : ""} onClick={() => setR({ ...r, [p.id]: n })}>{n}</button>)}</div><div className="mk-escala-l"><span>Nada probable</span><span>Muy probable</span></div></>}
          {p.tipo === "opcion" && <div className="ep-fila">{p.opciones.map((o) => <label key={o} className={"ep-op" + (r[p.id] === o ? " sel" : "")}><input type="radio" name={p.id} checked={r[p.id] === o} onChange={() => setR({ ...r, [p.id]: o })} />{o}</label>)}</div>}
          {p.tipo === "abierta" && <textarea className="ep-input" rows={4} maxLength={1500} value={r[p.id] || ""} onChange={(e) => setR({ ...r, [p.id]: e.target.value })} placeholder="Escriba aquí su respuesta" />}
        </PreguntaEncuesta>
      ))}
      {estado === "falta" && <p className="ep-err">Por favor responda las preguntas marcadas con *.</p>}
      {estado === "error" && <p className="ep-err">No se pudo enviar. Revise su internet e intente de nuevo.</p>}
      <button className="ep-enviar" disabled={estado === "enviando"}>{estado === "enviando" ? "Enviando…" : "Enviar respuesta"}</button>
    </form>
  );
  return (
    <div className="ep">
      <div className="ep-tarjeta">
        <MembreteEncuesta titulo="Encuesta de satisfacción">
          {formulario ? <>Gracias por participar{info.padre ? `, ${info.padre}` : ""}. {info.alumnos ? <>Queremos conocer su opinión como familia de {info.alumnos}. </> : null}Le toma unos 2 minutos.{info.anonima ? " Sus respuestas son anónimas." : " Sus respuestas solo las ve el equipo de la escuela."}</> : "Gracias por participar en nuestra encuesta."}
        </MembreteEncuesta>
        {cuerpo}
      </div>
    </div>
  );
}
