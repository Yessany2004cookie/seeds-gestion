// ════════════════════════════════════════════════════════════
//  FINANZAS → LO QUE NOS DEBEN Y LO QUE DEBEMOS (solo lectura)
//  Cálculos en src/cuentasPendientes.js. Estilo formal de los reportes
//  financieros (IBM Plex Sans/Mono, azul marino y grises; rojo solo para
//  lo que se debe), igual que Rentabilidad de secciones (.rf).
// ════════════════════════════════════════════════════════════
import { useMemo, useState } from "react";
import { Lock, ChevronDown } from "lucide-react";
import { BarraDescargas } from "./documentoFormal";
import { deudaPadres, deudaEscuela, reporteCuentas } from "./cuentasPendientes";
import "./alertasFinanzas.css";
import "./rentabilidadFinanzas.css";
import "./cuentasPendientes.css";

const num = (v) => Number(v) || 0;
const L = (n) => `L ${Math.round(num(n)).toLocaleString("es-HN")}`;
const Cifra = ({ v, rojo }) => <span className={"cp-cifra" + (rojo && v > 0 ? " cp-rojo" : "") + (!v ? " cp-cero" : "")}>{v ? L(v) : "—"}</span>;

function Kpi({ t, v, s, mal }) {
  return <div className={"af-kpi" + (mal ? " rf-k-mal" : "")}><div className="af-kpi-t">{t}</div><div className="af-kpi-v">{v}</div>{s && <div className="af-kpi-s">{s}</div>}</div>;
}

function Panel({ titulo, sub, children, derecha }) {
  return <section className="af-panel">
    <div className="af-panel-cab"><div><h3 className="af-h">{titulo}</h3>{sub && <div className="af-sub">{sub}</div>}</div>{derecha}</div>
    {children}
  </section>;
}

