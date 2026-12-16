// ════════════════════════════════════════════════════════════
//  FINANZAS → RENTABILIDAD DE SECCIONES (solo lectura)
//  La misma vista de Configuración → Sucursales y secciones («Rentabilidad
//  del grupo»), con los MISMOS cálculos (detalleSecciones en
//  src/seccionDetalle.jsx), pero sin nada que cambie datos: no hay editar,
//  pausar/reactivar, pasar alumnos, eliminar, nueva sección ni «Cambiar»
//  sueldos de oficina. Las secciones en pausa se ven con su motivo.
//
//  Arriba, el análisis con IA para los dueños (la usuaria eligió, 16-dic-2026):
//   · Todo junto: grupos que pierden y por qué, becas y descuentos, precio,
//     gastos compartidos y grupos con pocos alumnos.
//   · Sugerencias concretas con cifras.
//   · Alertas: Urgente = el grupo pierde; Atención = le queda menos del 15%
//     de lo que ingresa.
//   · Lo usan administración y quien tenga esta pantalla en sus permisos.
//   · Descarga solo en PDF (resumen de la IA + detalle de cada grupo).
//  La IA está en api/analisis-rentabilidad.js; recibe los maestros como M1,
//  M2… y la pantalla pone el nombre. El último análisis queda guardado por
//  sucursal (tabla rentabilidad_ia, supabase/rentabilidad_ia.sql).
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "./supabaseClient";
import { Sparkles, Lock, ThumbsUp, Lightbulb, Users, DollarSign } from "lucide-react";
import { card, badge } from "./estilo";
import { BarraDescargas } from "./documentoFormal";
import { FranjaPausa, pausadaHoy } from "./seccionPausa";
import { detalleSecciones, maestrosDe, MaestrosTarjeta, useOficina, useAbiertas, FlechaDetalle, DetalleSeccion } from "./seccionDetalle";
import "./alertasFinanzas.css";
import "./resumenMes.css";
import "./marketingInforme.css";
import "./rrhh.css";
import "./inicioSoft.css";
import "./marketing.css";
import "./seccionDetalle.css";
import "./seccionPausa.css";
import "./rentabilidadFinanzas.css";

export const MARGEN_ATENCION = 0.15; // le queda menos del 15% del ingreso = Atención
const num = (v) => Number(v) || 0;
const L = (n) => `L ${Math.round(num(n)).toLocaleString("es-HN")}`;
const pctTxt = (parte, total) => (total > 0 ? `${Math.round((parte / total) * 100)}%` : "—");
const NIVEL = { urgente: ["rojo", "Urgente"], atencion: ["ambar", "Atención"] };
const ORDEN = { urgente: 0, atencion: 1 };

// Estado de un grupo según la regla elegida
export function estadoGrupo(d) {
  if (!d || d.pausada) return "pausa";
  if (d.queda < 0) return "pierde";
  if (d.ingreso > 0 && d.queda / d.ingreso < MARGEN_ATENCION) return "poco";
  return "bien";
}
const ESTADO = { pierde: ["mal", "Pierde"], poco: ["parcial", "Poco margen"], bien: ["bien", "Bien"], pausa: ["neutro", "En pausa"] };

// Grupos de la sucursal con su cálculo (mismo de Configuración)
function armar(data, oficina, sucursalActiva) {
  const det = detalleSecciones(data, oficina);
  const secs = (data.secciones || []).filter((s) => s.activa !== false && s.sucursal_id === sucursalActiva);
  const grupos = secs.map((s) => ({ s, d: det[s.id], estado: estadoGrupo(det[s.id]) }));
  const activos = grupos.filter((g) => g.estado !== "pausa");
  const tot = activos.reduce((t, g) => ({ ingreso: t.ingreso + g.d.ingreso, gasto: t.gasto + g.d.gasto, alumnos: t.alumnos + g.d.alumnos }), { ingreso: 0, gasto: 0, alumnos: 0 });
  return { grupos, activos, tot: { ...tot, queda: tot.ingreso - tot.gasto }, pierden: activos.filter((g) => g.estado === "pierde"), poco: activos.filter((g) => g.estado === "poco"), pausadas: grupos.filter((g) => g.estado === "pausa") };
}

