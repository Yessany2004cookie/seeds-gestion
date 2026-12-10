// ── VISTA DE DOCENTES Y SU REVISIÓN DESDE ADMINISTRACIÓN ──
// Un docente solo puede leer sus grupos, alumnos y padres (lo garantiza la
// seguridad de la base de datos: supabase/roles_docentes.sql).
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabase } from "./supabaseClient";
import { cargarIgnorados, ignorarAlerta } from "./ajustes";
import { card, input, btn, btnO, label, badge } from "./estilo";
import SCRIPT_ROLES from "../supabase/roles_docentes.sql?raw";
import { FormularioClase, AdminChecklist } from "./formulario";
import { ParteMensual } from "./parteMensual";
import { useRecorrido, Recorrido, BotonAyuda, PASOS_DOCENTE } from "./recorrido";
import { useModulos } from "./modulos";
import { useMarca } from "./marca";
import "./navegacion.css";
import "./inicioSoft.css";
import { MarcarEntradaSalida, AdminMarcas, VentanaMarcar } from "./marcasDocentes";

// Pestañas del portal docente (administración puede cambiarles el nombre en Sistema y respaldos)
export const PESTANAS_DOCENTE = [
  { id: "inicio", label: "Inicio" }, { id: "marcas", label: "Entrada y salida", modulo: "marcas" }, { id: "grupos", label: "Mis grupos" },
  { id: "asistencia", label: "Libreta de asistencia", modulo: "asistencia" }, { id: "parte", label: "Parte mensual", modulo: "asistencia" },
  { id: "bitacora", label: "Bitácora", modulo: "bitacoras" }, { id: "reflections", label: "Reflections", modulo: "reflections" },
  { id: "reporte", label: "Check list de la clase", modulo: "reflections" }, { id: "solicitudes", label: "Solicitudes", modulo: "solicitudes" },
];
import { SelectorFondo } from "./fondo";
import { ModuloPagina } from "./navegacion";
import { Bitacora, AdminBitacoras, PortadaCuero, useVueltaHoja, ESTILOS_LIBRO, ComboMaestros } from "./bitacora";
import {
  LogOut, Users, BookOpen, Check, X, Menu, Send, Home, ClipboardList, ChevronLeft as AtrasIcon,
  MessageSquare, FileText, Phone, MapPin, Clock, CheckSquare, Plus, Trash2, RefreshCw, Save, Inbox, KeyRound, UserCheck, ChevronLeft, ChevronRight,
} from "lucide-react";

// Qué se hace en cada página del portal (encabezado de la página)
const TEXTOS_DOCENTE = {
  marcas: "Marque su entrada y su salida desde la escuela y revise sus horas del mes.",
  grupos: "Sus grupos de clase con sus alumnos y los datos de contacto de los padres.",
  asistencia: "Pase lista de hoy y revise o corrija los días anteriores.",
  parte: "Asistencias e inasistencias del mes de cada grupo, listas en PDF o Excel.",
  bitacora: "Escriba lo que hizo en cada clase.",
  reflections: "Anote el avance o la conducta de un alumno.",
  reporte: "Llene el check list al terminar cada clase.",
  solicitudes: "Pida algo a administración y vea la respuesta.",
};

// ── Estilos (mismos del sistema) ──
const NAR = "#EA580C";
// Editor SQL del proyecto de Supabase (se arma con la URL del proyecto)
const EDITOR_SQL = (() => { const ref = (String(supabase.supabaseUrl || "").match(/https:\/\/([^.]+)\.supabase\.co/) || [])[1]; return ref ? `https://supabase.com/dashboard/project/${ref}/sql/new` : "https://supabase.com/dashboard"; })();

