// ════════════════════════════════════════════════════════════
//  MATRÍCULA: pasar alumnos a otra sección (cambio de sección)
//
//  - Se abre desde Matrícula (botón de arriba o el de cada alumno) y
//    desde la tarjeta de cada sección (Sucursales y secciones).
//  - Solo cambia la sección del alumno (y si se pide, su precio
//    especial). El alumno sigue ACTIVO: no cuenta como baja ni crea
//    encuesta de deserción, y no cuenta como «se sumó».
//  - Los cobros ya creados no cambian. Desde el próximo cobro se usa la
//    mensualidad de la sección nueva (o su precio especial / beca).
//  - Con supabase/cambios_seccion.sql la base de datos guarda el
//    historial (fecha, de qué sección a cuál, mensualidad antes y
//    después, motivo). Sin ese SQL el cambio igual se hace, sin historial.
// ════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, Check, ArrowRight, ArrowLeftRight, History } from "lucide-react";
import { supabase } from "./supabaseClient";
import { maestrosDe } from "./seccionDetalle";
import "./maestroEditar.css";
import "./cambioSeccion.css";

const num = (v) => Number(v) || 0;
const lps = (v) => `L ${Math.round(num(v)).toLocaleString("en-US")}`;
const hoy = () => new Date().toLocaleDateString("en-CA");
const fechaC = (f) => (f ? new Date(String(f).slice(0, 10) + "T12:00:00").toLocaleDateString("es-HN", { day: "2-digit", month: "short", year: "numeric" }) : "");
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
export const MOTIVOS_CAMBIO = ["Cambio de nivel", "Horario", "Lo pidió el padre", "Reorganización de grupos", "Otro"];

// Mensualidad que paga el alumno en una sección (misma regla que los cobros)
export const mensualidadEn = (al, sec, precio = al?.monto_personalizado) =>
  al?.beca ? 0 : num(precio) > 0 ? num(precio) : num(sec?.mensualidad);

// ── Historial guardado en la BD ──
export function useCambiosSeccion() {
  const [lista, setLista] = useState(null); // null = cargando, false = falta activar en la BD
  const recargar = useCallback(async () => {
    const { data, error } = await supabase.from("cambios_seccion").select("*").order("fecha", { ascending: false }).order("created_at", { ascending: false });
    setLista(error ? false : data || []);
  }, []);
  useEffect(() => { recargar(); }, [recargar]);
  return { lista, recargar };
}

// Alumnos que llegaron a su sección actual por un cambio (no son «nuevos» del grupo)
export const movidosA = (cambios, alumnos) => {
  const s = new Set();
  (cambios || []).forEach((c) => { const a = alumnos.find((x) => x.id === c.alumno_id); if (a && a.seccion_id === c.a_seccion_id) s.add(a.id); });
  return s;
};

export function BotonCambiarSeccion({ onClick, texto = "Cambiar de sección", solo = false }) {
  return (
    <button type="button" className={`cs-boton${solo ? " solo" : ""}`} onClick={onClick} title="Pasar a otra sección (no cuenta como baja)">
      <ArrowLeftRight size={13} />{!solo && texto}
    </button>
  );
}

