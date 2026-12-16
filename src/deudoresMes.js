// ════════════════════════════════════════════════════════════
//  PADRES QUE DEBEN EL MES (para los cierres de mes)
//  Solo lectura. Usa el mismo criterio que Contabilidad (cobranzaDelMes):
//  un cobro por alumno y mes (sin repetidos), y se da por pagado si tiene
//  comprobante o está marcado como pagado. No cambia el flujo de cobro.
//  Un padre es deudor si al menos uno de sus hijos no ha pagado ese mes.
//  En una sección se cuenta al padre una vez; en el total de la escuela,
//  también una sola vez aunque tenga hijos en varias secciones.
// ════════════════════════════════════════════════════════════
const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const pct = (n, t) => (t > 0 ? (n / t) * 100 : 0);

// mes: nombre ("Noviembre") o número 1-12
export function deudoresDelMes(data, mes, anio) {
  const nomMes = typeof mes === "number" ? MESES[mes - 1] : mes;
  const facturas = data?.facturas || [];
  const anioF = (f) => Number(f.anio_correspondiente) || Number(String(f.fecha_emision || "").slice(0, 4));
  const grupos = {};
  facturas.filter((f) => (f.tipo_factura || "cobro") === "cobro" && f.estado !== "anulada" && f.mes_correspondiente === nomMes && anioF(f) === anio)
    .forEach((f) => { (grupos[f.alumno_id] || (grupos[f.alumno_id] = [])).push(f); });
  const pagoPorCobro = {};
  facturas.filter((f) => f.tipo_factura === "comprobante" && f.estado !== "anulada" && f.cobro_id)
    .forEach((f) => { const p = pagoPorCobro[f.cobro_id]; if (!p || String(f.created_at || "") < String(p.created_at || "")) pagoPorCobro[f.cobro_id] = f; });

  const alumnos = Object.fromEntries((data?.alumnos || []).map((a) => [a.id, a]));
  const secNombre = Object.fromEntries((data?.secciones || []).map((s) => [s.id, String(s.nombre || "").trim()]));
  const secs = {}; const escuela = {};
  Object.entries(grupos).forEach(([alumnoId, lista]) => {
    lista.sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")));
    const monto = Number(lista[0].monto_total) || 0;
    const pago = lista.map((f) => pagoPorCobro[f.id]).find(Boolean);
    let debe = 0;
    if (pago) debe = Math.max(0, monto - (Number(pago.monto_total) || monto));
    else if (!lista.some((f) => f.estado === "pagada")) {
      const parcial = lista.find((f) => f.estado === "parcial" && Number(f.saldo) > 0);
      debe = parcial ? Number(parcial.saldo) : monto;
    }
    const al = alumnos[alumnoId];
    const padre = al?.padre_id || `a:${alumnoId}`;
    const sid = al?.seccion_id || "";
    const s = secs[sid] || (secs[sid] = { id: sid, nombre: secNombre[sid] || "Sin sección", padres: {}, alumnos: 0, alumnosDeben: 0 });
    s.alumnos++; if (debe > 0.009) s.alumnosDeben++;
    s.padres[padre] = (s.padres[padre] || 0) + debe;
    escuela[padre] = (escuela[padre] || 0) + debe;
  });
  // porPadre: lo que debe cada padre (solo los que deben), para sumar varios meses sin contar dos veces al mismo padre
  const resumir = (mapa) => { const v = Object.values(mapa); const d = v.filter((x) => x > 0.009); return { padres: v.length, deudores: d.length, alDia: v.length - d.length, monto: r2(d.reduce((a, b) => a + b, 0)), porPadre: Object.fromEntries(Object.entries(mapa).filter(([, x]) => x > 0.009)) }; };
  const secciones = Object.values(secs).map((s) => { const r = resumir(s.padres); return { id: s.id, nombre: s.nombre, ...r, pct: pct(r.deudores, r.padres), alumnos: s.alumnos, alumnosDeben: s.alumnosDeben }; })
    .sort((a, b) => (a.id === "") - (b.id === "") || b.pct - a.pct || a.nombre.localeCompare(b.nombre));
  const t = resumir(escuela);
  return { mes: nomMes, anio, secciones, total: { ...t, pct: pct(t.deudores, t.padres) } };
}

// Hoja para BarraDescargas / vista Excel (columnas y filas del formato de vistas.jsx)
export function hojaDeudores(d) {
  return {
    nombre: "Padres que deben",
    titulo: `Padres que deben ${d.mes} ${d.anio}`,
    columnas: [{ t: "Sección" }, { t: "Padres", ent: true, ancho: 70 }, { t: "Deben", ent: true, ancho: 70 }, { t: "% que debe", pct: true, ancho: 90 }, { t: "Cuánto deben", num: true, ancho: 120 }],
    filas: [
      ...d.secciones.map((s) => ({ c: [s.nombre, s.padres, s.deudores, s.pct, s.monto], color: s.deudores ? "#A33A3A" : undefined })),
      { tipo: "gran", c: ["Toda la escuela", d.total.padres, d.total.deudores, d.total.pct, d.total.monto], color: d.total.deudores ? "#A33A3A" : "#2F6B4F" },
    ],
    pie: "Padres con cobro de mensualidad de este mes. Debe = todavía no ha pagado (o pagó solo una parte). Un padre con hijos en dos secciones cuenta en cada una, pero una sola vez en el total.",
  };
}