// Aviso con los pasos para activar el módulo (botón para copiar el script)
export function AvisoActivarModulo({ showToast }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(SCRIPT_ROLES); setCopiado(true); showToast && showToast("✓ Script copiado. Ahora pégalo en Supabase"); }
    catch (e) { showToast && showToast("No se pudo copiar automáticamente", "error"); }
  };
  return (
    <div style={{ ...card, background: "#FFF7ED", border: "1px solid #FDBA74" }}>
      <div style={{ fontSize: 14, fontWeight: 800, color: "#9A3412", marginBottom: 6 }}>⚠ Falta activar el módulo de docentes (se hace una sola vez)</div>
      <ol style={{ fontSize: 13, color: "#7C2D12", margin: "0 0 12px", paddingLeft: 20, lineHeight: 1.7 }}>
        <li>Toca <strong>“1. Copiar script”</strong>.</li>
        <li>Toca <strong>“2. Abrir Supabase”</strong> (entra con tu cuenta si te lo pide).</li>
        <li>En el editor que se abre, pega con <strong>Ctrl + V</strong> y toca <strong>Run</strong>. Debe decir <em>Success</em>.</li>
        <li>Vuelve aquí y recarga la página con <strong>Ctrl + Shift + R</strong>.</li>
      </ol>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={copiar} style={btn()}>{copiado ? "✓ Copiado" : "1. Copiar script"}</button>
        <a href={EDITOR_SQL} target="_blank" rel="noreferrer" style={{ ...btn("#1E293B"), textDecoration: "none" }}>2. Abrir Supabase</a>
      </div>
      <div style={{ fontSize: 11, color: "#9A3412", marginTop: 8 }}>No borra ningún dato. Las cuentas que ya existen (como la tuya) quedan como administración.</div>
    </div>
  );
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoyISO = () => new Date().toLocaleDateString("en-CA"); // AAAA-MM-DD en hora local
const fechaLarga = (f) => (f ? new Date(f + "T12:00:00").toLocaleDateString("es-HN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "");
const telLimpio = (t) => String(t || "").replace(/\D/g, "");
const waLink = (t) => { const n = telLimpio(t); return n ? `https://wa.me/${n.length === 8 ? "504" + n : n}` : null; };

const ESTADOS_ASIS = [
  { v: "presente", l: "Presente", c: "#059669", k: "P" },
  { v: "tarde", l: "Tarde", c: "#D97706", k: "T" },
  { v: "ausente", l: "Ausente", c: "#DC2626", k: "A" },
  { v: "justificado", l: "Permiso", c: "#2563EB", k: "Pm" },
];
const CATEGORIAS_REFLECTION = ["Académico", "Participación", "Conducta", "Logro", "Necesita apoyo", "Comunicación con padres", "Otro"];
const TIPOS_SOLICITUD = ["Material didáctico", "Permiso / ausencia", "Pago / planilla", "Aula o equipo", "Alumno o padre de familia", "Otro"];
const ESTADO_SOL = {
  pendiente: { l: "Pendiente", c: "#D97706" },
  en_proceso: { l: "En proceso", c: "#2563EB" },
  resuelta: { l: "Resuelta", c: "#059669" },
  rechazada: { l: "Rechazada", c: "#DC2626" },
};
// Formulario de clase. Cuando compartan el formulario actual, se ajustan estos campos.

// Errores de la base de datos en palabras sencillas
const mensajeError = (e) => {
  const m = String(e?.message || e || "");
  if (/relation .* does not exist|Could not find the table|schema cache/i.test(m)) return "Falta activar el módulo de docentes en Supabase (script supabase/roles_docentes.sql).";
  if (/row-level security|permission denied/i.test(m)) return "No tienes permiso para hacer esto.";
  return m;
};

function Toast({ toast }) {
  if (!toast) return null;
  const error = toast.type === "error";
  return (
    <div className="vidrio-ahumado aviso-flotante centrado" role="status">
      <span className="aviso-icono" style={{ background: error ? "#EF4444" : "#10B981" }}>{error ? "!" : "✓"}</span>
      <span>{toast.msg}</span>
    </div>
  );
}
function Vacio({ children }) {
  return <p style={{ fontSize: 13, color: "#94A3B8", textAlign: "center", padding: "20px 0", margin: 0 }}>{children}</p>;
}
function SelectorGrupo({ secciones, value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...input, width: "auto", minWidth: 200, cursor: "pointer" }}>
      {secciones.length === 0 && <option value="">Sin grupos asignados</option>}
      {secciones.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
    </select>
  );
}

// ════════════════════════════════════════════════════════════
//  APLICACIÓN DEL DOCENTE
// ════════════════════════════════════════════════════════════
export function DocenteApp({ session, perfil, onVolver }) {
  const [page, setPageRaw] = useState("inicio");
  // Historial de páginas: botón "atrás" en celular y gesto atrás del teléfono
  const pageRef = useRef(page); pageRef.current = page;
  const setPage = useCallback((p) => { if (p === pageRef.current) return; history.pushState({ seedsDoc: p }, ""); setPageRaw(p); }, []);
  useEffect(() => {
    if (!history.state?.seedsDoc) history.replaceState({ seedsDoc: "inicio" }, "");
    const volver = (e) => setPageRaw(e.state?.seedsDoc || "inicio");
    window.addEventListener("popstate", volver); return () => window.removeEventListener("popstate", volver);
  }, []);
  const [menu, setMenu] = useState(false);
  // Recorrido guiado y novedades del portal docente
  const modulos = useModulos(session);
  const marca = useMarca();
  const recorrido = useRecorrido(perfil.maestro_id && modulos.listo ? session : null, "docente", (n) => modulos.activo(n.modulo));
  const [datos, setDatos] = useState({ maestro: null, secciones: [], alumnos: [], padres: [] });
  const [cargando, setCargando] = useState(true);
  const [toast, setToast] = useState(null);
  const [versionMarcas, setVersionMarcas] = useState(0); // la ventana marcó: refresca la tarjeta
  const marcado = () => setVersionMarcas((v) => v + 1);
  const avisar = (msg, type = "success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [m, s, a, p] = await Promise.all([
        supabase.from("maestros").select("id,nombre,telefono,email,secciones_ids").eq("id", perfil.maestro_id).maybeSingle(),
        supabase.from("secciones").select("id,nombre,horario,descripcion,activa").order("nombre"),
        supabase.from("alumnos").select("id,nombre,telefono,email,padre_id,seccion_id,estado,fecha_ingreso").order("nombre"),
        supabase.from("padres").select("id,nombre,telefono,email"),
      ]);
      const err = m.error || s.error || a.error || p.error;
      if (err) throw err;
      // Solo los grupos de este maestro (la base ya lo limita para docentes;
      // aquí también, por si quien entra es administración en vista docente)
      const mios = new Set(m.data?.secciones_ids || []);
      const alumnos = (a.data || []).filter((x) => mios.has(x.seccion_id));
      const padresIds = new Set(alumnos.map((x) => x.padre_id));
      setDatos({ maestro: m.data, secciones: (s.data || []).filter((x) => x.activa !== false && mios.has(x.id)), alumnos, padres: (p.data || []).filter((x) => padresIds.has(x.id)) });
    } catch (e) { avisar("Error cargando tus datos: " + mensajeError(e), "error"); }
    setCargando(false);
  }, [perfil.maestro_id]);
  useEffect(() => { cargar(); }, [cargar]);

  const salir = async () => { await supabase.auth.signOut(); };
  const NAV = [
    { id: "inicio", label: "Inicio", icon: Home },
    { id: "marcas", label: "Entrada y salida", icon: MapPin, modulo: "marcas" },
    { id: "grupos", label: "Mis grupos", icon: Users },
    { id: "asistencia", label: "Libreta de asistencia", icon: UserCheck, modulo: "asistencia" },
    { id: "parte", label: "Parte mensual", icon: FileText, modulo: "asistencia" },
    { id: "bitacora", label: "Bitácora", icon: BookOpen, modulo: "bitacoras" },
    { id: "reflections", label: "Reflections", icon: MessageSquare, modulo: "reflections" },
    { id: "reporte", label: "Check list de la clase", icon: ClipboardList, modulo: "reflections" },
    { id: "solicitudes", label: "Solicitudes", icon: Inbox, modulo: "solicitudes" },
  ].filter((n) => modulos.activo(n.modulo)).map((n) => ({ ...n, label: marca.etiqueta("d:" + n.id, n.label) }));
  // Si la página abierta es de un módulo que se apagó, se muestra Inicio
  const pagina = NAV.some((n) => n.id === page) ? page : "inicio";
  const escritorio = window.innerWidth > 768;
  const props = { datos, maestroId: perfil.maestro_id, avisar, setPage };
  const paginas = {
    inicio: <InicioDocente {...props} marcas={modulos.activo("marcas")} versionMarcas={versionMarcas} />,
    marcas: <MarcarEntradaSalida maestroId={perfil.maestro_id} avisar={avisar} version={versionMarcas} />,
    grupos: <MisGrupos {...props} />,
    asistencia: <Asistencia {...props} />,
    bitacora: <Bitacora maestro={datos.maestro} secciones={datos.secciones} editable avisar={avisar} esAdmin={!!onVolver} />,
    parte: <ParteMensualDocente datos={datos} avisar={avisar} />,
    reflections: <Reflections {...props} />,
    reporte: <FormularioClase {...props} />,
    solicitudes: <SolicitudesDocente {...props} />,
  };

  if (!perfil.maestro_id) {
    return <PantallaMensaje titulo="Tu cuenta no está enlazada a un maestro" texto="Pide a administración que revise tu acceso en la página Maestros." onSalir={salir} />;
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "transparent" }}>
      {menu && <div onClick={() => setMenu(false)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.25)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)", zIndex: 40 }} />}
      <aside className="vidrio-menu" style={{ position: "fixed", left: menu ? 10 : -280, top: 10, bottom: 10, width: 240, color: "#fff", zIndex: 50, transition: "left 0.25s cubic-bezier(.2,.8,.2,1)", display: "flex", flexDirection: "column", borderRadius: 6, overflow: "hidden", ...(escritorio ? { position: "relative", left: 0, top: 0, bottom: 0, margin: 0, borderRadius: 0 } : {}) }}>
        <div style={{ padding: "20px 16px", borderBottom: "1px solid rgba(255,255,255,.08)", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <div style={{ background: "#fff", borderRadius: 4, padding: 6 }}><img src={marca.logoSrc} alt={marca.nombreO("Seeds English")} style={{ width: 96, height: 96, objectFit: "contain", display: "block" }} /></div>
          <div style={{ textAlign: "center" }}>
            <div className="titulo-marca" style={{ fontWeight: 700, fontSize: 17, color: "#fff", letterSpacing: .3 }}>{marca.nombreO("Seeds English")}</div>
            <div style={{ fontSize: 10.5, color: "#F0A46A", textTransform: "uppercase", letterSpacing: 1.4, marginTop: 3, fontWeight: 600 }}>Portal docente</div>
          </div>
        </div>
        <nav style={{ flex: 1, padding: "10px 10px", overflowY: "auto" }}>
          {NAV.map((n) => { const Icon = n.icon; const a = page === n.id; return (
            <button key={n.id} data-tour={"n-" + n.id} className={"menu-item"+(a?" activo":"")} onClick={() => { setPage(n.id); setMenu(false); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", marginBottom: 2, border: "none", borderRadius: 3, cursor: "pointer", background: a ? "rgba(255,255,255,.09)" : "transparent", color: a ? "#fff" : "#B8C2D3", fontSize: 13, fontWeight: a ? 600 : 400, fontFamily: "inherit", borderLeft: a ? "3px solid #D9641E" : "3px solid transparent", textAlign: "left" }}><Icon size={17} />{n.label}</button>
          ); })}
        </nav>
        {onVolver && <button onClick={onVolver} style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", border: "none", borderTop: "1px solid rgba(255,255,255,.08)", background: "transparent", color: "#FDBA74", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}><RefreshCw size={16} />Volver a administración</button>}
        <button onClick={salir} style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", border: "none", borderTop: "1px solid rgba(255,255,255,.08)", background: "transparent", color: "#FCA5A5", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}><LogOut size={16} />Cerrar sesión</button>
      </aside>
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header className="vidrio-barra barra-app" style={{ padding: "10px 20px", margin: 0, borderRadius: 0, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            {!escritorio && page !== "inicio" && <button onClick={() => history.back()} title="Atrás" aria-label="Atrás" className="boton-atras"><AtrasIcon size={20} /></button>}
            {!escritorio && <button onClick={() => setMenu(true)} aria-label="Abrir menú" title="Menú" className="boton-menu"><Menu size={22} /></button>}
            <h1 className="titulo-barra" style={{ fontSize: 18, fontWeight: 600, color: "#1B2A4A", margin: 0 }}>{NAV.find((n) => n.id === pagina)?.label}</h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {onVolver && <button className="boton-volver-admin" onClick={onVolver} title="Volver a administración" style={{ ...btnO, padding: "5px 10px", fontSize: 12, color: NAR, borderColor: "#FED7AA" }}>Administración</button>}
            <SelectorFondo />
            <BotonAyuda onClick={recorrido.abrir} />
            <button className="boton-refrescar" onClick={cargar} title="Actualizar" aria-label="Actualizar" style={{ background: "#fff", border: "1px solid #CDD3DC", borderRadius: 4, cursor: "pointer", padding: "5px 8px", display: "flex" }}><RefreshCw size={14} color="#64748B" /></button>
            <div className="hide-mobile" style={{ fontSize: 12, color: "#64748B", textAlign: "right" }}><div style={{ fontWeight: 700, color: "#1E293B" }}>{datos.maestro?.nombre || ""}</div><div>{session.user.email}</div></div>
          </div>
        </header>
        <div style={{ flex: 1, overflow: "auto", padding: 20 }}>{cargando ? <Vacio>Cargando…</Vacio> : pagina === "inicio" ? paginas[pagina] : <ModuloPagina key={pagina} item={NAV.find((n) => n.id === pagina)} grupo={{ label: "Portal docente", icon: Home }} texto={TEXTOS_DOCENTE[pagina]}>{paginas[pagina]}</ModuloPagina>}</div>
      </main>
      <Toast toast={toast} />
      {!cargando && modulos.listo && modulos.activo("marcas") && <VentanaMarcar maestroId={perfil.maestro_id} onMarcado={marcado} />}
      {!cargando && <Recorrido estado={recorrido} pasos={PASOS_DOCENTE.filter((p) => modulos.activo(p.modulo))} abrirMenu={setMenu} irA={setPage} />}
    </div>
  );
}

export function PantallaMensaje({ titulo, texto, onSalir }) {
  const marca = useMarca();
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "#F1F5F9", padding: 20 }}>
      <div style={{ ...card, maxWidth: 420, textAlign: "center" }}>
        <img src={marca.logoSrc} alt={marca.nombreO("Seeds")} style={{ width: 90, height: 90, objectFit: "contain" }} />
        <h2 style={{ fontSize: 17, color: "#1E293B", margin: "10px 0 6px" }}>{titulo}</h2>
        <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 16px" }}>{texto}</p>
        <button onClick={onSalir} style={btn()}><LogOut size={15} />Cerrar sesión</button>
      </div>
    </div>
  );
}

// ── Inicio ──
function InicioDocente({ datos, setPage, maestroId, avisar, marcas, versionMarcas }) {
  const activos = datos.alumnos.filter((a) => a.estado === "activo");
  const accesos = [
    { id: "asistencia", t: "Libreta de asistencia", d: "Pasa lista de hoy y revisa los días anteriores", icon: UserCheck },
    { id: "parte", t: "Parte mensual", d: "Asistencias e inasistencias del mes, en PDF o Excel", icon: FileText },
    { id: "bitacora", t: "Bitácora", d: "Escribe lo que hiciste en tu clase de hoy", icon: BookOpen },
    { id: "reporte", t: "Check list de la clase", d: "Llénalo al terminar cada clase", icon: ClipboardList },
    { id: "reflections", t: "Escribir reflection", d: "Anota el avance o la conducta de un alumno", icon: MessageSquare },
    { id: "solicitudes", t: "Hacer una solicitud", d: "Pide algo a administración", icon: Inbox },
  ];
  // Mismas tarjetas Soft UI que las categorías del panel de administración
  return (<div>
    <div className="nav-pagina" style={{ padding: 0 }}>
      <header className="nav-encabezado">
        <div className="nav-eyebrow"><Home size={14} />Portal docente · {datos.secciones.length} {datos.secciones.length === 1 ? "grupo" : "grupos"} · {activos.length} alumnos activos</div>
        <h2 className="nav-titulo">Hola, {(datos.maestro?.nombre || "").split(" ")[0]}</h2>
        <p className="nav-intro">Todo lo de tus clases en un solo lugar. Toca una tarjeta para entrar.</p>
      </header>
      {marcas && <MarcarEntradaSalida compacto maestroId={maestroId} avisar={avisar} irA={setPage} version={versionMarcas} />}
      <div className="nav-rejilla">
        {accesos.map((a, i) => { const Icon = a.icon; return (
          <button key={a.id} type="button" className="nav-tarjeta" onClick={() => setPage(a.id)}>
            <span className="nav-linea" aria-hidden="true" />
            <span className="nav-cabeza"><span className="nav-num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span><span className="nav-icono" aria-hidden="true"><Icon size={18} /></span></span>
            <span className="nav-nombre">{a.t}</span>
            <span className="nav-texto">{a.d}</span>
            <span className="nav-entrar">Entrar<span className="nav-flecha" aria-hidden="true">→</span></span>
          </button>
        ); })}
      </div>
    </div>
    <div style={card}>
      <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1E293B", margin: "0 0 10px" }}>Mis grupos</h3>
      {datos.secciones.length === 0 ? <Vacio>Aún no tienes grupos asignados. Pide a administración que te los asigne.</Vacio> :
        datos.secciones.map((s) => <div key={s.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #F1F5F9", fontSize: 13 }}>
          <div><strong>{s.nombre}</strong>{s.horario && <span style={{ color: "#94A3B8" }}> · {s.horario}</span>}</div>
          <span style={badge(NAR)}>{activos.filter((a) => a.seccion_id === s.id).length} alumnos</span>
        </div>)}
    </div>
  </div>);
}

// ── Mis grupos ──
function MisGrupos({ datos }) {
  const [sec, setSec] = useState(datos.secciones[0]?.id || "");
  const [busca, setBusca] = useState("");
  const alumnos = datos.alumnos.filter((a) => a.seccion_id === sec && a.estado === "activo" && a.nombre.toLowerCase().includes(busca.toLowerCase()));
  const s = datos.secciones.find((x) => x.id === sec);
  return (<div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
      <SelectorGrupo secciones={datos.secciones} value={sec} onChange={setSec} />
      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar alumno…" style={{ ...input, width: 220 }} />
    </div>
    {s && <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 12px" }}>{s.horario || "Sin horario"} · {alumnos.length} alumnos activos</p>}
    <div style={card}>
      {alumnos.length === 0 ? <Vacio>No hay alumnos en este grupo.</Vacio> : (
        <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ borderBottom: "2px solid #E2E8F0" }}>{["#", "Alumno", "Padre / encargado", "Teléfono", ""].map((h) => <th key={h} style={{ textAlign: "left", padding: "6px 8px", color: "#64748B", fontWeight: 600 }}>{h}</th>)}</tr></thead>
          <tbody>{alumnos.map((a, i) => { const p = datos.padres.find((x) => x.id === a.padre_id); const wa = waLink(p?.telefono); return (
            <tr key={a.id} style={{ borderBottom: "1px solid #F1F5F9" }}>
              <td style={{ padding: "8px", color: "#94A3B8" }}>{i + 1}</td>
              <td style={{ padding: "8px", fontWeight: 600 }}>{a.nombre}</td>
              <td style={{ padding: "8px" }}>{p?.nombre || "—"}</td>
              <td style={{ padding: "8px" }}>{p?.telefono || "—"}</td>
              <td style={{ padding: "8px", whiteSpace: "nowrap" }}>
                {wa && <a href={wa} target="_blank" rel="noreferrer" style={{ ...btnO, padding: "4px 10px", fontSize: 12, textDecoration: "none", color: "#059669", borderColor: "#A7F3D0" }}><Phone size={12} />WhatsApp</a>}
              </td>
            </tr>
          ); })}</tbody>
        </table></div>
      )}
    </div>
  </div>);
}

// ── Asistencia: libreta por clase ──
// Cada hoja es una clase (un día) de un grupo: la lista de alumnos con botones
// Presente / Ausente / Tarde / Permiso. Se pasa de hoja con ‹ › como la bitácora,
// y al final "+ Nueva" abre la hoja de la clase siguiente.
const ORDEN_ASIS = ["presente", "ausente", "tarde", "justificado"];
const fechaClase = (f) => { if (!f) return ""; const t = new Date(f + "T12:00:00").toLocaleDateString("es-HN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const diaAntes = (f) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() - 1); return d.toLocaleDateString("en-CA"); };

function Asistencia({ datos, maestroId, avisar, editable = true, nombres: nombresProp, docentesDe }) {
  const [verParte, setVerParte] = useState(false); // muestra el parte mensual del grupo
  const hoy = hoyISO();
  const [sec, setSec] = useState(datos.secciones[0]?.id || "");
  const [registros, setRegistros] = useState(null); // fecha -> { alumno_id: estado } (lo guardado)
  const [autores, setAutores] = useState({});        // fecha -> { alumno_id: { por, corrigio, t } } (quién marcó)
  const [nombres, setNombres] = useState(nombresProp || {}); // maestro_id -> nombre (compañeros del grupo)
  const [fecha, setFecha] = useState(hoy);           // hoja abierta
  const [fechaPag, setFechaPag] = useState(hoy);     // fecha elegida dentro de la hoja
  const [marcas, setMarcas] = useState({});          // alumno_id -> estado (lo que se ve)
  const [guardando, setGuardando] = useState(false);
  const [cerrada, setCerrada] = useState(true);      // se ve la portada de cuero
  const [abriendo, setAbriendo] = useState(false);
  const escritorio = window.innerWidth > 860;
  const { marcoRef, libroRef, pasarHoja, capa } = useVueltaHoja(escritorio);
  const s = datos.secciones.find((x) => x.id === sec);

  const cargar = useCallback(async () => {
    if (!sec) { setRegistros({}); return; }
    const todos = [];
    for (let desde = 0; ; desde += 1000) { // de 1000 en 1000 (límite de Supabase)
      let { data, error } = await supabase.from("asistencias").select("alumno_id,fecha,estado,maestro_id,actualizado_por,updated_at").eq("seccion_id", sec).order("fecha").order("alumno_id").range(desde, desde + 999);
      if (error && /column/i.test(error.message)) ({ data, error } = await supabase.from("asistencias").select("alumno_id,fecha,estado,maestro_id").eq("seccion_id", sec).order("fecha").order("alumno_id").range(desde, desde + 999));
      if (error) { avisar(mensajeError(error), "error"); setRegistros({}); return; }
      todos.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    const r = {}, au = {};
    todos.forEach((x) => {
      (r[x.fecha] = r[x.fecha] || {})[x.alumno_id] = x.estado;
      (au[x.fecha] = au[x.fecha] || {})[x.alumno_id] = { por: x.maestro_id, corrigio: x.actualizado_por && x.actualizado_por !== x.maestro_id ? x.actualizado_por : null, t: x.updated_at || "" };
    });
    setRegistros(r); setAutores(au);
    if (!editable) setFecha((f) => (r[f] ? f : Object.keys(r).sort().at(-1) || hoy));
  }, [sec]);
  useEffect(() => { setRegistros(null); cargar(); }, [cargar]);
  // Nombres de los compañeros que comparten grupo (el docente solo puede ver id y nombre)
  useEffect(() => { (async () => {
    if (nombresProp) { setNombres(nombresProp); return; }
    const n = { [maestroId]: datos.maestro?.nombre || "" };
    const { data } = await supabase.rpc("mis_companeros");
    (data || []).forEach((m) => { n[m.id] = m.nombre; });
    setNombres(n);
  })(); }, [maestroId, nombresProp]);

  const guardadoHoja = registros?.[fecha] || {};
  const autoresHoja = autores[fecha] || {};
  const primerNombre = (id) => String(nombres[id] || "otro docente").trim().split(/\s+/).filter((p) => !/^(mr|mrs|miss|ms|teacher)\.?$/i.test(p))[0] || "otro docente";
  const quien = (id) => (editable && id === maestroId ? "Tú" : primerNombre(id));
  // Cuántas marcas puso cada docente en esta clase
  const porDocente = {};
  Object.entries(autoresHoja).forEach(([aid, x]) => { if (guardadoHoja[aid] && x.por) porDocente[x.por] = (porDocente[x.por] || 0) + 1; });
  const docentesHoja = Object.keys(porDocente);
  const marcasDeOtros = Object.entries(autoresHoja).filter(([aid, x]) => guardadoHoja[aid] && ((x.por && x.por !== maestroId) || (x.corrigio && x.corrigio !== maestroId)));
  const nombresOtros = [...new Set(marcasDeOtros.flatMap(([, x]) => [x.por, x.corrigio]).filter((id) => id && id !== maestroId).map(primerNombre))];
  const varios = docentesHoja.length > 1 || (editable && docentesHoja.some((id) => id !== maestroId));
  useEffect(() => { setMarcas({ ...(registros?.[fecha] || {}) }); setFechaPag(fecha); }, [fecha, registros]);

  // Alumnos activos del grupo, y los que ya no están pero tienen marca ese día
  const alumnos = datos.alumnos.filter((a) => a.seccion_id === sec && (a.estado === "activo" || guardadoHoja[a.id]));
  const ids = [...new Set([...Object.keys(guardadoHoja), ...Object.keys(marcas)])];
  const cambios = fechaPag !== fecha || ids.some((id) => (guardadoHoja[id] || "") !== (marcas[id] || ""));
  const fechas = [...new Set([...Object.keys(registros || {}), fecha])].sort();
  const pos = fechas.indexOf(fecha);
  const enUltima = pos >= fechas.length - 1;
  const hojaGuardada = Object.keys(guardadoHoja).length > 0;
  const fechaNueva = () => { let f = hoy; while (registros?.[f]) f = diaAntes(f); return f; };

  const confirmarSalir = (texto) => !cambios || confirm(texto);
  // Ver lo que marcó el compañero: al tocar "Actualizar" o al volver a la ventana (si no hay cambios sin guardar)
  const [actualizando, setActualizando] = useState(false);
  const actualizar = async () => { if (!confirmarSalir("Tienes cambios sin guardar. ¿Actualizar y perderlos?")) return; setActualizando(true); await cargar(); setActualizando(false); };
  const sinCambiosRef = useRef(true); sinCambiosRef.current = !cambios;
  useEffect(() => {
    const alVolver = () => { if (document.visibilityState === "visible" && sinCambiosRef.current && !cerrada) cargar(); };
    document.addEventListener("visibilitychange", alVolver); window.addEventListener("focus", alVolver);
    return () => { document.removeEventListener("visibilitychange", alVolver); window.removeEventListener("focus", alVolver); };
  }, [cargar, cerrada]);
  const ir = (f, hacia) => {
    if (!f || f === fecha) return;
    if (!confirmarSalir("Esta clase tiene cambios sin guardar. ¿Pasar de hoja sin guardar?")) return;
    pasarHoja(hacia || (f > fecha ? "adelante" : "atras"));
    setFecha(f);
  };
  const cambiarGrupo = (v) => {
    if (!confirmarSalir("Tienes cambios sin guardar. ¿Cambiar de grupo sin guardar?")) return;
    pasarHoja("adelante");
    setSec(v); setFecha(hoy);
  };
  const marcar = (aid, est) => editable && setMarcas((m) => ({ ...m, [aid]: m[aid] === est ? "" : est }));
  const todosPresentes = () => setMarcas((m) => { const n = { ...m }; alumnos.forEach((a) => { if (!n[a.id]) n[a.id] = "presente"; }); return n; });

  const guardar = async () => {
    const destino = fechaPag;
    if (!destino) { avisar("Elige la fecha de la clase", "error"); return; }
    if (destino > hoy) { avisar("La fecha no puede ser futura", "error"); return; }
    if (destino !== fecha && registros?.[destino]) { avisar(`Ya hay asistencia el ${fechaClase(destino)}. Ábrela con ‹ › o elige otra fecha.`, "error"); return; }
    if (!Object.values(marcas).some(Boolean) && !hojaGuardada) { avisar("Marca la asistencia de al menos un alumno", "error"); return; }
    if (destino !== fecha && marcasDeOtros.length && !confirm(`Esta clase tiene marcas de ${nombresOtros.join(" y ")}. Si cambias la fecha, todas las marcas quedarán a tu nombre. ¿Continuar?`)) return;
    setGuardando(true);
    // ¿Otro docente cambió algo de esta clase mientras la tenías abierta?
    let actual = null;
    if (hojaGuardada || destino === fecha) {
      const { data: srv } = await supabase.from("asistencias").select("alumno_id,estado,maestro_id,actualizado_por").eq("seccion_id", sec).eq("fecha", fecha);
      actual = Object.fromEntries((srv || []).map((x) => [x.alumno_id, x]));
      const choques = ids.filter((aid) => (guardadoHoja[aid] || "") !== (marcas[aid] || "") && (actual[aid]?.estado || "") !== (guardadoHoja[aid] || "") && (actual[aid]?.estado || "") !== (marcas[aid] || ""));
      if (choques.length) {
        const det = choques.slice(0, 4).map((aid) => { const x = actual[aid]; const al = datos.alumnos.find((a) => a.id === aid)?.nombre || "un alumno"; return `• ${al}: ${x ? `${primerNombre(x.actualizado_por || x.maestro_id)} marcó ${ESTADOS_ASIS.find((e) => e.v === x.estado)?.l || x.estado}` : "otro docente quitó la marca"}`; }).join("\n");
        if (!confirm(`Mientras tenías la libreta abierta, otro docente cambió:\n${det}${choques.length > 4 ? `\n… y ${choques.length - 4} más` : ""}\n\n¿Guardar tus marcas encima?`)) { setGuardando(false); avisar("No se guardó. Toca Actualizar para ver lo que marcó tu compañero.", "error"); return; }
      }
    }
    // Solo se envía lo que cambió (para no pisar las marcas del compañero)
    const cambiadas = destino !== fecha ? Object.keys(marcas).filter((aid) => marcas[aid]) : ids.filter((aid) => marcas[aid] && (guardadoHoja[aid] || "") !== marcas[aid]);
    const poner = cambiadas.map((aid) => ({ id: `${sec}_${aid}_${destino}`, seccion_id: sec, alumno_id: aid, maestro_id: maestroId, actualizado_por: maestroId, fecha: destino, estado: marcas[aid] }));
    try {
      if (poner.length) {
        let { error } = await supabase.from("asistencias").upsert(poner, { onConflict: "seccion_id,alumno_id,fecha" });
        if (error && /actualizado_por/i.test(error.message)) ({ error } = await supabase.from("asistencias").upsert(poner.map(({ actualizado_por, ...x }) => x), { onConflict: "seccion_id,alumno_id,fecha" }));
        if (error) throw error;
      }
      if (destino !== fecha) { // se cambió la fecha: se quita lo de la fecha anterior
        if (hojaGuardada) { const { error } = await supabase.from("asistencias").delete().eq("seccion_id", sec).eq("fecha", fecha); if (error) throw error; }
      } else {
        for (const aid of Object.keys(guardadoHoja).filter((id) => !marcas[id])) {
          const { error } = await supabase.from("asistencias").delete().eq("seccion_id", sec).eq("alumno_id", aid).eq("fecha", fecha); if (error) throw error;
        }
      }
      avisar(destino !== fecha ? `✓ Asistencia guardada en ${fechaClase(destino)}` : "✓ Asistencia guardada");
      setFecha(destino);
      await cargar();
    } catch (e) { avisar("No se guardó: " + mensajeError(e), "error"); }
    setGuardando(false);
  };
  const borrarClase = async () => {
    if (!hojaGuardada) { setMarcas({}); return; }
    if (!confirm(marcasDeOtros.length
      ? `¿Borrar la asistencia del ${fechaClase(fecha)}?\n\nOjo: también se borran ${marcasDeOtros.length} ${marcasDeOtros.length === 1 ? "marca" : "marcas"} de ${nombresOtros.join(" y ")}.`
      : `¿Borrar la asistencia del ${fechaClase(fecha)}?`)) return;
    const { error } = await supabase.from("asistencias").delete().eq("seccion_id", sec).eq("fecha", fecha);
    if (error) { avisar("No se borró: " + mensajeError(error), "error"); return; }
    avisar("Clase borrada", "error");
    await cargar();
  };

  // ── Parte mensual del grupo (desde la libreta) ──
  if (verParte) return (<div>
    <div style={{ display: "flex", marginBottom: 14 }}>
      <button onClick={() => setVerParte(false)} style={btnO}><ChevronLeft size={14} />Volver a la libreta</button>
    </div>
    {editable
      ? <ParteMensualDocente datos={datos} avisar={avisar} seccionInicial={sec} />
      : <ParteMensual secciones={datos.secciones} alumnos={datos.alumnos} avisar={avisar} seccionInicial={sec} docentesDe={docentesDe} />}
  </div>);

  // ── Portada ──
  const abrir = () => {
    if (abriendo) return;
    setAbriendo(true);
    setTimeout(() => { setCerrada(false); setAbriendo(false); }, 720);
  };
  if (cerrada) return (<div>
    <style>{ESTILOS_LIBRO}</style>
    <PortadaCuero titulo="Libreta de asistencia" tono="naranja" nombre={datos.maestro?.nombre || ""} anio={new Date().getFullYear()} abriendo={abriendo} onAbrir={abrir}
      etiqueta={datos.secciones.length ? `Abrir libreta · ${datos.secciones.length} ${datos.secciones.length === 1 ? "grupo" : "grupos"}` : null} />
    {!datos.secciones.length && <div style={{ textAlign: "center", fontSize: 13, color: "#64748B", marginTop: 14 }}>Este docente no tiene grupos asignados.</div>}
    {datos.secciones.length > 0 && <div style={{ textAlign: "center", marginTop: 10 }}><button onClick={() => setVerParte(true)} style={btnO}><FileText size={14} />Ver parte mensual</button></div>}
  </div>);

  const cuenta = (e) => alumnos.filter((a) => marcas[a.id] === e).length;
  const sinMarcar = alumnos.filter((a) => !marcas[a.id]).length;
  const rotulo = { ...label, color: "#9A3412", textTransform: "uppercase", fontSize: 11, letterSpacing: 0.5 };
  const redondo = (deshab) => ({ ...btnO, width: 34, height: 34, padding: 0, justifyContent: "center", borderRadius: "50%", opacity: deshab ? 0.35 : 1, cursor: deshab ? "default" : "pointer" });

  // Hoja izquierda: la clase (fecha, grupo y resumen)
  const hojaIzq = (
    <div style={{ flex: escritorio ? "0 0 34%" : "none", minWidth: 0, background: "#FBF7EF", padding: "24px 20px", borderRight: escritorio ? "1px solid #E7DCC8" : "none", borderBottom: escritorio ? "none" : "1px solid #E7DCC8", display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 700, letterSpacing: 1, textTransform: "uppercase" }}>Libreta de asistencia · {datos.maestro?.nombre}</div>
        <div className="bt-titulo" style={{ fontSize: 32, marginTop: 6 }}>{fechaClase(fechaPag || fecha)}</div>
      </div>
      {editable && <div>
        <label style={rotulo}>Fecha de la clase *</label>
        <input type="date" required value={fechaPag} max={hoy} onChange={(e) => setFechaPag(e.target.value || fecha)} style={{ ...input, background: "#fff", fontWeight: 600 }} />
        {fechaPag !== fecha && <div style={{ fontSize: 11, color: "#9A3412", marginTop: 3 }}>Al guardar, esta clase quedará en la nueva fecha.</div>}
      </div>}
      <div>
        <label style={rotulo}>Grupo</label>
        <select value={sec} onChange={(e) => cambiarGrupo(e.target.value)} style={{ ...input, background: "#fff", cursor: "pointer", fontWeight: 600 }}>
          {datos.secciones.length === 0 && <option value="">Sin grupos asignados</option>}
          {datos.secciones.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select>
        {s?.horario && <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>{s.horario}</div>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {ORDEN_ASIS.map((v) => { const e = ESTADOS_ASIS.find((x) => x.v === v); return (
          <div key={v} style={{ background: "#fff", border: "1px solid #E7DCC8", borderLeft: `4px solid ${e.c}`, borderRadius: 8, padding: "6px 10px" }}>
            <div style={{ fontSize: 10, color: "#94A3B8", fontWeight: 700, textTransform: "uppercase" }}>{e.l}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: e.c }}>{cuenta(v)}</div>
          </div>
        ); })}
      </div>
      <div style={{ fontSize: 12, color: sinMarcar ? "#9A3412" : "#059669", fontWeight: 600 }}>{sinMarcar ? `Faltan ${sinMarcar} por marcar` : alumnos.length ? "✓ Todos marcados" : ""}</div>
      {docentesHoja.length > 0 && <div style={{ background: "#fff", border: "1px solid #E7DCC8", borderRadius: 8, padding: "8px 10px" }}>
        <div style={{ fontSize: 10, color: "#94A3B8", fontWeight: 700, textTransform: "uppercase", marginBottom: 4 }}>Marcaron esta clase</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{docentesHoja.sort((a, b) => porDocente[b] - porDocente[a]).map((id) => <span key={id} style={badge(id === maestroId && editable ? NAR : "#6366F1")}>{quien(id)} · {porDocente[id]}</span>)}</div>
      </div>}
      <div style={{ fontSize: 11, color: "#94A3B8" }}>{registros === null ? "Cargando…" : hojaGuardada ? `Clase ${pos + 1} de ${fechas.length}` : editable ? "Clase nueva (sin guardar)" : "Este grupo no tiene asistencia registrada."}</div>
    </div>
  );

  // Hoja derecha: la lista de alumnos con sus botones
  const hojaDer = (
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", background: "#FFFEF9" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "12px 16px", borderBottom: "2px solid #E7DCC8", background: "rgba(255,247,237,.9)", flexWrap: "wrap" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#9A3412", textTransform: "uppercase", letterSpacing: 0.5 }}>{alumnos.length} {alumnos.length === 1 ? "alumno" : "alumnos"}</div>
        <span style={{ flex: 1 }} />
        <button onClick={actualizar} disabled={actualizando} title="Ver lo último que marcaron" style={{ ...btnO, background: "#fff", padding: "6px 10px", fontSize: 12 }}><RefreshCw size={13} style={actualizando ? { animation: "spin 1s linear infinite" } : undefined} />Actualizar</button>
        {editable && alumnos.length > 0 && <button onClick={todosPresentes} disabled={!sinMarcar} style={{ ...btnO, background: "#fff", padding: "6px 12px", fontSize: 12, color: "#059669", borderColor: "#A7F3D0", fontWeight: 700, opacity: sinMarcar ? 1 : 0.5 }}><Check size={13} />Todos presentes</button>}
      </div>
      <div style={{ flex: 1, minHeight: escritorio ? 400 : 240 }}>
        {!editable && registros !== null && !hojaGuardada ? <Vacio>Este grupo todavía no tiene asistencia registrada.</Vacio> : alumnos.length === 0 ? <Vacio>No hay alumnos en este grupo.</Vacio> : alumnos.map((a, i) => {
          const actual = marcas[a.id] || ""; const cambiado = (guardadoHoja[a.id] || "") !== actual;
          return (
            <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 16px", borderBottom: "1px solid #EDE4D3", flexWrap: escritorio ? "nowrap" : "wrap", background: cambiado ? "rgba(254,243,199,.6)" : "transparent" }}>
              <div style={{ flex: 1, minWidth: 140, display: "flex", alignItems: "baseline", gap: 6 }}>
                <span style={{ color: "#94A3B8", fontSize: 11, width: 20 }}>{i + 1}.</span>
                <span style={{ fontWeight: 600, color: "#1E293B", fontSize: 14 }}>{a.nombre}</span>
                {a.estado !== "activo" && <span style={badge("#94A3B8")}>inactivo</span>}
                {varios && !cambiado && guardadoHoja[a.id] && autoresHoja[a.id]?.por && <span title={autoresHoja[a.id].corrigio ? `Marcó ${nombres[autoresHoja[a.id].por] || ""}; corrigió ${nombres[autoresHoja[a.id].corrigio] || ""}` : `Marcó ${nombres[autoresHoja[a.id].por] || ""}`} style={{ fontSize: 11, color: "#94A3B8", whiteSpace: "nowrap" }}>· {quien(autoresHoja[a.id].por)}{autoresHoja[a.id].corrigio ? ` → ${quien(autoresHoja[a.id].corrigio)}` : ""}</span>}
              </div>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {ORDEN_ASIS.map((v) => { const e = ESTADOS_ASIS.find((x) => x.v === v); const on = actual === v; return (
                  <button key={v} onClick={() => marcar(a.id, v)} disabled={!editable} title={!editable ? e.l : on ? "Toca otra vez para quitar" : e.l}
                    style={{ cursor: editable ? "pointer" : "default", opacity: !editable && !on ? 0.45 : 1, padding: "6px 11px", borderRadius: 20, border: `1.5px solid ${on ? e.c : "#E2E8F0"}`, background: on ? e.c : "#fff", color: on ? "#fff" : "#64748B", fontSize: 12, fontWeight: 700, fontFamily: "inherit", minWidth: 74 }}>{e.l}</button>
                ); })}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "10px 16px", background: "rgba(255,255,255,.85)", borderTop: "1px solid #E7DCC8", flexWrap: "wrap" }}>
        {editable ? <button onClick={borrarClase} style={{ ...btnO, color: "#DC2626", borderColor: "#FECACA", padding: "6px 10px", fontSize: 12 }}><Trash2 size={13} />{hojaGuardada ? "Borrar clase" : "Limpiar"}</button> : <span />}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button onClick={() => ir(fechas[pos - 1], "atras")} disabled={pos <= 0} title="Clase anterior" style={redondo(pos <= 0)}><ChevronLeft size={18} /></button>
          <span style={{ fontSize: 12, color: "#64748B", minWidth: 54, textAlign: "center" }}>{pos + 1} / {fechas.length}</span>
          {editable && enUltima && hojaGuardada
            ? <button onClick={() => ir(fechaNueva(), "adelante")} title="Clase nueva" style={{ ...btnO, height: 34, padding: "0 12px", borderRadius: 17, borderColor: NAR, color: NAR, fontWeight: 700 }}><Plus size={15} />Nueva<ChevronRight size={16} /></button>
            : <button onClick={() => ir(fechas[pos + 1], "adelante")} disabled={enUltima} title="Clase siguiente" style={redondo(enUltima)}><ChevronRight size={18} /></button>}
        </div>
        {editable ? <button onClick={guardar} disabled={guardando || !cambios} style={{ ...btn(), opacity: guardando || !cambios ? 0.5 : 1 }}><Save size={15} />{guardando ? "Guardando…" : cambios ? "Guardar" : "✓ Guardada"}</button> : <span />}
      </div>
    </div>
  );

  return (<div>
    <style>{ESTILOS_LIBRO}</style>
    <div style={{ display: "flex", marginBottom: 14 }}>
      <button onClick={() => { if (!confirmarSalir("Tienes cambios sin guardar. ¿Cerrar la libreta sin guardar?")) return; setMarcas({ ...guardadoHoja }); setFechaPag(fecha); setCerrada(true); }} style={btnO}><BookOpen size={14} />Cerrar (ver portada)</button>
      <span style={{ flex: 1 }} />
      <button onClick={() => { if (!confirmarSalir("Tienes cambios sin guardar. ¿Ver el parte mensual sin guardar?")) return; setVerParte(true); }} style={btnO}><FileText size={14} />Parte mensual</button>
    </div>
    <div ref={marcoRef} style={{ background: "#1E293B", borderRadius: 14, padding: escritorio ? 12 : 6, boxShadow: "0 24px 50px rgba(15,23,42,.25)", position: "relative", perspective: 2400 }}>
      {capa}
      <div ref={libroRef} style={{ display: "flex", flexDirection: escritorio ? "row" : "column", borderRadius: 8, overflow: "hidden", background: "#FFFEF9", position: "relative" }}>
        {hojaIzq}
        {escritorio && <div style={{ width: 18, background: "linear-gradient(to right, rgba(0,0,0,.12), rgba(0,0,0,0) 40%, rgba(0,0,0,0) 60%, rgba(0,0,0,.10))", flexShrink: 0 }} />}
        {hojaDer}
      </div>
    </div>
  </div>);
}

// ── Reflections ──
function Reflections({ datos, maestroId, avisar }) {
  const [sec, setSec] = useState(datos.secciones[0]?.id || "");
  const [alumno, setAlumno] = useState("");
  const [form, setForm] = useState({ categoria: CATEGORIAS_REFLECTION[0], texto: "", fecha: hoyISO() });
  const [lista, setLista] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const alumnos = datos.alumnos.filter((a) => a.seccion_id === sec && a.estado === "activo");
  const nombre = (id) => datos.alumnos.find((a) => a.id === id)?.nombre || "—";

  const cargar = useCallback(async () => {
    if (!sec) return;
    const { data, error } = await supabase.from("reflections").select("*").eq("seccion_id", sec).order("fecha", { ascending: false }).order("created_at", { ascending: false }).limit(200);
    if (error) { avisar(mensajeError(error), "error"); return; }
    setLista(data || []);
  }, [sec]);
  useEffect(() => { cargar(); setAlumno(""); }, [cargar]);

  const guardar = async () => {
    if (!alumno) { avisar("Elige el alumno", "error"); return; }
    if (!form.texto.trim()) { avisar("Escribe la reflection", "error"); return; }
    setGuardando(true);
    const { error } = await supabase.from("reflections").insert({ id: uid(), seccion_id: sec, alumno_id: alumno, maestro_id: maestroId, fecha: form.fecha, categoria: form.categoria, texto: form.texto.trim() });
    setGuardando(false);
    if (error) { avisar("No se guardó: " + mensajeError(error), "error"); return; }
    avisar("✓ Reflection guardada");
    setForm({ ...form, texto: "" });
    cargar();
  };
  const borrar = async (r) => {
    if (!confirm("¿Borrar esta reflection?")) return;
    const { error } = await supabase.from("reflections").delete().eq("id", r.id);
    if (error) { avisar(mensajeError(error), "error"); return; }
    cargar();
  };
  const visibles = alumno ? lista.filter((r) => r.alumno_id === alumno) : lista;

  return (<div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
      <SelectorGrupo secciones={datos.secciones} value={sec} onChange={setSec} />
    </div>
    <div style={card}>
      <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1E293B", margin: "0 0 12px" }}>Nueva reflection</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>
        <div><label style={label}>Alumno</label><select value={alumno} onChange={(e) => setAlumno(e.target.value)} style={{ ...input, cursor: "pointer" }}><option value="">Elige…</option>{alumnos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>
        <div><label style={label}>Tipo</label><select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} style={{ ...input, cursor: "pointer" }}>{CATEGORIAS_REFLECTION.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label style={label}>Fecha</label><input type="date" value={form.fecha} max={hoyISO()} onChange={(e) => setForm({ ...form, fecha: e.target.value })} style={input} /></div>
      </div>
      <div style={{ marginTop: 10 }}><label style={label}>Reflection</label><textarea value={form.texto} onChange={(e) => setForm({ ...form, texto: e.target.value })} rows={4} placeholder="Ej: Participó mucho en la actividad oral, mejoró su pronunciación…" style={{ ...input, resize: "vertical" }} /></div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}><button onClick={guardar} disabled={guardando} style={btn()}><Save size={15} />{guardando ? "Guardando…" : "Guardar"}</button></div>
    </div>
    <div style={card}>
      <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1E293B", margin: "0 0 8px" }}>{alumno ? `Reflections de ${nombre(alumno)}` : "Reflections del grupo"} <span style={{ fontWeight: 400, color: "#94A3B8", fontSize: 12 }}>({visibles.length})</span></h3>
      {visibles.length === 0 ? <Vacio>Todavía no hay reflections.</Vacio> : visibles.map((r) => (
        <div key={r.id} style={{ padding: "10px 0", borderBottom: "1px solid #F1F5F9" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ fontSize: 13 }}><strong>{nombre(r.alumno_id)}</strong> <span style={badge(NAR)}>{r.categoria || "General"}</span> <span style={{ fontSize: 11, color: "#94A3B8" }}>{fechaLarga(r.fecha)}</span></div>
            {r.maestro_id === maestroId && <button onClick={() => borrar(r)} title="Borrar" style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><Trash2 size={13} color="#EF4444" /></button>}
          </div>
          <div style={{ fontSize: 13, color: "#334155", marginTop: 4, whiteSpace: "pre-wrap" }}>{r.texto}</div>
        </div>
      ))}
    </div>
  </div>);
}



// ── Solicitudes (docente) ──
function SolicitudesDocente({ maestroId, avisar }) {
  const [form, setForm] = useState({ tipo: TIPOS_SOLICITUD[0], asunto: "", detalle: "" });
  const [lista, setLista] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("solicitudes").select("*").eq("maestro_id", maestroId).order("created_at", { ascending: false });
    if (error) { avisar(mensajeError(error), "error"); return; }
    setLista(data || []);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const enviar = async () => {
    if (!form.asunto.trim()) { avisar("Escribe el asunto", "error"); return; }
    setEnviando(true);
    const { error } = await supabase.from("solicitudes").insert({ id: uid(), maestro_id: maestroId, tipo: form.tipo, asunto: form.asunto.trim(), detalle: form.detalle.trim(), estado: "pendiente" });
    setEnviando(false);
    if (error) { avisar("No se envió: " + mensajeError(error), "error"); return; }
    avisar("✓ Solicitud enviada a administración");
    setForm({ tipo: TIPOS_SOLICITUD[0], asunto: "", detalle: "" });
    cargar();
  };
  const borrar = async (s) => {
    if (!confirm("¿Cancelar esta solicitud?")) return;
    const { error } = await supabase.from("solicitudes").delete().eq("id", s.id);
    if (error) { avisar(mensajeError(error), "error"); return; }
    cargar();
  };

  return (<div>
    <div style={card}>
      <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1E293B", margin: "0 0 12px" }}>Nueva solicitud a administración</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
        <div><label style={label}>Tipo</label><select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} style={{ ...input, cursor: "pointer" }}>{TIPOS_SOLICITUD.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label style={label}>Asunto</label><input value={form.asunto} onChange={(e) => setForm({ ...form, asunto: e.target.value })} maxLength={140} placeholder="Ej: Necesito marcadores para la pizarra" style={input} /></div>
      </div>
      <div style={{ marginTop: 10 }}><label style={label}>Detalle</label><textarea value={form.detalle} onChange={(e) => setForm({ ...form, detalle: e.target.value })} rows={3} style={{ ...input, resize: "vertical" }} /></div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}><button onClick={enviar} disabled={enviando} style={btn()}><Send size={15} />{enviando ? "Enviando…" : "Enviar"}</button></div>
    </div>
    <div style={card}>
      <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1E293B", margin: "0 0 8px" }}>Mis solicitudes</h3>
      {lista.length === 0 ? <Vacio>No has hecho solicitudes.</Vacio> : lista.map((s) => { const e = ESTADO_SOL[s.estado] || ESTADO_SOL.pendiente; return (
        <div key={s.id} style={{ padding: "10px 0", borderBottom: "1px solid #F1F5F9" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ fontSize: 13 }}><strong>{s.asunto}</strong> <span style={{ fontSize: 11, color: "#94A3B8" }}>· {s.tipo} · {new Date(s.created_at).toLocaleDateString("es-HN")}</span></div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <span style={badge(e.c)}>{e.l}</span>
              {s.estado === "pendiente" && <button onClick={() => borrar(s)} title="Cancelar" style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><Trash2 size={13} color="#EF4444" /></button>}
            </div>
          </div>
          {s.detalle && <div style={{ fontSize: 12, color: "#64748B", marginTop: 3, whiteSpace: "pre-wrap" }}>{s.detalle}</div>}
          {s.respuesta && <div style={{ fontSize: 12, color: "#1E293B", background: "#FFF7ED", borderLeft: `3px solid ${NAR}`, padding: "6px 10px", borderRadius: 6, marginTop: 6, whiteSpace: "pre-wrap" }}><strong>Administración:</strong> {s.respuesta}</div>}
        </div>
      ); })}
    </div>
  </div>);
}

// ════════════════════════════════════════════════════════════
//  ADMINISTRACIÓN: revisar lo que hacen los docentes
// ════════════════════════════════════════════════════════════
export function AdminDocentesPage({ data, showToast }) {
  const [tab, setTab] = useState("solicitudes");
  const [error, setError] = useState("");
  const props = { data, showToast, setError };
  const modulos = useModulos(true);
  const TABS = [
    { id: "solicitudes", label: "Solicitudes", icon: Inbox, modulo: "solicitudes" },
    { id: "marcas", label: "Entrada y salida", icon: Clock, modulo: "marcas" },
    { id: "asistencia", label: "Asistencia", icon: CheckSquare, modulo: "asistencia" },
    { id: "reflections", label: "Reflections", icon: MessageSquare, modulo: "reflections" },
    { id: "reportes", label: "Check list de clase", icon: ClipboardList, modulo: "reflections" },
    { id: "bitacoras", label: "Bitácoras", icon: BookOpen, modulo: "bitacoras" },
  ].filter((t) => modulos.activo(t.modulo));
  const tabVisible = TABS.some((t) => t.id === tab) ? tab : TABS[0]?.id;
  if (!TABS.length) return <div style={{ ...card, fontSize: 13, color: "#64748B" }}>No hay partes de Gestión curricular activas. Puede encenderlas en Configuración → Sistema y respaldos.</div>;
  return (<div>
    {error && (error.startsWith("Falta activar") ? <AvisoActivarModulo showToast={showToast} /> : <div style={{ ...card, background: "#FFF7ED", border: "1px solid #FDBA74", color: "#9A3412", fontSize: 13 }}>⚠ {error}</div>)}
    <div className="pestanas" role="tablist">
      {TABS.map((t) => <button key={t.id} onClick={() => setTab(t.id)} role="tab" aria-selected={tabVisible === t.id} className={"pestana"+((tabVisible === t.id)?" on":"")}><t.icon size={15} />{t.label}</button>)}
    </div>
    {tabVisible === "solicitudes" && <AdminSolicitudes {...props} />}
    {tabVisible === "marcas" && <AdminMarcas data={data} showToast={showToast} />}
    {tabVisible === "asistencia" && <AdminAsistencia {...props} />}
    {tabVisible === "reflections" && <AdminReflections {...props} />}
    {tabVisible === "reportes" && <AdminChecklist {...props} />}
    {tabVisible === "bitacoras" && <AdminBitacoras data={data} showToast={showToast} />}
  </div>);
}

const nombreMaestro = (data, id) => data.maestros.find((m) => m.id === id)?.nombre || "—";

function AdminSolicitudes({ data, showToast, setError }) {
  const [lista, setLista] = useState([]);
  const [filtro, setFiltro] = useState("abiertas");
  const [resp, setResp] = useState({});
  const cargar = useCallback(async () => {
    const { data: d, error } = await supabase.from("solicitudes").select("*").order("created_at", { ascending: false });
    if (error) { setError(mensajeError(error)); return; }
    setError(""); setLista(d || []);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const actualizar = async (s, estado) => {
    const respuesta = (resp[s.id] ?? s.respuesta ?? "").trim() || null;
    const { error } = await supabase.from("solicitudes").update({ estado, respuesta, respondido_at: new Date().toISOString() }).eq("id", s.id);
    if (error) { showToast("Error: " + mensajeError(error), "error"); return; }
    showToast("✓ Solicitud actualizada");
    cargar();
  };
  const visibles = lista.filter((s) => filtro === "todas" || (filtro === "abiertas" ? ["pendiente", "en_proceso"].includes(s.estado) : s.estado === filtro));
  const abiertas = lista.filter((s) => ["pendiente", "en_proceso"].includes(s.estado)).length;
  return (<div>
    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
      <select value={filtro} onChange={(e) => setFiltro(e.target.value)} style={{ ...input, width: 200, cursor: "pointer" }}>
        <option value="abiertas">Abiertas ({abiertas})</option>
        <option value="resuelta">Resueltas</option>
        <option value="rechazada">Rechazadas</option>
        <option value="todas">Todas ({lista.length})</option>
      </select>
      <button onClick={cargar} style={btnO}><RefreshCw size={13} />Actualizar</button>
    </div>
    {visibles.length === 0 ? <div style={card}><Vacio>No hay solicitudes {filtro === "abiertas" ? "abiertas" : ""}.</Vacio></div> : visibles.map((s) => { const e = ESTADO_SOL[s.estado] || ESTADO_SOL.pendiente; return (
      <div key={s.id} style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#1E293B" }}>{s.asunto}</div>
            <div style={{ fontSize: 12, color: "#64748B" }}>{nombreMaestro(data, s.maestro_id)} · {s.tipo} · {new Date(s.created_at).toLocaleString("es-HN", { dateStyle: "medium", timeStyle: "short" })}</div>
          </div>
          <span style={badge(e.c)}>{e.l}</span>
        </div>
        {s.detalle && <div style={{ fontSize: 13, color: "#334155", marginTop: 8, whiteSpace: "pre-wrap" }}>{s.detalle}</div>}
        <textarea value={resp[s.id] ?? s.respuesta ?? ""} onChange={(ev) => setResp({ ...resp, [s.id]: ev.target.value })} rows={2} placeholder="Respuesta para el docente (opcional)" style={{ ...input, resize: "vertical", marginTop: 10 }} />
        <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button onClick={() => actualizar(s, "en_proceso")} style={{ ...btnO, padding: "6px 12px", fontSize: 12 }}>En proceso</button>
          <button onClick={() => actualizar(s, "rechazada")} style={{ ...btnO, padding: "6px 12px", fontSize: 12, color: "#DC2626", borderColor: "#FECACA" }}><X size={12} />Rechazar</button>
          <button onClick={() => actualizar(s, "resuelta")} style={{ ...btn(), padding: "6px 14px", fontSize: 12 }}><Check size={12} />Resuelta</button>
        </div>
      </div>
    ); })}
  </div>);
}

// Tabla mensual de asistencia de un grupo (la usan administración y docentes)

// Administración: la libreta de cada docente (solo lectura, como la bitácora)
// o el parte mensual por grupo.
function ParteMensualDocente({ datos, avisar, seccionInicial }) {
  // Docentes de cada grupo (para el encabezado del parte), incluidos los compañeros
  const [porGrupo, setPorGrupo] = useState({});
  useEffect(() => { (async () => {
    const { data } = await supabase.rpc("companeros_por_grupo");
    const m = {}; (data || []).forEach((x) => { (m[x.seccion_id] = m[x.seccion_id] || []).push(x.nombre.trim()); });
    setPorGrupo(m);
  })(); }, []);
  return <ParteMensual secciones={datos.secciones} alumnos={datos.alumnos} avisar={avisar} seccionInicial={seccionInicial}
    docentesDe={(sid) => (porGrupo[sid] || [datos.maestro?.nombre || ""]).join(", ")} />;
}

function AdminAsistencia({ data, setError, showToast }) {
  const maestros = [...data.maestros].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const [vista, setVista] = useState("libreta");
  const [mid, setMid] = useState(maestros[0]?.id || "");
  const [conteo, setConteo] = useState({});
  useEffect(() => { (async () => {
    const { data: d, error } = await supabase.from("asistencias").select("seccion_id,fecha").order("fecha", { ascending: false }).limit(20000);
    if (error) return;
    // Clases con asistencia en los grupos de cada docente (en grupos compartidos
    // la clase cuenta para todos los docentes del grupo)
    const clases = new Map(); (d || []).forEach((r) => { const k = `${r.seccion_id}|${r.fecha}`; if (!clases.has(k)) clases.set(k, r); });
    const c = {};
    data.maestros.forEach((m) => {
      const mis = new Set(m.secciones_ids || []);
      const suyas = [...clases.values()].filter((r) => mis.has(r.seccion_id));
      if (suyas.length) c[m.id] = { n: suyas.length, ultima: suyas[0].fecha };
    });
    setConteo(c);
  })(); }, []);
  const maestro = data.maestros.find((m) => m.id === mid);
  const secciones = data.secciones.filter((s) => (maestro?.secciones_ids || []).includes(s.id));
  const nombresMaestros = useMemo(() => Object.fromEntries(data.maestros.map((m) => [m.id, m.nombre])), [data.maestros]);
  const tab = (a) => ({ ...btnO, background: a ? "#FFF7ED" : "#fff", color: a ? NAR : "#64748B", borderColor: a ? "#FDBA74" : "#D1D5DB", fontWeight: a ? 700 : 400 });
  return (<div>
    <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
      <button onClick={() => setVista("libreta")} style={tab(vista === "libreta")}><BookOpen size={14} />Libretas de los docentes</button>
      <button onClick={() => setVista("tabla")} style={tab(vista === "tabla")}><FileText size={14} />Parte mensual</button>
    </div>
    {vista === "tabla" ? <ParteMensual secciones={data.secciones.filter((s) => s.activa !== false)} alumnos={data.alumnos} avisar={showToast}
        docentesDe={(sid) => data.maestros.filter((m) => (m.secciones_ids || []).includes(sid)).map((m) => m.nombre.trim()).join(", ")} /> : (<>
      <div style={{ marginBottom: 14, maxWidth: 420 }}>
        <label style={label}>Docente</label>
        <ComboMaestros maestros={maestros} conteo={conteo} valor={mid} onElegir={setMid} unidad={["clase", "clases", "Sin clases registradas"]} />
      </div>
      {maestro
        ? <Asistencia key={mid} datos={{ maestro, secciones, alumnos: data.alumnos }} maestroId={mid} avisar={showToast} editable={false} nombres={nombresMaestros} docentesDe={(sid) => data.maestros.filter((m) => (m.secciones_ids || []).includes(sid)).map((m) => m.nombre.trim()).join(", ")} />
        : <div style={card}>No hay maestros registrados.</div>}
    </>)}
  </div>);
}

function AdminReflections({ data, setError }) {
  const [sec, setSec] = useState("");
  const [lista, setLista] = useState([]);
  useEffect(() => { (async () => {
    let q = supabase.from("reflections").select("*").order("fecha", { ascending: false }).limit(300);
    if (sec) q = q.eq("seccion_id", sec);
    const { data: d, error } = await q;
    if (error) { setError(mensajeError(error)); return; }
    setError(""); setLista(d || []);
  })(); }, [sec]);
  const alumno = (id) => data.alumnos.find((a) => a.id === id)?.nombre || "—";
  const grupo = (id) => data.secciones.find((s) => s.id === id)?.nombre || "—";
  return (<div>
    <div style={{ marginBottom: 12 }}>
      <select value={sec} onChange={(e) => setSec(e.target.value)} style={{ ...input, width: 240, cursor: "pointer" }}>
        <option value="">Todos los grupos</option>
        {data.secciones.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
    </div>
    <div style={card}>
      {lista.length === 0 ? <Vacio>No hay reflections.</Vacio> : lista.map((r) => (
        <div key={r.id} style={{ padding: "10px 0", borderBottom: "1px solid #F1F5F9" }}>
          <div style={{ fontSize: 13 }}><strong>{alumno(r.alumno_id)}</strong> <span style={{ color: "#94A3B8" }}>· {grupo(r.seccion_id)}</span> <span style={badge(NAR)}>{r.categoria || "General"}</span></div>
          <div style={{ fontSize: 11, color: "#94A3B8" }}>{fechaLarga(r.fecha)} · {nombreMaestro(data, r.maestro_id)}</div>
          <div style={{ fontSize: 13, color: "#334155", marginTop: 4, whiteSpace: "pre-wrap" }}>{r.texto}</div>
        </div>
      ))}
    </div>
  </div>);
}


// ════════════════════════════════════════════════════════════
//  ADMINISTRACIÓN: acceso de un maestro al portal (en la página Maestros)
// ════════════════════════════════════════════════════════════
const llamarApiDocentes = async (body) => {
  // Edge Function "docentes" en Supabase (supabase/functions/docentes)
  const { data, error } = await supabase.functions.invoke("docentes", { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch (e) { /* sin detalle */ }
    if (/Failed to send|fetch/i.test(msg)) msg = "No se pudo conectar con el servidor. Revisa tu internet.";
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
};

export function useAccesosDocentes() {
  const [perfiles, setPerfiles] = useState(null); // null = módulo no activado
  const recargar = useCallback(async () => {
    const { data, error } = await supabase.from("perfiles").select("user_id,maestro_id,email,rol").not("maestro_id", "is", null);
    setPerfiles(error ? null : data || []);
  }, []);
  useEffect(() => { recargar(); }, [recargar]);
  return { perfiles, recargar };
}

const TIPO_ACCESO = { docente: "Portal docente", marketing: "Marketing relacional", rrhh: "Recursos humanos" };
export function AccesoDocente({ maestro, perfiles, recargar, showToast }) {
  const [modal, setModal] = useState(null); // "crear" | "contrasena"
  const [form, setForm] = useState({ email: "", password: "", tipo: "docente" });
  const [ocupado, setOcupado] = useState(false);
  if (perfiles === null) return <span style={{ fontSize: 11, color: "#94A3B8" }}>—</span>;
  const acceso = perfiles.find((p) => p.maestro_id === maestro.id);
  const sugerirClave = () => "Seeds-" + Math.random().toString(36).slice(2, 6) + Math.floor(1000 + Math.random() * 9000);
  const abrir = (tipo) => { setForm({ email: maestro.email || "", password: sugerirClave(), tipo: "docente" }); setModal(tipo); };
  const enviar = async () => {
    setOcupado(true);
    try {
      let r;
      if (modal === "crear") {
        r = await llamarApiDocentes({ accion: "crear", maestro_id: maestro.id, email: form.email, password: form.password });
        // Acceso de Marketing relacional: la cuenta se crea igual y se le cambia el rol
        // Acceso de Recursos humanos (solo ver): igual, con el rol "rrhh"
        if ((form.tipo === "marketing" || form.tipo === "rrhh") && !r?.vinculado) {
          const { error: eR } = await supabase.from("perfiles").update({ rol: form.tipo }).eq("maestro_id", maestro.id).eq("rol", "docente");
          if (eR) throw new Error(`La cuenta se creó como docente, pero no se pudo pasar a ${TIPO_ACCESO[form.tipo]}: ${eR.message}. ¿Ya se ejecutó supabase/${form.tipo === "rrhh" ? "recursos_humanos" : "marketing_relacional"}.sql?`);
        }
      }
      else r = await llamarApiDocentes({ accion: "contrasena", maestro_id: maestro.id, password: form.password });
      showToast(r?.vinculado ? `✓ Cuenta de administración vinculada a ${maestro.nombre}. Recarga la página (Ctrl + Shift + R) y usa el botón “Vista docente” de arriba.` : modal === "crear" ? `✓ Acceso ${form.tipo !== "docente" ? "de " + TIPO_ACCESO[form.tipo] + " " : ""}creado para ${maestro.nombre}` : "✓ Contraseña cambiada");
      setModal(null); recargar();
    } catch (e) { showToast(e.message, "error"); }
    setOcupado(false);
  };
  const quitar = async () => {
    const esAdmin = acceso?.rol === "admin";
    if (!confirm(esAdmin ? `¿Desvincular ${acceso.email} de ${maestro.nombre}? La cuenta de administración sigue igual; solo deja de tener la vista docente.` : `¿Quitar el acceso de ${maestro.nombre}? Ya no podrá entrar al portal docente. Lo que registró (asistencia, reflections) se conserva.`)) return;
    try { await llamarApiDocentes({ accion: "quitar", maestro_id: maestro.id }); showToast("Acceso quitado", "error"); recargar(); }
    catch (e) { showToast(e.message, "error"); }
  };
  const copiar = () => { const t = `${TIPO_ACCESO[modal === "crear" ? form.tipo : acceso?.rol] || "Portal docente"} Seeds\n${window.location.origin}\nCorreo: ${modal === "crear" ? form.email : acceso?.email}\nContraseña: ${form.password}`; navigator.clipboard?.writeText(t).then(() => showToast("✓ Datos copiados para enviar al docente")).catch(() => {}); };

  return (<>
    {acceso ? (
      <div style={{ display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap" }}>
        <span title={acceso.email} style={badge(acceso.rol === "admin" ? "#7C3AED" : acceso.rol === "marketing" || acceso.rol === "rrhh" ? "#D9641E" : "#059669")}>{acceso.rol === "admin" ? "★ Admin · " : acceso.rol === "marketing" ? "♥ Marketing · " : acceso.rol === "rrhh" ? "👁 RR. HH. · " : "✓ "}{acceso.email}</span>
        {acceso.rol !== "admin" && <button onClick={() => abrir("contrasena")} title="Cambiar contraseña" style={{ background: "none", border: "none", cursor: "pointer", padding: 3 }}><KeyRound size={14} color="#64748B" /></button>}
        <button onClick={quitar} title="Quitar acceso" style={{ background: "none", border: "none", cursor: "pointer", padding: 3 }}><X size={14} color="#EF4444" /></button>
      </div>
    ) : (
      <button onClick={() => abrir("crear")} style={{ ...btnO, padding: "4px 10px", fontSize: 12, color: NAR, borderColor: "#FED7AA" }}><Plus size={12} />Dar acceso</button>
    )}
    {modal && <div onClick={() => setModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 150, padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "100%", maxWidth: 420, padding: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 4px", color: "#1E293B" }}>{modal === "crear" ? "Dar acceso al sistema" : "Cambiar contraseña"}</h3>
        <p style={{ fontSize: 12, color: "#64748B", margin: "0 0 14px" }}>{maestro.nombre}</p>
        {modal === "crear" && <div style={{ marginBottom: 12 }}><label style={label}>Tipo de acceso</label>
          <div style={{ display: "grid", gap: 6 }}>
            {[["docente", "Portal docente", "Sus grupos: asistencia, bitácora, reflections, solicitudes."], ["marketing", "Marketing relacional", "Alumnos dados de baja y encuestas a las familias. Si tiene grupos, también ve su portal docente. Sin cobros ni finanzas."], ["rrhh", "Recursos humanos (solo ver)", "Solo ve gráficas: entrada y salida de docentes, quién pasa lista y resultados de Marketing. No puede cambiar nada. Sin cobros, finanzas ni salarios."]].map(([v, t, d]) => (
              <label key={v} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 10px", border: "1px solid " + (form.tipo === v ? "#EAB28C" : "#E2E8F0"), background: form.tipo === v ? "#FFF8F2" : "#fff", borderRadius: 8, cursor: "pointer", fontSize: 13 }}>
                <input type="radio" name="tipo-acceso" checked={form.tipo === v} onChange={() => setForm({ ...form, tipo: v })} style={{ accentColor: NAR, marginTop: 3 }} />
                <span><b style={{ color: "#1E293B" }}>{t}</b><span style={{ display: "block", fontSize: 11.5, color: "#64748B" }}>{d}</span></span>
              </label>
            ))}
          </div></div>}
        {modal === "crear" && <div style={{ marginBottom: 12 }}><label style={label}>Correo</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={input} placeholder="docente@correo.com" /></div>}
        <div style={{ marginBottom: 6 }}><label style={label}>Contraseña {modal === "crear" ? "temporal" : "nueva"}</label><input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} style={input} /></div>
        <p style={{ fontSize: 11, color: "#94A3B8", margin: "0 0 14px" }}>Mínimo 8 caracteres. Copia los datos y envíaselos al docente por WhatsApp.{modal === "crear" && " Si el correo es de una cuenta de administración, no se crea otra: se vincula y esa persona usa el botón “Vista docente” (la contraseña de aquí se ignora)."}</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button onClick={copiar} style={btnO}>Copiar datos</button>
          <button onClick={() => setModal(null)} style={btnO}>Cancelar</button>
          <button onClick={enviar} disabled={ocupado} style={{ ...btn(), opacity: ocupado ? 0.6 : 1 }}>{ocupado ? "Guardando…" : modal === "crear" ? "Crear acceso" : "Cambiar"}</button>
        </div>
      </div>
    </div>}
  </>);
}

// ════════════════════════════════════════════════════════════
//  ADMINISTRACIÓN (Inicio): alumnos activos sin asistencia en 2 meses
// ════════════════════════════════════════════════════════════
const DIAS_SIN_ASISTENCIA = 60;
const leerIgnorados = () => { try { return JSON.parse(localStorage.getItem("seeds_inactividad_ignorados")) || {}; } catch (e) { return {}; } };
// Lo que se ignora se guarda en la base de datos (alertas_ignoradas): lo ven todas las cuentas de administración

export function AlertasInactividad({ data, loadData, showToast }) {
  const [regs, setRegs] = useState(null); // null = sin datos (módulo no activo o cargando)
  const [ultimas, setUltimas] = useState({}); // alumno_id -> última fecha que asistió (de cualquier época)
  const [ignorados, setIgnorados] = useState(leerIgnorados);
  useEffect(() => { cargarIgnorados().then(setIgnorados); }, []);
  const [ocupado, setOcupado] = useState(null);
  const desde = new Date(Date.now() - DIAS_SIN_ASISTENCIA * 86400000).toLocaleDateString("en-CA");

  useEffect(() => { (async () => {
    // Se lee por páginas: la base devuelve máximo 1000 filas por consulta
    const todas = [];
    for (let i = 0; i < 20; i++) {
      const { data: d, error } = await supabase.from("asistencias").select("seccion_id,alumno_id,fecha,estado").gte("fecha", desde).order("fecha").range(i * 1000, i * 1000 + 999);
      if (error) { setRegs(null); return; }
      todas.push(...(d || []));
      if (!d || d.length < 1000) break;
    }
    setRegs(todas);
  })(); }, [desde]);

  const hoyMs = Date.now();
  const gruposConLista = new Set((regs || []).map((r) => r.seccion_id));
  const asistio = new Set((regs || []).filter((r) => r.estado === "presente" || r.estado === "tarde").map((r) => r.alumno_id));
  const faltas = {};
  (regs || []).filter((r) => r.estado === "ausente").forEach((r) => { faltas[r.alumno_id] = (faltas[r.alumno_id] || 0) + 1; });
  // Alumnos activos, matriculados hace más de 2 meses, sin beca, que el docente
  // marcó ausente al menos 2 veces y que no asistieron ninguna vez en 2 meses
  // (si la casilla quedó en blanco no se cuenta como falta)
  const candidatos = regs ? data.alumnos.filter((a) =>
    a.estado === "activo" && a.beca !== true &&
    gruposConLista.has(a.seccion_id) && !asistio.has(a.id) && (faltas[a.id] || 0) >= 2 &&
    (!a.fecha_ingreso || a.fecha_ingreso <= desde) &&
    !(ignorados[a.id] && ignorados[a.id] > hoyMs)
  ) : [];
  const claveCand = candidatos.map((a) => a.id).join(",");

  // Última vez que asistió cada uno (puede ser antes de los 2 meses)
  useEffect(() => { (async () => {
    if (!claveCand) return;
    const { data: d } = await supabase.from("asistencias").select("alumno_id,fecha").in("alumno_id", claveCand.split(",")).in("estado", ["presente", "tarde"]).order("fecha", { ascending: false }).limit(1000);
    const m = {};
    (d || []).forEach((r) => { if (!m[r.alumno_id]) m[r.alumno_id] = r.fecha; });
    setUltimas(m);
  })(); }, [claveCand]);

  if (!regs || candidatos.length === 0) return null;

  const grupo = (id) => data.secciones.find((s) => s.id === id)?.nombre || "—";
  const pendientes = (aid) => data.facturas.filter((f) => f.alumno_id === aid && (f.tipo_factura || "cobro") === "cobro" && (f.estado === "pendiente" || f.estado === "parcial")).length;
  const inactivar = async (a) => {
    if (!confirm(`¿Pasar a ${a.nombre} a INACTIVO?\n\nYa no se le crearán cobros nuevos. Sus cobros pendientes y su historial se conservan. Puedes reactivarlo en Matrícula cuando quieras.`)) return;
    setOcupado(a.id);
    const { error } = await supabase.from("alumnos").update({ estado: "inactivo" }).eq("id", a.id);
    setOcupado(null);
    if (error) { showToast("Error: " + mensajeError(error), "error"); return; }
    showToast(`✓ ${a.nombre} pasó a inactivo`);
    loadData();
  };
  const ignorar = (a) => {
    const hasta = hoyMs + 30 * 86400000;
    setIgnorados((p) => ({ ...p, [a.id]: hasta }));
    ignorarAlerta(a.id, hasta).then((err) => { if (err) showToast("No se pudo guardar en la base de datos; solo quedó en este navegador", "error"); });
  };
  const th = { textAlign: "left", padding: "8px 10px", fontSize: 11, color: "#9A3412", textTransform: "uppercase", letterSpacing: 0.4, borderBottom: "1px solid #FED7AA" };
  const td = { padding: "10px", borderBottom: "1px solid #FFEDD5", fontSize: 13, verticalAlign: "middle" };

  return (
    <div style={{ ...card, padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "14px 18px", background: "#FFF7ED" }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: "#9A3412" }}>⚠ Alumnos que llevan 2 meses sin asistir ({candidatos.length})</div>
        <div style={{ fontSize: 12, color: "#9A3412", marginTop: 2 }}>Según las libretas de asistencia de los docentes. Te sugerimos pasarlos a inactivo para no seguir generándoles cobros.</div>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={th}>Alumno</th><th style={th}>Grupo</th><th style={th}>Última asistencia</th><th style={th}>Sugerencia</th></tr></thead>
          <tbody>{candidatos.map((a) => { const u = ultimas[a.id]; const p = pendientes(a.id); return (
            <tr key={a.id}>
              <td style={{ ...td, fontWeight: 700, color: "#1E293B" }}>{a.nombre}{p > 0 && <div style={{ fontSize: 11, fontWeight: 400, color: "#DC2626" }}>{p} {p === 1 ? "cobro pendiente" : "cobros pendientes"}</div>}</td>
              <td style={td}><span style={badge(NAR)}>{grupo(a.seccion_id)}</span></td>
              <td style={{ ...td, color: "#64748B" }}>{u ? fechaLarga(u) : "Nunca ha asistido"}<div style={{ fontSize: 11, color: "#DC2626" }}>{faltas[a.id]} faltas en 2 meses</div></td>
              <td style={{ ...td, whiteSpace: "nowrap" }}>
                <button onClick={() => inactivar(a)} disabled={ocupado === a.id} style={{ ...btn(), padding: "6px 12px", fontSize: 12, opacity: ocupado === a.id ? 0.6 : 1 }}>Pasar a inactivo</button>
                <button onClick={() => ignorar(a)} title="No mostrar por 30 días" style={{ ...btnO, padding: "5px 10px", fontSize: 12, marginLeft: 6 }}>Sigue activo</button>
              </td>
            </tr>
          ); })}</tbody>
        </table>
      </div>
    </div>
  );
}
