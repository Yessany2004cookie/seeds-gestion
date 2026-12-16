// ════════════════════════════════════════════════════════════
//  DETALLE DE CADA SECCIÓN (Configuración → Sucursales y secciones)
//  Flechita que brilla en cada tarjeta; al tocarla se despliega:
//  · Alumnos activos, con beca y con descuento (de cuánto).
//  · Ingreso del grupo al mes (lo que pagan sus alumnos activos).
//  · Gastos del grupo y su porcentaje del ingreso:
//      Maestro  → salario de cada maestro del grupo, dividido entre sus grupos.
//      Disney   → último pago de Disney registrado, en partes iguales entre los grupos.
//      Mantenimiento de la escuela → renta, luz, internet, agua, aseo y conserje,
//                 en partes iguales entre los grupos, con el desglose de cada cosa.
//                 Renta, luz e internet: el último pago registrado.
//                 Agua, aseo y conserje: lo registrado en el último mes que tuvo ese gasto
//                 (a veces se compra en varias partes en el mismo mes).
//      Sueldos de oficina → Dirección, Marketing, Administración (montos que
//                 administración escribe; ajustes_sistema clave "sueldos_oficina"),
//                 en partes iguales entre los grupos.
//  «Grupos existentes» = secciones activas con al menos un alumno activo.
//  Una sección EN PAUSA no cuenta: no tiene ingreso ni gastos, no se le
//  carga salario del maestro y los gastos compartidos se reparten entre
//  los demás grupos (src/seccionPausa.jsx).
//  Solo lectura: no escribe nada en la base de datos.
// ════════════════════════════════════════════════════════════
import { useState } from "react";
import { useAjuste } from "./ajustes";
import { ChevronDown } from "lucide-react";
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

// Mantenimiento de la escuela: qué cuesta cada cosa al mes
const MANT = [
  { k: "renta", t: "Renta", es: (r) => r.tipo === "renta" || /renta|alquiler/i.test(r.d), modo: "ultimo" },
  { k: "luz", t: "Luz", es: (r) => /\bluz\b|energ/i.test(r.d), modo: "ultimo" },
  { k: "internet", t: "Internet", es: (r) => /internet|wifi/i.test(r.d), modo: "ultimo" },
  { k: "aseo", t: "Aseo y limpieza", es: (r) => /aseo|limpi/i.test(r.d), modo: "mes" },
  { k: "agua", t: "Agua", es: (r) => /\bagua\b/i.test(r.d), modo: "mes" },
  { k: "conserje", t: "Conserje", es: (r) => /conser|\bdario/i.test(r.d), modo: "mes" },
];
export function mantenimientoMensual(data) {
  const regs = [
    ...(data.gastos || []).map((g) => ({ tipo: g.tipo, d: g.descripcion || "", m: num(g.monto), f: String(g.fecha || g.created_at || "") })),
    ...(data.cuentas_por_pagar || []).map((c) => ({ tipo: c.tipo, d: c.descripcion || "", m: num(c.monto), f: String(c.created_at || "") })),
  ].filter((r) => r.tipo !== "salario" && r.tipo !== "comision" && r.tipo !== "deuda" && r.m > 0)
    .sort((a, b) => b.f.localeCompare(a.f));
  const usados = new Set();
  return MANT.map((c) => {
    // Cada registro cuenta en una sola cosa (ej. «Agua y materiales de aseo» va a aseo)
    const suyos = regs.filter((r) => !usados.has(r) && c.es(r));
    suyos.forEach((r) => usados.add(r));
    if (!suyos.length) return { ...c, monto: 0 };
    if (c.modo === "ultimo") return { ...c, monto: suyos[0].m };
    const mes = suyos[0].f.slice(0, 7);
    return { ...c, monto: suyos.filter((r) => r.f.slice(0, 7) === mes).reduce((t, r) => t + r.m, 0) };
  });
}

// Cálculo para todas las secciones a la vez (los gastos compartidos dependen de cuántos grupos hay)
// Sueldos que no son de un grupo (oficina). Se guardan como texto JSON en ajustes_sistema.
export const OFICINA_INICIAL = [
  { t: "Dirección", m: 3000 },
  { t: "Marketing", m: 3000 },
  { t: "Administración", m: 2000 },
];
export function leerOficina(v) {
  try {
    const a = typeof v === "string" ? JSON.parse(v) : v;
    if (Array.isArray(a)) return a.map((x) => ({ t: String(x.t || "").trim(), m: num(x.m) })).filter((x) => x.t || x.m);
  } catch (e) { /* valor dañado: se usan los iniciales */ }
  return OFICINA_INICIAL;
}
export function useOficina() {
  const [v, set] = useAjuste("sueldos_oficina", JSON.stringify(OFICINA_INICIAL));
  return [leerOficina(v), (lista) => set(JSON.stringify(lista))];
}

