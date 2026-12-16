// ════════════════════════════════════════════════════════════
// RECURSOS HUMANOS
//
// Tablero con gráficas para administración (Escuela y alumnado →
// Recursos humanos) y para la cuenta de solo lectura "rrhh":
//  - Entrada y salida: horas en la escuela y días marcados de cada docente.
//  - Pasar lista: qué docentes pasan lista en sus clases y cuáles no
//    (clases que tocaban según el horario del grupo vs. clases con lista).
//  - Marketing relacional: resultados de las encuestas de satisfacción y
//    de los alumnos dados de baja.
// Todo sale de dos funciones de la base de datos que SOLO LEEN
// (rrhh_datos y rrhh_marketing, supabase/recursos_humanos.sql): no traen
// salarios, teléfonos, enlaces ni nombres de familias.
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "./supabaseClient";
import { BarraDescargas } from "./documentoFormal";
import { useMarca } from "./marca";
import { SelectorFondo } from "./fondo";
import { DocenteApp } from "./docentes";
import { turnos, duracion, qrPendiente, DetalleMarcas } from "./marcasDocentes";
import { LogOut, RefreshCw, GraduationCap, Clock, ClipboardCheck, Heart, Menu as MenuIcon, ChevronLeft as AtrasIcon, Eye } from "lucide-react";
import "./inicioSoft.css";
import "./rrhh.css";
import { paginaGuardada, usePestana } from "./recordar.js";

const ZONA = "America/Tegucigalpa";
const hoyHN = () => new Date().toLocaleDateString("en-CA", { timeZone: ZONA });
const mesHN = () => hoyHN().slice(0, 7);
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const mesTxt = (m) => { const [a, n] = m.split("-"); return `${MESES[Number(n) - 1]} ${a}`; };
const Mes = (m) => mesTxt(m).replace(/^./, (c) => c.toUpperCase());
const finMes = (m) => { const [a, n] = m.split("-").map(Number); return `${m}-${String(new Date(a, n, 0).getDate()).padStart(2, "0")}`; };
const sumarDias = (iso, d) => { const f = new Date(iso + "T12:00:00"); f.setDate(f.getDate() + d); return f.toLocaleDateString("en-CA"); };
const diaSemana = (iso) => new Date(iso + "T12:00:00").getDay();
const fechaTxt = (f) => { const t = new Date(f + "T12:00:00").toLocaleDateString("es-HN", { weekday: "short", day: "numeric", month: "short" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const fechaCorta = (f) => f.split("-").reverse().join("/");
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const prom = (xs) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : null);
const horaDe = (t) => new Date(t).toLocaleTimeString("es-HN", { timeZone: ZONA, hour: "numeric", minute: "2-digit" });
const minutosDelDia = (t) => { const [h, m] = new Date(t).toLocaleTimeString("en-GB", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }).split(":").map(Number); return h * 60 + m; };
const horaDeMinutos = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); const d = new Date(2000, 0, 1, h, m); return d.toLocaleTimeString("es-HN", { hour: "numeric", minute: "2-digit" }); };
const horas = (min) => Math.round((min / 60) * 10) / 10;
const nombreCorto = (n) => { const p = String(n || "").trim().split(/\s+/); return p.length > 2 ? `${p[0]} ${p[2] || p[1]}` : p.join(" "); };

