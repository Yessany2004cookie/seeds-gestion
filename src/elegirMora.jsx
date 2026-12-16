// ════════════════════════════════════════════════════════════
//  MORA AL REGISTRAR UN PAGO: elegir cuánto se cobró.
//  - Acumulada: un recargo por cada mes de atraso (como antes).
//  - Un solo mes: el recargo de un mes nada más.
//  - Otro monto: lo que el padre realmente pagó de mora.
//  - No cobré mora: se le perdonó.
//  El monto elegido es el que queda en mora_cobrada del comprobante,
//  y de ahí sale en el recibo y en los ingresos.
// ════════════════════════════════════════════════════════════
import "./elegirMora.css";

const lps = (v) => `L ${(Number(v) || 0).toLocaleString("en-US")}`;

// Estado inicial del formulario para la mora
export const moraInicial = (acumulada) => ({
  mora_opcion: Number(acumulada) > 0 ? "acumulada" : "ninguna",
  mora_otro: "",
});

// Monto de mora que se va a guardar según la opción elegida
export const moraElegida = (form, acumulada, unMes) => {
  const op = form?.mora_opcion;
  if (op === "acumulada") return Math.max(0, Number(acumulada) || 0);
  if (op === "un_mes") return Math.max(0, Number(unMes) || 0);
  if (op === "otro") return Math.max(0, Math.round((parseFloat(form?.mora_otro) || 0) * 100) / 100);
  return 0;
};

export function ElegirMora({ form, setForm, acumulada, unMes, meses, monto }) {
  if (!(Number(acumulada) > 0)) return null;
  const op = form.mora_opcion || "ninguna";
  const elegir = (v) => setForm({ ...form, mora_opcion: v });
  const valor = moraElegida(form, acumulada, unMes);
  const opciones = [
    { v: "acumulada", t: `Mora acumulada (${meses} ${meses === 1 ? "mes" : "meses"} de atraso)`, m: lps(acumulada) },
    ...(meses > 1 ? [{ v: "un_mes", t: "Mora de un solo mes", m: lps(unMes) }] : []),
    { v: "otro", t: "Otro monto (lo que pagó de mora)", m: null },
    { v: "ninguna", t: "No cobré mora (se la perdoné)", m: "L 0" },
  ];
  return (
    <div className="em-caja">
      <div className="em-titulo">⏰ ¿Cuánto pagó de mora?</div>
      <div className="em-opciones" role="radiogroup">
        {opciones.map((o) => (
          <label key={o.v} className={`em-op${op === o.v ? " activa" : ""}`}>
            <input type="radio" name="mora_opcion" checked={op === o.v} onChange={() => elegir(o.v)} />
            <span className="em-punto" />
            <span className="em-texto">{o.t}</span>
            {o.m && <span className="em-monto">{o.m}</span>}
          </label>
        ))}
      </div>
      {op === "otro" && (
        <div className="em-otro">
          <span>L</span>
          <input type="number" min="0" step="1" inputMode="decimal" autoFocus placeholder="Ej: 108"
            value={form.mora_otro} onChange={(e) => setForm({ ...form, mora_otro: e.target.value })} />
        </div>
      )}
      <div className="em-total">
        {valor > 0
          ? <>El recibo mostrará <b>{lps(valor)}</b> de mora y se sumará a tus ingresos. Total: <b>{lps((Number(monto) || 0) + valor)}</b></>
          : <>Sin mora en el recibo. Total: <b>{lps(Number(monto) || 0)}</b></>}
      </div>
    </div>
  );
}