// Lo que se manda a la IA: los mismos números, sin nombres de maestros
function datosParaIA(r) {
  const codigos = {}; let n = 0;
  const cod = (nombre) => { if (!codigos[nombre]) codigos[nombre] = `M${++n}`; return codigos[nombre]; };
  const d0 = r.activos[0]?.d || r.grupos[0]?.d;
  const grupos = r.activos.map(({ s, d, estado }) => {
    const precio = num(s.mensualidad);
    const pagan = d.alumnos - d.becas;
    const falta = Math.max(0, -d.queda);
    return {
      seccion: s.nombre, estado: estado === "poco" ? "poco margen" : estado,
      maestros: d.maestros.map((m) => ({ codigo: cod(m.nombre), parte_del_salario: Math.round(m.monto), grupos_del_maestro: m.grupos })),
      mensualidad: precio, alumnos: d.alumnos, becados: d.becas, con_descuento: d.conDesc,
      descuentos: d.descuentos.map((x) => ({ alumnos: x.n, pagan: x.paga, rebaja: x.menos })),
      se_deja_de_cobrar_al_mes: Math.round(d.rebajaBecas + d.rebajaDesc),
      ingreso: Math.round(d.ingreso), sin_becas_ni_descuentos: Math.round(d.sinRebaja),
      gastos: { maestro: Math.round(d.gMaestro), disney: Math.round(d.gDisney), mantenimiento: Math.round(d.gServicios), sueldos_oficina: Math.round(d.gOficina) },
      total_gastos: Math.round(d.gasto), queda: Math.round(d.queda),
      porcentaje_que_queda: d.ingreso > 0 ? Math.round((d.queda / d.ingreso) * 100) : null,
      alumnos_que_faltan: falta > 0 && precio > 0 ? Math.ceil(falta / precio) : 0,
      mensualidad_que_cubre: falta > 0 && pagan > 0 ? Math.ceil((precio + falta / pagan) / 10) * 10 : null,
    };
  });
  const datos = {
    regla: "Urgente = pierde (queda < 0). Atención = queda menos del 15% del ingreso.",
    escuela: {
      grupos_activos: r.activos.length, grupos_en_el_reparto: d0?.nGrupos || 0, alumnos: r.tot.alumnos,
      ingreso: Math.round(r.tot.ingreso), gastos: Math.round(r.tot.gasto), queda: Math.round(r.tot.queda),
      disney_al_mes: Math.round(d0?.disney || 0),
      mantenimiento_al_mes: Math.round(d0?.servicios || 0), mantenimiento_desglose: (d0?.mant || []).map((x) => ({ que: x.t, monto: Math.round(x.monto) })),
      sueldos_oficina_al_mes: Math.round(d0?.totalOficina || 0), sueldos_oficina: (d0?.oficina || []).map((x) => ({ puesto: x.t, monto: Math.round(x.monto) })),
    },
    grupos,
    en_pausa: r.pausadas.map(({ s }) => ({ seccion: s.nombre, desde: s.pausa_desde || null, motivo: s.pausa_motivo || "" })),
  };
  const maestros = Object.fromEntries(Object.entries(codigos).map(([nombre, c]) => [c, nombre]));
  return { datos, maestros };
}
const cifrasDe = (r) => Object.fromEntries(r.grupos.map(({ s, d }) => [s.id, d?.pausada ? "pausa" : Math.round(d?.queda || 0)]));
const conNombresDe = (ia) => (t) => String(t || "").replace(/\bM(\d+)\b/g, (x) => ia?.maestros?.[x] || x);