// ── Días de clase según el horario escrito del grupo ──
// "Martes, Miercoles De 3:00 a 5:00" → {2, 3} · "Lunes a Viernes" → {1..5}
const DIAS = [[/^lun/, 1], [/^mar/, 2], [/^mi[eé]/, 3], [/^jue/, 4], [/^vie/, 5], [/^s[aá]b/, 6], [/^dom/, 0]];
export function diasDeHorario(horario) {
  const t = String(horario || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const toks = []; const re = /[a-z]+/g; let m;
  while ((m = re.exec(t))) { const d = DIAS.find(([r]) => r.test(m[0]) && m[0].length >= 3); toks.push(d ? { dia: d[1], i: m.index, fin: m.index + m[0].length } : { palabra: m[0], i: m.index, fin: m.index + m[0].length }); }
  const dias = new Set();
  toks.forEach((k, j) => {
    if (k.dia === undefined) return;
    dias.add(k.dia);
    // "lunes a viernes": rango
    const sig = toks[j + 1], otro = toks[j + 2];
    if (sig && (sig.palabra === "a" || sig.palabra === "al") && otro?.dia !== undefined) {
      for (let d = k.dia; d !== otro.dia; d = (d + 1) % 7) dias.add(d);
      dias.add(otro.dia);
    }
  });
  // "lunes-viernes"
  const guion = t.match(/([a-z]{3,})\s*-\s*([a-z]{3,})/);
  if (guion) { const a = DIAS.find(([r]) => r.test(guion[1]))?.[1], b = DIAS.find(([r]) => r.test(guion[2]))?.[1]; if (a !== undefined && b !== undefined) for (let d = a; ; d = (d + 1) % 7) { dias.add(d); if (d === b) break; } }
  return dias;
}

// ── Pasar lista: clases que tocaban vs. clases con lista ──
// Una clase cuenta como "con lista" si hay asistencia ese día o el día
// antes / después (por si se pasó un día corrido).
export function cumplimientoLista(datos, desde, hasta) {
  const hoy = hoyHN();
  const fin = hasta < hoy ? hasta : hoy;
  const porSeccion = new Map();
  datos.clases.forEach((c) => { if (!porSeccion.has(c.seccion_id)) porSeccion.set(c.seccion_id, new Map()); porSeccion.get(c.seccion_id).set(c.fecha, c); });
  const docentesDe = (sid) => datos.maestros.filter((m) => (m.secciones_ids || []).includes(sid));
  const grupos = datos.secciones.filter((s) => s.activa !== false).map((s) => {
    const dias = diasDeHorario(s.horario);
    const clases = porSeccion.get(s.id) || new Map();
    const usadas = new Set();
    const esperadas = [], conLista = [], faltan = [];
    const inicio = s.creada && s.creada > desde ? s.creada : desde;
    if (dias.size) for (let d = inicio; d <= fin; d = sumarDias(d, 1)) if (dias.has(diaSemana(d))) esperadas.push(d);
    const esperadaSet = new Set(esperadas);
    esperadas.forEach((d) => {
      if (clases.has(d) && !usadas.has(d)) { usadas.add(d); conLista.push(d); return; }
      const cerca = [sumarDias(d, -1), sumarDias(d, 1)].find((x) => clases.has(x) && !usadas.has(x) && !esperadaSet.has(x));
      if (cerca) { usadas.add(cerca); conLista.push(d); } else faltan.push(d);
    });
    const extra = [...clases.keys()].filter((f) => !usadas.has(f));
    const alumnos = [...clases.values()].reduce((a, c) => a + (c.alumnos || 0), 0);
    const presentes = [...clases.values()].reduce((a, c) => a + (c.presentes || 0), 0);
    return { s, dias, docentes: docentesDe(s.id), esperadas, conLista, faltan, extra, asistenciaPct: pct(presentes, alumnos), sinDias: !dias.size };
  });
  const porDocente = datos.maestros.map((m) => {
    const suyos = grupos.filter((g) => g.docentes.some((d) => d.id === m.id) && !g.sinDias);
    const esp = suyos.reduce((a, g) => a + g.esperadas.length, 0), ok = suyos.reduce((a, g) => a + g.conLista.length, 0);
    return { m, grupos: suyos, esperadas: esp, conLista: ok, faltan: esp - ok, pct: pct(ok, esp), ultima: suyos.flatMap((g) => [...(porSeccion.get(g.s.id)?.keys() || [])]).sort().pop() || "" };
  }).filter((x) => x.grupos.length);
  const esperadas = grupos.reduce((a, g) => a + g.esperadas.length, 0), conLista = grupos.reduce((a, g) => a + g.conLista.length, 0);
  return { grupos, porDocente, esperadas, conLista, faltan: esperadas - conLista, pct: pct(conLista, esperadas), hasta: fin };
}

// ── Entrada y salida por docente ──
export function resumenMarcas(marcas, maestros) {
  const ts = turnos(marcas || []);
  const r = new Map();
  ts.forEach((t) => {
    const x = r.get(t.maestro_id) || { id: t.maestro_id, dias: new Set(), min: 0, sinSalida: 0, entradas: [] };
    x.dias.add(t.fecha); x.min += t.min || 0; if (!t.salida) x.sinSalida++; if (t.entrada) x.entradas.push(minutosDelDia(t.entrada.marcado_at));
    r.set(t.maestro_id, x);
  });
  const nombre = (id) => maestros.find((m) => m.id === id)?.nombre || "—";
  return { turnos: ts, docentes: [...r.values()].map((x) => ({ ...x, nombre: nombre(x.id), rangoEntrada: x.entradas.length ? (Math.min(...x.entradas) === Math.max(...x.entradas) ? horaDeMinutos(x.entradas[0]) : `${horaDeMinutos(Math.min(...x.entradas))} a ${horaDeMinutos(Math.max(...x.entradas))}`) : "—" })).sort((a, b) => b.min - a.min), nombre };
}

// ── Datos (solo lectura) ──
function useRrhh(mes) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    setError("");
    const { data, error: e } = await supabase.rpc("rrhh_datos", { p_desde: mes + "-01", p_hasta: finMes(mes) });
    if (e) { setDatos(null); setError(/rrhh_datos|function|schema cache/i.test(e.message) ? "falta" : e.message); return; }
    setDatos(data);
  }, [mes]);
  useEffect(() => { cargar(); }, [cargar]);
  return { datos, error, cargar };
}
function useRrhhMarketing() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    const { data, error: e } = await supabase.rpc("rrhh_marketing");
    if (e) { setError(/rrhh_marketing|function|schema cache/i.test(e.message) ? "falta" : e.message); return; }
    setError(""); setDatos(data);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  return { datos, error, cargar };
}

// ════════════════════════════════════════════════════════════
//  GRÁFICAS (HTML simple: se ven igual en claro, oscuro y teléfono)
// ════════════════════════════════════════════════════════════
function Cifra({ titulo, valor, nota, tono }) {
  return <div className="rh-kpi sp-tarjeta">
    <div className="rh-kpi-titulo">{titulo}</div>
    <div className={"rh-kpi-valor" + (tono ? " rh-" + tono : "")}>{valor}</div>
    {nota && <div className="rh-kpi-nota">{nota}</div>}
  </div>;
}

function Panel({ titulo, sub, children, derecha }) {
  return <section className="sp-tarjeta rh-panel">
    <div className="rh-panel-cabeza"><div><h3>{titulo}</h3>{sub && <p className="rh-sub">{sub}</p>}</div>{derecha}</div>
    {children}
  </section>;
}

// Barras horizontales: una por fila, con su valor al final
export function BarrasH({ filas, max, formato = (v) => v, vacio = "Sin datos", tono = "ing" }) {
  if (!filas.length) return <p className="rh-vacio">{vacio}</p>;
  const tope = max || Math.max(1, ...filas.map((f) => f.valor || 0));
  return <div className="rh-barras" role="list">
    {filas.map((f, i) => {
      const w = Math.max(0, Math.min(100, ((f.valor || 0) / tope) * 100));
      return <div key={i} className="rh-barra-fila" role="listitem" title={f.ayuda || `${f.etiqueta}: ${formato(f.valor)}`}>
        <span className="rh-barra-etq">{f.etiqueta}</span>
        <span className="rh-barra-pista"><span className={"rh-barra rh-" + (f.tono || tono)} style={{ width: w + "%" }} /></span>
        <span className="rh-barra-val">{f.valor == null ? "—" : formato(f.valor)}</span>
      </div>;
    })}
  </div>;
}