export function detalleSecciones(data, oficina = OFICINA_INICIAL) {
  const secs = (data.secciones || []).filter((s) => s.activa !== false);
  const activosDe = (sid) => (data.alumnos || []).filter((a) => a.seccion_id === sid && esActivo(a));
  const enPausa = (s) => s.pausada === true;
  const conAlumnos = secs.filter((s) => !enPausa(s) && activosDe(s.id).length > 0);
  const nGrupos = conAlumnos.length;
  const mant = mantenimientoMensual(data).filter((x) => x.monto > 0);
  const servicios = mant.reduce((t, x) => t + x.monto, 0);
  const ofi = (oficina || []).filter((x) => num(x.m) > 0);
  const totalOficina = ofi.reduce((t, x) => t + num(x.m), 0);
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
    const ingreso = enPausa(s) ? 0 : als.reduce((t, a) => t + cuotaDe(a, s), 0);
    const sinRebaja = als.length * precio;
    const maestros = (data.maestros || []).filter((m) => Array.isArray(m.secciones_ids) && m.secciones_ids.includes(s.id) && num(m.salario) > 0)
      .map((m) => ({ nombre: String(m.nombre || "").trim(), grupos: m.secciones_ids.length, monto: num(m.salario) / Math.max(1, m.secciones_ids.length) }));
    const pausada = enPausa(s);
    const cuenta = !pausada && als.length > 0 && nGrupos > 0;
    const gMaestro = pausada ? 0 : maestros.reduce((t, m) => t + m.monto, 0);
    const gDisney = cuenta ? disney / nGrupos : 0;
    const gServicios = cuenta ? servicios / nGrupos : 0;
    const gOficina = cuenta ? totalOficina / nGrupos : 0;
    const gasto = gMaestro + gDisney + gServicios + gOficina;
    out[s.id] = {
      alumnos: als.length, becas: becas.length, conDesc: conDesc.length, descuentos,
      rebajaBecas: becas.length * precio, rebajaDesc: conDesc.reduce((t, a) => t + (precio - num(a.monto_personalizado)), 0),
      ingreso, sinRebaja, maestros, gMaestro, gDisney, gServicios, gasto, queda: ingreso - gasto,
      nGrupos, disney, servicios, cuenta, pausada,
      gOficina, totalOficina,
      oficina: ofi.map((x, i) => ({ k: `o${i}`, t: x.t || "Otro sueldo", monto: num(x.m), grupo: cuenta ? num(x.m) / nGrupos : 0 })),
      mant: mant.map((x) => ({ ...x, grupo: cuenta ? x.monto / nGrupos : 0 })),
    };
  });
  return out;
}

export function FlechaDetalle({ abierto, onClick }) {
  return (
    <button type="button" className={`sd-flecha${abierto ? " abierto" : ""}`} onClick={onClick} aria-expanded={abierto} title={abierto ? "Ocultar rentabilidad del grupo" : "Ver rentabilidad del grupo"}>
      <span>Rentabilidad del grupo</span>
      <span className="sd-flecha-ic"><ChevronDown size={14} strokeWidth={2.4} /></span>
    </button>
  );
}

const Barra = ({ v, total, c }) => (
  <span className="sd-barra"><span style={{ width: `${total > 0 ? Math.min(100, (v / total) * 100) : 0}%`, background: c }} /></span>
);

