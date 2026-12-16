// ════════════════════════════════════════════════════════════
//  SECCIONES EN PAUSA (Escuela y alumnado → Secciones)
//
//  - Botón «Pausar» en cada tarjeta: pide el motivo (obligatorio) y
//    desde qué fecha. Botón «Reactivar» cuando ya está en pausa.
//  - La tarjeta sigue visible y muestra siempre «En pausa» y el motivo.
//  - Mientras está en pausa (desde el mes de la pausa hasta el mes
//    anterior a la reactivación):
//      · no se le crean cobros de mensualidad,
//      · el salario del maestro por ese grupo no se cuenta en la planilla,
//      · no entra al reparto de gastos de operación (mantenimiento,
//        Disney, sueldos de oficina) en «Rentabilidad del grupo»,
//      · sus alumnos no salen en «alumnos sin cobro del mes».
//  - Los alumnos siguen ACTIVOS: no cuentan como baja ni reciben encuesta.
//  - Cobros ya creados no se tocan, salvo que al pausar se marque
//    «Anular los cobros pendientes» (solo los que no tienen ningún pago).
//  - BD: supabase/secciones_pausa.sql (columnas en secciones + historial
//    secciones_pausas + funciones pausar_seccion / reactivar_seccion).
// ════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from "react";
import { X, Check, Pause, Play, History } from "lucide-react";
import { supabase } from "./supabaseClient";
import { pausadaHoy } from "./pausaReglas";
import "./maestroEditar.css";
import "./seccionPausa.css";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const num = (v) => Number(v) || 0;
const lps = (v) => `L ${Math.round(num(v)).toLocaleString("en-US")}`;
const hoy = () => new Date().toLocaleDateString("en-CA");
const fechaC = (f) => (f ? new Date(String(f).slice(0, 10) + "T12:00:00").toLocaleDateString("es-HN", { day: "2-digit", month: "short", year: "numeric" }) : "");
const clave = (anio, mesIdx) => `${anio}-${String(mesIdx + 1).padStart(2, "0")}`;
const mesDe = (f) => { const [y, m] = String(f || "").split("-").map(Number); return y && m ? `${MESES[m - 1]} ${y}` : ""; };
export const MOTIVOS_PAUSA = ["Vacaciones", "Pocos alumnos", "Sin maestro", "Cambio de horario", "Otro"];

// Reglas (fuera del componente para que resumenMes.js las use sin cargar la ventana)
export { periodosPausa, pausadaEnMes, pausadaHoy, pausadaEnMesNombre } from "./pausaReglas";

// ── Botón y franja en la tarjeta ──
export function BotonPausa({ seccion, onClick }) {
  const p = pausadaHoy(seccion);
  return (
    <button type="button" className={`sp-boton${p ? " reactivar" : ""}`} onClick={onClick} title={p ? "Volver a activar la sección" : "Poner la sección en pausa"}>
      {p ? <Play size={12} /> : <Pause size={12} />}{p ? "Reactivar" : "Pausar"}
    </button>
  );
}

export function FranjaPausa({ seccion }) {
  if (!pausadaHoy(seccion)) return null;
  return (
    <div className="sp-franja" role="status">
      <div className="sp-franja-tit"><Pause size={13} />En pausa{seccion.pausa_desde ? ` desde ${fechaC(seccion.pausa_desde)}` : ""}</div>
      <div className="sp-franja-mot"><b>Motivo:</b> {seccion.pausa_motivo || "—"}</div>
      <div className="sp-franja-nota">No genera cobros ni gastos y no entra al reparto de gastos de operación.</div>
    </div>
  );
}

