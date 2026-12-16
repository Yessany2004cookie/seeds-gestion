// ════════════════════════════════════════════════════════════
//  CUENTAS POR COBRAR Y POR PAGAR (solo lectura)
//  Finanzas → «Cuentas por cobrar y pagar» (antes «Lo que nos deben y debemos»).
//  · Padres: mensualidades sin pagar, mes por mes y acumulado, con el
//    mismo criterio de los cierres de mes (deudoresDelMes = cobranzaDelMes
//    de Contabilidad). Un padre se cuenta una sola vez en el total aunque
//    deba varios meses o tenga hijos en dos secciones.
//  · El acumulado de los padres cuenta desde septiembre 2026 (la usuaria lo
//    eligió el 16-dic-2026). Lo de antes se informa aparte y no se suma.
//    Es solo para mostrar: no corrige datos de meses anteriores.
//  · Escuela (operatividad):
//      1) Cuentas por pagar registradas y sin pagar (tabla cuentas_por_pagar).
//      2) Estimado sin registrar, desde noviembre 2026: solo la RENTA de un
//         mes vencido sin gasto ni cuenta por pagar (monto = la última
//         renta registrada). La usuaria aclaró (16-dic-2026) que la escuela
//         solo debe rentas: salarios, luz, internet y agua de meses pasados
//         no se estiman; solo cuentan si están registrados.
//      3) El mes en curso va aparte: todavía no vence (aquí sí van los
//         salarios del mes que aún no se pagan).
//  Las secciones en pausa no generan cobro ni salario (pausaReglas.js).
//  No escribe nada en la base de datos ni cambia el flujo de cobros.
// ════════════════════════════════════════════════════════════
import { deudoresDelMes } from "./deudoresMes";
import { gastoDe, servicioDe, SERVICIOS, MESES } from "./resumenMes";
import { pausadaEnMes } from "./pausaReglas";

export const DESDE_PADRES = { anio: 2026, mesIdx: 8 }; // septiembre 2026: acumulado de los padres
export const DESDE = { anio: 2026, mesIdx: 10 }; // noviembre 2026: estimado de lo que debe la escuela
const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round(num(n) * 100) / 100;
const clave = (anio, mesIdx) => anio * 12 + mesIdx;
const K_DESDE = clave(DESDE.anio, DESDE.mesIdx);
const K_PADRES = clave(DESDE_PADRES.anio, DESDE_PADRES.mesIdx);
export const etiquetaMes = (anio, mesIdx) => `${MESES[mesIdx]} ${anio}`;

// Meses (año, mes) que tienen cobros de mensualidad enviados
function mesesConCobro(facturas) {
  const anioF = (f) => num(f.anio_correspondiente) || num(String(f.fecha_emision || "").slice(0, 4));
  const vistos = new Map();
  (facturas || []).filter((f) => (f.tipo_factura || "cobro") === "cobro" && f.estado !== "anulada").forEach((f) => {
    const mi = MESES.indexOf(f.mes_correspondiente), a = anioF(f);
    if (mi >= 0 && a) vistos.set(clave(a, mi), { anio: a, mesIdx: mi });
  });
  return [...vistos.entries()].sort((x, y) => x[0] - y[0]).map(([k, v]) => ({ k, ...v }));
}

