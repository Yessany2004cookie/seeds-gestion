// ════════════════════════════════════════════════════════════
//  SECCIONES EN PAUSA: reglas (sin pantalla). Las usan cobros, planilla,
//  alertas y rentabilidad. La ventana está en src/seccionPausa.jsx.
// ════════════════════════════════════════════════════════════
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const clave = (anio, mesIdx) => `${anio}-${String(mesIdx + 1).padStart(2, "0")}`;

// Periodos de pausa de una sección: los del historial y, si hoy está en
// pausa y el historial no lo tiene (o no se pudo leer), el actual.
export function periodosPausa(sec, pausas) {
  if (!sec) return [];
  const suyos = (pausas || []).filter((p) => p.seccion_id === sec.id).map((p) => ({ desde: p.desde, hasta: p.hasta }));
  if (sec.pausada === true && !suyos.some((p) => !p.hasta)) suyos.push({ desde: sec.pausa_desde || "2000-01-01", hasta: null });
  return suyos;
}
// ¿La sección está en pausa en ese mes? (cuenta desde el mes de la pausa
// hasta el mes anterior al de la reactivación)
export function pausadaEnMes(sec, pausas, anio, mesIdx) {
  const k = clave(anio, mesIdx);
  return periodosPausa(sec, pausas).some((p) => String(p.desde).slice(0, 7) <= k && (!p.hasta || k < String(p.hasta).slice(0, 7)));
}
export const pausadaHoy = (sec) => sec?.pausada === true;
// Por nombre de mes (como guardan las facturas) y año
export const pausadaEnMesNombre = (sec, pausas, mes, anio) => pausadaEnMes(sec, pausas, anio, MESES.indexOf(mes));