export function VentanaCambioSeccion({ data, alumno, seccion, onCerrar, onHecho, showToast }) {
  const activas = data.secciones.filter((s) => s.activa !== false);
  const [desde, setDesde] = useState(alumno?.seccion_id || seccion || "");
  const [elegidos, setElegidos] = useState(alumno ? [alumno.id] : []);
  const [hacia, setHacia] = useState("");
  const [precio, setPrecio] = useState("mantener"); // precio especial: mantener | grupo
  const [fecha, setFecha] = useState(hoy());
  const [motivo, setMotivo] = useState("");
  const [otro, setOtro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const guardando = useRef(false);
  useEffect(() => {
    const esc = (e) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);

  const secDe = (id) => data.secciones.find((s) => s.id === id);
  const sDesde = secDe(desde), sHacia = secDe(hacia);
  const delGrupo = data.alumnos.filter((a) => a.seccion_id === desde && a.estado === "activo").sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const lista = data.alumnos.filter((a) => elegidos.includes(a.id));
  const tog = (id) => setElegidos(elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id]);
  const todos = delGrupo.length > 0 && delGrupo.every((a) => elegidos.includes(a.id));

  const conEspecial = lista.filter((a) => !a.beca && num(a.monto_personalizado) > 0);
  const cambioPrecio = sHacia && sDesde && num(sHacia.mensualidad) !== num(sDesde.mensualidad);
  const nuevoPrecio = (a) => (precio === "grupo" ? 0 : a.monto_personalizado);
  const filas = useMemo(() => lista.map((a) => {
    const antes = mensualidadEn(a, secDe(a.seccion_id));
    const despues = sHacia ? mensualidadEn(a, sHacia, nuevoPrecio(a)) : antes;
    const pend = data.facturas.filter((f) => f.alumno_id === a.id && (f.tipo_factura || "cobro") === "cobro" && (f.estado === "pendiente" || f.estado === "parcial"));
    return { a, antes, despues, pend };
  }), [lista, sHacia, precio, data.facturas]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambian = filas.filter((f) => f.antes !== f.despues);
  const conPend = filas.filter((f) => f.pend.length > 0);
  const mesActual = MESES[new Date().getMonth()];

  const motivoFinal = motivo === "Otro" ? (otro.trim() || "Otro") : motivo;
  const listo = lista.length > 0 && hacia && hacia !== desde;

  const guardar = async () => {
    if (guardando.current || !listo) return;
    guardando.current = true; setOcupado(true);
    const ids = lista.map((a) => a.id);
    const p = conEspecial.length && precio === "grupo" ? 0 : null;
    try {
      const { error } = await supabase.rpc("cambiar_seccion", { p_alumnos: ids, p_seccion: hacia, p_motivo: motivoFinal || null, p_fecha: fecha || null, p_precio: p });
      let sinHistorial = false;
      if (error) {
        // El SQL aún no está en la BD: se cambia igual, sin historial
        if (!/cambiar_seccion|function|PGRST202/i.test(error.message + " " + (error.code || ""))) throw error;
        sinHistorial = true;
        for (const a of lista) {
          const cambios = { seccion_id: hacia };
          if (p === 0 && !a.beca) cambios.monto_personalizado = 0;
          const { error: e2 } = await supabase.from("alumnos").update(cambios).eq("id", a.id);
          if (e2) throw e2;
        }
      }
      const n = lista.length;
      showToast && showToast(`${n === 1 ? lista[0].nombre + " pasó" : n + " alumnos pasaron"} a ${sHacia?.nombre?.trim()}${sinHistorial ? " (sin historial: falta activar en la base de datos)" : ""}`);
      await onHecho?.();
      onCerrar();
    } catch (e) {
      showToast && showToast("Error: " + e.message, "error");
    } finally { guardando.current = false; setOcupado(false); }
  };

  return (
    <div className="me-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="me-ventana cs-ventana" role="dialog" aria-modal="true" aria-label="Cambiar de sección">
        <div className="me-cab">
          <div>
            <h3>Cambiar de sección</h3>
            <p>El alumno sigue activo: no cuenta como baja ni como alumno nuevo.</p>
          </div>
          <button type="button" className="me-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={17} /></button>
        </div>
        <div className="me-cuerpo">
          <div className="me-bloque">
            <h4>1. ¿De qué sección?</h4>
            <div className="me-campo">
              <select className="cs-select" value={desde} onChange={(e) => { setDesde(e.target.value); setElegidos([]); if (e.target.value === hacia) setHacia(""); }}>
                <option value="">Elegir sección…</option>
                {activas.map((s) => <option key={s.id} value={s.id}>{s.nombre.trim()} · {data.alumnos.filter((a) => a.seccion_id === s.id && a.estado === "activo").length} alumnos</option>)}
              </select>
            </div>
            {desde && (<>
              <div className="cs-fila-tit">
                <span className="me-sub">Alumnos a pasar</span>
                {delGrupo.length > 1 && <button type="button" className="me-ver-mas" onClick={() => setElegidos(todos ? [] : delGrupo.map((a) => a.id))}>{todos ? "Quitar todos" : "Marcar todos"}</button>}
              </div>
              {delGrupo.length === 0 ? <div className="me-nota">Esta sección no tiene alumnos activos.</div> : (
                <div className="me-chips">
                  {delGrupo.map((a) => (
                    <button key={a.id} type="button" className={`me-chip${elegidos.includes(a.id) ? " si" : ""}`} onClick={() => tog(a.id)} aria-pressed={elegidos.includes(a.id)}>
                      {elegidos.includes(a.id) && <Check size={13} />}{a.nombre}
                    </button>
                  ))}
                </div>
              )}
            </>)}
          </div>

          <div className="me-bloque">
            <h4>2. ¿A qué sección pasa?</h4>
            <div className="cs-destinos">
              {activas.filter((s) => s.id !== desde).map((s) => {
                const n = data.alumnos.filter((a) => a.seccion_id === s.id && a.estado === "activo").length;
                const m = maestrosDe(data, s.id);
                return (
                  <button key={s.id} type="button" className={`cs-destino${hacia === s.id ? " si" : ""}`} onClick={() => setHacia(s.id)} aria-pressed={hacia === s.id}>
                    <span className="cs-d-nom">{hacia === s.id && <Check size={13} />}{s.nombre.trim()}{s.pausada === true && <span className="sp-mini">⏸ en pausa</span>}</span>
                    <span className="cs-d-det">{[s.horario, m.length ? m.join(", ") : null, `${n} alumnos`].filter(Boolean).join(" · ")}</span>
                    <span className="cs-d-precio me-cifra">{lps(s.mensualidad)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {listo && (
            <div className="me-bloque">
              <h4>3. Mensualidad</h4>
              {conEspecial.length > 0 && cambioPrecio && (
                <div className="cs-opciones">
                  <div className="me-nota" style={{ marginTop: 0 }}>{conEspecial.length === 1 ? `${conEspecial[0].nombre} tiene precio especial (${lps(conEspecial[0].monto_personalizado)}).` : `${conEspecial.length} alumnos tienen precio especial.`} ¿Qué hacemos?</div>
                  <div className="me-chips" style={{ marginTop: 8 }}>
                    <button type="button" className={`me-chip${precio === "mantener" ? " si" : ""}`} onClick={() => setPrecio("mantener")}>{precio === "mantener" && <Check size={13} />}Mantener su precio especial</button>
                    <button type="button" className={`me-chip${precio === "grupo" ? " si" : ""}`} onClick={() => setPrecio("grupo")}>{precio === "grupo" && <Check size={13} />}Cobrar el precio del grupo nuevo</button>
                  </div>
                </div>
              )}
              <table className="cs-tabla">
                <thead><tr><th>Alumno</th><th className="n">Antes</th><th></th><th className="n">Desde ahora</th></tr></thead>
                <tbody>
                  {filas.map(({ a, antes, despues }) => (
                    <tr key={a.id}>
                      <td>{a.nombre}{a.beca && <span className="cs-eti">beca</span>}</td>
                      <td className="n me-cifra">{a.beca ? "Beca" : lps(antes)}</td>
                      <td className="cs-flecha"><ArrowRight size={13} /></td>
                      <td className={`n me-cifra${despues > antes ? " sube" : despues < antes ? " baja" : ""}`}>{a.beca ? "Beca" : lps(despues)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {cambian.length > 0
                ? <div className="me-cambio">La mensualidad cambia para {cambian.length === 1 ? cambian[0].a.nombre : `${cambian.length} alumnos`}. Se cobra así desde el próximo cobro que se cree.</div>
                : <div className="me-nota">La mensualidad queda igual.</div>}
              {conPend.length > 0 && (
                <div className="me-nota">
                  Cobros ya creados que <b>no cambian</b> (se cobran como están):{" "}
                  {conPend.map((f) => `${f.a.nombre}: ${f.pend.map((x) => `${x.mes_correspondiente} ${lps(x.saldo > 0 && x.estado === "parcial" ? x.saldo : x.monto_total)}`).join(", ")}`).join(" · ")}
                  {conPend.some((f) => f.pend.some((x) => x.mes_correspondiente === mesActual)) && cambian.length > 0 ? ". Si quiere que el cobro de este mes ya vaya con el precio nuevo, anule ese cobro y créelo otra vez." : "."}
                </div>
              )}
            </div>
          )}

          {listo && (
            <div className="me-bloque">
              <h4>4. Fecha y motivo <small className="cs-opc">(opcional)</small></h4>
              <div className="me-rejilla">
                <div className="me-campo">
                  <label>Fecha del cambio</label>
                  <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
                </div>
              </div>
              <div className="me-chips" style={{ marginTop: 10 }}>
                {MOTIVOS_CAMBIO.map((m) => (
                  <button key={m} type="button" className={`me-chip${motivo === m ? " si" : ""}`} onClick={() => setMotivo(motivo === m ? "" : m)}>{motivo === m && <Check size={13} />}{m}</button>
                ))}
              </div>
              {motivo === "Otro" && <div className="me-campo" style={{ marginTop: 8 }}><input value={otro} onChange={(e) => setOtro(e.target.value)} placeholder="Escriba el motivo" /></div>}
              <div className="me-nota">La asistencia anterior se queda en la libreta del grupo de antes; desde hoy aparece en la libreta del grupo nuevo.</div>
            </div>
          )}
        </div>
        <div className="me-pie">
          <div className="me-pie-der">
            <button type="button" className="me-btn me-btn-gris" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="me-btn me-btn-naranja" onClick={guardar} disabled={!listo || ocupado}>
              {ocupado ? "Guardando…" : lista.length > 1 ? `Pasar ${lista.length} alumnos` : "Pasar de sección"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Historial en Matrícula ──
export function HistorialCambios({ data, cambios, filterSec }) {
  const [verTodo, setVerTodo] = useState(false);
  if (!Array.isArray(cambios)) return null;
  const lista = cambios.filter((c) => !filterSec || c.de_seccion_id === filterSec || c.a_seccion_id === filterSec);
  if (lista.length === 0) return null;
  const nom = (id, guardado) => data.secciones.find((s) => s.id === id)?.nombre?.trim() || guardado || "—";
  const alumno = (id) => data.alumnos.find((a) => a.id === id)?.nombre || "—";
  const ver = verTodo ? lista : lista.slice(0, 5);
  return (
    <div className="cs-hist">
      <div className="cs-hist-cab">
        <h4><History size={15} />Cambios de sección</h4>
        <span>{lista.length} {lista.length === 1 ? "cambio" : "cambios"} · no cuentan como baja ni como alumno nuevo</span>
      </div>
      <div className="cs-hist-env">
        <table className="cs-tabla">
          <thead><tr><th>Fecha</th><th>Alumno</th><th>De</th><th></th><th>A</th><th className="n">Mensualidad</th><th>Motivo</th></tr></thead>
          <tbody>
            {ver.map((c) => {
              const a = num(c.mensualidad_antes), d = num(c.mensualidad_despues);
              return (
                <tr key={c.id}>
                  <td className="cs-nw">{fechaC(c.fecha)}</td>
                  <td>{alumno(c.alumno_id)}</td>
                  <td>{nom(c.de_seccion_id, c.de_seccion)}</td>
                  <td className="cs-flecha"><ArrowRight size={12} /></td>
                  <td><b>{nom(c.a_seccion_id, c.a_seccion)}</b></td>
                  <td className="n me-cifra cs-nw">{a === d ? lps(d) : <>{lps(a)} → <span className={d > a ? "sube" : "baja"}>{lps(d)}</span></>}</td>
                  <td className="cs-suave">{c.motivo || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {lista.length > 5 && <button type="button" className="me-ver-mas" onClick={() => setVerTodo(!verTodo)}>{verTodo ? "Ver menos" : `Ver los ${lista.length}`}</button>}
    </div>
  );
}