// ── Lo que deben los padres ──
export function deudaPadres(data, hoy = new Date()) {
  const kHoy = clave(hoy.getFullYear(), hoy.getMonth());
  const todos = mesesConCobro(data.facturas).filter((m) => m.k <= kHoy);
  const padres = Object.fromEntries((data.padres || []).map((p) => [p.id, p]));
  const alumnos = data.alumnos || [];
  const nombrePadre = (id) => {
    if (String(id).startsWith("a:")) return alumnos.find((a) => a.id === String(id).slice(2))?.nombre || "Sin nombre";
    return padres[id]?.nombre || "Sin nombre";
  };
  const hijosDe = (id) => String(id).startsWith("a:") ? [] : alumnos.filter((a) => a.padre_id === id).map((a) => a.nombre);

  const calcular = (lista) => {
    const meses = []; const secs = {}; const porPadre = {}; let acum = 0;
    lista.forEach((m) => {
      const d = deudoresDelMes(data, m.mesIdx + 1, m.anio);
      if (!d.total.padres) return;
      acum = r2(acum + d.total.monto);
      meses.push({ k: m.k, anio: m.anio, mesIdx: m.mesIdx, etiqueta: etiquetaMes(m.anio, m.mesIdx), monto: d.total.monto, deudores: d.total.deudores, padres: d.total.padres, pct: d.total.pct, acumulado: acum });
      d.secciones.forEach((s) => {
        const x = secs[s.id] || (secs[s.id] = { id: s.id, nombre: s.nombre, porMes: {}, total: 0, padresIds: new Set() });
        x.porMes[m.k] = { monto: s.monto, deudores: s.deudores, padres: s.padres };
        x.total = r2(x.total + s.monto);
        Object.keys(s.porPadre || {}).forEach((p) => x.padresIds.add(p));
      });
      Object.entries(d.total.porPadre || {}).forEach(([p, v]) => {
        const x = porPadre[p] || (porPadre[p] = { id: p, nombre: nombrePadre(p), hijos: hijosDe(p), total: 0, meses: [] });
        x.total = r2(x.total + v); x.meses.push({ t: etiquetaMes(m.anio, m.mesIdx), v });
      });
    });
    const secciones = Object.values(secs).map((s) => ({ ...s, deudores: s.padresIds.size, padresIds: undefined }))
      .sort((a, b) => (a.id === "") - (b.id === "") || b.total - a.total || a.nombre.localeCompare(b.nombre));
    const lista_ = Object.values(porPadre).sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
    return { meses, secciones, padres: lista_, total: acum, deudores: lista_.length };
  };

  const desde = calcular(todos.filter((m) => m.k >= K_PADRES));
  const antes = calcular(todos.filter((m) => m.k < K_PADRES));
  return { ...desde, antes: { total: antes.total, deudores: antes.deudores, meses: antes.meses.filter((m) => m.monto > 0).length, desde: antes.meses.find((m) => m.monto > 0)?.etiqueta || "" } };
}

// ── Lo que debe la escuela (operatividad) ──
const TIPO = { salario: "Salario", renta: "Renta", servicio: "Servicio", otro: "Otro gasto" };

export function deudaEscuela(data, hoy = new Date()) {
  const kHoy = clave(hoy.getFullYear(), hoy.getMonth());
  const cxpTodas = data.cuentas_por_pagar || [];
  const gastos = data.gastos || [];
  const maestrosPorId = Object.fromEntries((data.maestros || []).map((m) => [m.id, m]));

  // 1) Registradas: cuentas por pagar sin pagar (de cualquier mes: son deudas reales)
  const registradas = cxpTodas.filter((c) => !c.pagada).map((c) => {
    const mi = MESES.indexOf(c.mes_correspondiente), a = num(c.anio_correspondiente) || hoy.getFullYear();
    return { id: c.id, concepto: c.descripcion || TIPO[c.tipo] || "Cuenta por pagar", tipo: TIPO[c.tipo] || "Otro gasto", mes: mi >= 0 ? etiquetaMes(a, mi) : "", k: mi >= 0 ? clave(a, mi) : kHoy, monto: num(c.monto), quien: c.maestro_id ? maestrosPorId[c.maestro_id]?.nombre || "" : "" };
  }).sort((x, y) => x.k - y.k || y.monto - x.monto);

  // 2) y 3) Estimado sin registrar, desde noviembre 2026 hasta el mes en curso
  const secPorId = Object.fromEntries((data.secciones || []).map((s) => [s.id, s]));
  const historial = [...gastos, ...cxpTodas];
  const ultimoServicio = (k, hastaK) => {
    // Último monto registrado de ese servicio (antes del mes, si hay; si no, el último que haya)
    const regs = historial.filter((x) => servicioDe(x) === k).map((x) => ({ m: num(x.monto), f: String(x.fecha || x.created_at || "") })).sort((a, b) => b.f.localeCompare(a.f));
    const corte = `${Math.floor(hastaK / 12)}-${String((hastaK % 12) + 1).padStart(2, "0")}-01`;
    return (regs.find((r) => r.f < corte) || regs[0])?.m || 0;
  };
  const usaServicio = (k) => historial.some((x) => servicioDe(x) === k);

  const estimado = []; // { mes, k, enCurso, items: [...] }
  for (let k = K_DESDE; k <= kHoy; k++) {
    const anio = Math.floor(k / 12), mesIdx = k % 12, mes = MESES[mesIdx];
    const prevA = mesIdx === 0 ? anio - 1 : anio, prevM = MESES[mesIdx === 0 ? 11 : mesIdx - 1];
    const gMes = gastos.filter((g) => gastoDe(g, mes, anio));
    const cMes = cxpTodas.filter((c) => c.mes_correspondiente === mes && (num(c.anio_correspondiente) || anio) === anio);
    const items = [];
    // Salarios (solo el mes en curso): maestro con grupo (en esta sucursal) o que cobró salario el mes anterior
    const pausadas = new Set((data.secciones || []).filter((s) => pausadaEnMes(s, data.secciones_pausas, anio, mesIdx)).map((s) => s.id));
    const pagadoAntes = new Set(gastos.filter((g) => g.tipo === "salario" && g.maestro_id && gastoDe(g, prevM, prevA)).map((g) => g.maestro_id));
    if (k === kHoy) (data.maestros || []).filter((m) => num(m.salario) > 0).forEach((m) => {
      const ids = (Array.isArray(m.secciones_ids) ? m.secciones_ids : []).filter((id) => secPorId[id]);
      if (!ids.length && !pagadoAntes.has(m.id)) return;
      const salario = ids.length ? num(m.salario) * (ids.filter((id) => !pausadas.has(id)).length / ids.length) : num(m.salario);
      const pagado = gMes.filter((g) => g.tipo === "salario" && g.maestro_id === m.id).reduce((s, g) => s + num(g.monto), 0);
      const enCxp = cMes.filter((c) => c.tipo === "salario" && c.maestro_id === m.id && !c.gasto_id).reduce((s, c) => s + num(c.monto), 0);
      const falta = r2(salario - pagado - enCxp);
      if (falta > 0.5) items.push({ concepto: `Salario de ${m.nombre}`, tipo: "Salario", monto: falta, nota: pagado > 0 ? `se pagó L ${Math.round(pagado).toLocaleString("es-HN")} de L ${Math.round(salario).toLocaleString("es-HN")}` : "sin pago registrado" });
    });
    // Servicios que la escuela usa y no tienen gasto ni cuenta por pagar ese mes
    const regsMes = [...gMes, ...cMes];
    SERVICIOS.forEach((s) => {
      // Meses vencidos: solo la renta (se paga con un mes de atraso). Luz, internet y agua solo en el mes en curso.
      if (k !== kHoy && s.k !== "renta") return;
      if (!usaServicio(s.k) || regsMes.some((x) => servicioDe(x) === s.k)) return;
      const monto = ultimoServicio(s.k, k);
      if (monto > 0) items.push({ concepto: `${s.t} de ${mes}`, tipo: s.k === "renta" ? "Renta" : "Servicio", monto, nota: "sin gasto ni cuenta por pagar; monto del último registro" });
    });
    estimado.push({ mes: etiquetaMes(anio, mesIdx), k, enCurso: k === kHoy, items, total: r2(items.reduce((t, x) => t + x.monto, 0)) });
  }

  const totReg = r2(registradas.reduce((t, x) => t + x.monto, 0));
  const vencido = estimado.filter((e) => !e.enCurso);
  const enCurso = estimado.find((e) => e.enCurso) || { items: [], total: 0, mes: etiquetaMes(hoy.getFullYear(), hoy.getMonth()) };
  const totEst = r2(vencido.reduce((t, e) => t + e.total, 0));
  return { registradas, totReg, estimado: vencido, totEst, enCurso, totalVencido: r2(totReg + totEst) };
}