// ── PDF: resumen de la IA + detalle de cada grupo ──
function reporte(r, ia, sede) {
  const res = ia?.resultado;
  const nom = conNombresDe(ia);
  const alertas = [...(res?.alertas || [])].sort((a, b) => (ORDEN[a.nivel] ?? 1) - (ORDEN[b.nivel] ?? 1));
  const cifras = `${r.activos.length} grupos activos con ${r.tot.alumnos} alumnos. Ingresan ${L(r.tot.ingreso)} al mes, se gastan ${L(r.tot.gasto)} y ${r.tot.queda < 0 ? `faltan ${L(-r.tot.queda)}` : `le quedan ${L(r.tot.queda)} a la escuela`}. Pierden: ${r.pierden.length}. Poco margen: ${r.poco.length}.`;
  const colorQ = (q) => (q < 0 ? "#A33A3A" : undefined);
  const hojas = [
    { nombre: "Resumen", titulo: "En pocas palabras", sangria: false, intro: (res ? nom(res.en_pocas_palabras) + "\n\n" : "") + cifras,
      columnas: [{ t: "Sección" }, { t: "Alumnos", ent: true, ancho: 56 }, { t: "Ingreso", num: true, ancho: 86 }, { t: "Gastos", num: true, ancho: 86 }, { t: "Le queda", num: true, ancho: 86 }, { t: "Estado", ancho: 80 }],
      filas: [
        ...r.grupos.map(({ s, d, estado }) => ({ c: [s.nombre + (d.pausada ? `\nEn pausa · ${s.pausa_motivo || "sin motivo"}` : ""), d.alumnos, d.pausada ? 0 : d.ingreso, d.pausada ? 0 : d.gasto, d.pausada ? 0 : d.queda, ESTADO[estado][1]] })),
        { tipo: "gran", c: ["Toda la sucursal", r.tot.alumnos, r.tot.ingreso, r.tot.gasto, r.tot.queda, ""] },
      ],
      pie: "Pierde: los gastos son más que el ingreso. Poco margen: le queda menos del 15% de lo que ingresa. Disney, el mantenimiento y los sueldos de oficina se reparten igual entre los grupos con alumnos." },
    ...(res ? [{ nombre: "Atender", titulo: "Lo que hay que atender (análisis con IA)", sangria: false,
      columnas: [{ t: "Estado", ancho: 64 }, { t: "Qué pasa y por qué" }, { t: "Qué hacer" }],
      filas: alertas.length ? alertas.map((x) => ({ c: [(NIVEL[x.nivel] || NIVEL.atencion)[1], `${x.seccion}\n${nom(x.que_pasa)}\n${nom(x.por_que)}`, `${nom(x.que_hacer)} (${x.quien})`] })) : [{ c: ["—", "Ningún grupo pierde ni tiene poco margen", ""] }],
      pie: `Análisis con IA del ${new Date(ia.generado_en).toLocaleDateString("es-HN", { day: "numeric", month: "long", year: "numeric" })}. La IA recibe los números sin nombres de maestros; revise antes de decidir.` },
    { nombre: "Ideas", titulo: "Ideas para toda la escuela y lo que funciona", sangria: false, columnas: [{ t: "Tipo", ancho: 110 }, { t: "Punto" }],
      filas: [...(res.sugerencias_escuela || []).map((t) => ({ c: ["Idea", nom(t)] })), ...(res.lo_que_funciona || []).map((t) => ({ c: ["Lo que funciona", nom(t)] }))] }] : []),
    { nombre: "Detalle", titulo: "Detalle de cada grupo", sangria: false, salto: true,
      columnas: [{ t: "Concepto" }, { t: "Monto al mes", num: true, ancho: 100 }, { t: "% del ingreso", ancho: 80 }],
      filas: r.grupos.flatMap(({ s, d }) => {
        const enc = { tipo: "sec", c: [`${s.nombre} · ${maestrosTxt(d)}`, "", ""] };
        if (d.pausada) return [enc, { c: [`En pausa${s.pausa_desde ? " desde " + s.pausa_desde : ""} · Motivo: ${s.pausa_motivo || "—"}. No tiene ingreso ni gastos.`, "", ""] }];
        const p = (v) => pctTxt(v, d.ingreso);
        return [enc,
          { c: [`${d.alumnos} alumnos · ${d.becas} con beca · ${d.conDesc} con descuento · mensualidad ${L(s.mensualidad)}`, "", ""] },
          ...(d.rebajaBecas + d.rebajaDesc > 0 ? [{ tipo: "det", c: ["Se deja de cobrar por becas y descuentos", d.rebajaBecas + d.rebajaDesc, ""] }] : []),
          { tipo: "tot", c: ["Ingreso del grupo", d.ingreso, ""] },
          { c: ["Maestro", d.gMaestro, p(d.gMaestro)] },
          { c: ["Disney", d.gDisney, p(d.gDisney)] },
          { c: ["Mantenimiento de la escuela", d.gServicios, p(d.gServicios)] },
          ...(d.cuenta ? d.mant.map((x) => ({ tipo: "det", c: [x.t, x.grupo, p(x.grupo)] })) : []),
          { c: ["Sueldos de oficina", d.gOficina, p(d.gOficina)] },
          ...(d.cuenta ? d.oficina.map((x) => ({ tipo: "det", c: [x.t, x.grupo, p(x.grupo)] })) : []),
          { tipo: "tot", c: ["Total de gastos", d.gasto, p(d.gasto)] },
          { tipo: "gran", color: colorQ(d.queda), c: [d.queda < 0 ? "Al grupo le falta" : "Le queda a la escuela", d.queda, p(Math.abs(d.queda))] },
          { tipo: "vacia", c: [] }];
      }) },
  ];
  return { titulo: "Rentabilidad de secciones", periodo: new Date().toLocaleDateString("es-HN", { month: "long", year: "numeric" }), modulo: "Finanzas", hojas, sede };
}
const maestrosTxt = (d) => (d.maestros.length ? d.maestros.map((m) => m.nombre).join(", ") : "Sin maestro asignado");

