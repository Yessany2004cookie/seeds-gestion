// ════════════════════════════════════════════════════════════
//  DETALLE DE CADA SECCIÓN (Configuración → Sucursales y secciones)
//  Flechita que brilla en cada tarjeta; al tocarla se despliega:
//  · Alumnos activos, con beca y con descuento (de cuánto).
//  · Ingreso del grupo al mes (lo que pagan sus alumnos activos).
//  · Gastos del grupo y su porcentaje del ingreso:
//      Maestro  → salario de cada maestro del grupo, dividido entre sus grupos.
//      Disney   → último pago de Disney registrado, en partes iguales entre los grupos.
//      Servicios (renta, luz, internet, agua) → los mismos gastos fijos de
//                 Finanzas → Alertas, en partes iguales entre los grupos.
//  «Grupos existentes» = secciones activas con al menos un alumno activo.
//  Solo lectura: no escribe nada en la base de datos.
// ════════════════════════════════════════════════════════════
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { gastosFijosSugeridos } from "./alertasFinanzas";
import { useAjuste } from "./ajustes";
import "./seccionDetalle.css";

const num = (v) => Number(v) || 0;
const L = (n) => `L ${Math.round(num(n)).toLocaleString("es-HN")}`;
const pct = (parte, total) => { if (!(total > 0)) return "—"; const v = (parte / total) * 100; return `${v > 0 && v < 1 ? v.toFixed(1) : v.toFixed(0)}%`; };
const esActivo = (a) => (a.estado || "activo") === "activo";
const cuotaDe = (a, s) => (a.beca === true ? 0 : num(a.monto_personalizado) > 0 ? num(a.monto_personalizado) : num(s?.mensualidad));

// Último pago de Disney registrado (gasto o cuenta por pagar)
export function disneyMensual(data) {
  const regs = [
    ...(data.gastos || []).map((g) => ({ d: g.descripcion, m: num(g.monto), f: g.fecha || g.created_at || "" })),
    ...(data.cuentas_por_pagar || []).map((c) => ({ d: c.descripcion, m: num(c.monto), f: c.created_at || "" })),
  ].filter((r) => /disney/i.test(r.d || "")).sort((a, b) => String(b.f).localeCompare(String(a.f)));
  return regs[0]?.m || 0;
}

// Cálculo para todas las secciones a la vez (los gastos compartidos dependen de cuántos grupos hay)
export function detalleSecciones(data, fijos) {
  const secs = (data.secciones || []).filter((s) => s.activa !== false);
  const activosDe = (sid) => (data.alumnos || []).filter((a) => a.seccion_id === sid && esActivo(a));
  const conAlumnos = secs.filter((s) => activosDe(s.id).length > 0);
  const nGrupos = conAlumnos.length;
  const servicios = num(fijos) > 0 ? num(fijos) : gastosFijosSugeridos(data);
  const disney = disneyMensual(data);
  const out = {};
  secs.forEach((s) => {
    const als = activosDe(s.id);
    const precio = num(s.mensualidad);
    const becas = als.filter((a) => a.beca === true);
    const conDesc = als.filter((a) => a.beca !== true && num(a.monto_personalizado) > 0 && num(a.monto_personalizado) < precio);
    // Descuentos agrupados por lo que paga cada alumno
    const porMonto = new Map();
    conDesc.forEach((a) => { const m = num(a.monto_personalizado); porMonto.set(m, (porMonto.get(m) || 0) + 1); });
    const descuentos = [...porMonto.entries()].sort((a, b) => a[0] - b[0]).map(([paga, n]) => ({ paga, n, menos: precio - paga }));
    const ingreso = als.reduce((t, a) => t + cuotaDe(a, s), 0);
    const sinRebaja = als.length * precio;
    const maestros = (data.maestros || []).filter((m) => Array.isArray(m.secciones_ids) && m.secciones_ids.includes(s.id) && num(m.salario) > 0)
      .map((m) => ({ nombre: String(m.nombre || "").trim(), grupos: m.secciones_ids.length, monto: num(m.salario) / Math.max(1, m.secciones_ids.length) }));
    const cuenta = als.length > 0 && nGrupos > 0;
    const gMaestro = maestros.reduce((t, m) => t + m.monto, 0);
    const gDisney = cuenta ? disney / nGrupos : 0;
    const gServicios = cuenta ? servicios / nGrupos : 0;
    const gasto = gMaestro + gDisney + gServicios;
    out[s.id] = {
      alumnos: als.length, becas: becas.length, conDesc: conDesc.length, descuentos,
      rebajaBecas: becas.length * precio, rebajaDesc: conDesc.reduce((t, a) => t + (precio - num(a.monto_personalizado)), 0),
      ingreso, sinRebaja, maestros, gMaestro, gDisney, gServicios, gasto, queda: ingreso - gasto,
      nGrupos, disney, servicios, cuenta,
    };
  });
  return out;
}

// Lee los gastos fijos guardados (mismo valor que Finanzas → Alertas)
export function useFijos() {
  const [fijos] = useAjuste("gastos_fijos", 0);
  return fijos;
}

