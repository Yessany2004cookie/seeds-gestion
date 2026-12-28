// ════════════════════════════════════════════════════════════
// INSIGNIA DE AÑO COMPLETADO — quién la recibe y con qué palabras
//
// Solo lectura. Mismo criterio de pago que los cierres (deudoresMes.js): un
// cobro por alumno y mes, pagado si tiene comprobante o está marcado pagado.
// Año completo = diciembre pagado y ningún cobro de ese año pendiente.
// El sistema empezó a registrar en julio de 2026, así que tener menos de 12
// pagos anotados no es deber: el video pone el check desde el primer mes anotado
// (administración puede corregirlo) y solo dice «12» cuando es desde enero.
// ════════════════════════════════════════════════════════════
export const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
export const PRIMER_ANIO = 2026;

const anioF = (f) => Number(f.anio_correspondiente) || Number(String(f.fecha_emision || "").slice(0, 4));

export function estadoDelAnio(data, anio) {
  const fs = (data.facturas || []).filter((f) => f.estado !== "anulada" && anioF(f) === anio && MESES.includes(f.mes_correspondiente));
  const esCobro = (f) => (f.tipo_factura || "cobro") === "cobro";
  const conComprobante = new Set((data.facturas || []).filter((f) => f.tipo_factura === "comprobante" && f.estado !== "anulada" && f.cobro_id).map((f) => f.cobro_id));
  const porAlumno = {};
  fs.forEach((f) => {
    const m = (porAlumno[f.alumno_id] || (porAlumno[f.alumno_id] = {}))[f.mes_correspondiente] || (porAlumno[f.alumno_id][f.mes_correspondiente] = { pagado: false });
    if (esCobro(f) ? f.estado === "pagada" || conComprobante.has(f.id) : f.tipo_factura === "comprobante") m.pagado = true;
  });
  const secs = Object.fromEntries((data.secciones || []).map((s) => [s.id, s]));
  const padres = Object.fromEntries((data.padres || []).map((p) => [p.id, p]));
  const listos = [], soloDiciembre = [];
  let becados = 0;
  (data.alumnos || []).filter((a) => a.estado === "activo").forEach((a) => {
    if (a.beca === true) { becados++; return; }
    const meses = porAlumno[a.id];
    if (!meses) return;
    const deben = MESES.filter((m) => meses[m] && !meses[m].pagado);
    const fila = { alumno: a, padre: padres[a.padre_id] || null, seccion: String(secs[a.seccion_id]?.nombre || "").trim(), pagados: MESES.filter((m) => meses[m]?.pagado).length, desde: MESES.findIndex((m) => meses[m]) };
    if (!deben.length && meses.Diciembre) listos.push(fila);
    else if (secs[a.seccion_id]?.pausada) return; // sección en pausa: no se le está cobrando
    else if (!deben.length || (deben.length === 1 && deben[0] === "Diciembre")) soloDiciembre.push({ ...fila, sinCobro: !meses.Diciembre });
  });
  const orden = (a, b) => a.seccion.localeCompare(b.seccion) || a.alumno.nombre.localeCompare(b.alumno.nombre);
  return { listos: listos.sort(orden), soloDiciembre: soloDiciembre.sort(orden), becados };
}

// Nombres sin apellidos. Con 4 palabras o más se toman los dos nombres; con 3 no se
// puede saber si la segunda es nombre o apellido, así que sale solo la primera.
export function soloNombres(completo) {
  const p = String(completo || "").trim().split(/\s+/).filter(Boolean).map((x) => x.charAt(0).toLocaleUpperCase("es") + x.slice(1).toLocaleLowerCase("es"));
  if (p.length < 4 || /^(de|del|la|las|los)$/i.test(p[1])) return p[0] || "";
  return `${p[0]} ${p[1]}`;
}
// "Big Fun 3 , 2026" → "Big Fun 3"
export const nivelDe = (seccion) => String(seccion || "").replace(/[\s,\-–]*\b20\d{2}\b/g, "").trim();

// Grupos que en diciembre van a la mitad del nivel (Big Fun 3 empezó el 20 de junio de 2026).
// Solo decide qué sale escogido al abrir; en la ventana se puede cambiar por alumno.
const A_MEDIO_NIVEL = { 2026: ["Big Fun 3"] };
export const tipoInicial = (nivel, anio) => ((A_MEDIO_NIVEL[anio] || []).includes(nivel) ? "mitad" : "anio");

export function mensajeInsignia({ padre, nombre, anio, desde, nivel, mitad, escuela }) {
  const p = String(padre || "").trim().split(/\s+/)[0];
  return `¡Felicidades${p ? ", " + p : ""}! 🎉\n\n` +
    (mitad ? `Su familia ${desde <= 6 ? "ya pagó la mitad del año de estudio" : "va al día a la mitad del año de estudio"} en ${escuela}. ¡Gracias por su confianza!\n\n` +
      `Y felicidades a ${nombre} por cursar la mitad de ${nivel}. ¡Vamos por la otra mitad!`
    : `Su familia completó ${desde === 0 ? "las 12 mensualidades" : "todas sus mensualidades"} del año ${anio} en ${escuela}. ¡Gracias por su confianza!\n\n` +
    (nivel ? `Y felicidades a ${nombre} por completar ${nivel}. Estamos listos para avanzar al siguiente nivel.` : `Y felicidades a ${nombre} por completar su año ${anio} de inglés.`)) +
    `\n\nEsta insignia es de ustedes 🧡`;
}