// ── Análisis guardado ──
function useAnalisis(sucursalActiva) {
  const [ia, setIa] = useState(undefined); // undefined = cargando · null = no hay · false = falta la tabla
  const cargar = useCallback(async () => {
    if (!sucursalActiva) return;
    const { data, error } = await supabase.from("rentabilidad_ia").select("*").eq("sucursal_id", sucursalActiva).maybeSingle();
    setIa(error ? false : data || null);
  }, [sucursalActiva]);
  useEffect(() => { cargar(); }, [cargar]);
  return [ia, setIa];
}

function AnalisisIA({ r, ia, setIa, sucursalActiva, showToast }) {
  const [cargando, setCargando] = useState(false);
  const [todas, setTodas] = useState(false);
  const nom = conNombresDe(ia);
  const analizar = async () => {
    if (cargando) return;
    if (!r.activos.length) { showToast("No hay grupos activos para analizar", "error"); return; }
    setCargando(true);
    try {
      const { datos, maestros } = datosParaIA(r);
      const { data: ses } = await supabase.auth.getSession();
      const resp = await fetch("/api/analisis-rentabilidad", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${ses?.session?.access_token || ""}` }, body: JSON.stringify({ datos }) });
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
      const fila = { sucursal_id: sucursalActiva, resultado: j.resultado, maestros, cifras: cifrasDe(r), modelo: j.modelo || null, generado_por: u?.user?.email || null, generado_en: new Date().toISOString() };
      if (ia !== false) {
        const { error } = await supabase.from("rentabilidad_ia").upsert(fila);
        if (error) showToast("El análisis salió, pero no se pudo guardar: " + error.message, "error");
      }
      setIa(fila);
      showToast("✓ Análisis listo");
    } catch (e) { showToast(e.message, "error"); }
    finally { setCargando(false); }
  };

  const res = ia?.resultado;
  const alertas = [...(res?.alertas || [])].sort((a, b) => (ORDEN[a.nivel] ?? 1) - (ORDEN[b.nivel] ?? 1));
  const nUrg = alertas.filter((x) => x.nivel === "urgente").length;
  const cambio = ia && JSON.stringify(ia.cifras || {}) !== JSON.stringify(cifrasDe(r));
  const visibles = todas ? alertas : alertas.slice(0, Math.max(4, nUrg));
  return (
    <div className="af ia">
      <section className="af-panel ia-resumen">
        <div className="af-panel-cab">
          <div><h3 className="af-h"><Sparkles size={16} /> Lo que dice el análisis con IA</h3>
            <div className="af-sub">{res ? `Análisis del ${new Date(ia.generado_en).toLocaleDateString("es-HN", { day: "numeric", month: "long" })}` : "La IA lee el ingreso y los gastos de cada grupo y resume qué grupos pierden, por qué y qué hacer"}</div></div>
          <button className="dm-btn nar" onClick={analizar} disabled={cargando}><Sparkles size={15} />{cargando ? "Analizando… (hasta 1 minuto)" : res ? "Volver a analizar" : "Analizar con IA"}</button>
        </div>
        {ia === false && <div className="rm-frase ambar" style={{ marginBottom: 12 }}>Para guardar el análisis falta activar supabase/rentabilidad_ia.sql. Puede analizar igual, pero no quedará guardado.</div>}
        {cambio && <div className="rm-frase ambar" style={{ marginBottom: 12 }}><span>Los números de algún grupo cambiaron desde este análisis. Toque «Volver a analizar» para ponerlo al día.</span></div>}
        {res ? <p className="ia-pocas">{nom(res.en_pocas_palabras)}</p>
          : <p className="af-vacio ia-vacio">{ia === undefined ? "Cargando…" : `Toque «Analizar con IA» para revisar los ${r.activos.length} grupos.`}</p>}
      </section>

      {res && <section className="af-panel">
        <div className="af-panel-cab"><div><h3 className="af-h">Lo que hay que atender</h3>
          <div className="af-sub">{alertas.length ? `${nUrg} ${nUrg === 1 ? "grupo pierde" : "grupos pierden"} y ${alertas.length - nUrg} con poco margen` : "Ningún grupo pierde ni tiene poco margen"}</div></div></div>
        {alertas.length === 0 ? <p className="af-vacio">✓ Sin alertas</p> : <><ol className="ia-lista">{visibles.map((x, i) => {
          const [cls, txt] = NIVEL[x.nivel] || NIVEL.atencion;
          return <li key={i} className={"ia-n-" + cls}>
            <div className="ia-l-cab"><span className={`af-est ${cls}`}>{txt}</span><b>{x.seccion}</b></div>
            <p>{nom(x.que_pasa)}</p>
            <p className="rf-porque"><b>Por qué:</b> {nom(x.por_que)}</p>
            <p className="ia-hacer"><b>Qué hacer:</b> {nom(x.que_hacer)} <span className="chico">({x.quien})</span></p>
          </li>;
        })}</ol>
        {alertas.length > visibles.length || todas ? <button className="ie-mas" onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver las ${alertas.length} alertas`}</button> : null}</>}
      </section>}

      {res && (res.sugerencias_escuela?.length > 0 || res.lo_que_funciona?.length > 0) && <div className="rf-dos">
        {res.sugerencias_escuela?.length > 0 && <section className="af-panel ia-bien rf-ideas">
          <div className="af-panel-cab"><div><h3 className="af-h"><Lightbulb size={15} /> Ideas para toda la escuela</h3></div></div>
          <ul>{res.sugerencias_escuela.map((t, i) => <li key={i}>{nom(t)}</li>)}</ul>
        </section>}
        {res.lo_que_funciona?.length > 0 && <section className="af-panel ia-bien">
          <div className="af-panel-cab"><div><h3 className="af-h verde"><ThumbsUp size={15} /> Lo que sí funciona</h3></div></div>
          <ul>{res.lo_que_funciona.map((t, i) => <li key={i}>{nom(t)}</li>)}</ul>
        </section>}
      </div>}
      {res && <p className="af-nota rf-nota-ia"><b>Urgente:</b> el grupo pierde (gasta más de lo que ingresa). <b>Atención:</b> le queda menos del 15% de lo que ingresa. La IA recibe los números sin nombres de maestros; revise antes de decidir.</p>}
    </div>
  );
}