export function FlechaDetalle({ abierto, onClick }) {
  return (
    <button type="button" className={`sd-flecha${abierto ? " abierto" : ""}`} onClick={onClick} aria-expanded={abierto} title={abierto ? "Ocultar detalle" : "Ver detalle del grupo"}>
      <span>{abierto ? "Ocultar detalle" : "Ver detalle"}</span>
      <span className="sd-flecha-ic"><ChevronDown size={16} strokeWidth={2.6} /></span>
    </button>
  );
}

const Barra = ({ v, total, c }) => (
  <span className="sd-barra"><span style={{ width: `${total > 0 ? Math.min(100, (v / total) * 100) : 0}%`, background: c }} /></span>
);

export function DetalleSeccion({ d, precio }) {
  if (!d) return null;
  const lineas = [
    { t: "Maestro", v: d.gMaestro, c: "#D9641E", s: d.maestros.length ? d.maestros.map((m) => `${m.nombre}${m.grupos > 1 ? ` (salario ÷ ${m.grupos} grupos)` : ""}`).join(" · ") : "Sin maestro asignado en Maestros" },
    { t: "Disney", v: d.gDisney, c: "#5B6CC2", s: d.cuenta ? `${L(d.disney)} al mes ÷ ${d.nGrupos} grupos` : "No se le carga: grupo sin alumnos" },
    { t: "Servicios", v: d.gServicios, c: "#2F8A8A", s: d.cuenta ? `Renta, luz, internet y agua: ${L(d.servicios)} al mes ÷ ${d.nGrupos} grupos` : "No se le carga: grupo sin alumnos" },
  ];
  const pierde = d.queda < 0;
  return (
    <div className="sd-panel">
      <div className="sd-kpis">
        <div className="sd-k"><div className="sd-k-t">Alumnos</div><div className="sd-k-v">{d.alumnos}</div></div>
        <div className="sd-k" style={{ "--sd-c": "#7C3AED" }}><div className="sd-k-t">Con beca</div><div className="sd-k-v">{d.becas}</div></div>
        <div className="sd-k" style={{ "--sd-c": "#B7791F" }}><div className="sd-k-t">Descuento</div><div className="sd-k-v">{d.conDesc}</div></div>
      </div>

      {(d.becas > 0 || d.conDesc > 0) && (
        <div className="sd-desc">
          {d.descuentos.map((x) => (
            <div key={x.paga} className="sd-desc-f">
              <span>{x.n} {x.n === 1 ? "paga" : "pagan"} <b className="sd-cifra">{L(x.paga)}</b></span>
              <span className="sd-cifra sd-suave">−{L(x.menos)} · {pct(x.menos, precio)}</span>
            </div>
          ))}
          {d.becas > 0 && (
            <div className="sd-desc-f">
              <span>{d.becas} {d.becas === 1 ? "becado" : "becados"} <b className="sd-cifra">{L(0)}</b></span>
              <span className="sd-cifra sd-suave">−{L(precio)} · 100%</span>
            </div>
          )}
          <div className="sd-desc-f sd-desc-tot">
            <span>Se deja de cobrar al mes</span>
            <span className="sd-cifra">{L(d.rebajaBecas + d.rebajaDesc)}</span>
          </div>
        </div>
      )}

      <div className="sd-ingreso">
        <div>
          <div className="sd-k-t">Ingreso del grupo al mes</div>
          <div className="sd-ing-v sd-cifra">{L(d.ingreso)}</div>
        </div>
        {d.sinRebaja > d.ingreso && <div className="sd-suave sd-ing-s">Sin becas ni descuentos serían <span className="sd-cifra">{L(d.sinRebaja)}</span></div>}
      </div>

      <div className="sd-gastos">
        <div className="sd-g-cab"><span>Gasto de la sección</span><span>% del ingreso</span></div>
        {lineas.map((l) => (
          <div key={l.t} className="sd-g-f">
            <div className="sd-g-top">
              <span className="sd-g-t"><i style={{ background: l.c }} />{l.t}</span>
              <span className="sd-cifra"><b>{L(l.v)}</b> <span className="sd-pct">{pct(l.v, d.ingreso)}</span></span>
            </div>
            <Barra v={l.v} total={d.ingreso} c={l.c} />
            <div className="sd-g-s">{l.s}</div>
          </div>
        ))}
        <div className="sd-g-f sd-g-tot">
          <div className="sd-g-top"><span className="sd-g-t">Total de gastos</span><span className="sd-cifra"><b>{L(d.gasto)}</b> <span className="sd-pct">{pct(d.gasto, d.ingreso)}</span></span></div>
        </div>
        <div className={`sd-queda ${pierde ? "rojo" : "verde"}`}>
          <span>{pierde ? "Al grupo le falta" : "Le queda a la escuela"}</span>
          <span className="sd-cifra"><b>{L(Math.abs(d.queda))}</b> {d.ingreso > 0 && <span className="sd-pct">{pct(Math.abs(d.queda), d.ingreso)}</span>}</span>
        </div>
      </div>
      <div className="sd-nota">Cuenta lo que pagan los alumnos activos hoy. Disney y servicios se reparten igual entre los {d.nGrupos} grupos que tienen alumnos.</div>
    </div>
  );
}

// Estado de qué tarjetas están abiertas
export function useAbiertas() {
  const [abiertas, setAbiertas] = useState({});
  return [abiertas, (id) => setAbiertas((a) => ({ ...a, [id]: !a[id] }))];
}