// ── Ventana para pausar o reactivar ──
export function VentanaPausa({ data, seccion, pausas, onCerrar, onHecho, showToast }) {
  const enPausa = pausadaHoy(seccion);
  const [fecha, setFecha] = useState(hoy());
  const [motivo, setMotivo] = useState("");
  const [detalle, setDetalle] = useState("");
  const [anularPend, setAnularPend] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const guardando = useRef(false);
  useEffect(() => {
    const esc = (e) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);

  const nombre = String(seccion.nombre || "").trim();
  const alumnos = data.alumnos.filter((a) => a.seccion_id === seccion.id && a.estado === "activo");
  const idsAl = new Set(alumnos.map((a) => a.id));
  const maestros = (data.maestros || []).filter((m) => Array.isArray(m.secciones_ids) && m.secciones_ids.includes(seccion.id));
  const k = String(fecha || "").slice(0, 7);
  const anioF = (f) => num(f.anio_correspondiente) || num(String(f.fecha_emision || "").slice(0, 4));
  const conPago = new Set(data.facturas.filter((f) => f.tipo_factura === "comprobante" && f.estado !== "anulada" && f.cobro_id).map((f) => f.cobro_id));
  // Cobros pendientes (sin ningún pago) de los meses en pausa
  const pendientes = enPausa ? [] : data.facturas.filter((f) => (f.tipo_factura || "cobro") === "cobro" && f.estado === "pendiente" && idsAl.has(f.alumno_id)
    && !conPago.has(f.id) && num(f.abono) === 0 && MESES.indexOf(f.mes_correspondiente) >= 0 && clave(anioF(f), MESES.indexOf(f.mes_correspondiente)) >= k);
  const textoMotivo = [motivo === "Otro" ? "" : motivo, detalle.trim()].filter(Boolean).join(": ");
  // Finanzas: no se tocan meses antes de noviembre 2026
  const FECHA_MIN = "2026-11-01";
  const fechaOk = !!fecha && fecha >= FECHA_MIN && (!enPausa || fecha >= String(seccion.pausa_desde || FECHA_MIN));
  const listo = enPausa ? fechaOk : fechaOk && textoMotivo.length > 0;
  const historial = (Array.isArray(pausas) ? pausas.filter((p) => p.seccion_id === seccion.id) : [])
    .sort((a, b) => String(b.desde).localeCompare(String(a.desde)) || String(b.created_at || "").localeCompare(String(a.created_at || "")));

  const guardar = async () => {
    if (!listo || guardando.current) return;
    guardando.current = true; setOcupado(true);
    try {
      if (enPausa) {
        const { error } = await supabase.rpc("reactivar_seccion", { p_seccion: seccion.id, p_fecha: fecha, p_nota: detalle.trim() || null });
        if (error) throw error;
      } else {
        const { error } = await supabase.rpc("pausar_seccion", { p_seccion: seccion.id, p_motivo: textoMotivo, p_fecha: fecha });
        if (error) throw error;
        if (anularPend && pendientes.length) {
          const r = await supabase.from("facturas").update({ estado: "anulada" }).in("id", pendientes.map((f) => f.id));
          if (r.error) throw r.error;
        }
      }
      showToast && showToast(enPausa ? `${nombre} está activa otra vez` : `${nombre} quedó en pausa${anularPend && pendientes.length ? ` · ${pendientes.length} cobro${pendientes.length > 1 ? "s" : ""} anulado${pendientes.length > 1 ? "s" : ""}` : ""}`);
      await onHecho?.();
      onCerrar();
    } catch (e) {
      const m = String(e?.message || e);
      showToast && showToast(/pausar_seccion|reactivar_seccion|schema cache|pausada/i.test(m) ? "Falta activar la pausa en la base de datos (supabase/secciones_pausa.sql)." : "Error: " + m, "error");
    } finally { guardando.current = false; setOcupado(false); }
  };

  return (
    <div className="me-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="me-ventana sp-ventana" role="dialog" aria-modal="true" aria-label={enPausa ? "Reactivar sección" : "Poner sección en pausa"}>
        <div className="me-cab">
          <div>
            <h3>{enPausa ? "Reactivar" : "Poner en pausa"} · {nombre}</h3>
            <p>{enPausa ? "La sección vuelve a generar cobros y gastos." : "Los alumnos siguen activos: no cuentan como baja ni reciben encuesta."}</p>
          </div>
          <button type="button" className="me-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={17} /></button>
        </div>
        <div className="me-cuerpo">
          {enPausa && (
            <div className="sp-franja" style={{ marginTop: 0, marginBottom: 12 }}>
              <div className="sp-franja-tit"><Pause size={13} />En pausa desde {fechaC(seccion.pausa_desde)}</div>
              <div className="sp-franja-mot"><b>Motivo:</b> {seccion.pausa_motivo || "—"}</div>
            </div>
          )}

          {!enPausa && (
            <div className="me-bloque">
              <h4>1. ¿Por qué se pausa?</h4>
              <div className="me-chips">
                {MOTIVOS_PAUSA.map((m) => (
                  <button key={m} type="button" className={`me-chip${motivo === m ? " si" : ""}`} onClick={() => setMotivo(motivo === m ? "" : m)} aria-pressed={motivo === m}>{motivo === m && <Check size={13} />}{m}</button>
                ))}
              </div>
              <div className="me-campo" style={{ marginTop: 10 }}>
                <label>Comentario {motivo && motivo !== "Otro" ? <span className="sp-opc">(opcional)</span> : null}</label>
                <textarea rows={2} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Ej.: el grupo sale de vacaciones y regresa en febrero" />
              </div>
            </div>
          )}

          <div className="me-bloque">
            <h4>{enPausa ? "1. ¿Desde cuándo vuelve?" : "2. ¿Desde cuándo?"}</h4>
            <div className="me-rejilla">
              <div className="me-campo">
                <label>{enPausa ? "Fecha de reactivación" : "Fecha de la pausa"}</label>
                <input type="date" value={fecha} min={enPausa ? String(seccion.pausa_desde || FECHA_MIN) : FECHA_MIN} onChange={(e) => setFecha(e.target.value)} />
              </div>
            </div>
            <div className="me-nota">
              {enPausa
                ? <>Desde <b>{mesDe(fecha)}</b> vuelve a contar: se le pueden crear cobros, cuenta el salario del maestro y entra al reparto de gastos.</>
                : <>Cuenta desde <b>{mesDe(fecha)}</b> hasta que la reactive.</>}
            </div>
            {enPausa && (
              <div className="me-campo" style={{ marginTop: 10 }}>
                <label>Nota <span className="sp-opc">(opcional)</span></label>
                <input value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Ej.: regresaron de vacaciones" />
              </div>
            )}
          </div>

          {!enPausa && (
            <div className="me-bloque">
              <h4>3. Mientras esté en pausa</h4>
              <ul className="sp-lista">
                <li>No se crean cobros de mensualidad para sus {alumnos.length} alumno{alumnos.length === 1 ? "" : "s"}.</li>
                <li>{maestros.length ? <>No se cuenta el salario de {maestros.map((m) => String(m.nombre || "").trim()).join(", ")} por este grupo.</> : "No tiene maestro asignado."}</li>
                <li>No entra al reparto de mantenimiento, Disney y sueldos de oficina: se reparten entre los otros grupos.</li>
                <li>Los alumnos siguen activos (no es baja ni deserción).</li>
              </ul>
              {pendientes.length > 0 && (
                <div className="sp-pend">
                  <div>Ya hay <b>{pendientes.length} cobro{pendientes.length > 1 ? "s" : ""} pendiente{pendientes.length > 1 ? "s" : ""}</b> de {mesDe(fecha)} en adelante ({lps(pendientes.reduce((t, f) => t + num(f.monto_total), 0))}). Si no hace nada, se quedan como están.</div>
                  <label className="sp-check">
                    <input type="checkbox" checked={anularPend} onChange={(e) => setAnularPend(e.target.checked)} />
                    <span>Anular esos cobros pendientes (solo los que no tienen ningún pago)</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {historial.length > 0 && (
            <div className="me-bloque">
              <h4 className="sp-hist-tit"><History size={14} />Historial de pausas</h4>
              <table className="sp-tabla">
                <thead><tr><th>Desde</th><th>Hasta</th><th>Motivo</th></tr></thead>
                <tbody>
                  {historial.map((p) => (
                    <tr key={p.id}>
                      <td>{fechaC(p.desde)}</td>
                      <td>{p.hasta ? fechaC(p.hasta) : <span className="sp-eti">sigue</span>}</td>
                      <td>{p.motivo}{p.nota_reactivar ? <div className="sp-suave">Al reactivar: {p.nota_reactivar}</div> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="me-pie">
          <div className="me-pie-der">
            <button type="button" className="me-btn me-btn-gris" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="me-btn me-btn-naranja" onClick={guardar} disabled={!listo || ocupado}>
              {ocupado ? "Guardando…" : enPausa ? "Reactivar sección" : "Poner en pausa"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