// ── Gráfica: lo que le queda (o le falta) a cada grupo ──
function Grafica({ r }) {
  const filas = [...r.activos].sort((a, b) => a.d.queda - b.d.queda);
  const tope = Math.max(1, ...filas.map((g) => Math.abs(g.d.queda)));
  if (!filas.length) return null;
  return <section className="af-panel ie-panel">
    <div className="af-panel-cab"><div><h3 className="af-h">Lo que le queda a cada grupo al mes</h3>
      <div className="af-sub">ingreso menos gastos · el que más pierde arriba · rojo = pierde, ámbar = poco margen</div></div></div>
    <div className="rh-barras" role="list">
      {filas.map(({ s, d, estado }) => <div key={s.id} className="rh-barra-fila" role="listitem" title={`${s.nombre}: ingreso ${L(d.ingreso)}, gastos ${L(d.gasto)}`}>
        <span className="rh-barra-etq">{s.nombre}</span>
        <span className="rh-barra-pista"><span className={"rh-barra rh-" + ESTADO[estado][0]} style={{ width: Math.max(1, (Math.abs(d.queda) / tope) * 100) + "%" }} /></span>
        <span className={"rh-barra-val" + (d.queda < 0 ? " rh-mal" : "")}>{d.queda < 0 ? "−" : ""}{L(Math.abs(d.queda))}</span>
      </div>)}
    </div>
  </section>;
}