// Columnas por día (con línea de guía y valor al tocar o pasar el mouse)
function Columnas({ puntos, unidad, formatoEje = (v) => v }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...puntos.map((p) => p.valor));
  const paso = max <= 4 ? 1 : Math.ceil(max / 4);
  const tope = Math.ceil(max / paso) * paso;
  const guias = []; for (let v = tope; v >= 0; v -= paso) guias.push(v);
  const activo = sel != null ? puntos[sel] : null;
  return <div className="rh-cols-caja">
    <div className="rh-cols-info" aria-live="polite">{activo ? <><b>{activo.titulo}</b> · <span className="rh-cifra">{activo.valor}</span> {unidad}</> : <span className="rh-suave">Toque o pase el mouse sobre una columna</span>}</div>
    <div className="rh-cols">
      <div className="rh-cols-eje">{guias.map((v) => <span key={v}>{formatoEje(v)}</span>)}</div>
      <div className="rh-cols-lienzo" onMouseLeave={() => setSel(null)}>
        {guias.map((v) => <div key={v} className="rh-cols-guia" style={{ bottom: (v / tope) * 100 + "%" }} />)}
        <div className="rh-cols-fila">
          {puntos.map((p, i) => <button type="button" key={i} className={"rh-col" + (sel === i ? " sel" : "")} onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => setSel(i)} aria-label={`${p.titulo}: ${p.valor} ${unidad}`}>
            <span className="rh-col-barra" style={{ height: (p.valor / tope) * 100 + "%" }} />
          </button>)}
        </div>
      </div>
    </div>
    <div className="rh-cols-pie">{puntos.map((p, i) => <span key={i}>{p.corta}</span>)}</div>
  </div>;
}

// Barra dividida (ej. NPS: recomiendan / neutrales / no recomiendan)
function BarraPartes({ partes }) {
  const total = partes.reduce((a, p) => a + p.valor, 0);
  if (!total) return <p className="rh-vacio">Sin respuestas todavía.</p>;
  return <div>
    <div className="rh-partes">{partes.filter((p) => p.valor).map((p) => <span key={p.etiqueta} className={"rh-parte rh-" + p.tono} style={{ flexGrow: p.valor }} title={`${p.etiqueta}: ${p.valor} (${pct(p.valor, total)}%)`} />)}</div>
    <div className="rh-claves">{partes.map((p) => <span key={p.etiqueta}><i className={"rh-punto rh-" + p.tono} />{p.etiqueta} <b className="rh-cifra">{p.valor}</b> <span className="rh-suave rh-cifra">({pct(p.valor, total) ?? 0}%)</span></span>)}</div>
  </div>;
}

function AvisoFalta({ que = "Recursos humanos" }) {
  return <div className="sp-tarjeta rh-aviso">⚠ Falta activar <b>{que}</b> en la base de datos (una sola vez): pegue el script <code>supabase/recursos_humanos.sql</code> en Supabase → SQL Editor → Run, y recargue la página.</div>;
}

function SelectorMes({ mes, setMes, onActualizar, children }) {
  return <div className="rh-filtros">
    <label className="rh-filtro"><span>Mes</span><input type="month" value={mes} max={mesHN()} onChange={(e) => e.target.value && setMes(e.target.value)} /></label>
    <button type="button" className="sp-ver rh-boton" onClick={onActualizar}><RefreshCw size={14} />Actualizar</button>
    <span style={{ flex: 1 }} />
    {children}
  </div>;
}

// ════════════════════════════════════════════════════════════
//  1. ENTRADA Y SALIDA
// ════════════════════════════════════════════════════════════
function TabMarcas({ mes, setMes, showToast }) {
  const { datos, error, cargar } = useRrhh(mes);
  const r = useMemo(() => (datos ? resumenMarcas(datos.marcas, datos.maestros) : null), [datos]);
  if (error === "falta") return <AvisoFalta />;
  if (error) return <div className="sp-tarjeta rh-aviso">No se pudo cargar: {error}</div>;
  if (!datos) return <p className="rh-vacio">Cargando…</p>;
  if (datos.marcas === null) return <div className="sp-tarjeta rh-aviso">⚠ Falta activar <b>Entrada y salida</b>: pegue <code>supabase/marcas_docentes.sql</code> en Supabase → SQL Editor → Run.</div>;
  const totalMin = r.docentes.reduce((a, x) => a + x.min, 0);
  const sinSalida = r.docentes.reduce((a, x) => a + x.sinSalida, 0);
  const dias = []; for (let d = mes + "-01"; d <= finMes(mes) && d <= hoyHN(); d = sumarDias(d, 1)) dias.push(d);
  const porDia = dias.map((d) => ({ titulo: fechaTxt(d), corta: d.slice(8) === "01" || Number(d.slice(8)) % 5 === 0 ? String(Number(d.slice(8))) : "", valor: new Set(r.turnos.filter((t) => t.fecha === d && t.entrada).map((t) => t.maestro_id)).size }));
  const reporte = () => ({
    titulo: "Entrada y salida de docentes", periodo: Mes(mes), modulo: "Recursos humanos", moneda: false,
    hojas: [
      { nombre: "Resumen", titulo: "Resumen por docente", columnas: [{ t: "Docente" }, { t: "Días", ent: true, ancho: 60 }, { t: "Horas en la escuela", ancho: 120 }, { t: "Horas de entrada", ancho: 170 }, { t: "Sin salida", ent: true, ancho: 80 }],
        filas: r.docentes.map((x) => ({ c: [x.nombre, x.dias.size, duracion(x.min), x.rangoEntrada, x.sinSalida] })),
        pie: "Horas = suma de cada entrada con su salida. Los turnos sin salida no suman horas." },
      { nombre: "Detalle", titulo: "Detalle de marcas", columnas: [{ t: "Fecha", ancho: 80 }, { t: "Docente" }, { t: "Entrada", ancho: 80 }, { t: "Salida", ancho: 80 }, { t: "Tiempo", ancho: 90 }],
        filas: r.turnos.slice().reverse().map((t) => ({ c: [fechaCorta(t.fecha), r.nombre(t.maestro_id), t.entrada ? horaDe(t.entrada.marcado_at) : "—", t.salida ? horaDe(t.salida.marcado_at) : "sin salida", duracion(t.min)] })) },
    ],
  });
  return <div>
    <SelectorMes mes={mes} setMes={setMes} onActualizar={cargar}><BarraDescargas reporte={reporte} showToast={showToast} /></SelectorMes>
    <div className="rh-kpis">
      <Cifra titulo="Docentes que marcaron" valor={<span className="rh-cifra">{r.docentes.length}</span>} nota={`de ${datos.maestros.filter((m) => (m.secciones_ids || []).length).length} con grupo`} />
      <Cifra titulo="Horas en la escuela" valor={<span className="rh-cifra">{horas(totalMin).toLocaleString("es-HN")}</span>} nota="suma de todos" />
      <Cifra titulo="Días marcados" valor={<span className="rh-cifra">{r.docentes.reduce((a, x) => a + x.dias.size, 0)}</span>} nota="docente × día" />
      <Cifra titulo="Turnos sin salida" valor={<span className="rh-cifra">{sinSalida}</span>} tono={sinSalida ? "mal" : ""} nota={sinSalida ? "olvidaron marcar salida" : "todo en orden"} />
    </div>
    <div className="rh-dos">
      <Panel titulo="Horas en la escuela por docente" sub={Mes(mes)}>
        <BarrasH filas={r.docentes.map((x) => ({ etiqueta: nombreCorto(x.nombre), valor: horas(x.min), ayuda: `${x.nombre}: ${duracion(x.min)} en ${x.dias.size} días` }))} formato={(v) => `${v.toLocaleString("es-HN")} h`} vacio="Nadie ha marcado en este mes." />
      </Panel>
      <Panel titulo="Docentes que marcaron entrada, por día" sub={Mes(mes)}>
        <Columnas puntos={porDia} unidad="docentes" />
      </Panel>
    </div>
    <Panel titulo="Resumen por docente">
      {r.docentes.length === 0 ? <p className="rh-vacio">Sin marcas en este mes.</p> : <div className="rh-tabla-caja"><table className="rh-tabla">
        <thead><tr><th>Docente</th><th className="der">Días</th><th className="der">Horas</th><th className="der">Horas de entrada</th><th className="der">Sin salida</th></tr></thead>
        <tbody>{r.docentes.map((x) => <tr key={x.id}><td><b>{x.nombre}</b></td><td className="der rh-cifra">{x.dias.size}</td><td className="der rh-cifra">{duracion(x.min)}</td><td className="der rh-cifra">{x.rangoEntrada}</td><td className={"der rh-cifra" + (x.sinSalida ? " rh-mal" : "")}>{x.sinSalida || "—"}</td></tr>)}</tbody>
      </table></div>}
    </Panel>
  </div>;
}

