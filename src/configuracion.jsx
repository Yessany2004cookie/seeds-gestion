// ════════════════════════════════════════════════════════════
//  CONFIGURACIÓN
//  - Desplegable: bloque que se abre y se cierra (título, frase corta,
//    estado a la derecha). Ordena Configuración sin emojis.
//  - UsuariosPermisosPage: Configuración → Usuarios y permisos. Para cada
//    cuenta se elige el tipo de acceso y, con "Acceso por permisos", qué
//    módulos y qué pantallas de cada módulo puede ver.
//
//  Cómo se guarda (supabase/permisos_usuarios.sql):
//    perfiles.rol = "personal" y perfiles.permisos = {"cobros.facturas", …}
//    La clave es <módulo>.<pantalla>. La base de datos solo deja leer y
//    cambiar los datos de los módulos marcados (tiene_permiso()).
//    Administración completa (rol "admin") ve todo, como siempre.
//    Nadie puede cambiar sus propios permisos.
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useMemo } from "react";
import { supabase } from "./supabaseClient";
import { btn, btnO } from "./estilo";
import {
  ChevronDown, Search, ShieldCheck, Lock, Info, Check, Minus, RotateCcw, KeyRound,
} from "lucide-react";
import "./configuracion.css";

// Grupo del menú → clave del módulo en los permisos
export const CLAVE_GRUPO = {
  inicio: "inicio", escuela: "escuela", marketing_g: "marketing", rrhh_g: "rrhh",
  cobros: "cobros", finanzas_g: "finanzas", contab_g: "contabilidad",
};
export const clavePermiso = (grupoId, paginaId) => (CLAVE_GRUPO[grupoId] || grupoId) + "." + paginaId;

// Tipos de acceso que se pueden elegir
export const TIPOS = [
  { id: "admin", nombre: "Administración completa", corto: "Administración completa", texto: "Ve y cambia todo, incluida Configuración y los permisos de los demás." },
  { id: "personal", nombre: "Acceso por permisos", corto: "Acceso por permisos", texto: "Solo ve los módulos y las pantallas que usted marque abajo. Configuración queda fuera." },
  { id: "docente", nombre: "Portal docente", corto: "Portal docente", texto: "Solo su portal de maestro: sus grupos, asistencia, bitácoras y solicitudes.", maestro: true },
  { id: "marketing", nombre: "Marketing relacional", corto: "Marketing", texto: "Su propio espacio de Marketing: encuestas, bienvenidas, bajas y página web.", maestro: true },
  { id: "rrhh", nombre: "Recursos humanos (solo ver)", corto: "Recursos humanos", texto: "Solo el tablero de Recursos humanos, sin poder cambiar nada.", maestro: true },
];
const tipoDe = (id) => TIPOS.find((t) => t.id === id);

// ── Bloque desplegable ──
export function Desplegable({ icono: Icono, titulo, texto, estado, abierto: abiertoIni = false, children, id }) {
  const [abierto, setAbierto] = useState(abiertoIni);
  return (
    <section className={"cf-desp" + (abierto ? " abierto" : "")} id={id}>
      <button type="button" className="cf-desp-cabeza" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
        {Icono && <span className="cf-desp-icono"><Icono size={18} /></span>}
        <span className="cf-desp-textos">
          <span className="cf-desp-titulo">{titulo}</span>
          {texto && <span className="cf-desp-frase">{texto}</span>}
        </span>
        {estado && <span className="cf-desp-estado">{estado}</span>}
        <ChevronDown size={18} className="cf-desp-flecha" aria-hidden />
      </button>
      {abierto && <div className="cf-desp-cuerpo">{children}</div>}
    </section>
  );
}

// Encabezado de cada página de Configuración
export function CabeceraConfig({ titulo, texto }) {
  return (
    <header className="cf-cabecera">
      <div className="cf-eyebrow">Configuración</div>
      <h2 className="cf-titulo">{titulo}</h2>
      {texto && <p className="cf-intro">{texto}</p>}
    </header>
  );
}