// ── Página ──
export function RentabilidadPage({ data, showToast, sucursalActiva }) {
  const [oficina] = useOficina();
  const r = useMemo(() => armar(data, oficina, sucursalActiva), [data, oficina, sucursalActiva]);
  const [abiertas, alternar] = useAbiertas();
  const [ia, setIa] = useAnalisis(sucursalActiva);
  const sede = (data.sucursales || []).find((s) => s.id === sucursalActiva)?.nombre || "";
  const totalOficina = oficina.reduce((t, x) => t + num(x.m), 0);
  const Kpi = ({ t, v, s, c }) => <div className="af-kpi" style={{ "--af-c": c }}><div className="af-kpi-t">{t}</div><div className="af-kpi-v">{v}</div>{s && <div className="af-kpi-s">{s}</div>}</div>;
  return (<div className="rf af">
    <div className="af">
      <div className="af-aviso rf-aviso">
        <Lock size={15} />
        <span>Solo lectura: son los mismos números de Configuración → Sucursales y secciones. Aquí no se cambia nada.</span>
        <span style={{ flex: 1 }} />
        <BarraDescargas reporte={() => reporte(r, ia, sede)} showToast={showToast} sede={sede} compacto soloPdf />
      </div>
      <div className="af-kpis">
        <Kpi t="Grupos activos" v={r.activos.length} s={`${r.tot.alumnos} alumnos${r.pausadas.length ? ` · ${r.pausadas.length} en pausa` : ""}`} c="#2563EB" />
        <Kpi t="Ingreso al mes" v={L(r.tot.ingreso)} s="lo que pagan los alumnos activos" c="#D9641E" />
        <Kpi t="Gastos al mes" v={L(r.tot.gasto)} s={`${pctTxt(r.tot.gasto, r.tot.ingreso)} del ingreso`} c="#5B6576" />
        <Kpi t={r.tot.queda < 0 ? "Le falta a la sucursal" : "Le queda a la sucursal"} v={L(Math.abs(r.tot.queda))} s={`${r.pierden.length} ${r.pierden.length === 1 ? "grupo pierde" : "grupos pierden"} · ${r.poco.length} con poco margen`} c={r.tot.queda < 0 ? "#A33A3A" : "#2F6B4F"} />
      </div>
    </div>

    <AnalisisIA r={r} ia={ia} setIa={setIa} sucursalActiva={sucursalActiva} showToast={showToast} />
    <div className="af"><Grafica r={r} /></div>

    <div className="sd-ofi rf-ofi">
      <div className="sd-ofi-txt">
        <span className="sd-ofi-tit">Sueldos de oficina que se reparten entre los grupos:</span>{" "}
        {oficina.map((x, i) => <span key={i} className="sd-ofi-it">{x.t} <b className="sd-cifra">{L(x.m)}</b></span>)}
        <span className="sd-ofi-it">Total <b className="sd-cifra">{L(totalOficina)}</b> al mes</span>
      </div>
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 14, alignItems: "start" }}>
      {r.grupos.map(({ s, d, estado }) => {
        const enPausa = pausadaHoy(s);
        const [tono, txt] = ESTADO[estado];
        return (<div key={s.id} style={card} className={enPausa ? "sp-tarjeta-pausa" : undefined}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 8 }}>
            <div className={enPausa ? "sp-apagado" : undefined}>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: "#1E293B", margin: 0 }}>{s.nombre}</h3>
              {s.horario && <p style={{ fontSize: 12, color: "#64748B", margin: "4px 0 0" }}>{s.horario}</p>}
              <MaestrosTarjeta nombres={maestrosDe(data, s.id)} />
            </div>
            {!enPausa && <span className={"rf-estado rf-" + tono}>{txt}</span>}
          </div>
          <div style={{ marginTop: 12, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ ...badge("#2563EB"), display: "flex", alignItems: "center", gap: 4 }}><Users size={12} />{d?.alumnos || 0}</span>
            <span style={{ ...badge("#059669"), display: "flex", alignItems: "center", gap: 4 }}><DollarSign size={12} />L {(Number(s.mensualidad) || 0).toLocaleString()}</span>
            {!enPausa && <span className={"rf-queda" + (d.queda < 0 ? " rf-mal" : "")}>{d.queda < 0 ? "Pierde" : "Queda"} <b>{L(Math.abs(d.queda))}</b></span>}
          </div>
          <FranjaPausa seccion={s} />
          {s.descripcion && <p style={{ fontSize: 12, color: "#94A3B8", margin: "10px 0 0" }}>{s.descripcion}</p>}
          <FlechaDetalle abierto={!!abiertas[s.id]} onClick={() => alternar(s.id)} />
          {abiertas[s.id] && <DetalleSeccion d={d} precio={Number(s.mensualidad) || 0} />}
        </div>);
      })}
      {r.grupos.length === 0 && <div style={{ ...card, gridColumn: "1/-1" }}><p style={{ fontSize: 13, color: "#94A3B8", textAlign: "center" }}>No hay secciones en {sede || "esta sucursal"}.</p></div>}
    </div>
  </div>);
}
