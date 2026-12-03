// Bloque "Padres que deben el mes" para los cierres de mes (vista sencilla y Excel)
import { Kpis, Barra, Hoja, Lc, ROJO, VERDE, AZUL } from "./vistas";
import { hojaDeudores } from "./deudoresMes";

const P = (n) => `${(Number(n) || 0).toFixed(1)}%`;

export function PadresDeudores({ d, vista = "sencilla" }) {
  const t = d.total;
  if (!t.padres) return (<div className="vn-caja"><h5>Padres que deben {d.mes}</h5><div className="vn-vacio">Todavía no hay cobros de {d.mes} enviados a los padres.</div></div>);
  if (vista === "excel") { const h = hojaDeudores(d); return <div style={{ margin: "0 0 14px" }}><Hoja minWidth={520} {...h} /></div>; }
  return (<>
    <Kpis items={[
      { t: "Padres que deben", v: `${t.deudores} de ${t.padres}`, color: t.deudores ? ROJO : VERDE, borde: t.deudores ? ROJO : VERDE, s: t.deudores ? `${t.alDia} ya pagaron` : "Todos pagaron" },
      { t: "% de la escuela que debe", v: P(t.pct), color: t.deudores ? ROJO : VERDE, s: "De los padres con cobro del mes" },
      { t: "Cuánto deben juntos", v: Lc(t.monto), color: t.monto ? ROJO : VERDE, dest: true, s: `Mensualidades de ${d.mes} sin pagar` },
    ]} />
    <div className="vn-caja"><h5>Padres que deben, por sección</h5>
      {d.secciones.map((s) => <div key={s.id || "sin"} className="vn-it">
        <div className="f"><span className="n" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.nombre}</span><span className="m" style={{ color: s.monto ? ROJO : VERDE }}>{s.deudores ? Lc(s.monto) : "Al día"}</span></div>
        <div className="d"><span>{s.deudores} de {s.padres} {s.padres === 1 ? "padre debe" : "padres deben"}</span><span style={{ fontFamily: "var(--letra-cifra)", fontWeight: 600, color: s.deudores ? ROJO : VERDE }}>{P(s.pct)}</span></div>
        <Barra pct={s.pct} color={s.deudores ? ROJO : VERDE} />
      </div>)}
      <div className="vn-it" style={{ borderTop: `2px solid ${AZUL}`, paddingTop: 9 }}>
        <div className="f"><span className="n">Toda la escuela</span><span className="m" style={{ color: t.monto ? ROJO : VERDE }}>{Lc(t.monto)}</span></div>
        <div className="d"><span>{t.deudores} de {t.padres} padres deben</span><span style={{ fontFamily: "var(--letra-cifra)", fontWeight: 600 }}>{P(t.pct)}</span></div>
      </div>
    </div>
  </>);
}