// Casilla con tres estados (marcada, a medias, vacía)
function Casilla({ estado, onClick, etiqueta, disabled }) {
  return (
    <button type="button" role="checkbox" aria-checked={estado === "mitad" ? "mixed" : estado === "si"} aria-label={etiqueta}
      disabled={disabled} onClick={onClick} className={"cf-casilla " + estado}>
      {estado === "si" ? <Check size={13} strokeWidth={3} /> : estado === "mitad" ? <Minus size={13} strokeWidth={3} /> : null}
    </button>
  );
}

// Checklist de módulos → pestañas. Cada módulo se marca completo o se abre
// (flecha) para marcar pestaña por pestaña. Empiezan abiertos.
function ArbolPermisos({ grupos, marcados, onCambiar, bloqueado }) {
  const [cerrados, setCerrados] = useState({});
  const set = new Set(marcados);
  const cambiar = (claves, poner) => {
    if (bloqueado) return;
    const n = new Set(marcados);
    claves.forEach((c) => (poner ? n.add(c) : n.delete(c)));
    onCambiar([...n]);
  };
  return (
    <div className={"cf-arbol" + (bloqueado ? " bloqueado" : "")}>
      {grupos.map((g) => {
        const claves = g.items.map((it) => clavePermiso(g.id, it.id));
        const n = claves.filter((c) => set.has(c)).length;
        const estado = n === 0 ? "no" : n === claves.length ? "si" : "mitad";
        const abierto = !cerrados[g.id];
        const GIcon = g.icon;
        return (
          <div key={g.id} className={"cf-mod" + (abierto ? " abierto" : "") + (n ? " con" : "")}>
            <div className="cf-mod-fila">
              <Casilla estado={estado} disabled={bloqueado} etiqueta={"Todo " + (g.label || "Inicio")} onClick={() => cambiar(claves, estado !== "si")} />
              <button type="button" className="cf-mod-nombre" onClick={() => setCerrados({ ...cerrados, [g.id]: abierto })} aria-expanded={abierto}>
                {GIcon && <GIcon size={15} className="cf-mod-icono" />}
                <span className="cf-mod-txt">{g.label || "Inicio"}</span>
                <span className="cf-mod-cuenta">{n} de {claves.length}</span>
                <ChevronDown size={16} className="cf-desp-flecha" aria-hidden />
              </button>
            </div>
            {abierto && (
              <div className="cf-paginas">
                {g.items.map((it) => {
                  const c = clavePermiso(g.id, it.id);
                  const on = set.has(c);
                  return (
                    <label key={it.id} className={"cf-pant" + (on ? " on" : "")}>
                      <Casilla estado={on ? "si" : "no"} disabled={bloqueado} etiqueta={it.label} onClick={() => cambiar([c], !on)} />
                      <span onClick={() => cambiar([c], !on)}>{it.label}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const nombreDe = (u) => u.maestro || (u.email || "").split("@")[0] || "Cuenta sin nombre";
const iniciales = (s) => s.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "?";
const fechaCorta = (f) => (f ? new Date(f).toLocaleDateString("es-HN", { day: "numeric", month: "short", year: "numeric" }) : "nunca");

// Resumen de lo que tiene marcado una cuenta
function resumenPermisos(permisos, grupos) {
  const set = new Set(permisos || []);
  const mods = grupos.filter((g) => g.items.some((it) => set.has(clavePermiso(g.id, it.id))));
  const pant = grupos.reduce((s, g) => s + g.items.filter((it) => set.has(clavePermiso(g.id, it.id))).length, 0);
  if (!pant) return "Todavía sin pantallas";
  return `${mods.length} ${mods.length === 1 ? "módulo" : "módulos"} · ${pant} ${pant === 1 ? "pantalla" : "pantallas"}`;
}

// Lo que se marca por defecto según el acceso que ya tiene la cuenta
const clavesDe = (grupos, modulo) => grupos.filter((g) => !modulo || clavePermiso(g.id, "x").startsWith(modulo + ".")).flatMap((g) => g.items.map((it) => clavePermiso(g.id, it.id)));
const mismaLista = (a, b) => [...a].sort().join() === [...b].sort().join();

// ── Editor de una cuenta: la checklist es lo principal ──
// - "Acceso completo" encendido → administración completa (todo marcado).
// - Si no, lo marcado es lo que verá (Acceso por permisos).
// - Un maestro sin nada marcado queda solo con su portal docente.
// - Marketing (Nayeli) y Recursos humanos conservan su espacio propio
//   mientras lo marcado sea exactamente lo de su área.
function EditorUsuario({ u, grupos, esYo, onGuardado, showToast }) {
  const todas = clavesDe(grupos);
  const inicial = u.rol === "personal" ? (u.permisos || []) : u.rol === "marketing" ? clavesDe(grupos, "marketing") : u.rol === "rrhh" ? clavesDe(grupos, "rrhh") : u.rol === "admin" ? todas : [];
  const [completo, setCompleto] = useState(u.rol === "admin");
  const [marcados, setMarcados] = useState(inicial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (esYo) return (
    <div className="cf-nota"><Lock size={15} /><span>Es su propia cuenta y tiene acceso completo. Para que nadie se quite el acceso por error, sus permisos solo los puede cambiar otra persona con administración completa.</span></div>
  );

  // Qué tipo de acceso resulta de lo marcado
  const destino = () => {
    if (completo) return "admin";
    if (!marcados.length) return u.maestro_id ? (u.rol === "marketing" || u.rol === "rrhh" ? u.rol : "docente") : null;
    if (u.rol === "marketing" && mismaLista(marcados, clavesDe(grupos, "marketing"))) return "marketing";
    if (u.rol === "rrhh" && mismaLista(marcados, clavesDe(grupos, "rrhh"))) return "rrhh";
    return "personal";
  };
  const rolNuevo = destino();
  const cambio = completo !== (u.rol === "admin") || (!completo && !mismaLista(marcados, inicial));
  const nPant = completo ? todas.length : marcados.length;

  const guardar = async () => {
    setError("");
    if (!rolNuevo) { setError("Marque al menos una pestaña o encienda «Acceso completo»."); return; }
    if (rolNuevo === "admin" && u.rol !== "admin" && !confirm(`${nombreDe(u)} podrá ver y cambiar todo, incluidos los permisos de los demás. ¿Continuar?`)) return;
    if (u.rol === "admin" && rolNuevo !== "admin" && !confirm(`${nombreDe(u)} dejará de tener acceso completo y solo verá lo marcado. ¿Continuar?`)) return;
    setBusy(true);
    const { error: e } = await supabase.rpc("permisos_guardar", { p_user: u.user_id, p_rol: rolNuevo, p_permisos: rolNuevo === "personal" ? marcados : null });
    setBusy(false);
    if (e) { setError(e.message?.includes("permisos_guardar") ? "Falta activar los permisos en la base de datos (supabase/permisos_usuarios.sql)." : e.message); return; }
    showToast(`Permisos de ${nombreDe(u)} guardados`);
    onGuardado();
  };

  const aviso = completo ? "Verá y cambiará todo, incluida Configuración y los permisos de los demás."
    : !marcados.length ? (u.maestro_id ? (u.rol === "marketing" ? "Sin pestañas marcadas: sigue entrando a su espacio de Marketing." : u.rol === "rrhh" ? "Sin pestañas marcadas: sigue con su tablero de Recursos humanos (solo ver)." : "Sin pestañas marcadas: solo entra a su portal docente.") : "Marque las pestañas que esta persona puede ver.")
    : rolNuevo === "marketing" ? "Sigue entrando a su espacio de Marketing con todas sus pestañas."
    : rolNuevo === "rrhh" ? "Sigue con su tablero de Recursos humanos (solo ver)."
    : `Verá solo lo marcado: ${nPant} ${nPant === 1 ? "pestaña" : "pestañas"}.${u.maestro_id ? " Como también es maestro, conserva su portal docente." : ""}`;

  return (
    <div className="cf-editor">
      <div className="cf-arbol-cabeza">
        <div>
          <div className="cf-etiqueta">Módulos y pestañas que puede ver</div>
          <p className="cf-ayuda">Marque un módulo completo o solo las pestañas que necesita.</p>
        </div>
        <div className="cf-acciones-mini">
          <button type="button" className="cf-btn-texto" disabled={completo} onClick={() => setMarcados(todas)}>Marcar todo</button>
          <button type="button" className="cf-btn-texto" disabled={completo} onClick={() => setMarcados([])}>Quitar todo</button>
        </div>
      </div>

      <label className={"cf-completo" + (completo ? " on" : "")}>
        <button type="button" role="switch" aria-checked={completo} onClick={() => setCompleto(!completo)} className="cf-switch"><span /></button>
        <span><strong>Acceso completo (administración)</strong><span className="cf-ayuda" style={{ display: "block", margin: "2px 0 0" }}>Ve todo, incluida Configuración. Apáguelo para elegir con la lista.</span></span>
      </label>

      <ArbolPermisos grupos={grupos} marcados={completo ? todas : marcados} onCambiar={setMarcados} bloqueado={completo} />

      <div className={"cf-nota" + (rolNuevo ? " suave" : " alerta")}><Info size={15} /><span>{aviso}{!completo && " Configuración queda solo para administración completa."}</span></div>

      {error && <div className="cf-error" role="alert">{error}</div>}
      <div className="cf-pie">
        <button type="button" style={btnO} className="cf-secundario" disabled={!cambio || busy} onClick={() => { setCompleto(u.rol === "admin"); setMarcados(inicial); setError(""); }}><RotateCcw size={14} />Deshacer cambios</button>
        <button type="button" style={{ ...btn(), opacity: !cambio || busy ? 0.6 : 1 }} disabled={!cambio || busy} onClick={guardar}><Check size={15} />{busy ? "Guardando…" : "Guardar permisos"}</button>
      </div>
    </div>
  );
}

// ── Página: Usuarios y permisos ──
export function UsuariosPermisosPage({ grupos, session, showToast, demo }) {
  const [lista, setLista] = useState(null); // null cargando | [] | {falta:true}
  const [buscar, setBuscar] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [abierto, setAbierto] = useState(null);
  const cargar = async () => {
    if (demo) { setLista(demo); return; }
    const { data, error } = await supabase.rpc("usuarios_lista");
    setLista(error ? { falta: true, msg: error.message } : data || []);
  };
  useEffect(() => { cargar(); }, []); // eslint-disable-line

  const cuentas = Array.isArray(lista) ? lista : [];
  const visibles = useMemo(() => cuentas.filter((u) => {
    if (filtro !== "todos" && (u.rol || "sin") !== filtro) return false;
    const q = buscar.trim().toLowerCase();
    return !q || (nombreDe(u) + " " + (u.email || "")).toLowerCase().includes(q);
  }), [cuentas, filtro, buscar]);
  const cuenta = (r) => cuentas.filter((u) => (u.rol || "sin") === r).length;

  return (
    <div className="cf-pagina">
      <CabeceraConfig titulo="Usuarios y permisos" texto="Toque una persona y marque en la lista qué módulos y qué pestañas de cada módulo puede ver. La base de datos no le deja ver ni cambiar nada más." />

      <div className="cf-resumen">
        {[["admin", "Administración completa"], ["personal", "Acceso por permisos"], ["docente", "Portal docente"], ["sin", "Sin acceso"]].map(([k, t]) => (
          <button key={k} type="button" className={"cf-kpi" + (filtro === k ? " on" : "")} onClick={() => setFiltro(filtro === k ? "todos" : k)}>
            <span className="cf-kpi-num">{Array.isArray(lista) ? cuenta(k) : "–"}</span>
            <span className="cf-kpi-txt">{t}</span>
          </button>
        ))}
      </div>

      <div className="cf-barra">
        <div className="cf-buscar"><Search size={15} aria-hidden /><input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre o correo" aria-label="Buscar cuenta" /></div>
        <div className="cf-select cf-filtro">
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por tipo de acceso">
            <option value="todos">Todos los tipos de acceso</option>
            {TIPOS.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            <option value="sin">Sin acceso</option>
          </select>
          <ChevronDown size={16} aria-hidden />
        </div>
      </div>

      {lista === null ? <div className="cf-vacio">Cargando cuentas…</div>
        : lista.falta ? <div className="cf-nota alerta"><Info size={15} /><span>Para usar esta pantalla falta activar los permisos en la base de datos: pegue <strong>supabase/permisos_usuarios.sql</strong> en Supabase → SQL Editor y presione Run. Mientras tanto todo sigue funcionando como antes.</span></div>
        : visibles.length === 0 ? <div className="cf-vacio">No hay cuentas con ese filtro.</div>
        : <div className="cf-usuarios">
          {visibles.map((u) => {
            const esYo = u.user_id === session?.user?.id;
            const t = tipoDe(u.rol);
            const ab = abierto === u.user_id;
            return (
              <section key={u.user_id} className={"cf-usuario" + (ab ? " abierto" : "")}>
                <button type="button" className="cf-usuario-cabeza" onClick={() => setAbierto(ab ? null : u.user_id)} aria-expanded={ab}>
                  <span className="cf-avatar">{iniciales(nombreDe(u))}</span>
                  <span className="cf-usuario-datos">
                    <span className="cf-usuario-nombre">{nombreDe(u)}{esYo && <span className="cf-yo">Usted</span>}</span>
                    <span className="cf-usuario-correo">{u.email}</span>
                  </span>
                  <span className="cf-usuario-acceso">
                    <span className={"cf-insignia " + (u.rol || "sin")}>{t ? t.corto : "Sin acceso"}</span>
                    <span className="cf-usuario-detalle">{u.rol === "personal" ? resumenPermisos(u.permisos, grupos) : "Último ingreso: " + fechaCorta(u.ultimo_ingreso)}</span>
                  </span>
                  <ChevronDown size={18} className="cf-desp-flecha" aria-hidden />
                </button>
                {ab && <div className="cf-usuario-cuerpo"><EditorUsuario key={(u.rol || "") + (u.permisos || []).join()} u={u} grupos={grupos} esYo={esYo} showToast={showToast} onGuardado={async () => { await cargar(); }} /></div>}
              </section>
            );
          })}
        </div>}

      <Desplegable icono={KeyRound} titulo="¿Cómo agregar una cuenta nueva?" texto="Maestros, secretaría u otra persona del equipo.">
        <ol className="cf-pasos">
          <li><strong>Si es maestro:</strong> en Escuela y alumnado → Maestros → <em>Dar acceso</em>. Se crea su cuenta con portal docente y luego aquí puede cambiarle el tipo de acceso.</li>
          <li><strong>Si no es maestro</strong> (por ejemplo secretaría): en supabase.com → su proyecto → Authentication → Users → <em>Add user</em>, con su correo y una contraseña.</li>
          <li>La cuenta aparece en esta lista como <strong>Sin acceso</strong>. Ábrala, marque en la lista lo que puede ver y guarde.</li>
        </ol>
      </Desplegable>
      <Desplegable icono={ShieldCheck} titulo="Cómo se protege la información" texto="Qué pasa cuando una persona no tiene un módulo.">
        <ul className="cf-pasos">
          <li>El módulo no aparece en su menú y la base de datos tampoco le entrega esos datos, aunque intente entrar por otro camino.</li>
          <li>Inicio muestra el resumen del mes, por eso incluye datos de cobros y gastos: márquelo solo a quien deba verlos.</li>
          <li>Nadie puede cambiar sus propios permisos y Configuración es solo para administración completa.</li>
          <li>Los permisos se aplican la próxima vez que la persona abra o refresque el sistema.</li>
        </ul>
      </Desplegable>
    </div>
  );
}