// ════════════════════════════════════════════════════════════
//  2. PASAR LISTA
// ════════════════════════════════════════════════════════════
const NOMBRE_DIA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
function TabLista({ mes, setMes, showToast }) {
  const { datos, error, cargar } = useRrhh(mes);
  const c = useMemo(() => (datos ? cumplimientoLista(datos, mes + "-01", finMes(mes)) : null), [datos, mes]);
  const [verTodos, setVerTodos] = useState(false);
  if (error === "falta") return <AvisoFalta />;
  if (error) return <div className="sp-tarjeta rh-aviso">No se pudo cargar: {error}</div>;
  if (!datos) return <p className="rh-vacio">Cargando…</p>;
  const docentes = [...c.porDocente].sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101) || a.m.nombre.localeCompare(b.m.nombre));
  const faltan = c.grupos.flatMap((g) => g.faltan.map((f) => ({ f, g }))).sort((a, b) => b.f.localeCompare(a.f));
  const sinDias = c.grupos.filter((g) => g.sinDias);
  const nombres = (g) => g.docentes.map((d) => nombreCorto(d.nombre)).join(", ") || "Sin docente asignado";
  const tonoPct = (p) => (p == null ? "" : p >= 90 ? "bien" : p >= 60 ? "parcial" : "mal");
  const reporte = () => ({
    titulo: "Docentes que pasan lista", periodo: Mes(mes), modulo: "Recursos humanos", moneda: false,
    hojas: [
      { nombre: "Por docente", titulo: "Clases con lista por docente", columnas: [{ t: "Docente" }, { t: "Clases que tocaban", ent: true, ancho: 100 }, { t: "Con lista", ent: true, ancho: 80 }, { t: "Sin lista", ent: true, ancho: 80 }, { t: "% con lista", pct: true, ancho: 80 }, { t: "Última lista", ancho: 90 }],
        filas: docentes.map((x) => ({ c: [x.m.nombre, x.esperadas, x.conLista, x.faltan, x.pct ?? "", x.ultima ? fechaCorta(x.ultima) : "—"] })),
        pie: `Clases que tocaban = días del horario de cada grupo, del 1 al ${Number(c.hasta.slice(8))} de ${mesTxt(mes)}. Cuenta como "con lista" si se pasó ese día, o el día antes o después. En grupos compartidos, la clase cuenta para todos sus docentes.` },
      { nombre: "Por grupo", titulo: "Clases con lista por grupo", columnas: [{ t: "Grupo" }, { t: "Docentes" }, { t: "Tocaban", ent: true, ancho: 70 }, { t: "Con lista", ent: true, ancho: 70 }, { t: "% con lista", pct: true, ancho: 80 }, { t: "% asistencia de alumnos", pct: true, ancho: 110 }],
        filas: c.grupos.filter((g) => !g.sinDias).map((g) => ({ c: [g.s.nombre.trim(), nombres(g), g.esperadas.length, g.conLista.length, pct(g.conLista.length, g.esperadas.length) ?? "", g.asistenciaPct ?? ""] })) },
      { nombre: "Sin lista", titulo: "Clases sin lista", columnas: [{ t: "Fecha", ancho: 90 }, { t: "Grupo" }, { t: "Docentes" }],
        filas: faltan.length ? faltan.map(({ f, g }) => ({ c: [fechaCorta(f), g.s.nombre.trim(), nombres(g)] })) : [{ c: ["", "Todas las clases tienen lista", ""] }] },
    ],
  });
  return <div>
    <SelectorMes mes={mes} setMes={setMes} onActualizar={cargar}><BarraDescargas reporte={reporte} showToast={showToast} /></SelectorMes>
    <div className="rh-kpis">
      <Cifra titulo="Clases que tocaban" valor={<span className="rh-cifra">{c.esperadas}</span>} nota={`hasta el ${fechaTxt(c.hasta).toLowerCase()}`} />
      <Cifra titulo="Con lista" valor={<span className="rh-cifra">{c.conLista}</span>} tono="bien" />
      <Cifra titulo="Sin lista" valor={<span className="rh-cifra">{c.faltan}</span>} tono={c.faltan ? "mal" : ""} />
      <Cifra titulo="% con lista" valor={<span className="rh-cifra">{c.pct == null ? "—" : c.pct + "%"}</span>} tono={tonoPct(c.pct)} nota="toda la escuela" />
    </div>
    <div className="rh-dos">
      <Panel titulo="Clases con lista por docente" sub="% de sus clases del mes en que pasó lista">
        <BarrasH filas={docentes.map((x) => ({ etiqueta: nombreCorto(x.m.nombre), valor: x.pct, tono: tonoPct(x.pct) || "ing", ayuda: `${x.m.nombre}: ${x.conLista} de ${x.esperadas} clases con lista` }))} max={100} formato={(v) => `${v}%`} vacio="No hay docentes con grupos y horario." />
        <div className="rh-claves"><span><i className="rh-punto rh-bien" />90% o más</span><span><i className="rh-punto rh-parcial" />60 a 89%</span><span><i className="rh-punto rh-mal" />menos de 60%</span></div>
      </Panel>
      <Panel titulo="Clases sin lista" sub={faltan.length ? `${faltan.length} en ${mesTxt(mes)}` : "Ninguna"}>
        {faltan.length === 0 ? <p className="rh-vacio">✓ Todas las clases del mes tienen lista.</p> : <>
          <ul className="rh-lista">{(verTodos ? faltan : faltan.slice(0, 8)).map(({ f, g }, i) => <li key={i}><span className="rh-cifra rh-fecha">{fechaTxt(f)}</span><span><b>{g.s.nombre.trim()}</b><span className="rh-suave"> · {nombres(g)}</span></span></li>)}</ul>
          {faltan.length > 8 && <button type="button" className="sp-ver rh-boton" onClick={() => setVerTodos(!verTodos)}>{verTodos ? "Ver menos" : `Ver las ${faltan.length}`}</button>}
        </>}
      </Panel>
    </div>
    <Panel titulo="Por grupo" sub="Días de clase leídos del horario de cada grupo">
      <div className="rh-tabla-caja"><table className="rh-tabla">
        <thead><tr><th>Grupo</th><th>Días</th><th>Docentes</th><th className="der">Tocaban</th><th className="der">Con lista</th><th className="der">% con lista</th><th className="der">% asistencia</th></tr></thead>
        <tbody>{c.grupos.filter((g) => !g.sinDias).map((g) => { const p = pct(g.conLista.length, g.esperadas.length); return <tr key={g.s.id}>
          <td><b>{g.s.nombre.trim()}</b></td><td>{[...g.dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => NOMBRE_DIA[d]).join(", ")}</td><td>{nombres(g)}</td>
          <td className="der rh-cifra">{g.esperadas.length}</td><td className="der rh-cifra">{g.conLista.length}</td>
          <td className={"der rh-cifra rh-" + tonoPct(p)}>{p == null ? "—" : p + "%"}</td><td className="der rh-cifra">{g.asistenciaPct == null ? "—" : g.asistenciaPct + "%"}</td>
        </tr>; })}</tbody>
      </table></div>
      {sinDias.length > 0 && <p className="rh-nota">No se pudieron leer los días de: {sinDias.map((g) => g.s.nombre.trim()).join(", ")}. Escriba los días en el horario del grupo (por ejemplo “Lunes, Jueves de 3:00 a 5:00”).</p>}
      <p className="rh-nota">Una clase cuenta como “con lista” si se pasó ese día o el día antes o después. Los feriados o días sin clase aparecen como “sin lista”.</p>
    </Panel>
  </div>;
}

