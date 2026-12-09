// ════════════════════════════════════════════════════════════
//  ENTRADA Y SALIDA DE DOCENTES CON UBICACIÓN
//  - Docente: botón grande "Marcar entrada / Marcar salida". El teléfono da
//    la ubicación y la base de datos (función marcar_docente) revisa que esté
//    dentro del radio de una sede. La hora es la del servidor, no la del
//    teléfono, así que no se puede adelantar ni atrasar.
//  - Administración (Gestión curricular → Entrada y salida): guarda la
//    ubicación de cada sede y ve las marcas del mes por docente, con horas,
//    en pantalla, Excel y PDF.
//  SQL: supabase/marcas_docentes.sql
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "./supabaseClient";
import { card, input, btnO, label } from "./estilo";
import { BarraDescargas } from "./documentoFormal";
import { MapPin, LogIn, LogOut, RefreshCw, Crosshair, Trash2, Printer, Download } from "lucide-react";
import { useMarca } from "./marca";
import "./marcas.css";

const ZONA = "America/Tegucigalpa";
const hoyHN = () => new Date().toLocaleDateString("en-CA", { timeZone: ZONA });
const mesHN = () => hoyHN().slice(0, 7);
const hora = (t) => (t ? new Date(t).toLocaleTimeString("es-HN", { timeZone: ZONA, hour: "numeric", minute: "2-digit" }) : "—");
const fechaTxt = (f) => { const t = new Date(f + "T12:00:00").toLocaleDateString("es-HN", { weekday: "short", day: "numeric", month: "short" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const mesTxt = (m) => { const [a, n] = m.split("-"); return `${MESES[Number(n) - 1]} ${a}`; };
const finMes = (m) => { const [a, n] = m.split("-").map(Number); return new Date(a, n, 0).toLocaleDateString("en-CA"); };
export const duracion = (min) => { if (min == null) return "—"; const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`; };
const mapa = (lat, lng) => `https://www.google.com/maps?q=${lat},${lng}`;

// Junta las marcas en turnos: cada entrada con la salida que le sigue (mismo docente y día)
export function turnos(marcas) {
  const grupos = new Map();
  [...marcas].sort((a, b) => a.marcado_at.localeCompare(b.marcado_at)).forEach((m) => {
    const k = `${m.maestro_id}|${m.fecha}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(m);
  });
  const filas = [];
  grupos.forEach((lista) => {
    let abierta = null;
    lista.forEach((m) => {
      if (m.tipo === "entrada") { if (abierta) filas.push({ entrada: abierta, salida: null }); abierta = m; }
      else { filas.push({ entrada: abierta, salida: m }); abierta = null; }
    });
    if (abierta) filas.push({ entrada: abierta, salida: null });
  });
  return filas.map((f) => {
    const base = f.entrada || f.salida;
    const min = f.entrada && f.salida ? (new Date(f.salida.marcado_at) - new Date(f.entrada.marcado_at)) / 60000 : null;
    return { ...f, maestro_id: base.maestro_id, fecha: base.fecha, sucursal_id: base.sucursal_id, min };
  }).sort((a, b) => (b.fecha.localeCompare(a.fecha)) || ((b.entrada || b.salida).marcado_at.localeCompare((a.entrada || a.salida).marcado_at)));
}

// Errores en palabras sencillas
function mensajeMarca(e) {
  const m = String(e?.message || e || "");
  if (/LEJOS:(\d+)/.test(m)) { const d = Number(m.match(/LEJOS:(\d+)/)[1]); return `Estás a ${d >= 1000 ? (d / 1000).toFixed(1) + " km" : d + " m"} de la escuela. Solo se puede marcar estando en la escuela.`; }
  if (/ESCUELA_SIN_UBICACION/.test(m)) return "Administración todavía no ha guardado la ubicación de la escuela.";
  if (/YA_ENTRADA/.test(m)) return "Ya marcaste tu entrada. Lo que sigue es marcar la salida.";
  if (/SIN_ENTRADA/.test(m)) return "Primero marca tu entrada.";
  if (/SIN_MAESTRO/.test(m)) return "Tu cuenta no está enlazada a un maestro. Avisa a administración.";
  if (/does not exist|Could not find|schema cache/i.test(m)) return "Esta función aún no está activa. Avisa a administración.";
  return m;
}

// Pide la ubicación al teléfono (la más precisa posible)
export function pedirUbicacion() {
  return new Promise((ok, mal) => {
    if (!navigator.geolocation) { mal(new Error("Este navegador no puede dar la ubicación.")); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, precision: p.coords.accuracy }),
      (e) => mal(new Error(e.code === 1
        ? "No diste permiso para usar la ubicación. Toca el candado junto a la dirección de la página → Ubicación → Permitir, y vuelve a intentar."
        : e.code === 3 ? "El teléfono tardó mucho en encontrar la ubicación. Revisa que el GPS esté encendido y vuelve a intentar."
        : "No se pudo obtener la ubicación. Revisa que el GPS esté encendido.")),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  });
}

// ════════════════════════════════════════════════════════════
//  QR: el cartel de la escuela lleva a /?marcar=1. Se guarda la señal unos
//  minutos (por si hay que iniciar sesión) y el portal docente marca solo.
// ════════════════════════════════════════════════════════════
const CLAVE_QR = "seeds_marcar_qr";
export const enlaceQR = () => `${window.location.origin}/?marcar=1`;
export function leerQRDeLaDireccion() {
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.get("marcar") !== "1") return;
    localStorage.setItem(CLAVE_QR, String(Date.now()));
    u.searchParams.delete("marcar");
    history.replaceState(history.state, "", u.pathname + (u.search || "") + u.hash);
  } catch (e) { /* sin almacenamiento */ }
}
export const qrPendiente = () => { try { return Date.now() - Number(localStorage.getItem(CLAVE_QR) || 0) < 15 * 60000; } catch (e) { return false; } };
const usarQR = () => { const p = qrPendiente(); try { localStorage.removeItem(CLAVE_QR); } catch (e) { /* nada */ } return p; };

// ════════════════════════════════════════════════════════════
//  DOCENTE
// ════════════════════════════════════════════════════════════
// Marcas del mes del docente y la acción de marcar (la comparten la tarjeta,
// la página y la ventana al entrar). version: cambia cuando otra parte marcó.
function useMarcas(maestroId, version, onMarcado) {
  const [marcas, setMarcas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [paso, setPaso] = useState(""); // "", "entrada", "salida" (mientras marca)
  const [aviso, setAviso] = useState("");
  const [falta, setFalta] = useState(false);
  const mes = mesHN();
  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("marcas_docentes").select("*").eq("maestro_id", maestroId).gte("fecha", mes + "-01").order("marcado_at");
    if (error) setFalta(/does not exist|Could not find|schema cache/i.test(error.message));
    else { setFalta(false); setMarcas(data || []); }
    setCargando(false);
  }, [maestroId, mes]);
  useEffect(() => { cargar(); }, [cargar, version]);
  const hoy = hoyHN();
  const deHoy = marcas.filter((m) => m.fecha === hoy);
  const ultima = deHoy[deHoy.length - 1];
  const siguiente = ultima?.tipo === "entrada" ? "salida" : "entrada";
  const marcar = async (tipo, avisar) => {
    if (paso) return null;
    setAviso(""); setPaso(tipo);
    let hecho = null;
    try {
      const u = await pedirUbicacion();
      const disp = `${/Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Teléfono" : "Computadora"} · ${navigator.platform || ""}`.trim();
      const { data, error } = await supabase.rpc("marcar_docente", { p_tipo: tipo, p_lat: u.lat, p_lng: u.lng, p_precision: u.precision, p_dispositivo: disp });
      if (error) throw error;
      hecho = data;
      avisar && avisar(`✓ ${tipo === "entrada" ? "Entrada" : "Salida"} marcada a las ${hora(data?.marcado_at)}`);
      await cargar(); onMarcado && onMarcado();
    } catch (e) { setAviso(mensajeMarca(e)); }
    setPaso("");
    return hecho;
  };
  return { marcas, cargando, falta, paso, aviso, setAviso, hoy, deHoy, ultima, siguiente, marcar };
}

// Los dos botones: el que toca ahora queda activo y el otro dice por qué no
function DosBotones({ m, avisar }) {
  const txt = (t) => (m.paso === t ? "Buscando tu ubicación…" : t === "entrada" ? "Marcar entrada" : "Marcar salida");
  const nota = (t) => t === m.siguiente ? null
    : t === "entrada" ? `Ya marcaste a las ${hora(m.ultima?.marcado_at)}` : "Primero marca la entrada";
  return (<div className="mc-dos">
    {["entrada", "salida"].map((t) => { const Icono = t === "entrada" ? LogIn : LogOut; const activo = t === m.siguiente; return (
      <div key={t} className="mc-opcion">
        <button type="button" className={"mc-boton " + t + (activo ? "" : " apagado")} onClick={() => m.marcar(t, avisar)} disabled={!activo || !!m.paso}>
          <Icono size={22} />{txt(t)}
        </button>
        {nota(t) && <span className="mc-opcion-nota">{nota(t)}</span>}
      </div>
    ); })}
  </div>);
}

export function MarcarEntradaSalida({ maestroId, avisar, compacto, irA, version, onMarcado }) {
  const m = useMarcas(maestroId, version, onMarcado);
  if (m.cargando) return null;
  if (m.falta) return compacto ? null : <div style={card}><p style={{ fontSize: 13, color: "#64748B", margin: 0 }}>Esta función aún no está activa. Avisa a administración.</p></div>;
  const turnosHoy = turnos(m.deHoy);
  const minHoy = turnosHoy.reduce((s, t) => s + (t.min || 0), 0);

  const tarjeta = (
    <section className="soft mc-tarjeta" data-tour="marcar">
      <div className="mc-cabeza">
        <div>
          <div className="sp-eyebrow"><MapPin size={12} style={{ verticalAlign: -1 }} /> Entrada y salida · hoy</div>
          <div className="mc-hoy">{fechaTxt(m.hoy)}</div>
        </div>
        {compacto && irA && <button type="button" className="mc-enlace" onClick={() => irA("marcas")}>Ver el mes →</button>}
      </div>
      <div className="mc-cuerpo">
        <DosBotones m={m} avisar={avisar} />
        <div className="mc-estado">
          {m.deHoy.length === 0 ? <span>Aún no has marcado hoy.</span> : turnosHoy.slice().reverse().map((t, i) => (
            <div key={i} className="mc-turno">
              <span><b>Entrada</b> {hora(t.entrada?.marcado_at)}</span>
              <span><b>Salida</b> {t.salida ? hora(t.salida.marcado_at) : <em>pendiente</em>}</span>
            </div>
          ))}
          {minHoy > 0 && <div className="mc-total">Hoy: {duracion(minHoy)}</div>}
        </div>
      </div>
      {m.aviso && <div className="mc-aviso" role="alert">{m.aviso}</div>}
      <p className="mc-nota">Se marca con la ubicación del teléfono: debes estar en la escuela. La hora la pone el sistema. También puedes escanear el código QR de la escuela.</p>
    </section>
  );
  if (compacto) return tarjeta;

  const filas = turnos(m.marcas);
  const minMes = filas.reduce((s, t) => s + (t.min || 0), 0);
  const dias = new Set(m.marcas.map((x) => x.fecha)).size;
  return (<div style={{ maxWidth: 900 }}>
    {tarjeta}
    <div style={card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Mis marcas de {mesTxt(mesHN())}</h3>
        <span style={{ fontSize: 13, color: "#5B6576" }}>{dias} {dias === 1 ? "día" : "días"} · <b className="mc-cifra">{duracion(minMes)}</b></span>
      </div>
      {filas.length === 0 ? <p style={{ fontSize: 13, color: "#94A3B8", margin: 0 }}>Todavía no hay marcas este mes.</p> : (
        <div style={{ overflowX: "auto" }}><table className="mc-tabla">
          <thead><tr><th>Día</th><th>Entrada</th><th>Salida</th><th style={{ textAlign: "right" }}>Tiempo</th></tr></thead>
          <tbody>{filas.map((t, i) => <tr key={i}>
            <td>{fechaTxt(t.fecha)}</td><td>{hora(t.entrada?.marcado_at)}</td>
            <td>{t.salida ? hora(t.salida.marcado_at) : <em className="mc-pend">sin salida</em>}</td>
            <td className="mc-cifra" style={{ textAlign: "right" }}>{duracion(t.min)}</td>
          </tr>)}</tbody>
        </table></div>
      )}
    </div>
  </div>);
}

// Ventana al entrar al portal (una vez por sesión del navegador) o al escanear el QR.
// Con el QR marca sola lo que sigue (salvo que haya marcado hace menos de 5 min).
const CLAVE_VENTANA = "seeds_ventana_marcar";
export function VentanaMarcar({ maestroId, avisar, onMarcado }) {
  const [abierta, setAbierta] = useState(() => {
    const qr = usarQR();
    let vista = false; try { vista = sessionStorage.getItem(CLAVE_VENTANA) === hoyHN(); } catch (e) { vista = false; }
    return qr ? "qr" : vista ? "" : "entrar";
  });
  const m = useMarcas(maestroId, 0, onMarcado);
  const [hecho, setHecho] = useState(null);
  const [autoListo, setAutoListo] = useState(false);
  const cerrar = () => { try { sessionStorage.setItem(CLAVE_VENTANA, hoyHN()); } catch (e) { /* nada */ } setAbierta(""); };
  useEffect(() => {
    if (abierta !== "qr" || m.cargando || m.falta || autoListo) return;
    setAutoListo(true);
    const reciente = m.ultima && Date.now() - new Date(m.ultima.marcado_at) < 5 * 60000;
    if (!reciente) m.marcar(m.siguiente).then((r) => r && setHecho(r));
  }, [abierta, m.cargando, m.falta]); // eslint-disable-line
  if (!abierta || m.cargando || m.falta) return null;
  const marcar = async (t) => { const r = await m.marcar(t); if (r) setHecho(r); };
  return (
    <div className="mc-fondo" role="dialog" aria-modal="true" aria-label="Marcar entrada o salida" onClick={(e) => e.target === e.currentTarget && !m.paso && cerrar()}>
      <div className="soft mc-ventana">
        {hecho ? (<>
          <div className="mc-listo-icono" aria-hidden="true">✓</div>
          <h2 className="mc-ventana-titulo">{hecho.tipo === "entrada" ? "Entrada marcada" : "Salida marcada"}</h2>
          <p className="mc-ventana-hora">{hora(hecho.marcado_at)}</p>
          <p className="mc-ventana-texto">{hecho.tipo === "entrada" ? "¡Que tengas buenas clases!" : "¡Gracias por tu trabajo de hoy!"}</p>
          <button type="button" className="mc-boton entrada" style={{ width: "100%" }} onClick={cerrar}>Listo</button>
        </>) : (<>
          <div className="sp-eyebrow"><MapPin size={12} style={{ verticalAlign: -1 }} /> {fechaTxt(m.hoy)}</div>
          <h2 className="mc-ventana-titulo">{abierta === "qr" && m.paso ? "Marcando…" : m.siguiente === "entrada" ? "¿Marcas tu entrada?" : "¿Marcas tu salida?"}</h2>
          <p className="mc-ventana-texto">{m.ultima ? `Tu última marca de hoy: ${m.ultima.tipo} a las ${hora(m.ultima.marcado_at)}.` : "Aún no has marcado hoy."}</p>
          <DosBotones m={{ ...m, marcar }} />
          {m.aviso && <div className="mc-aviso" role="alert">{m.aviso}</div>}
          <button type="button" className="mc-ahora-no" onClick={cerrar} disabled={!!m.paso}>Ahora no</button>
        </>)}
      </div>
    </div>
  );
}

// Cartel con el código QR para imprimir y pegar en la escuela
function CartelQR({ showToast }) {
  const marca = useMarca();
  const [img, setImg] = useState("");
  const enlace = enlaceQR();
  useEffect(() => { (async () => {
    const QR = (await import("qrcode")).default;
    setImg(await QR.toDataURL(enlace, { width: 720, margin: 1, errorCorrectionLevel: "M", color: { dark: "#1B2A4A", light: "#FFFFFF" } }));
  })().catch((e) => showToast("No se pudo crear el QR: " + e.message, "error")); }, [enlace]);
  const nombre = marca.nombreO("Seeds English School");
  const imprimir = () => {
    const w = window.open("", "_blank"); if (!w) { showToast("Permita las ventanas emergentes para imprimir", "error"); return; }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>QR entrada y salida</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>@page{size:letter portrait;margin:14mm}body{margin:0;font-family:Inter,Arial,sans-serif;color:#1B2A4A;text-align:center}
.c{border:3px solid #D9641E;border-radius:22px;padding:34px 30px 28px;max-width:640px;margin:0 auto}
.logo{width:110px;height:110px;object-fit:contain}.n{font:700 22px Manrope,Arial;margin-top:6px}
.t{font:700 38px/1.15 Manrope,Arial;margin:22px 0 6px}.s{font-size:17px;color:#4A5466;margin:0 0 22px}
.qr{width:330px;height:330px;padding:12px;border:1px solid #DCE1E8;border-radius:16px}
ol{text-align:left;display:inline-block;font-size:16px;line-height:1.8;margin:22px 0 10px;padding-left:22px}
.p{font-size:12.5px;color:#7A8597;margin-top:10px}</style></head><body><div class="c">
<img class="logo" src="${marca.logoSrc}" alt=""><div class="n">${nombre.replace(/</g, "&lt;")}</div>
<div class="t">Marca tu entrada<br>y tu salida</div><p class="s">Escanea este código con la cámara de tu teléfono</p>
<img class="qr" src="${img}" alt="Código QR">
<ol><li>Abre la cámara y apunta al código.</li><li>Toca el enlace que aparece.</li><li>Permite la ubicación. ¡Listo, queda marcado!</li></ol>
<div class="p">Solo funciona estando en la escuela. La hora la pone el sistema.</div></div></body></html>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 800);
  };
  return (<div style={card}>
    <div className="mc-qr">
      {img ? <img src={img} alt="Código QR para marcar" className="mc-qr-img" /> : <div className="mc-qr-img" />}
      <div style={{ flex: 1, minWidth: 220 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 4px" }}>Código QR para marcar</h3>
        <p style={{ fontSize: 13, color: "#5B6576", margin: "0 0 12px" }}>Imprímalo y péguelo en la entrada de la escuela. El docente lo escanea con la cámara del teléfono, se abre su portal y queda marcada su entrada (o su salida, si ya había entrado). La ubicación se sigue revisando, así que una foto del código no sirve desde la casa.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={imprimir} disabled={!img} style={btnO}><Printer size={14} />Imprimir cartel</button>
          {img && <a href={img} download="QR-entrada-salida.png" style={{ ...btnO, textDecoration: "none" }}><Download size={14} />Descargar imagen</a>}
        </div>
      </div>
    </div>
  </div>);
}

// ════════════════════════════════════════════════════════════
//  ADMINISTRACIÓN
// ════════════════════════════════════════════════════════════
export function AdminMarcas({ data, showToast }) {
  const [sedes, setSedes] = useState([]);
  const [mes, setMes] = useState(mesHN());
  const [mid, setMid] = useState("");
  const [marcas, setMarcas] = useState([]);
  const [falta, setFalta] = useState(false);
  const [ubicando, setUbicando] = useState("");
  const maestros = useMemo(() => [...data.maestros].sort((a, b) => a.nombre.localeCompare(b.nombre)), [data.maestros]);
  const nombre = (id) => data.maestros.find((m) => m.id === id)?.nombre || "—";
  const nombreSede = (id) => sedes.find((s) => s.id === id)?.nombre || "—";

  const cargarSedes = useCallback(async () => {
    const { data: d, error } = await supabase.from("sucursales").select("id,nombre,activa,lat,lng,radio_m").order("nombre");
    if (error) { if (/lat|radio_m/.test(error.message)) setFalta(true); return; }
    setSedes((d || []).filter((s) => s.activa !== false));
  }, []);
  const cargarMarcas = useCallback(async () => {
    const { data: d, error } = await supabase.from("marcas_docentes").select("*").gte("fecha", mes + "-01").lte("fecha", finMes(mes)).order("marcado_at").limit(10000);
    if (error) { if (/does not exist|Could not find|schema cache/i.test(error.message)) setFalta(true); else showToast("Error: " + error.message, "error"); return; }
    setMarcas(d || []);
  }, [mes]);
  useEffect(() => { cargarSedes(); }, [cargarSedes]);
  useEffect(() => { cargarMarcas(); }, [cargarMarcas]);

  const guardarSede = async (s, cambios, ok) => {
    const { error } = await supabase.from("sucursales").update(cambios).eq("id", s.id);
    if (error) { showToast("No se pudo guardar: " + error.message, "error"); return; }
    ok && showToast(ok); cargarSedes();
  };
  const usarMiUbicacion = async (s) => {
    setUbicando(s.id);
    try {
      const u = await pedirUbicacion();
      if (u.precision > 80) showToast(`Ubicación poco precisa (±${Math.round(u.precision)} m). Si puede, repítalo afuera o junto a una ventana.`, "error");
      await guardarSede(s, { lat: u.lat, lng: u.lng }, `✓ Ubicación de ${s.nombre} guardada (±${Math.round(u.precision)} m)`);
    } catch (e) { showToast(e.message, "error"); }
    setUbicando("");
  };

  const filas = useMemo(() => turnos(marcas.filter((m) => !mid || m.maestro_id === mid)), [marcas, mid]);
  const resumen = useMemo(() => {
    const r = new Map();
    filas.forEach((t) => {
      const x = r.get(t.maestro_id) || { id: t.maestro_id, dias: new Set(), min: 0, sinSalida: 0, ultima: "" };
      x.dias.add(t.fecha); x.min += t.min || 0; if (!t.salida) x.sinSalida++; if (t.fecha > x.ultima) x.ultima = t.fecha;
      r.set(t.maestro_id, x);
    });
    return [...r.values()].sort((a, b) => nombre(a.id).localeCompare(nombre(b.id)));
  }, [filas]);

  const reporte = () => ({
    titulo: "Entrada y salida de docentes", periodo: mesTxt(mes).replace(/^./, (c) => c.toUpperCase()), modulo: "Gestión curricular", moneda: false,
    hojas: [
      { nombre: "Resumen", titulo: "Resumen por docente", columnas: [{ t: "Docente" }, { t: "Días", ent: true, ancho: 70 }, { t: "Tiempo en la escuela", ancho: 130 }, { t: "Días sin salida", ent: true, ancho: 100 }],
        filas: resumen.map((x) => ({ c: [nombre(x.id), x.dias.size, duracion(x.min), x.sinSalida] })),
        pie: "Tiempo = suma de cada entrada con su salida. Los turnos sin salida no suman tiempo." },
      { nombre: "Detalle", titulo: "Detalle de marcas", columnas: [{ t: "Fecha", ancho: 90 }, { t: "Docente" }, { t: "Entrada", ancho: 80 }, { t: "Salida", ancho: 80 }, { t: "Tiempo", ancho: 90 }, { t: "Sede", ancho: 110 }],
        filas: filas.slice().reverse().map((t) => ({ c: [t.fecha.split("-").reverse().join("/"), nombre(t.maestro_id), hora(t.entrada?.marcado_at), t.salida ? hora(t.salida.marcado_at) : "sin salida", duracion(t.min), nombreSede(t.sucursal_id)] })) },
    ],
  });

  if (falta) return <div style={{ ...card, background: "#FFF7ED", border: "1px solid #FDBA74", fontSize: 13, color: "#7C2D12" }}>
    ⚠ Falta activar <b>Entrada y salida</b> en la base de datos (una sola vez): pegue el script <code>supabase/marcas_docentes.sql</code> en Supabase → SQL Editor → Run, y recargue la página.
  </div>;

  const sinUbicacion = sedes.filter((s) => s.lat == null);
  return (<div>
    <div style={card}>
      <h3 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 4px" }}>Ubicación de la escuela</h3>
      <p style={{ fontSize: 13, color: "#5B6576", margin: "0 0 12px" }}>Los docentes solo pueden marcar si están dentro del radio de una sede. Para guardarla, esté <b>dentro de la escuela</b> con el teléfono y toque “Usar mi ubicación actual”. Las sedes sin ubicación (como la virtual) no permiten marcar.</p>
      {sedes.map((s) => <div key={s.id} className="mc-sede">
        <div className="mc-sede-nombre"><MapPin size={15} /><b>{s.nombre}</b>
          {s.lat != null ? <a href={mapa(s.lat, s.lng)} target="_blank" rel="noreferrer" className="mc-sede-ok">Ubicación guardada · ver en mapa</a> : <span className="mc-sede-no">Sin ubicación</span>}
        </div>
        <div className="mc-sede-acciones">
          <label style={{ ...label, margin: 0, display: "flex", alignItems: "center", gap: 6 }}>Radio
            <select value={s.radio_m || 150} onChange={(e) => guardarSede(s, { radio_m: Number(e.target.value) }, "✓ Radio guardado")} style={{ ...input, width: "auto", cursor: "pointer" }}>
              {[50, 100, 150, 200, 300, 500].map((r) => <option key={r} value={r}>{r} m</option>)}
            </select>
          </label>
          <button type="button" onClick={() => usarMiUbicacion(s)} disabled={!!ubicando} style={btnO}><Crosshair size={14} />{ubicando === s.id ? "Buscando…" : s.lat != null ? "Volver a tomar ubicación" : "Usar mi ubicación actual"}</button>
          {s.lat != null && <button type="button" onClick={() => guardarSede(s, { lat: null, lng: null }, "Ubicación quitada")} style={{ ...btnO, color: "#A33A3A" }} title="Quitar ubicación"><Trash2 size={14} /></button>}
        </div>
      </div>)}
      {sedes.length > 0 && sinUbicacion.length === sedes.length && <div className="mc-aviso" style={{ marginTop: 10 }}>Mientras no haya ninguna ubicación guardada, nadie puede marcar.</div>}
    </div>
    <CartelQR showToast={showToast} />

    <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap", marginBottom: 12 }}>
      <div><label style={label}>Mes</label><input type="month" value={mes} max={mesHN()} onChange={(e) => e.target.value && setMes(e.target.value)} style={{ ...input, width: 170 }} /></div>
      <div><label style={label}>Docente</label>
        <select value={mid} onChange={(e) => setMid(e.target.value)} style={{ ...input, width: 240, cursor: "pointer" }}>
          <option value="">Todos</option>{maestros.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select></div>
      <button type="button" onClick={cargarMarcas} style={btnO}><RefreshCw size={13} />Actualizar</button>
      <span style={{ flex: 1 }} />
      <BarraDescargas reporte={reporte} showToast={showToast} />
    </div>

    <div style={card}>
      <h3 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 10px" }}>Resumen de {mesTxt(mes)}</h3>
      {resumen.length === 0 ? <p style={{ fontSize: 13, color: "#94A3B8", margin: 0 }}>No hay marcas en este mes.</p> : (
        <div style={{ overflowX: "auto" }}><table className="mc-tabla">
          <thead><tr><th>Docente</th><th style={{ textAlign: "right" }}>Días</th><th style={{ textAlign: "right" }}>Tiempo en la escuela</th><th style={{ textAlign: "right" }}>Sin salida</th></tr></thead>
          <tbody>{resumen.map((x) => <tr key={x.id} onClick={() => setMid(x.id)} style={{ cursor: "pointer" }}>
            <td><b>{nombre(x.id)}</b></td><td className="mc-cifra" style={{ textAlign: "right" }}>{x.dias.size}</td>
            <td className="mc-cifra" style={{ textAlign: "right" }}>{duracion(x.min)}</td>
            <td className="mc-cifra" style={{ textAlign: "right", color: x.sinSalida ? "#A33A3A" : undefined }}>{x.sinSalida || "—"}</td>
          </tr>)}</tbody>
        </table></div>
      )}
    </div>

    <div style={card}>
      <h3 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 10px" }}>Detalle{mid ? ` · ${nombre(mid)}` : ""}</h3>
      {filas.length === 0 ? <p style={{ fontSize: 13, color: "#94A3B8", margin: 0 }}>Sin marcas.</p> : (
        <div style={{ overflowX: "auto" }}><table className="mc-tabla">
          <thead><tr><th>Día</th>{!mid && <th>Docente</th>}<th>Entrada</th><th>Salida</th><th style={{ textAlign: "right" }}>Tiempo</th><th>Sede</th></tr></thead>
          <tbody>{filas.map((t, i) => { const e = t.entrada, s = t.salida; const lugar = (m) => m && <a href={mapa(m.lat, m.lng)} target="_blank" rel="noreferrer" className="mc-dist" title={`Precisión ±${m.precision_m ?? "?"} m`}>a {m.distancia_m} m</a>; return <tr key={i}>
            <td>{fechaTxt(t.fecha)}</td>{!mid && <td>{nombre(t.maestro_id)}</td>}
            <td>{hora(e?.marcado_at)} {lugar(e)}</td>
            <td>{s ? <>{hora(s.marcado_at)} {lugar(s)}</> : <em className="mc-pend">sin salida</em>}</td>
            <td className="mc-cifra" style={{ textAlign: "right" }}>{duracion(t.min)}</td>
            <td>{nombreSede(t.sucursal_id)}</td>
          </tr>; })}</tbody>
        </table></div>
      )}
    </div>
  </div>);
}