export function CuentasPendientesPage({ data, showToast, sucursalActiva }) {
  const p = useMemo(() => deudaPadres(data), [data]);
  const e = useMemo(() => deudaEscuela(data), [data]);
  const [verPadres, setVerPadres] = useState(false);
  const sede = (data.sucursales || []).find((s) => s.id === sucursalActiva)?.nombre || "";
  const ultimo = p.meses[p.meses.length - 1];
  const padresVisibles = verPadres ? p.padres : p.padres.slice(0, 8);

  return (<div className="rf af cp">
    <div className="af-aviso rf-aviso">
      <Lock size={15} />
      <span>Solo lectura. Lo que deben los padres se suma <b>desde septiembre 2026</b>; lo de la escuela sale de las cuentas por pagar y de lo que falta registrar.</span>
      <span style={{ flex: 1 }} />
      <BarraDescargas reporte={() => reporteCuentas(p, e, sede)} showToast={showToast} sede={sede} compacto />
    </div>

    <div className="af-kpis">
      <Kpi t="Los padres nos deben" v={L(p.total)} s={`${p.deudores} ${p.deudores === 1 ? "padre debe" : "padres deben"} · desde septiembre 2026`} mal={p.total > 0} />
      <Kpi t={ultimo ? `Deben de ${ultimo.etiqueta.split(" ")[0].toLowerCase()}` : "Deben del último mes"} v={L(ultimo?.monto || 0)} s={ultimo ? `${ultimo.deudores} de ${ultimo.padres} padres con cobro` : "Sin cobros enviados"} />
      <Kpi t="La escuela debe (vencido)" v={L(e.totalVencido)} s={`${L(e.totReg)} registrado · ${L(e.totEst)} sin registrar`} mal={e.totalVencido > 0} />
      <Kpi t={`Por pagar en ${e.enCurso.mes.split(" ")[0].toLowerCase()}`} v={L(e.enCurso.total)} s="mes en curso, aún no vence" />
    </div>

    <Panel titulo="Lo que deben los padres, mes por mes" sub="mensualidades sin pagar de cada mes y lo que se va juntando">
      {p.meses.length === 0 ? <p className="af-vacio">Todavía no hay cobros enviados desde septiembre.</p> :
      <div className="af-tabla-caja"><table>
        <thead><tr><th>Mes</th><th className="der">Padres con cobro</th><th className="der">Deben</th><th className="der">% que debe</th><th className="der">Lo que deben del mes</th><th className="der">Acumulado</th></tr></thead>
        <tbody>{p.meses.map((m) => <tr key={m.k}>
          <td>{m.etiqueta}</td><td className="der cp-cifra">{m.padres}</td><td className="der cp-cifra">{m.deudores}</td>
          <td className="der cp-cifra">{Math.round(m.pct)}%</td><td className="der"><Cifra v={m.monto} rojo /></td><td className="der"><Cifra v={m.acumulado} /></td>
        </tr>)}</tbody>
        <tfoot><tr><td>Total desde septiembre 2026</td><td /><td className="der cp-cifra">{p.deudores}</td><td /><td className="der"><Cifra v={p.total} rojo /></td><td className="der"><Cifra v={p.total} rojo /></td></tr></tfoot>
      </table></div>}
      <p className="af-nota">En el total, cada padre cuenta una sola vez aunque deba varios meses.</p>
      {p.antes.total > 0 && <p className="cp-antes">Aparte, sin sumar: antes de septiembre 2026 quedan <b>{L(p.antes.total)}</b> de {p.antes.deudores} {p.antes.deudores === 1 ? "padre" : "padres"} en {p.antes.meses} {p.antes.meses === 1 ? "mes" : "meses"} (desde {p.antes.desde}). Son datos viejos sin revisar.</p>}
    </Panel>

    <Panel titulo="Lo que deben los padres, por sección" sub="cada mes y el acumulado de cada grupo">
      {p.secciones.length === 0 ? <p className="af-vacio">Nadie debe.</p> :
      <div className="af-tabla-caja"><table className="cp-matriz">
        <thead><tr><th>Sección</th>{p.meses.map((m) => <th key={m.k} className="der">{m.etiqueta.replace(" 20", " '")}</th>)}<th className="der">Padres que deben</th><th className="der">Acumulado</th></tr></thead>
        <tbody>{p.secciones.map((s) => <tr key={s.id || "sin"}>
          <td>{s.nombre}</td>{p.meses.map((m) => <td key={m.k} className="der"><Cifra v={s.porMes[m.k]?.monto || 0} /></td>)}
          <td className="der cp-cifra">{s.deudores}</td><td className="der"><Cifra v={s.total} rojo /></td>
        </tr>)}</tbody>
        <tfoot><tr><td>Toda la escuela</td>{p.meses.map((m) => <td key={m.k} className="der"><Cifra v={m.monto} /></td>)}<td className="der cp-cifra">{p.deudores}</td><td className="der"><Cifra v={p.total} rojo /></td></tr></tfoot>
      </table></div>}
      <p className="af-nota">Un padre con hijos en dos secciones aparece en cada una, pero una sola vez en «Toda la escuela». La sección es la que tiene el alumno hoy.</p>
    </Panel>

    <Panel titulo="¿Quiénes deben?" sub={`${p.padres.length} ${p.padres.length === 1 ? "padre" : "padres"}, del que más debe al que menos`}>
      {p.padres.length === 0 ? <p className="af-vacio">Nadie debe.</p> : <>
        <div className="af-tabla-caja"><table>
          <thead><tr><th>Padre o madre</th><th>Hijos</th><th>Meses que debe</th><th className="der">Debe</th></tr></thead>
          <tbody>{padresVisibles.map((x) => <tr key={x.id}>
            <td className="fuerte">{x.nombre}</td><td className="chico">{x.hijos.join(", ") || "—"}</td>
            <td className="chico">{x.meses.map((m) => m.t.split(" ")[0]).join(", ")}</td><td className="der"><Cifra v={x.total} rojo /></td>
          </tr>)}</tbody>
        </table></div>
        {p.padres.length > 8 && <button className="cp-mas" onClick={() => setVerPadres(!verPadres)}>{verPadres ? "Ver menos" : `Ver los ${p.padres.length} padres`} <ChevronDown size={14} className={verPadres ? "cp-girar" : ""} /></button>}
      </>}
    </Panel>

    <Panel titulo="Lo que debe la escuela (operatividad)" sub="renta, servicios y cuentas por pagar pendientes">
      <div className="af-tabla-caja"><table>
        <thead><tr><th>Concepto</th><th>Tipo</th><th>Mes</th><th className="der">Monto</th></tr></thead>
        <tbody>
          <tr className="cp-grupo"><td colSpan={4}>Cuentas por pagar registradas</td></tr>
          {e.registradas.length === 0 ? <tr><td colSpan={4} className="chico">No hay cuentas por pagar pendientes.</td></tr>
            : e.registradas.map((x) => <tr key={x.id}><td>{x.concepto}{x.quien && <span className="chico"> · {x.quien}</span>}</td><td className="chico">{x.tipo}</td><td className="chico nowrap">{x.mes}</td><td className="der"><Cifra v={x.monto} rojo /></td></tr>)}
          <tr className="cp-sub"><td colSpan={3}>Subtotal registrado</td><td className="der"><Cifra v={e.totReg} /></td></tr>
          <tr className="cp-grupo"><td colSpan={4}>Falta registrar (meses vencidos, estimado)</td></tr>
          {!e.estimado.some((m) => m.items.length) ? <tr><td colSpan={4} className="chico">Nada pendiente.</td></tr>
            : e.estimado.flatMap((m) => m.items.map((x, i) => <tr key={m.k + "-" + i}><td>{x.concepto}<div className="chico">{x.nota}</div></td><td className="chico">{x.tipo}</td><td className="chico nowrap">{m.mes}</td><td className="der"><Cifra v={x.monto} rojo /></td></tr>))}
          <tr className="cp-sub"><td colSpan={3}>Subtotal sin registrar</td><td className="der"><Cifra v={e.totEst} /></td></tr>
        </tbody>
        <tfoot>
          <tr><td colSpan={3}>Total que debe la escuela (vencido)</td><td className="der"><Cifra v={e.totalVencido} rojo /></td></tr>
        </tfoot>
      </table></div>

      <h4 className="cp-h4">Por pagar en {e.enCurso.mes} <span className="chico">(mes en curso, aún no vence)</span></h4>
      <div className="af-tabla-caja"><table>
        <tbody>
          {e.enCurso.items.length === 0 ? <tr><td className="chico">Nada pendiente este mes.</td></tr>
            : e.enCurso.items.map((x, i) => <tr key={i}><td>{x.concepto}<div className="chico">{x.nota}</div></td><td className="chico">{x.tipo}</td><td className="der"><Cifra v={x.monto} /></td></tr>)}
        </tbody>
        {e.enCurso.items.length > 0 && <tfoot><tr><td colSpan={2}>Total del mes en curso</td><td className="der"><Cifra v={e.enCurso.total} /></td></tr></tfoot>}
      </table></div>
      <p className="af-nota"><b>Falta registrar</b> es un cálculo: la renta de un mes ya vencido (desde noviembre 2026) que no tiene gasto ni cuenta por pagar, con el monto de la última renta. Salarios y otros servicios de meses pasados solo cuentan si están registrados como cuenta por pagar. Cuando se registran en <b>Gastos, deudas y caja</b> pasan a «registradas» o salen de la lista al pagarse.</p>
    </Panel>
  </div>);
}