// ── Reporte para Excel y PDF (formato de documentoFormal / vistas.jsx) ──
export function reporteCuentas(p, e, sede, hoy = new Date()) {
  const ROJO = "#A33A3A";
  const fecha = hoy.toLocaleDateString("es-HN", { day: "numeric", month: "long", year: "numeric" });
  const hojas = [
    { nombre: "Resumen", titulo: "Resumen", sangria: false,
      intro: `Al ${fecha}. Los padres le deben a la escuela ${L0(p.total)} (${p.deudores} padres), contando desde septiembre 2026. La escuela debe ${L0(e.totalVencido)} de meses que ya vencieron${e.enCurso.total ? ` y tiene ${L0(e.enCurso.total)} por pagar este mes (${e.enCurso.mes})` : ""}.`,
      columnas: [{ t: "Concepto" }, { t: "Monto", num: true, ancho: 120 }],
      filas: [
        { tipo: "sec", c: ["Cuentas por cobrar (lo que deben los padres)"] },
        { c: ["Mensualidades sin pagar desde septiembre 2026", p.total] },
        { tipo: "sec", c: ["Cuentas por pagar (lo que debe la escuela)"] },
        { c: ["Cuentas por pagar registradas", e.totReg] },
        { c: ["Estimado sin registrar (meses vencidos)", e.totEst] },
        { tipo: "tot", c: ["Total que debe la escuela (vencido)", e.totalVencido], color: e.totalVencido ? ROJO : undefined },
        { c: [`Por pagar este mes (${e.enCurso.mes}, aún no vence)`, e.enCurso.total] },
      ],
      pie: p.antes.total ? `Aparte, sin sumar: antes de septiembre 2026 quedan ${L0(p.antes.total)} de ${p.antes.deudores} padres sin revisar (desde ${p.antes.desde}).` : "" },
    { nombre: "Padres por mes", titulo: "Lo que deben los padres, mes por mes", sangria: false,
      columnas: [{ t: "Mes" }, { t: "Padres con cobro", ent: true, ancho: 90 }, { t: "Deben", ent: true, ancho: 70 }, { t: "Lo que deben del mes", num: true, ancho: 120 }, { t: "Acumulado", num: true, ancho: 120 }],
      filas: [
        ...p.meses.map((m) => ({ c: [m.etiqueta, m.padres, m.deudores, m.monto, m.acumulado] })),
        { tipo: "gran", c: ["Total desde septiembre 2026", "", p.deudores, p.total, p.total], color: p.total ? ROJO : undefined },
      ],
      pie: "Deben = padres con al menos un hijo con la mensualidad de ese mes sin pagar. En el total, cada padre cuenta una sola vez." },
    { nombre: "Por sección", titulo: "Lo que deben los padres, por sección", sangria: false, salto: true,
      columnas: [{ t: "Sección" }, ...p.meses.map((m) => ({ t: m.etiqueta, num: true, ancho: 105 })), { t: "Padres que deben", ent: true, ancho: 80 }, { t: "Acumulado", num: true, ancho: 115 }],
      filas: [
        ...p.secciones.map((s) => ({ c: [s.nombre, ...p.meses.map((m) => s.porMes[m.k]?.monto || 0), s.deudores, s.total] })),
        { tipo: "gran", c: ["Toda la escuela", ...p.meses.map((m) => m.monto), p.deudores, p.total], color: p.total ? ROJO : undefined },
      ],
      pie: "Un padre con hijos en dos secciones aparece en cada una, pero una sola vez en «Toda la escuela»." },
    { nombre: "Quiénes deben", titulo: "Padres que deben", sangria: false,
      columnas: [{ t: "Padre o madre" }, { t: "Hijos" }, { t: "Meses" }, { t: "Debe", num: true, ancho: 110 }],
      filas: p.padres.length ? [
        ...p.padres.map((x) => ({ c: [x.nombre, x.hijos.join(", "), x.meses.map((m) => m.t).join(", "), x.total] })),
        { tipo: "gran", c: ["Total", "", "", p.total] },
      ] : [{ c: ["Nadie debe", "", "", 0] }] },
    { nombre: "La escuela debe", titulo: "Lo que debe la escuela (operatividad)", sangria: false,
      columnas: [{ t: "Concepto" }, { t: "Tipo", ancho: 80 }, { t: "Mes", ancho: 110 }, { t: "Monto", num: true, ancho: 110 }],
      filas: [
        { tipo: "sec", c: ["Cuentas por pagar registradas"] },
        ...(e.registradas.length ? e.registradas.map((x) => ({ c: [x.concepto, x.tipo, x.mes, x.monto] })) : [{ c: ["No hay cuentas por pagar pendientes", "", "", 0] }]),
        { tipo: "tot", c: ["Subtotal registradas", "", "", e.totReg] },
        { tipo: "sec", c: ["Estimado sin registrar (meses vencidos)"] },
        ...(e.estimado.some((m) => m.items.length) ? e.estimado.flatMap((m) => m.items.map((x) => ({ c: [`${x.concepto} (${x.nota})`, x.tipo, m.mes, x.monto] }))) : [{ c: ["Nada pendiente", "", "", 0] }]),
        { tipo: "tot", c: ["Subtotal estimado", "", "", e.totEst] },
        { tipo: "gran", c: ["Total que debe la escuela (vencido)", "", "", e.totalVencido], color: e.totalVencido ? ROJO : undefined },
        { tipo: "vacia", c: [] },
        { tipo: "sec", c: [`Mes en curso: ${e.enCurso.mes} (aún no vence)`] },
        ...(e.enCurso.items.length ? e.enCurso.items.map((x) => ({ c: [`${x.concepto} (${x.nota})`, x.tipo, e.enCurso.mes, x.monto] })) : [{ c: ["Nada pendiente", "", "", 0] }]),
        { tipo: "tot", c: ["Por pagar este mes", "", "", e.enCurso.total] },
      ],
      pie: "Estimado: renta de un mes ya vencido que no está registrada, con el monto de la última renta. Salarios y otros servicios de meses pasados solo cuentan si están registrados como cuenta por pagar. El mes en curso muestra los salarios y servicios que faltan pagar este mes. Al registrarlos en Gastos, deudas y caja dejan de ser estimados." },
  ];
  return { titulo: "Cuentas por cobrar y pagar", periodo: fecha, modulo: "Finanzas", hojas, sede };
}
const L0 = (n) => `L ${Math.round(num(n)).toLocaleString("es-HN")}`;