// ════════════════════════════════════════════════════════════
//  3. MARKETING RELACIONAL (resultados)
// ════════════════════════════════════════════════════════════
const VOLV = { si: "Sí", tal_vez: "Tal vez", no: "No" };
const motivoBase = (m) => (String(m || "").startsWith("Otro") ? "Otro" : m || "Sin respuesta");
function resumenPregunta(p, resp) {
  const vals = resp.map((r) => r?.[p.id]).filter((v) => v !== undefined && v !== null && v !== "");
  if (p.tipo === "estrellas") return { n: vals.length, prom: prom(vals.map(Number)), dist: [5, 4, 3, 2, 1].map((k) => [k, vals.filter((v) => Number(v) === k).length]) };
  if (p.tipo === "nps") { const xs = vals.map(Number); const pro = xs.filter((x) => x >= 9).length, pas = xs.filter((x) => x >= 7 && x <= 8).length, det = xs.filter((x) => x <= 6).length; return { n: xs.length, nps: xs.length ? Math.round(((pro - det) / xs.length) * 100) : null, pro, pas, det }; }
  if (p.tipo === "opcion") return { n: vals.length, dist: (p.opciones || []).map((o) => [o, vals.filter((v) => v === o).length]) };
  return { n: vals.length, textos: vals };
}