export function DetalleSeccion({ d, precio }) {
  if (!d) return null;
  if (d.pausada) return (
    <div className="sd-panel">
      <div className="sd-kpis">
        <div className="sd-k"><div className="sd-k-t">Alumnos</div><div className="sd-k-v">{d.alumnos}</div></div>
        <div className="sd-k" style={{ "--sd-c": "#7C3AED" }}><div className="sd-k-t">Con beca</div><div className="sd-k-v">{d.becas}</div></div>
        <div className="sd-k" style={{ "--sd-c": "#B7791F" }}><div className="sd-k-t">Descuento</div><div className="sd-k-v">{d.conDesc}</div></div>
      </div>
      <div className="sd-ingreso"><div><div className="sd-k-t">Ingreso y gastos del grupo</div><div className="sd-ing-v sd-cifra">{L(0)}</div></div></div>
      <div className="sd-nota">Sección en pausa: no genera ingresos ni gastos. No se le carga salario del maestro, y Disney, el mantenimiento y los sueldos de oficina se reparten entre los otros {d.nGrupos} grupos.</div>
    </div>
  );
  const lineas = [
    { t: "Maestro", v: d.gMaestro, c: "#D9641E", s: d.maestros.length ? d.maestros.map((m) => `${m.nombre}${m.grupos > 1 ? ` (salario ÷ ${m.grupos} grupos)` : ""}`).join(" · ") : "Sin maestro asignado en Maestros" },
    { t: "Disney", v: d.gDisney, c: "#5B6CC2", s: d.cuenta ? `${L(d.disney)} al mes ÷ ${d.nGrupos} grupos` : "No se le carga: grupo sin alumnos" },
    { t: "Mantenimiento de la escuela", v: d.gServicios, c: "#2F8A8A", s: d.cuenta ? `Toda la escuela: ${L(d.servicios)} al mes ÷ ${d.nGrupos} grupos` : "No se le carga: grupo sin alumnos", desglose: d.cuenta ? d.mant : null },
    { t: "Sueldos de oficina", v: d.gOficina, c: "#8A5A9E", s: d.cuenta ? `Toda la escuela: ${L(d.totalOficina)} al mes ÷ ${d.nGrupos} grupos` : "No se le carga: grupo sin alumnos", desglose: d.cuenta && d.oficina.length ? d.oficina : null },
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
            {l.desglose && (
              <div className="sd-mant">
                {l.desglose.map((x) => (
                  <div key={x.k} className="sd-mant-f">
                    <span>{x.t}</span>
                    <span className="sd-cifra">{L(x.grupo)} <span className="sd-pct">{pct(x.grupo, d.ingreso)}</span></span>
                  </div>
                ))}
              </div>
            )}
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
      <div className="sd-nota">Cuenta lo que pagan los alumnos activos hoy. Disney, el mantenimiento y los sueldos de oficina se reparten igual entre los {d.nGrupos} grupos que tienen alumnos.</div>
    </div>
  );
}

// Estado de qué tarjetas están abiertas
export function useAbiertas() {
  const [abiertas, setAbiertas] = useState({});
  return [abiertas, (id) => setAbiertas((a) => ({ ...a, [id]: !a[id] }))];
}

// Barra para ver y cambiar los sueldos de oficina (arriba de las tarjetas)
export function SueldosOficina({ lista, guardar }) {
  const [editando, setEditando] = useState(null);
  const total = lista.reduce((t, x) => t + num(x.m), 0);
  if (!editando) return (
    <div className="sd-ofi">
      <div className="sd-ofi-txt">
        <span className="sd-ofi-tit">Sueldos de oficina que se reparten entre los grupos:</span>{" "}
        {lista.map((x, i) => <span key={i} className="sd-ofi-it">{x.t} <b className="sd-cifra">{L(x.m)}</b></span>)}
        <span className="sd-ofi-it">Total <b className="sd-cifra">{L(total)}</b> al mes</span>
      </div>
      <button type="button" className="sd-ofi-btn" onClick={() => setEditando(lista.map((x) => ({ ...x })))}>Cambiar</button>
    </div>
  );
  const cambia = (i, k, v) => setEditando(editando.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="sd-ofi sd-ofi-ed">
      <div className="sd-ofi-tit">Sueldos de oficina (al mes)</div>
      {editando.map((x, i) => (
        <div key={i} className="sd-ofi-fila">
          <input value={x.t} onChange={(e) => cambia(i, "t", e.target.value)} placeholder="Puesto" aria-label="Puesto" />
          <input type="number" min="0" value={x.m} onChange={(e) => cambia(i, "m", e.target.value)} aria-label="Monto" className="sd-cifra" />
          <button type="button" className="sd-ofi-quitar" onClick={() => setEditando(editando.filter((_, j) => j !== i))} title="Quitar">×</button>
        </div>
      ))}
      <div className="sd-ofi-acc">
        <button type="button" className="sd-ofi-btn sec" onClick={() => setEditando([...editando, { t: "", m: 0 }])}>+ Agregar puesto</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="sd-ofi-btn sec" onClick={() => setEditando(null)}>Cancelar</button>
        <button type="button" className="sd-ofi-btn" onClick={() => { guardar(editando.map((x) => ({ t: String(x.t || "").trim(), m: num(x.m) })).filter((x) => x.t || x.m)); setEditando(null); }}>Guardar</button>
      </div>
    </div>
  );
}

// Nombres de los maestros de una sección (para la parte de arriba de la tarjeta)
export function maestrosDe(data, sid) {
  return (data.maestros || []).filter((m) => Array.isArray(m.secciones_ids) && m.secciones_ids.includes(sid)).map((m) => String(m.nombre || "").trim()).filter(Boolean);
}
export function MaestrosTarjeta({ nombres }) {
  return (
    <p className="sd-maestros">
      <span>{nombres.length > 1 ? "Maestros:" : "Maestro:"}</span> {nombres.length ? nombres.join(", ") : <i>Sin maestro asignado</i>}
    </p>
  );
}