function TabMarketing({ showToast }) {
  const { datos, error, cargar } = useRrhhMarketing();
  const [sel, setSel] = useState("");
  if (error === "falta") return <AvisoFalta />;
  if (error) return <div className="sp-tarjeta rh-aviso">No se pudo cargar: {error}</div>;
  if (!datos) return <p className="rh-vacio">Cargando…</p>;
  const camp = datos.campanas.find((x) => x.id === sel) || datos.campanas[0];
  const resp = camp?.respuestas || [];
  const pregs = camp?.preguntas || [];
  const estrellas = pregs.filter((p) => p.tipo === "estrellas").map((p) => ({ p, r: resumenPregunta(p, resp) }));
  const npsP = pregs.find((p) => p.tipo === "nps"); const npsR = npsP && resumenPregunta(npsP, resp);
  const opciones = pregs.filter((p) => p.tipo === "opcion").map((p) => ({ p, r: resumenPregunta(p, resp) }));
  const abiertas = pregs.filter((p) => p.tipo === "abierta").map((p) => ({ p, r: resumenPregunta(p, resp) })).filter((x) => x.r.n);
  const general = estrellas.find((x) => x.p.id === "general") || estrellas[0];

  const bajas = datos.bajas || [];
  const resp_b = bajas.filter((b) => b.respondida);
  const motivos = Object.entries(resp_b.reduce((a, b) => { const k = motivoBase(b.motivo); a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
  const meses = []; { const hoy = mesHN(); for (let i = 5; i >= 0; i--) { const [a, n] = hoy.split("-").map(Number); const d = new Date(a, n - 1 - i, 1); meses.push(d.toLocaleDateString("en-CA").slice(0, 7)); } }
  const bajasMes = meses.map((m) => ({ titulo: Mes(m), corta: MESES[Number(m.slice(5)) - 1].slice(0, 3), valor: bajas.filter((b) => (b.fecha_baja || "").startsWith(m)).length }));
  const satisBajas = prom(resp_b.map((b) => b.satisfaccion).filter(Boolean));

  const reporte = () => ({
    titulo: "Resultados de Marketing relacional", periodo: camp ? camp.nombre : "", modulo: "Recursos humanos", moneda: false,
    hojas: [
      ...(camp ? [{ nombre: "Satisfacción", titulo: `Encuesta de satisfacción · ${camp.nombre}`, sangria: false, columnas: [{ t: "Pregunta" }, { t: "Respuestas", ent: true, ancho: 80 }, { t: "Resultado", ancho: 220 }],
        filas: [
          { tipo: "sec", c: ["Participación", "", ""] },
          { c: ["Familias", camp.familias, ""] }, { c: ["Recibieron el enlace", camp.enviadas, ""] }, { c: ["Respondieron", resp.length, `${pct(resp.length, camp.familias) ?? 0}% de respuesta`] },
          { tipo: "sec", c: ["Calificaciones (1 a 5)", "", ""] },
          ...estrellas.map(({ p, r }) => ({ c: [p.texto, r.n, r.prom != null ? `${r.prom.toFixed(1)} de 5` : "—"] })),
          ...(npsR ? [{ tipo: "sec", c: ["Recomendación", "", ""] }, { c: [npsP.texto, npsR.n, npsR.nps != null ? `NPS ${npsR.nps} · ${npsR.pro} recomiendan, ${npsR.pas} neutrales, ${npsR.det} no` : "—"] }] : []),
          ...opciones.flatMap(({ p, r }) => [{ tipo: "sec", c: [p.texto, r.n, ""] }, ...r.dist.map(([o, n]) => ({ tipo: "det", c: [o, n, r.n ? `${pct(n, r.n)}%` : ""] }))]),
        ] }] : []),
      ...(abiertas.length ? [{ nombre: "Comentarios", titulo: "Lo que escribieron las familias", sangria: false, columnas: [{ t: "Pregunta" }, { t: "Respuesta" }],
        filas: abiertas.flatMap(({ p, r }) => r.textos.map((t) => ({ c: [p.texto, t] }))) }] : []),
      { nombre: "Bajas", titulo: "Alumnos dados de baja", sangria: false, columnas: [{ t: "Indicador" }, { t: "Cantidad", ent: true, ancho: 90 }],
        filas: [
          { c: ["Bajas registradas", bajas.length] }, { c: ["Encuesta enviada", bajas.filter((b) => b.enviada || b.respondida).length] }, { c: ["Respondieron", resp_b.length] },
          { tipo: "sec", c: ["Motivos", ""] }, ...(motivos.length ? motivos.map(([m, n]) => ({ tipo: "det", c: [m, n] })) : [{ tipo: "det", c: ["Sin respuestas", ""] }]),
          { tipo: "sec", c: ["¿Volvería?", ""] }, ...Object.entries(VOLV).map(([k, t]) => ({ tipo: "det", c: [t, resp_b.filter((b) => b.volveria === k).length] })),
        ] },
    ],
  });

  return <div>
    <div className="rh-filtros">
      {datos.campanas.length > 0 && <label className="rh-filtro"><span>Encuesta de satisfacción</span>
        <select value={camp?.id || ""} onChange={(e) => setSel(e.target.value)}>{datos.campanas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>}
      <button type="button" className="sp-ver rh-boton" onClick={cargar}><RefreshCw size={14} />Actualizar</button>
      <span style={{ flex: 1 }} />
      <BarraDescargas reporte={reporte} showToast={showToast} />
    </div>

    <h2 className="rh-titulo">Satisfacción de la escuela</h2>
    {!camp ? <div className="sp-tarjeta rh-aviso">Todavía no se ha creado ninguna encuesta de satisfacción.</div> : <>
      <div className="rh-kpis">
        <Cifra titulo="Familias" valor={<span className="rh-cifra">{camp.familias}</span>} nota={`${camp.enviadas} recibieron el enlace`} />
        <Cifra titulo="Respondieron" valor={<span className="rh-cifra">{resp.length}</span>} nota={`${pct(resp.length, camp.familias) ?? 0}% de respuesta`} />
        <Cifra titulo="Satisfacción general" valor={<span className="rh-cifra">{general?.r.prom != null ? general.r.prom.toFixed(1) : "—"}</span>} nota="de 5 estrellas" />
        <Cifra titulo="Recomendación (NPS)" valor={<span className="rh-cifra">{npsR?.nps ?? "—"}</span>} tono={npsR?.nps == null ? "" : npsR.nps >= 30 ? "bien" : npsR.nps < 0 ? "mal" : ""} nota="de −100 a 100" />
      </div>
      {resp.length === 0 ? <div className="sp-tarjeta rh-aviso">Aún no hay respuestas en “{camp.nombre}”. Las gráficas aparecen cuando las familias respondan.</div> : <>
        <div className="rh-dos">
          <Panel titulo="Calificación por tema" sub="Promedio de 1 a 5 estrellas">
            <BarrasH filas={estrellas.map(({ p, r }) => ({ etiqueta: p.texto.replace(/^¿?Qué tan satisfecho está, en general, con .*$/, "General"), valor: r.prom, ayuda: `${p.texto}: ${r.prom ?? "—"} de 5 (${r.n} respuestas)` }))} max={5} formato={(v) => v.toFixed(1)} />
          </Panel>
          {npsR && <Panel titulo="¿Recomendaría la escuela?" sub={`${npsR.n} respuestas del 0 al 10`}>
            <BarraPartes partes={[{ etiqueta: "Recomiendan (9-10)", valor: npsR.pro, tono: "bien" }, { etiqueta: "Neutrales (7-8)", valor: npsR.pas, tono: "neutro" }, { etiqueta: "No recomiendan (0-6)", valor: npsR.det, tono: "mal" }]} />
            <p className="rh-nota">NPS = % que recomiendan − % que no recomiendan.</p>
          </Panel>}
        </div>
        {opciones.length > 0 && <div className="rh-dos">{opciones.map(({ p, r }) => <Panel key={p.id} titulo={p.texto} sub={`${r.n} respuestas`}>
          <BarrasH filas={r.dist.map(([o, n]) => ({ etiqueta: o, valor: n, ayuda: `${o}: ${n} (${pct(n, r.n) ?? 0}%)` }))} tono="gas" />
        </Panel>)}</div>}
        {abiertas.length > 0 && <Panel titulo="Lo que escribieron las familias" sub="Sin nombres">
          <div className="rh-comentarios">{abiertas.map(({ p, r }) => <div key={p.id}><h4>{p.texto}</h4><ul>{r.textos.map((t, i) => <li key={i}>“{t}”</li>)}</ul></div>)}</div>
        </Panel>}
      </>}
    </>}

    <h2 className="rh-titulo">Alumnos dados de baja</h2>
    <div className="rh-kpis">
      <Cifra titulo="Bajas registradas" valor={<span className="rh-cifra">{bajas.length}</span>} />
      <Cifra titulo="Encuesta enviada" valor={<span className="rh-cifra">{bajas.filter((b) => b.enviada || b.respondida).length}</span>} />
      <Cifra titulo="Respondieron" valor={<span className="rh-cifra">{resp_b.length}</span>} nota={bajas.length ? `${pct(resp_b.length, bajas.length)}%` : ""} />
      <Cifra titulo="Satisfacción al irse" valor={<span className="rh-cifra">{satisBajas ?? "—"}</span>} nota="de 5 estrellas" />
    </div>
    <div className="rh-dos">
      <Panel titulo="Motivos de la baja" sub={`${resp_b.length} respuestas`}>
        <BarrasH filas={motivos.map(([m, n]) => ({ etiqueta: m, valor: n }))} vacio="Ningún padre ha respondido todavía." />
      </Panel>
      <Panel titulo="Bajas por mes" sub="Últimos 6 meses">
        <Columnas puntos={bajasMes} unidad="bajas" />
      </Panel>
    </div>
    {resp_b.length > 0 && <Panel titulo="¿Volvería a la escuela?">
      <BarraPartes partes={[{ etiqueta: "Sí", valor: resp_b.filter((b) => b.volveria === "si").length, tono: "bien" }, { etiqueta: "Tal vez", valor: resp_b.filter((b) => b.volveria === "tal_vez").length, tono: "neutro" }, { etiqueta: "No", valor: resp_b.filter((b) => b.volveria === "no").length, tono: "mal" }]} />
    </Panel>}
  </div>;
}

// ════════════════════════════════════════════════════════════
//  PANEL (administración y cuenta de solo lectura)
// ════════════════════════════════════════════════════════════
export const PAGINAS_RRHH = [
  { id: "marcas", label: "Entrada y salida", icon: Clock },
  { id: "lista", label: "Quién pasa lista", icon: ClipboardCheck },
  { id: "marketing", label: "Resultados de Marketing", icon: Heart },
];

// admin: datos de la escuela (solo administración); agrega el detalle de cada
// marca debajo de Entrada y salida. La cuenta rrhh no lo pasa.
export function RecursosHumanosPanel({ showToast, tab: tabExt, admin }) {
  const [tabInt, setTabInt] = usePestana("rrhh", "marcas", PAGINAS_RRHH.map((p) => p.id));
  const [mes, setMes] = useState(mesHN());
  const tab = tabExt || tabInt;
  return <div className="rh">
    {!tabExt && <div className="rh-tabs" role="tablist">{PAGINAS_RRHH.map((p) => { const I = p.icon; return <button key={p.id} type="button" role="tab" aria-selected={tab === p.id} className={"rh-tab" + (tab === p.id ? " on" : "")} onClick={() => setTabInt(p.id)}><I size={15} />{p.label}</button>; })}</div>}
    {tab === "marcas" && <TabMarcas mes={mes} setMes={setMes} showToast={showToast} />}
    {tab === "marcas" && admin && <DetalleMarcas data={admin} mes={mes} showToast={showToast} />}
    {tab === "lista" && <TabLista mes={mes} setMes={setMes} showToast={showToast} />}
    {tab === "marketing" && <TabMarketing showToast={showToast} />}
  </div>;
}

// ── App propia de la cuenta de solo lectura (rol "rrhh") ──
// Mismo armazón que Marketing: menú lateral, cabecera y menú en teléfono.
export function RrhhApp({ session, perfil }) {
  const marca = useMarca();
  const [vistaDocente, setVistaDocente] = useState(() => !!perfil?.maestro_id && qrPendiente());
  const [toast, setToast] = useState(null);
  const [menu, setMenu] = useState(false);
  const [page, setPageRaw] = useState(() => paginaGuardada("seedsRh", "marcas")); // al recargar sigue en la misma pantalla
  const [version, setVersion] = useState(0);
  const escritorio = typeof window !== "undefined" && window.innerWidth > 768;
  const setPage = useCallback((p) => { setPageRaw((act) => { if (p !== act) history.pushState({ seedsRh: p }, ""); return p; }); }, []);
  useEffect(() => {
    if (!history.state?.seedsRh) history.replaceState({ ...history.state, seedsRh: "marcas" }, "");
    const volver = (e) => setPageRaw(e.state?.seedsRh || "marcas");
    window.addEventListener("popstate", volver); return () => window.removeEventListener("popstate", volver);
  }, []);
  const avisar = (msg, type = "success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };
  if (vistaDocente) return <DocenteApp session={session} perfil={perfil} onVolver={() => setVistaDocente(false)} />;
  const actual = PAGINAS_RRHH.find((n) => n.id === page) || PAGINAS_RRHH[0];
  const ir = (id) => { setPage(id); setMenu(false); };
  return (
    <div style={{ display: "flex", height: "100vh", background: "transparent" }}>
      {menu && <div onClick={() => setMenu(false)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.25)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)", zIndex: 40 }} />}
      <aside className="vidrio-menu" style={{ position: "fixed", left: menu ? 10 : -280, top: 10, bottom: 10, width: 240, color: "#fff", zIndex: 50, transition: "left 0.25s cubic-bezier(.2,.8,.2,1)", display: "flex", flexDirection: "column", borderRadius: 6, overflow: "hidden", ...(escritorio ? { position: "relative", left: 0, top: 0, bottom: 0, margin: 0, borderRadius: 0 } : {}) }}>
        <div style={{ padding: "20px 16px", borderBottom: "1px solid rgba(255,255,255,.08)", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <div style={{ background: "#fff", borderRadius: 4, padding: 6 }}><img src={marca.logoSrc} alt={marca.nombreO("Seeds English")} style={{ width: 96, height: 96, objectFit: "contain", display: "block" }} /></div>
          <div style={{ textAlign: "center" }}>
            <div className="titulo-marca" style={{ fontWeight: 700, fontSize: 17, color: "#fff", letterSpacing: .3 }}>{marca.nombreO("Seeds English")}</div>
            <div style={{ fontSize: 10.5, color: "#F0A46A", textTransform: "uppercase", letterSpacing: 1.4, marginTop: 3, fontWeight: 600 }}>Recursos humanos</div>
          </div>
        </div>
        <nav style={{ flex: 1, padding: "10px 10px", overflowY: "auto" }}>
          {PAGINAS_RRHH.map((n) => { const Icon = n.icon; const a = page === n.id; return (
            <button key={n.id} className={"menu-item" + (a ? " activo" : "")} onClick={() => ir(n.id)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", minHeight: 44, marginBottom: 2, border: "none", borderLeft: a ? "3px solid #D9641E" : "3px solid transparent", borderRadius: 3, cursor: "pointer", background: a ? "rgba(255,255,255,.09)" : "transparent", color: a ? "#fff" : "#B8C2D3", fontSize: 13, fontWeight: a ? 600 : 400, textAlign: "left", fontFamily: "inherit" }}>
              <Icon size={15} /><span style={{ flex: 1 }}>{n.label}</span>
            </button>
          ); })}
        </nav>
        <div style={{ padding: "10px 20px", fontSize: 11.5, color: "#B8C2D3", display: "flex", gap: 6, alignItems: "center", borderTop: "1px solid rgba(255,255,255,.08)" }}><Eye size={13} />Acceso de solo lectura</div>
        {perfil.maestro_id && <button className="menu-vista-docente" onClick={() => { setMenu(false); setVistaDocente(true); }} style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 20px", border: "none", borderTop: "1px solid rgba(255,255,255,.08)", background: "transparent", color: "#F0A46A", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}><GraduationCap size={16} />Cambiar a portal docente</button>}
        <button onClick={() => supabase.auth.signOut()} style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 20px", border: "none", borderTop: "1px solid rgba(255,255,255,.08)", background: "transparent", color: "#FCA5A5", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}><LogOut size={16} />Cerrar sesión</button>
      </aside>
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header className="vidrio-barra barra-app" style={{ padding: "10px 20px", margin: 0, borderRadius: 0, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {!escritorio && page !== "marcas" && <button onClick={() => history.back()} title="Atrás" aria-label="Atrás" className="boton-atras"><AtrasIcon size={20} /></button>}
            {!escritorio && <button onClick={() => setMenu(true)} aria-label="Abrir menú" title="Menú" className="boton-menu"><MenuIcon size={22} /></button>}
            <h1 className="titulo-barra" style={{ fontSize: 18, fontWeight: 600, color: "#1B2A4A", margin: 0 }}>{actual.label}</h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {perfil.maestro_id && <button className="boton-vista-docente" onClick={() => setVistaDocente(true)} title="Cambiar al portal docente" aria-label="Portal docente" style={{ display: "flex", alignItems: "center", gap: 6, background: "#fff", border: "1px solid #E7B48F", borderRadius: 4, cursor: "pointer", padding: "5px 10px", color: "#C2571A", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}><GraduationCap size={14} /><span className="txt-vista-docente">Portal docente</span></button>}
            <SelectorFondo />
            <button className="boton-refrescar" onClick={() => { setVersion((v) => v + 1); avisar("Datos actualizados"); }} title="Refrescar datos" aria-label="Refrescar datos" style={{ background: "#fff", border: "1px solid #CDD3DC", borderRadius: 4, cursor: "pointer", padding: "5px 8px", display: "flex", alignItems: "center" }}><RefreshCw size={14} color="#64748B" /></button>
            <div style={{ fontSize: 12, color: "#64748B" }} className="hide-mobile">{session.user.email}</div>
          </div>
        </header>
        <div style={{ flex: 1, overflow: "auto", padding: 20 }}><RecursosHumanosPanel key={version} showToast={avisar} tab={actual.id} /></div>
      </main>
      {toast && <div className="vidrio-ahumado aviso-flotante" role="status">
        <span className="aviso-icono" style={{ background: toast.type === "success" ? "#10B981" : "#EF4444" }}>{toast.type === "success" ? "✓" : "!"}</span>
        <span>{toast.msg}</span>
      </div>}
    </div>
  );
}
