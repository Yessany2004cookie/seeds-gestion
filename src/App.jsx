import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabase } from "./supabaseClient";
import { useAjuste, registrarRecordatorios, ultimosRecordatorios } from "./ajustes";
import { card, input, btn, btnO, label, badge, tono, AZUL as AZUL_MARCA, NARANJA as NARANJA_MARCA } from "./estilo";
import { LOGO_SEEDS } from "./logo";
import { SELLO_SEEDS } from "./sello";
import { AlertasFinanzasPage, logoParaExcel } from "./alertasFinanzas";
import { encabezadoExcel } from "./documentoFormal";
import { FinResumenExcel, FinMaestrosExcel, FinGastosExcel, IngresosExcel, DescargasFinanzas, hojasResumen, hojasMaestros, hojasGastos, hojasIngresos } from "./finanzasExcel";
import { useVista, SelectorVista, EstilosVistas } from "./vistas";
import { ContabilidadPage } from "./contabilidad";
import { ResumenMesInicio } from "./resumenMesInicio";
import { BotonEditarMaestro, VentanaMaestro } from "./maestroEditar";
import { BotonPausa, FranjaPausa, VentanaPausa, pausadaEnMesNombre, pausadaHoy } from "./seccionPausa";
import { detalleSecciones, maestrosDe, MaestrosTarjeta, useOficina, SueldosOficina, useAbiertas, FlechaDetalle, DetalleSeccion } from "./seccionDetalle";
import { GrupoPage } from "./navegacion";
import { RentabilidadPage } from "./rentabilidadFinanzas";
import { CuentasPendientesPage } from "./cuentasPendientesPage";
import { InicioSoft } from "./inicioSoft";
import { LINK_FUENTES, CSS_CIFRAS, fuentesExcel, EXCEL_TEXTO, cargarFuentesInforme } from "./tipografia";
import { useContadorUso, UsoSistemaPanel, ContadorVisible } from "./usoSistema";
import { useRecorrido, Recorrido, BotonAyuda, PASOS_ADMIN } from "./recorrido";
import { SelectorFondo } from "./fondo";
import { useModulos, ModulosPanel } from "./modulos";
import { RespaldosAutomaticos } from "./respaldosAuto";
import { MarketingApp, MarketingPanel, PAGINAS_MARKETING } from "./marketing";
import { RrhhApp, RecursosHumanosPanel, PAGINAS_RRHH } from "./rrhh";
import { AvisoNovedadesInicio } from "./marketingNovedades";
import { ResumenMatricula, EncuestasDesercion, EnviarEncuesta, useEncuestas, encuestaDeAlumno } from "./desercion";
import { BotonCambiarSeccion, VentanaCambioSeccion, HistorialCambios, useCambiosSeccion, movidosA } from "./cambioSeccion";
import { deudoresDelMes } from "./deudoresMes";
import { useMarca, LogoEditable, TextoEditable, guardarMarca, guardarEtiqueta, mostrarPestana, ocultarPestana, ConfirmarConClave, PersonalizarPanel, ClaveSeguridadPanel, PESTANAS_FIJAS } from "./marca";
import { DocenteApp, PESTANAS_DOCENTE, PantallaMensaje, AdminDocentesPage, AccesoDocente, useAccesosDocentes, AvisoActivarModulo, AlertasInactividad } from "./docentes";
import { qrPendiente, AjustesMarcas } from "./marcasDocentes";
import { UsuariosPermisosPage, Desplegable, CabeceraConfig, clavePermiso } from "./configuracion";
import { paginaGuardada, usePestana } from "./recordar.js";
import {
  LogIn, LogOut, Users, BookOpen, FileText, CreditCard, Bell,
  Plus, Trash2, Edit, Search, Calendar, X, Eye,
  Send, Home, UserPlus, GraduationCap, Phone, Mail, DollarSign,
  Check, AlertCircle, Menu, RefreshCw, Download, Upload, Award, MessageCircle, Sparkles, ClipboardList,
  ChevronLeft as AtrasIcon, TrendingUp, Heart, Briefcase, Newspaper, MapPin,
  UserCog, Settings, Building2, Landmark, Layers, Palette, Lock, Puzzle, HardDrive, Database, UserCircle, ArrowLeftRight, BarChart3,
  Scale,
} from "lucide-react";

const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
// Devuelve el nombre del mes (ej "Julio") a partir de una fecha "AAAA-MM-DD".
// Se usa para contar ingresos por la FECHA REAL en que entró el dinero.
const mesDeFecha = (fecha) => {
  if(!fecha) return null;
  const m = parseInt(String(fecha).split("-")[1]); // "2026-07-29" -> 7
  return (m>=1 && m<=12) ? MESES[m-1] : null;
};
// Mes en que cuenta un ingreso en los reportes: el "mes al que suma"
// (mes_ingreso) que elige el usuario; si no existe, el mes de la fecha de pago
// real, y como ultimo respaldo el mes que corresponde.
const mesIngreso = (reg) => reg.mes_ingreso || mesDeFecha(reg.fecha_pago) || reg.mes_correspondiente || null;
// Mes en que cuenta un GASTO en los reportes: el "mes al que se resta"
// (mes_deduccion) que elige el usuario; si no existe, el mes que corresponde,
// y como ultimo respaldo la fecha real de pago.
const mesGasto = (g) => g.mes_deduccion || g.mes_correspondiente || mesDeFecha(g.fecha) || null;
// Año en que cuenta un registro: el de su fecha real. Solo se ajusta si el mes
// elegido queda del otro lado del cambio de año (ej. salario de Diciembre
// pagado el 5 de Enero cuenta en Diciembre del año anterior).
const anioAsignado = (fecha, mes, respaldo) => {
  const [y, m] = String(fecha || "").split("-").map(Number);
  if (!y) return Number(respaldo) || null;
  const ma = MESES.indexOf(mes), mf = (m || 0) - 1;
  if (ma < 0 || mf < 0) return y;
  // Solo se cruza de año en el cambio Nov/Dic <-> Ene/Feb; si no, el año de la fecha
  if (ma >= 10 && mf <= 1) return y - 1;
  if (ma <= 1 && mf >= 10) return y + 1;
  return y;
};
const ANIO_ACTUAL = new Date().getFullYear();
// ¿El ingreso / gasto cuenta en ese mes y año? (sin fecha ni año guardado, cuenta)
const esIngresoDe = (r, mes, anio) => mesIngreso(r) === mes && (anioAsignado(r.fecha_pago || r.fecha_venta || r.fecha_emision, mesIngreso(r), r.anio_correspondiente) ?? anio) === anio;
const esGastoDe = (g, mes, anio) => mesGasto(g) === mes && (anioAsignado(g.fecha, mesGasto(g), g.anio_correspondiente) ?? anio) === anio;
// --- Graduación con abonos parciales ---
// ¿Un cobro de graduación cuenta como ingreso? Si está pagado o abonado (parcial).
const gradCuenta = (v) => v.estado === "pagado" || v.estado === "abonado";
// Monto REAL recibido de un cobro de graduación: lo abonado; si no hay abonado
// (datos viejos marcados pagado), el precio completo.
const gradRecibido = (v) => {
  const ab = Number(v.abonado);
  if (ab > 0) return ab;
  return v.estado === "pagado" ? Number(v.precio_venta) : 0;
};
// Ganancia proporcional según lo recibido (si abonó la mitad, media ganancia).
const gradGananciaReal = (v) => {
  const pv = Number(v.precio_venta) || 0;
  if (pv <= 0) return Number(v.ganancia) || 0;
  const recibido = gradRecibido(v);
  return (Number(v.ganancia) || 0) * (recibido / pv);
};
// Fecha de hoy en hora local (Honduras), no en UTC
const hoyLocal = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split("T")[0]; };
// Cuentas por pagar sin pagar (de un mes, o de ese mes y anteriores)
const cxpPendientes = (data) => (data.cuentas_por_pagar || []).filter(c => !c.pagada);
// ── Flujo de caja: el dinero que realmente entró y salió, por la FECHA de pago ──
const enMesFecha = (fecha, mes, anio) => { const [y, m] = String(fecha || "").split("-").map(Number); return y === anio && MESES[(m || 0) - 1] === mes; };
const hastaFinDe = (fecha, mes, anio) => { const [y, m] = String(fecha || "").split("-").map(Number); if (!y) return false; const mi = MESES.indexOf(mes) + 1; return y < anio || (y === anio && m <= mi); };
// Cada movimiento cuenta en el MES AL QUE CORRESPONDE (mes al que suma / se resta),
// igual que Inicio y Reportes; si no tiene mes elegido, en el mes de su fecha de pago.
// Así el cierre de cada mes incluye lo de ese mes pagado a inicios del siguiente.
// Solo desde noviembre 2026 (apertura contable); los meses anteriores se quedan
// como estaban, por fecha de pago.
const K_CORTE_CAJA = 2026 * 12 + 10;
const kMesCaja = (fecha, mes, anioR) => {
  const [y, m] = String(fecha || "").split("-").map(Number);
  const kf = y && m ? y * 12 + m - 1 : null;
  if (kf != null && kf < K_CORTE_CAJA) return kf;
  const mi = MESES.indexOf(mes);
  if (mi >= 0) { const a = anioAsignado(fecha, mes, anioR); if (a && a * 12 + mi >= K_CORTE_CAJA) return a * 12 + mi; }
  return kf;
};
const movimientosCaja = (data) => {
  const L = [];
  (data.facturas || []).filter(f => f.tipo_factura === "comprobante" && f.fecha_pago).forEach(f => { const k = kMesCaja(f.fecha_pago, mesIngreso(f), f.anio_correspondiente); L.push({ f: f.fecha_pago, k: "entrada", c: "Mensualidades", v: Number(f.monto_total) || 0, km: k }); if (Number(f.mora_cobrada) > 0) L.push({ f: f.fecha_pago, k: "entrada", c: "Mora cobrada", v: Number(f.mora_cobrada), km: k }); });
  (data.ventas_material || []).filter(v => v.estado === "pagado" && v.fecha_pago).forEach(v => { const k = kMesCaja(v.fecha_pago, mesIngreso(v), v.anio_correspondiente); L.push({ f: v.fecha_pago, k: "entrada", c: "Materiales vendidos", v: Number(v.precio_venta) || 0, km: k }); L.push({ f: v.fecha_pago, k: "material", v: Number(v.costo) || 0, km: k }); });
  (data.cobros_graduacion || []).filter(v => gradCuenta(v) && v.fecha_pago).forEach(v => L.push({ f: v.fecha_pago, k: "entrada", c: "Graduación", v: gradRecibido(v), km: kMesCaja(v.fecha_pago, mesIngreso(v), v.anio_correspondiente) }));
  (data.otros_ingresos || []).forEach(i => L.push({ f: i.fecha_pago || i.fecha, k: "entrada", c: "Ingresos extra", v: Number(i.monto) || 0, km: kMesCaja(i.fecha_pago || i.fecha, mesIngreso(i), i.anio_correspondiente) }));
  (data.gastos || []).forEach(g => L.push({ f: g.fecha, k: g.tipo === "deuda" ? "deuda" : "gasto", g, v: Number(g.monto) || 0, km: kMesCaja(g.fecha, mesGasto(g), g.anio_correspondiente) }));
  (data.gastos_graduacion || []).forEach(g => L.push({ f: g.fecha, k: "graduacion", v: Number(g.monto) || 0, km: kMesCaja(g.fecha, mesGasto(g), g.anio_correspondiente) }));
  return L;
};
const cajaDelMes = (data, mes, anio) => {
  const L = movimientosCaja(data); const r = { entradas: 0, gastosMes: 0, atrasados: 0, deudas: 0, material: 0, graduacion: 0, saldo: 0, detAtrasados: [], detDeudas: [], ent: {}, sal: {} };
  const TS = { salario: "Salarios", renta: "Renta", deuda: "Pagos de deudas anteriores", material: "Costo de materiales", graduacion: "Gastos de graduación" };
  const kSel = anio * 12 + MESES.indexOf(mes);
  L.forEach(x => {
    const sig = x.k === "entrada" ? 1 : -1;
    if (x.km == null) return;
    if (x.km <= kSel) r.saldo += sig * x.v;
    if (x.km !== kSel) return;
    if (x.k === "entrada") r.ent[x.c] = (r.ent[x.c] || 0) + x.v;
    else { const t = x.k === "gasto" ? (TS[x.g.tipo] || "Otros gastos") : TS[x.k]; r.sal[t] = (r.sal[t] || 0) + x.v; }
    if (x.k === "entrada") r.entradas += x.v;
    else if (x.k === "deuda") { r.deudas += x.v; r.detDeudas.push(x.g); }
    else if (x.k === "material") r.material += x.v;
    else if (x.k === "graduacion") r.graduacion += x.v;
    else r.gastosMes += x.v;
  });
  r.salidas = r.gastosMes + r.atrasados + r.deudas + r.material + r.graduacion; r.neto = r.entradas - r.salidas;
  return r;
};
// Costo REAL de graduación de un mes: los gastos del evento registrados con fecha en ese mes
const gastosGradDe = (data, mes, anio) => (data.gastos_graduacion || []).filter(g => esGastoDe(g, mes, anio));
const costoGradDe = (data, mes, anio) => gastosGradDe(data, mes, anio).reduce((s, g) => s + (Number(g.monto) || 0), 0);
// Año de un cobro (mensualidad): el guardado, o el de su fecha de emisión
const anioCobro = (f) => Number(f.anio_correspondiente) || anioAsignado(f.fecha_emision, f.mes_correspondiente) || ANIO_ACTUAL;
const TIPOS_PAGO = [{value:"efectivo",label:"Efectivo"},{value:"transferencia",label:"Transferencia"},{value:"tarjeta",label:"Tarjeta"},{value:"deposito",label:"Depósito"}];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Dia del mes en que se "carga" el cobro (fijo para todos).
// Antes de ese dia, el mes se muestra como "No cargado aun".
const DIA_CARGA = 20;
// Devuelve true si el mes (indice 0-11) del anio ya paso su dia de carga.
const mesCargado = (mesIdx, anio) => {
  const hoy = new Date();
  const fechaCarga = new Date(anio, mesIdx, DIA_CARGA);
  return hoy >= fechaCarga;
};

// ── Helpers de sucursal ──
// IDs de las secciones que pertenecen a la sucursal activa.
const seccionesDeSucursal = (data, sucId) => new Set(data.secciones.filter(s=>s.sucursal_id===sucId).map(s=>s.id));
// ¿El alumno tiene al menos una matrícula (sección) en esta sucursal?
// Nota: como un alumno puede estar en varias sucursales, filtramos por su sección.
const alumnoEnSucursal = (al, secIds) => secIds.has(al.seccion_id);

// ── Normaliza teléfono para WhatsApp (Honduras) ──
// Detecta solo si el número ya trae el código de país 504 o no.
// Acepta: "9765-4321", "+504 9765 4321", "50497654321", "00504...", etc.
const telWA = (tel) => {
  if(!tel) return "";
  let d = String(tel).replace(/[^0-9]/g, "");  // dejar solo dígitos
  if(d.startsWith("00")) d = d.slice(2);        // 0050497654321 → 50497654321
  if(d.length === 8) d = "504" + d;             // 97654321 → 50497654321
  return d;                                      // si ya trae 504, se deja igual
};
// Muestra el número bonito para que se vea en pantalla
const telBonito = (tel) => { const d = telWA(tel); return d ? `+${d}` : "—"; };

// ── Abrir WhatsApp ──
// Usa el protocolo "whatsapp://" que abre DIRECTO la app de WhatsApp
// instalada (escritorio o celular), sin pasar por la página web intermedia.
const abrirWhatsApp = (tel, texto="") => {
  const num = telWA(tel);
  if(!num) return false;
  const q = texto ? `&text=${encodeURIComponent(texto)}` : "";
  const a = document.createElement('a');
  a.href = `whatsapp://send?phone=${num}${q}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
};
// Alternativa si la app no abre: WhatsApp Web
const linkWhatsAppWeb = (tel, texto="") => {
  const num = telWA(tel);
  const q = texto ? `&text=${encodeURIComponent(texto)}` : "";
  return `https://web.whatsapp.com/send?phone=${num}${q}`;
};

// ── Cálculo de mora (recargo por atraso) ──
// Ahora el recargo es un PORCENTAJE de la mensualidad, configurable por sección,
// y se ACUMULA: por cada mes de atraso se suma otro tanto del porcentaje.
// Ej: sección con 12%, factura de L 1000 con 2 meses de atraso → 12%+12% = 24% = L 240.
// Necesita la lista de secciones para saber el % de la sección del alumno.
const calcMora = (f, secciones=[], alumnos=[]) => {
  if (!f || f.estado === "pagada" || f.estado === "anulada" || f.tipo_factura === "comprobante") return 0;
  // Ubicar la sección del alumno de esta factura
  const al = alumnos.find(a => a.id === f.alumno_id);
  const sec = al ? secciones.find(s => s.id === al.seccion_id) : null;
  // Si este alumno está exento de mora, no se le cobra recargo aunque la sección la tenga
  if (al && al.mora_exenta === true) return 0;
  // Si la sección no tiene mora activa o el % es 0, no hay recargo
  if (!sec || sec.mora_activa !== true || !Number(sec.mora_porcentaje)) return 0;
  const hoy = new Date();
  const mesIdx = MESES.indexOf(f.mes_correspondiente);
  if (mesIdx === -1) return 0;
  const year = parseInt(String(f.fecha_emision||"").split("-")[0]) || hoy.getFullYear();
  // Día de vencimiento configurable por sección (por defecto 28)
  const diaVenc = Math.min(Math.max(Number(sec.dia_vencimiento)||28,1),31);
  const deadline = new Date(year, mesIdx, diaVenc, 23, 59, 59);
  if (hoy <= deadline) return 0;
  // Cuántos meses de atraso (mínimo 1 pasado el vencimiento)
  const mesesAtraso = Math.max(1, Math.ceil((hoy - deadline) / (1000*60*60*24*30)));
  const pct = Number(sec.mora_porcentaje) / 100;
  const recargo = Number(f.monto_total) * pct * mesesAtraso;
  return Math.round(recargo);
};

// Mora que realmente se cobró y quedó guardada en un comprobante de pago.
// Se usa para mostrarla en el recibo y para contarla como ingreso.
const moraCobrada = (f) => Number(f && f.mora_cobrada) || 0;

// Monto de la comisión ACH configurado para una sucursal (por defecto L 40).
const achDeSucursal = (sucursales, sucId) => {
  const s = (sucursales || []).find(x => x.id === sucId);
  const v = Number(s && s.ach_monto);
  return v > 0 ? v : 40;
};

// ── Capa de base de datos (Supabase) ──
const db = {
  // Se lee por páginas: Supabase devuelve como máximo 1000 filas por consulta,
  // y sin esto las facturas más nuevas dejarían de aparecer al pasar de 1000.
  async all(table){
    const todas=[];
    for(let i=0;;i++){
      const {data,error}=await supabase.from(table).select("*").order("created_at",{ascending:true}).order("id",{ascending:true}).range(i*1000,i*1000+999);
      if(error)throw error;
      todas.push(...(data||[]));
      if(!data||data.length<1000)break;
    }
    return todas;
  },
  async insert(table,row){ const {error}=await supabase.from(table).insert(row); if(error)throw error; },
  async insertMany(table,rows){ const {error}=await supabase.from(table).insert(rows); if(error)throw error; },
  async update(table,id,changes){ const {error}=await supabase.from(table).update(changes).eq("id",id); if(error)throw error; },
  async remove(table,id){ const {error}=await supabase.from(table).delete().eq("id",id); if(error)throw error; },
  async upsertMany(table,rows){ const {error}=await supabase.from(table).upsert(rows); if(error)throw error; },
};

// ── Número de la siguiente factura o comprobante ──
// Antes se usaba la cantidad de facturas (+1): al borrar repetidas, o al filtrar
// por sucursal, el número se repetía. Ahora se toma el número más alto guardado
// en la base de datos (FC y CP comparten la misma numeración, como siempre).
async function ultimoNumeroFactura(){
  let max=0;
  for(let i=0;;i++){
    const {data,error}=await supabase.from("facturas").select("numero_factura").range(i*1000,i*1000+999);
    if(error)throw error;
    (data||[]).forEach(f=>{const m=/(\d+)\s*$/.exec(String(f.numero_factura||""));if(m)max=Math.max(max,Number(m[1]));});
    if(!data||data.length<1000)break;
  }
  return max;
}
// Año al que corresponde una factura (si no se guardó, el de su fecha de emisión)
const anioFactura=(f)=>Number(f.anio_correspondiente)||Number(String(f.fecha_emision||"").slice(0,4))||null;

// ── Logo precargado para dibujarlo en las facturas ──
const logoImg = typeof Image !== "undefined" ? new Image() : null;
if (logoImg) { logoImg.src = LOGO_SEEDS; }
// Respaldo de roundRect por si el navegador no lo soporta
const cajaRedonda = (c,x,y,w,h,r) => {
  if (c.roundRect) { c.beginPath(); c.roundRect(x,y,w,h,r); return; }
  c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
};
// Dibuja el logo en la esquina superior izquierda del canvas (si ya cargó)
const dibujarLogo = (c, x=18, y=16, size=58) => {
  try {
    if (logoImg && logoImg.complete && logoImg.naturalWidth) {
      // Mantener la proporcion real del logo, centrado dentro del cuadro "size"
      const nw = logoImg.naturalWidth, nh = logoImg.naturalHeight;
      const escala = Math.min(size/nw, size/nh);
      const w = nw*escala, h = nh*escala;
      const dx = x + (size-w)/2, dy = y + (size-h)/2;
      c.drawImage(logoImg, dx, dy, w, h);
    }
  } catch(e){}
};

// ── Sello precargado para las facturas formales ──
const selloImg = typeof Image !== "undefined" ? new Image() : null;
if (selloImg) { selloImg.src = SELLO_SEEDS; }
const dibujarImagen = (c, img, x, y, w, h, alpha=1, rot=0) => {
  try {
    if (!img || !img.complete || !img.naturalWidth) return;
    c.save(); c.globalAlpha = alpha;
    c.translate(x + w/2, y + h/2); if (rot) c.rotate(rot);
    c.drawImage(img, -w/2, -h/2, w, h);
    c.restore();
  } catch(e){}
};

// ── Mensajes formales y amables para WhatsApp ──
// Saludo según la hora: días hasta 11:59, tardes hasta 6:59 p. m., noches después.
const saludoHora = (d = new Date()) => {
  const h = d.getHours();
  if (h >= 5 && h < 12) return "Buenos días";
  if (h >= 12 && h < 19) return "Buenas tardes";
  return "Buenas noches";
};
const lempiras = (n) => `L ${Number(n||0).toLocaleString("es-HN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const FIRMA_MENSAJE = "Seeds English School";
// Despedida según la hora, para que el mensaje suene más cercano.
const despedidaHora = (d = new Date()) => {
  const h = d.getHours();
  if (h >= 5 && h < 12) return "Que tenga un excelente día";
  if (h >= 12 && h < 19) return "Que tenga una linda tarde";
  return "Que tenga una linda noche";
};

// Texto que acompaña la factura de cobro o el comprobante de pago.
// Corto, formal y amable.
const mensajeFactura = (f, al, padre, sec, mora, tipo) => {
  const esPago = tipo === "comprobante";
  const quien = padre?.nombre ? `estimado(a) ${padre.nombre}` : "estimada familia";
  const mes = String(f.mes_correspondiente||"").toLowerCase();
  const nombreCorto = al?.nombre ? String(al.nombre).trim().split(/\s+/)[0] : "";
  const alumno = nombreCorto ? ` de ${nombreCorto}` : "";
  const total = lempiras((Number(f.monto_total)||0) + (Number(mora)||0));
  if (esPago) {
    return `${saludoHora()}, ${quien}. Recibimos con gusto su pago de ${total} de la mensualidad de ${mes}${alumno}. Le adjuntamos su comprobante N.º ${f.numero_factura}. ¡Gracias por su puntualidad! ${despedidaHora()}.\n\n${FIRMA_MENSAJE}`;
  }
  const dia = Math.min(Math.max(Number(sec?.dia_vencimiento)||28,1),31);
  return `${saludoHora()}, ${quien}. Le compartimos con gusto la factura N.º ${f.numero_factura} de la mensualidad de ${mes}${alumno}, por ${total}, con fecha límite el ${dia} de ${mes}. ¡Gracias por su confianza! ${despedidaHora()}.\n\n${FIRMA_MENSAJE}`;
};

// ── Imagen de factura formal (Canvas) ──
// Factura de cobro mensual y comprobante de pago, solo con sello (sin firma ni nombre).
const generarImgFactura = (f, al, padre, sec, mora, tipo) => {
  const esPago = tipo === "comprobante";
  const W = 600, H = 780, K = 2; // se dibuja al doble para que se vea nítida
  const cv = document.createElement('canvas'); cv.width = W*K; cv.height = H*K;
  const c = cv.getContext('2d'); c.scale(K, K);
  // El comprobante de pago va todo en azul marino de la escuela; la factura de cobro sigue en naranja.
  const AZUL = '#1B2A4A', NARANJA = '#EA580C', ACENTO = esPago ? AZUL : NARANJA, DETALLE = esPago ? '#4A6A9C' : NARANJA, VERDE = '#166534', GRIS = '#475569', LINEA = '#CBD5E1';
  const SERIF = 'Manrope,"Segoe UI",Arial,sans-serif', SANS = 'Inter,"Segoe UI",Arial,sans-serif';
  const linea = (x1,y1,x2,y2,col=LINEA,w=1) => { c.strokeStyle=col; c.lineWidth=w; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke(); };

  c.fillStyle = '#fff'; c.fillRect(0,0,W,H);
  // Marco doble
  c.strokeStyle = AZUL; c.lineWidth = 2; c.strokeRect(10,10,W-20,H-20);
  c.lineWidth = 0.6; c.strokeRect(15,15,W-30,H-30);
  c.fillStyle = ACENTO; c.fillRect(16,16,W-32,6);

  // Encabezado: logo, nombre de la escuela y recuadro del documento
  dibujarLogo(c, 32, 30, 84);
  c.textAlign = 'left'; c.fillStyle = AZUL; c.font = `bold 19px ${SERIF}`;
  c.fillText('SEEDS ENGLISH SCHOOL', 128, 60);
  c.fillStyle = GRIS; c.font = `12px ${SANS}`;
  c.fillText('Jesús de Otoro, Intibucá, Honduras', 128, 80);
  c.fillText('Administración', 128, 97);

  c.strokeStyle = ACENTO; c.lineWidth = 1.2; c.strokeRect(392, 30, 176, 78);
  c.fillStyle = ACENTO; c.fillRect(392, 30, 176, 26);
  c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = `bold 12px ${SANS}`;
  c.fillText(esPago ? 'COMPROBANTE DE PAGO' : 'FACTURA DE COBRO', 480, 48);
  c.fillStyle = AZUL; c.font = `bold 15px ${SANS}`;
  c.fillText(`N.º ${f.numero_factura||'—'}`, 480, 78);
  c.fillStyle = GRIS; c.font = `11px ${SANS}`;
  c.fillText(`Emisión: ${f.fecha_emision||'—'}`, 480, 97);

  linea(32, 128, W-32, 128, AZUL, 1.5);
  linea(32, 132, W-32, 132, DETALLE, 0.8);

  // Datos del alumno y del documento
  const etiqueta = (t, x, y) => { c.textAlign='left'; c.fillStyle=ACENTO; c.font=`bold 11px ${SANS}`; c.fillText(t, x, y); };
  const dato = (k, v, x, y) => {
    c.textAlign='left'; c.fillStyle=GRIS; c.font=`11px ${SANS}`; c.fillText(k, x, y);
    c.fillStyle='#0F172A'; c.font=`13px ${SANS}`; c.fillText(String(v||'—'), x, y+16);
  };
  etiqueta('DATOS DEL ALUMNO', 40, 162);
  dato('Alumno', al?.nombre, 40, 184);
  dato('Padre o encargado', padre?.nombre, 40, 222);
  dato('Teléfono', padre?.telefono, 40, 260);
  dato('Sección', sec?.nombre, 40, 298);
  etiqueta(esPago ? 'DATOS DEL PAGO' : 'DATOS DEL COBRO', 350, 162);
  dato('Mes correspondiente', f.mes_correspondiente, 350, 184);
  if (esPago) {
    const tp = TIPOS_PAGO.find(t=>t.value===f.tipo_pago)?.label || f.tipo_pago;
    dato('Fecha de pago', f.fecha_pago, 350, 222);
    dato('Forma de pago', tp, 350, 260);
  } else {
    dato('Fecha límite de pago', `${Math.min(Math.max(Number(sec?.dia_vencimiento)||28,1),31)} de ${f.mes_correspondiente||''}`, 350, 222);
  }

  // Tabla de conceptos
  let y = 340;
  c.fillStyle = '#F1F5F9'; c.fillRect(32, y, W-64, 30);
  linea(32, y, W-32, y, AZUL, 1); linea(32, y+30, W-32, y+30, ACENTO, 2);
  c.fillStyle = AZUL; c.font = `bold 12px ${SANS}`;
  c.textAlign='left'; c.fillText('CONCEPTO', 46, y+19);
  c.textAlign='right'; c.fillText('MONTO', W-46, y+19);
  y += 56;
  c.fillStyle = '#0F172A'; c.font = `13px ${SANS}`;
  c.textAlign='left'; c.fillText(`Mensualidad de ${f.mes_correspondiente||''}`, 46, y);
  c.textAlign='right'; c.fillText(lempiras(f.monto_total), W-46, y);
  if (mora > 0) {
    y += 28;
    c.textAlign='left'; c.fillText('Recargo por pago tardío', 46, y);
    c.textAlign='right'; c.fillText(lempiras(mora), W-46, y);
  }
  y += 18; linea(32, y, W-32, y);

  // Total
  y += 14;
  c.fillStyle = AZUL; c.fillRect(W-292, y, 260, 44);
  c.fillStyle = DETALLE; c.fillRect(W-292, y, 6, 44);
  c.fillStyle = '#fff'; c.font = `bold 13px ${SANS}`; c.textAlign='left';
  c.fillText(esPago ? 'TOTAL PAGADO' : 'TOTAL A PAGAR', W-278, y+27);
  c.font = `bold 18px ${SANS}`; c.textAlign='right';
  c.fillText(lempiras((Number(f.monto_total)||0) + (Number(mora)||0)), W-46, y+28);
  if (!esPago) {
    c.textAlign='left'; c.fillStyle = GRIS; c.font = `12px ${SANS}`;
    c.fillText('Estado: Pendiente de pago', 40, y+27);
  }
  const yTotal = y;

  // Nota
  y += 76;
  c.fillStyle = GRIS; c.font = `italic 11.5px ${SERIF}`; c.textAlign='left';
  if (esPago) {
    c.fillText('Hacemos constar que se recibió el pago detallado en este comprobante.', 40, y);
    c.fillText('Agradecemos su confianza y puntualidad.', 40, y+17);
  } else {
    c.fillText('Le agradecemos realizar su pago a más tardar en la fecha límite indicada', 40, y);
    c.fillText('y enviar su comprobante al número de administración.', 40, y+17);
  }

  // Sello grande de PAGADO, bien visible, a la izquierda del sello de la escuela
  if (esPago) {
    c.save();
    c.translate(190, yTotal + 195);
    c.strokeStyle = VERDE; c.fillStyle = VERDE;
    c.lineWidth = 4; c.strokeRect(-140, -50, 280, 100);
    c.lineWidth = 1.5; c.strokeRect(-132, -42, 264, 84);
    c.textAlign = 'center'; c.font = `800 42px ${SERIF}`;
    c.fillText('✓ PAGADO', 0, 8);
    c.font = `bold 12px ${SANS}`;
    c.fillText(`${f.mes_correspondiente||''} · ${f.fecha_pago||''}`.toUpperCase(), 0, 30);
    c.restore();
  }

  // Sello (sin firma ni nombre de quien firma)
  const yf = H - 210;
  dibujarImagen(c, selloImg, 380, yf-6, 160, 160, 0.9, -0.12);

  // Pie
  linea(32, H-38, W-32, H-38, ACENTO, 1);
  c.textAlign='center'; c.fillStyle='#64748B'; c.font=`10.5px ${SANS}`;
  c.fillText('Documento emitido por Seeds English School · Jesús de Otoro, Intibucá, Honduras', W/2, H-22);
  return cv.toDataURL('image/png');
};

// ── Imagen de factura de MATERIAL (cobro o comprobante) ──
const generarImgMaterial = (v, al, padre, sec, tipo) => {
  const esPago = tipo === "comprobante";
  const cv = document.createElement('canvas'); cv.width=600; cv.height=560;
  const c = cv.getContext('2d');
  c.fillStyle='#fff'; c.fillRect(0,0,600,560);
  c.fillStyle=esPago?'#059669':'#D97706'; c.fillRect(0,0,600,84);
  c.save(); c.fillStyle='#fff'; cajaRedonda(c,12,10,64,64,10); c.fill(); c.restore();
  dibujarLogo(c, 16, 14, 56);
  c.fillStyle='#fff'; c.font='bold 22px Segoe UI,sans-serif'; c.textAlign='center';
  c.fillText('Seeds English School',300,34);
  c.fillStyle=esPago?'#D1FAE5':'#FEF3C7'; c.font='12px Segoe UI,sans-serif';
  c.fillText('Jesús de Otoro, Intibucá, Honduras',300,55);
  c.fillStyle='#fff'; c.font='11px Segoe UI,sans-serif';
  c.fillText(String(v.fecha_venta||''),300,74);
  c.fillStyle=esPago?'#059669':'#D97706'; c.fillRect(0,84,600,4);
  c.fillStyle=esPago?'#059669':'#D97706'; c.font='bold 19px Segoe UI,sans-serif';
  c.fillText(esPago?'COMPROBANTE DE MATERIAL':'COBRO DE MATERIAL',300,116);
  c.fillStyle='#1E293B'; c.font='bold 15px Segoe UI,sans-serif';
  c.fillText(v.numero,300,140);
  c.strokeStyle='#E2E8F0'; c.lineWidth=1;
  c.beginPath(); c.moveTo(40,158); c.lineTo(560,158); c.stroke();
  c.textAlign='left'; c.fillStyle=esPago?'#059669':'#D97706'; c.font='bold 12px Segoe UI,sans-serif';
  c.fillText('DATOS DEL ALUMNO',50,182);
  c.fillStyle='#334155'; c.font='13px Segoe UI,sans-serif';
  c.fillText(`Alumno:   ${al?.nombre||'—'}`,50,204);
  c.fillText(`Padre:    ${padre?.nombre||'—'}`,50,224);
  c.fillText(`Teléfono: ${padre?.telefono||'—'}`,50,244);
  c.fillText(`Sección:  ${sec?.nombre||'—'}`,50,264);
  c.fillStyle=esPago?'#059669':'#D97706'; c.font='bold 12px Segoe UI,sans-serif';
  c.fillText('DETALLE',350,182);
  c.fillStyle='#334155'; c.font='13px Segoe UI,sans-serif';
  c.fillText(`Mes: ${v.mes_correspondiente||'—'}`,350,204);
  if(esPago){c.fillText(`Fecha pago: ${v.fecha_pago||v.fecha_venta||'—'}`,350,224);c.fillText(`Tipo pago: ${v.tipo_pago||'—'}`,350,244);}
  else{c.fillText(`Límite: ${Math.min(Math.max(Number(v.dia_vencimiento)||28,1),31)} de ${v.mes_correspondiente||''}`,350,224);}
  c.beginPath(); c.moveTo(40,288); c.lineTo(560,288); c.stroke();
  c.fillStyle='#F1F5F9'; c.fillRect(40,298,520,32);
  c.fillStyle='#475569'; c.font='bold 12px Segoe UI,sans-serif';
  c.fillText('Material',55,319); c.textAlign='center'; c.fillText('Cant.',360,319);
  c.textAlign='right'; c.fillText('Total',545,319);
  c.textAlign='left'; c.fillStyle='#1E293B'; c.font='14px Segoe UI,sans-serif';
  c.fillText(v.nombre_material||'Material',55,353);
  c.textAlign='center'; c.fillText(String(v.cantidad||1),360,353);
  c.textAlign='right'; c.fillText(`L ${Number(v.precio_venta).toLocaleString()}`,545,353);
  let y=378;
  c.beginPath();c.moveTo(40,y);c.lineTo(560,y);c.stroke();y+=12;
  c.fillStyle=esPago?'#059669':'#D97706'; c.fillRect(40,y,520,48);
  c.fillStyle='#fff'; c.font='bold 20px Segoe UI,sans-serif';
  c.textAlign='left'; c.fillText(esPago?'TOTAL PAGADO:':'TOTAL A PAGAR:',60,y+31);
  c.textAlign='right'; c.fillText(`L ${Number(v.precio_venta).toLocaleString()}`,540,y+31);
  y+=68;
  if(esPago){
    c.save();c.translate(300,y+20);
    c.strokeStyle='#059669';c.lineWidth=4;c.font='bold 44px Segoe UI,sans-serif';c.textAlign='center';
    c.strokeText('✓ PAGADO',0,0);c.restore();y+=50;
  }
  c.fillStyle='#64748B'; c.font='11px Segoe UI,sans-serif'; c.textAlign='center';
  c.fillText('Seeds English School 🌱',300,y+15);
  c.strokeStyle='#E2E8F0'; c.lineWidth=2; c.strokeRect(1,1,598,558);
  return cv.toDataURL('image/png');
};

// ── Imagen de factura de GRADUACIÓN (cobro o comprobante, varios conceptos) ──
const generarImgGraduacion = (v, al, padre, sec, tipo) => {
  const esPago = tipo === "comprobante";
  const detalle = Array.isArray(v.detalle) ? v.detalle : (typeof v.detalle==="string" ? JSON.parse(v.detalle||"[]") : []);
  const filas = detalle.length || 1;
  const cv = document.createElement('canvas'); cv.width=600; cv.height=520 + filas*30;
  const H = cv.height;
  const c = cv.getContext('2d');
  c.fillStyle='#fff'; c.fillRect(0,0,600,H);
  // Encabezado morado (graduación)
  c.fillStyle=esPago?'#059669':'#7C3AED'; c.fillRect(0,0,600,84);
  c.save(); c.fillStyle='#fff'; cajaRedonda(c,12,10,64,64,10); c.fill(); c.restore();
  dibujarLogo(c, 16, 14, 56);
  c.fillStyle='#fff'; c.font='bold 22px Segoe UI,sans-serif'; c.textAlign='center';
  c.fillText('Seeds English School',300,34);
  c.fillStyle=esPago?'#D1FAE5':'#EDE9FE'; c.font='12px Segoe UI,sans-serif';
  c.fillText('Jesús de Otoro, Intibucá, Honduras',300,55);
  c.fillStyle='#fff'; c.font='11px Segoe UI,sans-serif';
  c.fillText(String(v.fecha_venta||''),300,74);
  c.fillStyle=esPago?'#059669':'#7C3AED'; c.fillRect(0,84,600,4);
  c.fillStyle=esPago?'#059669':'#7C3AED'; c.font='bold 19px Segoe UI,sans-serif';
  c.fillText(esPago?'🎓 COMPROBANTE DE GRADUACIÓN':'🎓 COBRO DE GRADUACIÓN',300,116);
  c.fillStyle='#1E293B'; c.font='bold 15px Segoe UI,sans-serif';
  c.fillText(v.numero,300,140);
  c.strokeStyle='#E2E8F0'; c.lineWidth=1;
  c.beginPath(); c.moveTo(40,158); c.lineTo(560,158); c.stroke();
  c.textAlign='left'; c.fillStyle=esPago?'#059669':'#7C3AED'; c.font='bold 12px Segoe UI,sans-serif';
  c.fillText('DATOS DEL ALUMNO',50,182);
  c.fillStyle='#334155'; c.font='13px Segoe UI,sans-serif';
  c.fillText(`Alumno:   ${al?.nombre||'—'}`,50,204);
  c.fillText(`Padre:    ${padre?.nombre||'—'}`,50,224);
  c.fillText(`Teléfono: ${padre?.telefono||'—'}`,50,244);
  c.fillText(`Sección:  ${sec?.nombre||'—'}`,50,264);
  c.fillStyle=esPago?'#059669':'#7C3AED'; c.font='bold 12px Segoe UI,sans-serif';
  c.fillText('DETALLE',350,182);
  c.fillStyle='#334155'; c.font='13px Segoe UI,sans-serif';
  c.fillText(`Mes: ${v.mes_correspondiente||'—'}`,350,204);
  if(esPago){c.fillText(`Fecha pago: ${v.fecha_pago||v.fecha_venta||'—'}`,350,224);c.fillText(`Tipo pago: ${v.tipo_pago||'—'}`,350,244);}
  else{c.fillText(`Límite: ${Math.min(Math.max(Number(v.dia_vencimiento)||28,1),31)} de ${v.mes_correspondiente||''}`,350,224);}
  c.beginPath(); c.moveTo(40,288); c.lineTo(560,288); c.stroke();
  // Tabla de conceptos
  c.fillStyle='#F1F5F9'; c.fillRect(40,298,520,32);
  c.fillStyle='#475569'; c.font='bold 12px Segoe UI,sans-serif';
  c.textAlign='left'; c.fillText('Concepto',55,319);
  c.textAlign='right'; c.fillText('Monto',545,319);
  let y=348;
  c.font='14px Segoe UI,sans-serif';
  (detalle.length?detalle:[{nombre:v.nombre_concepto||'Graduación',precio_venta:v.precio_venta}]).forEach(d=>{
    c.textAlign='left'; c.fillStyle='#1E293B'; c.fillText(d.nombre||'Concepto',55,y);
    c.textAlign='right'; c.fillText(`L ${Number(d.precio_venta).toLocaleString()}`,545,y);
    y+=30;
  });
  y+=6;
  c.strokeStyle='#E2E8F0';c.beginPath();c.moveTo(40,y);c.lineTo(560,y);c.stroke();y+=12;
  c.fillStyle=esPago?'#059669':'#7C3AED'; c.fillRect(40,y,520,48);
  c.fillStyle='#fff'; c.font='bold 20px Segoe UI,sans-serif';
  c.textAlign='left'; c.fillText(esPago?'TOTAL PAGADO:':'TOTAL A PAGAR:',60,y+31);
  c.textAlign='right'; c.fillText(`L ${Number(v.precio_venta).toLocaleString()}`,540,y+31);
  y+=68;
  if(esPago){
    c.save();c.translate(300,y+20);
    c.strokeStyle='#059669';c.lineWidth=4;c.font='bold 44px Segoe UI,sans-serif';c.textAlign='center';
    c.strokeText('✓ PAGADO',0,0);c.restore();y+=50;
  }
  c.fillStyle='#64748B'; c.font='11px Segoe UI,sans-serif'; c.textAlign='center';
  c.fillText('Seeds English School 🌱',300,y+15);
  c.strokeStyle='#E2E8F0'; c.lineWidth=2; c.strokeRect(1,1,598,H-2);
  return cv.toDataURL('image/png');
};

// ── Mensaje cordial del ESTADO DE CUENTA ──
// Cambia según la situación: si debe, un recordatorio amable; si está al día, un agradecimiento.
const primerNombre = (n) => String(n||"").trim().split(/\s+/)[0] || "";
const mensajeEstadoCuenta = (al, padre, totales) => {
  const L = (n)=>`L ${Number(n).toLocaleString()}`;
  const titulo = padre?.nombre ? `Estimado(a) ${padre.nombre}:` : "Estimada familia:";
  const hijo = primerNombre(al?.nombre) || "su hijo(a)";
  if (al?.beca === true)
    return { titulo, parrafo: `Le compartimos el estado de cuenta de ${hijo}. Gracias por confiar en Seeds English School; es un gusto acompañar a su familia en este camino.` };
  if ((Number(totales?.deuda)||0) > 0)
    return { titulo, parrafo: `Gracias por confiar en Seeds English School para la formación de ${hijo}. A la fecha queda un saldo pendiente de ${L(totales.deuda)}. Le invitamos con todo respeto a ponerse al día; si necesita un arreglo de pago, con gusto le atendemos. ¡Es un gusto acompañar a su familia!` };
  return { titulo, parrafo: `¡Muchas gracias por mantener al día las mensualidades de ${hijo}! Su puntualidad nos ayuda a seguir ofreciendo una educación de calidad. Es un gusto acompañar a su familia en este camino.` };
};
// Texto que acompaña la imagen en WhatsApp
const mensajeEstadoCuentaWA = (al, padre, totales, rangoTxt) => {
  const quien = padre?.nombre ? `estimado(a) ${padre.nombre}` : "estimada familia";
  const hijo = primerNombre(al?.nombre);
  const de = hijo ? ` de ${hijo}` : "";
  const deuda = Number(totales?.deuda)||0, mora = Number(totales?.mora)||0;
  let medio;
  if (al?.beca === true) medio = `Le compartimos con gusto el estado de cuenta${de} (${rangoTxt}). ¡Gracias por confiar en nosotros!`;
  else if (deuda > 0) medio = `Le compartimos con gusto el estado de cuenta${de} (${rangoTxt}). A la fecha queda un saldo pendiente de ${lempiras(deuda)}${mora>0?`, que incluye ${lempiras(mora)} de mora`:""}. Le invitamos con todo respeto a ponerse al día; si necesita un arreglo de pago, con gusto le atendemos por este medio. ¡Gracias por su confianza!`;
  else medio = `Le compartimos con gusto el estado de cuenta${de} (${rangoTxt}). ¡Está al día con sus mensualidades! Muchas gracias por su puntualidad y por confiar en nosotros.`;
  return `${saludoHora()}, ${quien}. ${medio} ${despedidaHora()}.\n\n${FIRMA_MENSAJE}`;
};
// Parte un texto en líneas que caben en el ancho dado (canvas)
const partirLineas = (c, texto, ancho) => {
  const out=[]; let lin="";
  String(texto).split(/\s+/).forEach(p=>{ const t=lin?lin+" "+p:p; if(c.measureText(t).width>ancho && lin){ out.push(lin); lin=p; } else lin=t; });
  if(lin) out.push(lin); return out;
};
// Recuadro cálido con el mensaje; devuelve su alto. Si dibujar=false solo mide.
const cajaMensajeEC = (c, y, msg, dibujar=true) => {
  const X=24, W=572, padX=18, F='Segoe UI,sans-serif';
  c.font=`13px ${F}`; const lineas=partirLineas(c, msg.parrafo, W-padX*2-6);
  const alto = 16+18+8+lineas.length*19+12;
  if(!dibujar) return alto;
  c.save();
  c.fillStyle='#FFF7ED'; cajaRedonda(c,X,y,W,alto,10); c.fill();
  c.fillStyle='#F97316'; cajaRedonda(c,X,y,5,alto,3); c.fill();
  c.textAlign='left'; c.fillStyle='#9A3412'; c.font=`bold 14px ${F}`;
  c.fillText(msg.titulo, X+padX, y+30);
  c.fillStyle='#334155'; c.font=`13px ${F}`;
  lineas.forEach((l,i)=>c.fillText(l, X+padX, y+16+18+8+14+i*19));
  c.restore();
  return alto;
};

// ── Imagen del ESTADO DE CUENTA anual (para WhatsApp) ──
const generarImgEstadoCuenta = (alumno, padre, sec, anio, filas, totales) => {
  const L=(n)=>`L ${Number(n).toLocaleString()}`;
  const filaH = 30, headerH = 270, footerH = 150;
  const msg = mensajeEstadoCuenta(alumno, padre, totales);
  const cv = document.createElement('canvas'); cv.width=620;
  const msgH = cajaMensajeEC(cv.getContext('2d'), 0, msg, false) + 14;
  const H = headerH + msgH + filas.length*filaH + footerH;
  cv.height=H;
  const c = cv.getContext('2d');
  c.fillStyle='#fff'; c.fillRect(0,0,620,H);
  // Encabezado naranja mas alto
  c.fillStyle='#F97316'; c.fillRect(0,0,620,120);
  // Tarjeta blanca para el logo (cuadrada, con buen tamano)
  c.save(); c.fillStyle='#fff'; cajaRedonda(c,24,18,84,84,14); c.fill(); c.restore();
  dibujarLogo(c, 32, 26, 68);
  // Texto del encabezado a la derecha del logo
  c.textAlign='left';
  c.fillStyle='#fff'; c.font='bold 26px Segoe UI,sans-serif';
  c.fillText('Seeds English School',124,50);
  c.fillStyle='#FFE7D1'; c.font='13px Segoe UI,sans-serif';
  c.fillText('Jesus de Otoro, Intibuca, Honduras',124,72);
  c.fillStyle='#fff'; c.font='bold 16px Segoe UI,sans-serif';
  c.fillText(`Estado de cuenta ${anio}`,124,96);
  let y=150;
  c.textAlign='left'; c.fillStyle='#1E293B'; c.font='bold 15px Segoe UI,sans-serif';
  c.fillText(alumno.nombre||'-',24,y); y+=22;
  c.font='12px Segoe UI,sans-serif'; c.fillStyle='#475569';
  c.fillText(`Padre/Encargado: ${padre?.nombre||'-'}   -   Tel: ${padre?.telefono||'-'}`,24,y); y+=18;
  c.fillText(`Seccion: ${sec?.nombre||'-'}   -   Mensualidad: ${alumno.beca?'Becado':L(totales.mensual)}`,24,y); y+=22;
  y += cajaMensajeEC(c, y, msg) + 14;
  c.fillStyle='#F1F5F9'; c.fillRect(24,y,572,28);
  c.fillStyle='#475569'; c.font='bold 12px Segoe UI,sans-serif';
  c.fillText('Mes',34,y+18);
  c.textAlign='center'; c.fillText('Estado',250,y+18);
  c.textAlign='center'; c.fillText('Fecha pago',380,y+18);
  c.textAlign='right'; c.fillText('Monto',586,y+18);
  y+=28;
  c.font='13px Segoe UI,sans-serif';
  filas.forEach((f,i)=>{
    if(i%2===1){c.fillStyle='#FAFAFA';c.fillRect(24,y,572,filaH);}
    c.textAlign='left'; c.fillStyle='#1E293B'; c.fillText(f.mes,34,y+20);
    c.textAlign='center';
    c.fillStyle=f.estadoColor; c.font='bold 12px Segoe UI,sans-serif';
    c.fillText(f.estadoTxt,250,y+20);
    c.font='12px Segoe UI,sans-serif'; c.fillStyle='#475569';
    c.fillText(f.fecha||'-',380,y+20);
    c.textAlign='right'; c.fillStyle=f.montoColor||'#1E293B'; c.font='13px Segoe UI,sans-serif';
    c.fillText(f.montoTxt,586,y+20);
    c.strokeStyle='#F1F5F9'; c.beginPath(); c.moveTo(24,y+filaH); c.lineTo(596,y+filaH); c.stroke();
    y+=filaH;
  });
  y+=14;
  // Solo se muestra lo que el padre debe (deuda), no el total pagado
  const hayMora = totales.mora>0;
  const boxW=hayMora?282:360, gap=16;
  let bx=hayMora?(620-(boxW*2+gap))/2:(620-boxW)/2;
  const box=(label,val,bg,fg)=>{
    c.fillStyle=bg; cajaRedonda(c,bx,y,boxW,56,8); c.fill();
    c.fillStyle=fg; c.textAlign='center'; c.font='12px Segoe UI,sans-serif';
    c.fillText(label,bx+boxW/2,y+22);
    c.font='bold 20px Segoe UI,sans-serif'; c.fillText(val,bx+boxW/2,y+46);
    bx+=boxW+gap;
  };
  if(hayMora) box('Mora por atraso',L(totales.mora),'#FEF2F2','#991B1B');
  box(hayMora?'Total pendiente (con mora)':'Total pendiente',L(totales.deuda),'#FFF7ED','#9A3412');
  y+=56+18;
  const fechaGen=new Date().toLocaleDateString("es-HN",{year:"numeric",month:"long",day:"numeric"});
  c.fillStyle='#64748B'; c.font='11px Segoe UI,sans-serif'; c.textAlign='center';
  c.fillText('Generado el '+fechaGen,310,y);
  y+=16; c.fillStyle='#94A3B8';
  c.fillText('Seeds English School - Area Administrativa',310,y);
  c.strokeStyle='#E2E8F0'; c.lineWidth=2; c.strokeRect(1,1,618,H-2);
  return cv.toDataURL('image/png');
};

// ── Imagen del estado de cuenta por RANGO de años (varios años en una imagen) ──
const generarImgEstadoCuentaRango = (alumno, padre, sec, bloques, totalesGlobal, rangoTxt) => {
  const L=(n)=>`L ${Number(n).toLocaleString()}`;
  const filaH=30, bandaH=30, headRowH=28;
  const topH=224; const totH=90; const footH=52;
  const bloqueH=(b)=>bandaH+headRowH+b.filasData.length*filaH+10;
  const msg=mensajeEstadoCuenta(alumno, padre, totalesGlobal);
  const cv=document.createElement('canvas'); cv.width=620;
  const msgH=cajaMensajeEC(cv.getContext('2d'),0,msg,false)+14;
  const H=topH+msgH+bloques.reduce((s,b)=>s+bloqueH(b),0)+totH+footH;
  cv.height=H;
  const c=cv.getContext('2d');
  c.fillStyle='#fff'; c.fillRect(0,0,620,H);
  c.fillStyle='#F97316'; c.fillRect(0,0,620,120);
  c.save(); c.fillStyle='#fff'; cajaRedonda(c,24,18,84,84,14); c.fill(); c.restore();
  dibujarLogo(c,32,26,68);
  c.textAlign='left'; c.fillStyle='#fff'; c.font='bold 26px Segoe UI,sans-serif';
  c.fillText('Seeds English School',124,50);
  c.fillStyle='#FFE7D1'; c.font='13px Segoe UI,sans-serif';
  c.fillText('Jesus de Otoro, Intibuca, Honduras',124,72);
  c.fillStyle='#fff'; c.font='bold 16px Segoe UI,sans-serif';
  c.fillText(`Estado de cuenta ${rangoTxt}`,124,96);
  let y=150;
  c.fillStyle='#1E293B'; c.font='bold 15px Segoe UI,sans-serif';
  c.fillText(alumno.nombre||'-',24,y); y+=22;
  c.font='12px Segoe UI,sans-serif'; c.fillStyle='#475569';
  c.fillText(`Padre/Encargado: ${padre?.nombre||'-'}   -   Tel: ${padre?.telefono||'-'}`,24,y); y+=18;
  c.fillText(`Seccion: ${sec?.nombre||'-'}   -   Mensualidad: ${alumno.beca?'Becado':L(totalesGlobal.mensual)}`,24,y); y+=22;
  y+=cajaMensajeEC(c,y,msg)+18;
  bloques.forEach(b=>{
    // Banda del año
    c.fillStyle='#FFEDD5'; cajaRedonda(c,24,y,572,bandaH-4,6); c.fill();
    c.fillStyle='#9A3412'; c.font='bold 14px Segoe UI,sans-serif'; c.textAlign='left';
    c.fillText(`Año ${b.anio}`,36,y+19);
    c.textAlign='right'; c.font='12px Segoe UI,sans-serif';
    c.fillText(b.totales.deuda>0?`Pendiente: ${L(b.totales.deuda)}`:'Al día',584,y+19);
    y+=bandaH;
    // Encabezado de tabla
    c.fillStyle='#F1F5F9'; c.fillRect(24,y,572,headRowH);
    c.fillStyle='#475569'; c.font='bold 12px Segoe UI,sans-serif'; c.textAlign='left';
    c.fillText('Mes',34,y+18);
    c.textAlign='center'; c.fillText('Estado',250,y+18); c.fillText('Fecha pago',380,y+18);
    c.textAlign='right'; c.fillText('Monto',586,y+18);
    y+=headRowH;
    c.font='13px Segoe UI,sans-serif';
    b.filasData.forEach((f,i)=>{
      if(i%2===1){c.fillStyle='#FAFAFA';c.fillRect(24,y,572,filaH);}
      c.textAlign='left'; c.fillStyle='#1E293B'; c.font='13px Segoe UI,sans-serif'; c.fillText(f.mes,34,y+20);
      c.textAlign='center'; c.fillStyle=f.estadoColor; c.font='bold 12px Segoe UI,sans-serif'; c.fillText(f.estadoTxt,250,y+20);
      c.font='12px Segoe UI,sans-serif'; c.fillStyle='#475569'; c.fillText(f.fecha||'-',380,y+20);
      c.textAlign='right'; c.fillStyle=f.montoColor||'#1E293B'; c.font='13px Segoe UI,sans-serif'; c.fillText(f.montoTxt,586,y+20);
      c.strokeStyle='#F1F5F9'; c.beginPath(); c.moveTo(24,y+filaH); c.lineTo(596,y+filaH); c.stroke();
      y+=filaH;
    });
    y+=10;
  });
  y+=4;
  const hayMora=totalesGlobal.mora>0;
  const boxW=hayMora?282:360, gap=16; let bx=hayMora?(620-(boxW*2+gap))/2:(620-boxW)/2;
  const box=(label,val,bg,fg)=>{ c.fillStyle=bg; cajaRedonda(c,bx,y,boxW,56,8); c.fill(); c.fillStyle=fg; c.textAlign='center'; c.font='12px Segoe UI,sans-serif'; c.fillText(label,bx+boxW/2,y+22); c.font='bold 20px Segoe UI,sans-serif'; c.fillText(val,bx+boxW/2,y+46); bx+=boxW+gap; };
  if(hayMora) box(`Mora por atraso (${rangoTxt})`,L(totalesGlobal.mora),'#FEF2F2','#991B1B');
  box(hayMora?'Total pendiente (con mora)':`Total pendiente (${rangoTxt})`,L(totalesGlobal.deuda),'#FFF7ED','#9A3412');
  y+=56+16;
  const fechaGen=new Date().toLocaleDateString("es-HN",{year:"numeric",month:"long",day:"numeric"});
  c.fillStyle='#64748B'; c.font='11px Segoe UI,sans-serif'; c.textAlign='center';
  c.fillText('Generado el '+fechaGen,310,y); y+=16;
  c.fillStyle='#94A3B8'; c.fillText('Seeds English School - Area Administrativa',310,y);
  c.strokeStyle='#E2E8F0'; c.lineWidth=2; c.strokeRect(1,1,618,H-2);
  return cv.toDataURL('image/png');
};

// ══════════════════════════
export default function App() {
  const [session, setSession] = useState(null);
  // Al girar el celular o cambiar el tamaño de la ventana, todo se reacomoda
  const [, setAncho] = useState(window.innerWidth);
  useEffect(() => { let t; const f = () => { clearTimeout(t); t = setTimeout(() => setAncho(window.innerWidth), 120); }; window.addEventListener("resize", f); return () => { window.removeEventListener("resize", f); clearTimeout(t); }; }, []);
  const [page, setPageRaw] = useState(() => paginaGuardada("seedsPage", "dashboard")); // al recargar sigue en la misma pantalla
  // Cada cambio de página queda en el historial: el botón "atrás" de la barra
  // (en celular) y el gesto/botón atrás del teléfono regresan a la anterior.
  const pageRef = useRef(page); pageRef.current = page;
  const setPage = useCallback((p) => { if (p === pageRef.current) return; history.pushState({ seedsPage: p }, ""); setPageRaw(p); }, []);
  useEffect(() => {
    if (!history.state?.seedsPage) history.replaceState({ ...history.state, seedsPage: "dashboard" }, "");
    const volver = (e) => setPageRaw(e.state?.seedsPage || "dashboard");
    window.addEventListener("popstate", volver); return () => window.removeEventListener("popstate", volver);
  }, []);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [gruposAbiertos, setGruposAbiertos] = useState({});
  const [data, setData] = useState({ sucursales:[], maestros:[], secciones:[], padres:[], alumnos:[], facturas:[], gastos:[], materiales:[], ventas_material:[], conceptos_graduacion:[], cobros_graduacion:[], otros_ingresos:[], gastos_graduacion:[], deudas:[], cuentas_por_pagar:[], secciones_pausas:[] });
  const [sucursalActiva, setSucursalActiva] = useState(null); // id de la sucursal seleccionada
  const [toast, setToast] = useState(null);
  // Rol del usuario: "cargando" | "admin" | "docente" | "sin_acceso"
  const [rol, setRol] = useState({ estado: "cargando", perfil: null });
  // Administración que también da clases: puede cambiar a la vista docente
  const [vistaDocente, setVistaDocente] = useState(()=>{try{return localStorage.getItem("seeds_vista")==="docente";}catch(e){return false;}});
  // Recorrido guiado y novedades de administración
  // Módulos activos de esta institución (Configuración → Sistema y respaldos)
  const modulos = useModulos(session);
  // Plantilla personalizable: logo, nombre y nombres de pestañas (Configuración → Sistema y respaldos)
  const marca = useMarca();
  const [personalizando, setPersonalizando] = useState(false);
  const [ocultarPest, setOcultarPest] = useState(null);
  useEffect(() => { document.title = marca.nombreO("Seeds English School") + " · " + marca.subtituloO("Sistema de Gestión"); }, [marca.nombre, marca.subtitulo]);
  // Con acceso por permisos solo se avisan las novedades de pantallas que puede ver
  const novedadVisible = useRef(()=>true);
  const recorrido = useRecorrido(rol.estado==="admin"&&!vistaDocente&&modulos.listo?session:null, "admin", (n)=>modulos.activo(n.modulo)&&novedadVisible.current(n));
  // Acceso por permisos (Configuración → Usuarios y permisos): null = administración completa.
  // Si no, la lista de pantallas que puede ver ("cobros.facturas", …).
  const permisos = rol.perfil?.rol==="personal" ? (Array.isArray(rol.perfil.permisos)?rol.perfil.permisos:[]) : null;
  const puede = (grupoId, paginaId) => !permisos || permisos.includes(clavePermiso(grupoId, paginaId));
  const cambiarVista = (docente) => { setVistaDocente(docente); try{localStorage.setItem("seeds_vista",docente?"docente":"admin");}catch(e){} };

  const showToast = (msg, type="success") => { setToast({msg,type}); setTimeout(()=>setToast(null),3500); };

  // Sesión de Supabase Auth
  useEffect(() => {
    supabase.auth.getSession().then(({data:{session}}) => { setSession(session); setLoading(false); });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_e, session) => setSession(session));
    return () => subscription.unsubscribe();
  }, []);

  // Cargar todos los datos
  const loadData = useCallback(async () => {
    try {
      const [sucursales,maestros,secciones,padres,alumnos,facturas,gastos,materiales,ventas_material,conceptos_graduacion,cobros_graduacion] = await Promise.all([
        db.all("sucursales"), db.all("maestros"), db.all("secciones"), db.all("padres"),
        db.all("alumnos"), db.all("facturas"), db.all("gastos"),
        db.all("materiales"), db.all("ventas_material"),
        db.all("conceptos_graduacion"), db.all("cobros_graduacion")
      ]);
      // tablas nuevas aparte: si aún no existen (migración no corrida), quedan vacías
      let otros_ingresos=[];
      try{ otros_ingresos=await db.all("otros_ingresos"); }catch(x){ otros_ingresos=[]; }
      let gastos_graduacion=[];
      try{ gastos_graduacion=await db.all("gastos_graduacion"); }catch(x){ gastos_graduacion=[]; }
      let deudas=[];
      try{ deudas=await db.all("deudas"); }catch(x){ deudas=[]; }
      let cuentas_por_pagar=[];
      try{ cuentas_por_pagar=await db.all("cuentas_por_pagar"); }catch(x){ cuentas_por_pagar=[]; }
      // Historial de secciones en pausa (supabase/secciones_pausa.sql)
      let secciones_pausas=[];
      try{ secciones_pausas=await db.all("secciones_pausas"); }catch(x){ secciones_pausas=[]; }
      setData({sucursales,maestros,secciones,padres,alumnos,facturas,gastos,materiales,ventas_material,conceptos_graduacion,cobros_graduacion,otros_ingresos,gastos_graduacion,deudas,cuentas_por_pagar,secciones_pausas});
      // Elegir sucursal activa: la guardada, o la primera disponible
      setSucursalActiva(prev=>{
        if(prev && sucursales.some(s=>s.id===prev)) return prev;
        const guardada=localStorage.getItem("seeds_sucursal");
        if(guardada && sucursales.some(s=>s.id===guardada)) return guardada;
        return sucursales[0]?.id || null;
      });
    } catch(e) { showToast("Error cargando datos: "+e.message,"error"); }
  }, []);

  // Averiguar el rol. Si el módulo de roles aún no se activó en Supabase
  // (no existe la tabla perfiles), todos siguen entrando como administración.
  useEffect(() => {
    if (!session) { setRol({ estado: "cargando", perfil: null }); return; }
    let vivo = true;
    supabase.from("perfiles").select("*").eq("user_id", session.user.id).maybeSingle().then(({ data: perfil, error }) => {
      if (!vivo) return;
      if (error) setRol({ estado: "admin", perfil: null });
      else if (!perfil) setRol({ estado: "sin_acceso", perfil: null });
      // "personal" (Acceso por permisos) usa el panel de administración, solo con lo marcado
      else setRol({ estado: perfil.rol === "docente" ? "docente" : perfil.rol === "marketing" ? "marketing" : perfil.rol === "rrhh" ? "rrhh" : "admin", perfil });
    });
    return () => { vivo = false; };
  }, [session]);

  useEffect(() => { if(session && rol.estado==="admin") loadData(); }, [session, rol.estado, loadData]);
  // Escaneó el QR de entrada y salida y su cuenta es también de docente: abre su portal para marcar
  useEffect(() => { if (rol.estado==="admin" && rol.perfil?.maestro_id && qrPendiente()) cambiarVista(true); }, [rol.estado, rol.perfil?.maestro_id]); // eslint-disable-line

  // Contador de tiempo de trabajo real (solo en el panel de administración)
  useContadorUso({ activo: !!session && rol.estado==="admin" && !permisos && modulos.listo && modulos.activo("contador") && !(rol.perfil?.maestro_id && vistaDocente), seccion: page, userId: session?.user?.id });

  const logout = async () => { await supabase.auth.signOut(); setSession(null); };

  if (loading) return <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"#F8FAFC"}}><div style={{textAlign:"center"}}><img src={marca.logoSrc} alt="" style={{width:80,height:80,objectFit:"contain",marginBottom:12}}/><p style={{color:"#64748B"}}>Cargando…</p></div></div>;
  if (!session) return <LoginPage showToast={showToast} toast={toast} />;
  if (rol.estado === "cargando") return <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"#F8FAFC",color:"#64748B",fontSize:14}}>Cargando…</div>;
  if (rol.estado === "docente" && !modulos.listo) return <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"#F8FAFC",color:"#64748B",fontSize:14}}>Cargando…</div>;
  if (rol.estado === "docente" && !modulos.activo("docentes")) return <PantallaMensaje titulo="El portal docente no está activo" texto="Administración desactivó el portal docente en esta institución." onSalir={logout} />;
  if (rol.estado === "docente") return <DocenteApp session={session} perfil={rol.perfil} />;
  if (rol.estado === "admin" && rol.perfil?.maestro_id && vistaDocente && modulos.activo("docentes")) return <DocenteApp session={session} perfil={rol.perfil} onVolver={()=>cambiarVista(false)} />;
  if (rol.estado === "marketing") return <MarketingApp session={session} perfil={rol.perfil} />;
  if (rol.estado === "rrhh") return <RrhhApp session={session} perfil={rol.perfil} />;
  if (rol.estado === "sin_acceso") return <PantallaMensaje titulo="Tu usuario no tiene acceso" texto="Pide a administración que te dé acceso al sistema." onSalir={logout} />;

  // Menú agrupado: cada grupo es un submenú que se abre y se cierra
  const GRUPOS_TODOS = [
    {id:"inicio",label:null,items:[{id:"dashboard",label:"Inicio",icon:Home}]},
    {id:"escuela",label:"Escuela y alumnado",icon:GraduationCap,items:[
      {id:"secciones",label:"Secciones",icon:BookOpen},{id:"maestros",label:"Maestros",icon:GraduationCap},
      {id:"alumnos",label:"Matrícula",icon:Users},{id:"docentes",label:"Gestión curricular",icon:ClipboardList,modulo:"docentes"}]},
    // Departamentos aparte: cada pestaña de Marketing y de Recursos humanos es su propia página.
    // "marketing" y "rrhh" conservan su id (enlaces de Inicio y novedades siguen llegando).
    {id:"marketing_g",label:"Marketing",icon:Heart,items:[
      {id:"marketing",label:"Novedades",icon:Newspaper},...PAGINAS_MARKETING.map(p=>({id:"mk_"+p.id,label:p.label,icon:p.icon}))]},
    // Entrada y salida (módulo "marcas") vive aquí: gráficas + detalle, y la ubicación de la sede y el QR solo para administración.
    {id:"rrhh_g",label:"Recursos humanos",icon:Briefcase,items:[
      ...PAGINAS_RRHH.map((p,i)=>({id:i?"rh_"+p.id:"rrhh",label:p.label,icon:p.icon,modulo:i?"rrhh":(modulos.activo("rrhh")?"rrhh":"marcas")})),
      {id:"rh_ubicacion",label:"Ubicación y código QR",icon:MapPin,modulo:"marcas"}]},
    {id:"cobros",label:"Cobros",icon:FileText,items:[
      {id:"facturas",label:"Facturas y pagos",icon:FileText},{id:"historial",label:"Historial",icon:Calendar},
      {id:"recordatorios",label:"Recordatorios",icon:Bell,modulo:"recordatorios"},{id:"materiales",label:"Materiales",icon:CreditCard,modulo:"materiales"},
      {id:"graduacion",label:"Graduación",icon:Award,modulo:"graduacion"}]},
    {id:"finanzas_g",label:"Finanzas",icon:DollarSign,items:[
      {id:"alertas",label:"Alertas",icon:AlertCircle,modulo:"alertas"},{id:"finanzas",label:"Gastos, deudas y caja",icon:DollarSign},
      {id:"ingresos",label:"Ingresos extra",icon:TrendingUp,modulo:"ingresos"},{id:"rentabilidad",label:"Rentabilidad de secciones",icon:BarChart3},{id:"cuentas",label:"Cuentas por cobrar y pagar",icon:Scale},{id:"reportes",label:"Reportes",icon:FileText}]},
    {id:"contab_g",label:"Contabilidad",icon:BookOpen,modulo:"contabilidad",items:[
      {id:"c_resultados",label:"Estado de resultados",icon:TrendingUp},{id:"c_balance",label:"Balance general",icon:BookOpen},
      {id:"c_flujo",label:"Flujo de efectivo",icon:DollarSign},{id:"c_diario",label:"Libro diario",icon:FileText},
      {id:"c_mayor",label:"Libro mayor",icon:FileText},{id:"c_balanza",label:"Balanza de comprobación",icon:Check},
      {id:"c_antiguedad",label:"Antigüedad de saldos",icon:Calendar},{id:"c_ajustes",label:"Asientos de ajuste",icon:Edit},{id:"c_cierre",label:"Cierre de mes",icon:Check},
      {id:"c_apertura",label:"Apertura",icon:Edit},{id:"c_catalogo",label:"Catálogo de cuentas",icon:ClipboardList}]},
    {id:"sistema_g",label:"Configuración",icon:Settings,items:[
      {id:"usuarios",label:"Usuarios y permisos",icon:UserCog},{id:"config",label:"Sucursales y secciones",icon:Building2},{id:"sistema",label:"Sistema y respaldos",icon:HardDrive}]},
  ].map(g=>modulos.activo(g.modulo)?{...g,label:g.label&&marca.etiqueta("g:"+g.id,g.label),items:g.items.filter(it=>modulos.activo(it.modulo)).map(it=>({...it,labelOriginal:it.label,label:marca.etiqueta("n:"+it.id,it.label),grupoId:g.id}))}:null).filter(g=>g&&g.items.length);
  // Lo que se puede repartir en Usuarios y permisos (Configuración queda solo para administración completa)
  const GRUPOS_PERMISOS = GRUPOS_TODOS.filter(g=>g.id!=="sistema_g").map(g=>({...g,items:g.items.map(it=>({...it,label:it.labelOriginal||it.label}))}));
  // Acceso por permisos: solo las pantallas marcadas (Configuración nunca)
  if (permisos) { for (let i=GRUPOS_TODOS.length-1;i>=0;i--) { const g=GRUPOS_TODOS[i]; g.items=g.id==="sistema_g"?[]:g.items.filter(it=>puede(g.id,it.id)); if(!g.items.length) GRUPOS_TODOS.splice(i,1); } }
  // Pestañas ocultas: no se ven en el menú (al personalizar se ven en gris para poder mostrarlas)
  const GRUPOS = GRUPOS_TODOS.map(g=>({...g,items:g.items.filter(it=>personalizando||!marca.oculta(it.id))})).filter(g=>g.items.length);
  const NAV = GRUPOS_TODOS.flatMap(g=>g.items.filter(it=>!marca.oculta(it.id)).map(it=>({...it,grupo:g.label})));
  // Si la página abierta es de un módulo que se apagó, se muestra Inicio
  // Las categorías también son páginas: "grupo:<id>" muestra sus tarjetas de navegación
  const grupoDe = (p) => typeof p==="string"&&p.startsWith("grupo:") ? GRUPOS_TODOS.map(g=>({...g,items:g.items.filter(it=>!marca.oculta(it.id))})).find(g=>g.label&&g.items.length&&"grupo:"+g.id===p) : null;
  const grupoPagina = grupoDe(page);
  const pageVisible = NAV.some(n=>n.id===page)||grupoPagina ? page : (NAV.some(n=>n.id==="dashboard") ? "dashboard" : NAV[0]?.id);
  const paginaPermitida = (id) => !id || NAV.some(n=>n.id===id) || (typeof id==="string" && id.startsWith("grupo:") && !!grupoDe(id));
  novedadVisible.current = (n) => !permisos || (!!n.ir && paginaPermitida(n.ir));

  // Vista de datos filtrada por la sucursal activa.
  // Como la sucursal vive en la sección, filtramos secciones y de ahí todo lo demás.
  const secIds = new Set(data.secciones.filter(s=>s.sucursal_id===sucursalActiva).map(s=>s.id));
  const alumnosSuc = data.alumnos.filter(a=>secIds.has(a.seccion_id));
  const alumnoIds = new Set(alumnosSuc.map(a=>a.id));
  // La primera sucursal (o Sede Central) tambien recoge los gastos sin sucursal asignada
  const esPrimeraSuc = data.sucursales.length>0 && (sucursalActiva===data.sucursales[0].id || sucursalActiva==="suc_central");
  const dataSuc = {
    ...data,
    secciones: data.secciones.filter(s=>s.sucursal_id===sucursalActiva),
    alumnos: alumnosSuc,
    facturas: data.facturas.filter(f=>alumnoIds.has(f.alumno_id)),
    materiales: data.materiales.filter(m=>secIds.has(m.seccion_id)),
    ventas_material: data.ventas_material.filter(v=>secIds.has(v.seccion_id)||alumnoIds.has(v.alumno_id)),
    conceptos_graduacion: data.conceptos_graduacion.filter(cg=>secIds.has(cg.seccion_id)),
    cobros_graduacion: data.cobros_graduacion.filter(cg=>secIds.has(cg.seccion_id)||alumnoIds.has(cg.alumno_id)),
    gastos: data.gastos.filter(g=>g.sucursal_id===sucursalActiva || (esPrimeraSuc && !g.sucursal_id)),
    otros_ingresos: (data.otros_ingresos||[]).filter(i=>i.sucursal_id===sucursalActiva || (esPrimeraSuc && !i.sucursal_id)),
    gastos_graduacion: (data.gastos_graduacion||[]).filter(g=>g.sucursal_id===sucursalActiva || (esPrimeraSuc && !g.sucursal_id)),
    deudas: (data.deudas||[]).filter(g=>g.sucursal_id===sucursalActiva || (esPrimeraSuc && !g.sucursal_id)),
    cuentas_por_pagar: (data.cuentas_por_pagar||[]).filter(g=>g.sucursal_id===sucursalActiva || (esPrimeraSuc && !g.sucursal_id)),
    // padres y maestros quedan completos (se comparten entre sucursales)
  };
  const propsSuc = { data: dataSuc, loadData, showToast, sucursalActiva };

  const props = { data, loadData, showToast, sucursalActiva };
  // Las pantallas de Marketing se enlazan entre sí (p. ej. Avisos → Bienvenida)
  const irMarketing = (t) => setPage(t==="novedades"?"marketing":"mk_"+t);
  const pageMap = {
    dashboard:<Dashboard data={dataSuc} setPage={setPage} loadData={loadData} showToast={showToast} ver={permisos?paginaPermitida:undefined}/>,
    secciones:<SeccionesPage {...props}/>,
    maestros:<MaestrosPage {...props}/>,
    alumnos:<AlumnosPage {...propsSuc}/>,
    facturas:<FacturasPage {...propsSuc}/>,
    materiales:<MaterialesPage {...propsSuc}/>,
    graduacion:<GraduacionPage {...propsSuc}/>,
    historial:<HistorialPage {...propsSuc}/>,
    recordatorios:<RecordatoriosPage {...propsSuc}/>,
    ingresos:<IngresosPage {...propsSuc}/>,
    alertas:<AlertasFinanzasPage data={dataSuc} showToast={showToast} sucursalActiva={sucursalActiva}/>,
    finanzas:<FinanzasPage {...propsSuc}/>,
    // Mismo cálculo que Configuración → Sucursales y secciones: necesita todos los datos (el reparto cuenta los grupos de todas las sucursales)
    // Padres que deben (por mes, acumulado desde sep-2026, por sección) y lo que debe la escuela
    cuentas:<CuentasPendientesPage data={dataSuc} showToast={showToast} sucursalActiva={sucursalActiva}/>,
    rentabilidad:<RentabilidadPage data={data} showToast={showToast} sucursalActiva={sucursalActiva}/>,
    c_resultados:<ContabilidadPage key="resultados" data={data} showToast={showToast} tabFijo="resultados"/>,
    c_balance:<ContabilidadPage key="balance" data={data} showToast={showToast} tabFijo="balance"/>,
    c_flujo:<ContabilidadPage key="flujo" data={data} showToast={showToast} tabFijo="flujo"/>,
    c_diario:<ContabilidadPage key="diario" data={data} showToast={showToast} tabFijo="diario"/>,
    c_mayor:<ContabilidadPage key="mayor" data={data} showToast={showToast} tabFijo="mayor"/>,
    c_balanza:<ContabilidadPage key="balanza" data={data} showToast={showToast} tabFijo="balanza"/>,
    c_antiguedad:<ContabilidadPage key="antiguedad" data={data} showToast={showToast} tabFijo="antiguedad"/>,
    c_ajustes:<ContabilidadPage key="ajustes" data={data} showToast={showToast} tabFijo="ajustes"/>,
    c_cierre:<ContabilidadPage key="cierre" data={data} showToast={showToast} tabFijo="cierre"/>,
    c_apertura:<ContabilidadPage key="apertura" data={data} showToast={showToast} tabFijo="apertura"/>,
    c_catalogo:<ContabilidadPage key="catalogo" data={data} showToast={showToast} tabFijo="catalogo"/>,
    reportes:<>{modulos.activo("contador")&&<UsoSistemaPanel secciones={[...NAV,...GRUPOS_TODOS.filter(g=>g.label).map(g=>({id:"grupo:"+g.id,label:g.label}))]} showToast={showToast}/>}<ReportesPage {...propsSuc}/></>,
    docentes:<AdminDocentesPage data={dataSuc} showToast={showToast}/>,
    marketing:<MarketingPanel key="novedades" data={data} showToast={showToast} tab="novedades" onTab={irMarketing}/>,
    ...Object.fromEntries(PAGINAS_MARKETING.map(p=>["mk_"+p.id,<MarketingPanel key={p.id} data={data} showToast={showToast} tab={p.id} onTab={irMarketing}/>])),
    ...Object.fromEntries(PAGINAS_RRHH.map((p,i)=>[i?"rh_"+p.id:"rrhh",<RecursosHumanosPanel key={p.id} showToast={showToast} tab={p.id} admin={modulos.activo("marcas")?data:null}/>])),
    rh_ubicacion:<AjustesMarcas showToast={showToast}/>,
    usuarios:<UsuariosPermisosPage grupos={GRUPOS_PERMISOS} session={session} showToast={showToast}/>,
    config:<ConfiguracionPage {...props}/>,
    sistema:<SistemaPage data={data} loadData={loadData} showToast={showToast} session={session}
      personalizar={{grupos:GRUPOS_TODOS.filter(g=>g.label),pestanas:GRUPOS_TODOS.flatMap(g=>g.items),pestanasDocente:modulos.activo("docentes")?PESTANAS_DOCENTE.filter(n=>modulos.activo(n.modulo)):[],onEditarMenu:()=>{setPersonalizando(true);setSidebarOpen(true);}}}/>,
  };

  if (grupoPagina) pageMap[page] = <GrupoPage key={page} grupo={grupoPagina} irA={setPage}/>;

  return (
    <div style={{display:"flex",height:"100vh",background:"transparent"}}>
      {sidebarOpen&&<div onClick={()=>setSidebarOpen(false)} style={{position:"fixed",inset:0,background:"rgba(15,23,42,0.25)",backdropFilter:"blur(4px)",WebkitBackdropFilter:"blur(4px)",zIndex:40}}/>}
      <aside className="vidrio-menu" style={{position:"fixed",left:sidebarOpen?10:-280,top:10,bottom:10,width:240,color:"#fff",zIndex:50,transition:"left 0.25s cubic-bezier(.2,.8,.2,1)",display:"flex",flexDirection:"column",borderRadius:6,overflow:"hidden",...(window.innerWidth>768?{position:"relative",left:0,top:0,bottom:0,margin:0,borderRadius:0}:{})}}>
        <div style={{position:"relative",padding:"20px 16px",borderBottom:"1px solid rgba(255,255,255,.08)",display:"flex",flexDirection:"column",alignItems:"center",gap:8,background:personalizando?"rgba(217,100,30,.12)":"transparent"}}>
          {!personalizando&&!permisos&&<button data-tour="personalizar" onClick={()=>setPersonalizando(true)} title="Personalizar logo, nombre y pestañas" aria-label="Personalizar" style={{position:"absolute",top:8,right:8,background:"rgba(255,255,255,.08)",border:"1px solid rgba(255,255,255,.15)",borderRadius:3,color:"#C9D2E0",cursor:"pointer",fontSize:11,padding:"3px 7px",fontFamily:"inherit"}}>✏️</button>}
          <LogoEditable src={marca.logoSrc} editando={personalizando} tam={96} showToast={showToast}/>
          <div style={{textAlign:"center",width:"100%"}}>
            <div className="titulo-marca" style={{fontWeight:700,fontSize:17,color:"#fff",letterSpacing:.3}}><TextoEditable oscuro editando={personalizando} valor={marca.nombreO("Seeds English")} max={50} titulo="Cambiar nombre de la institución" onGuardar={t=>guardarMarca({nombre:t.trim()||null},showToast,"Nombre actualizado")} estilo={{color:"#fff"}}/></div>
            <div style={{fontSize:10.5,color:"#F0A46A",textTransform:"uppercase",letterSpacing:1.4,marginTop:3,fontWeight:600}}><TextoEditable oscuro editando={personalizando} valor={marca.subtituloO("Sistema de Gestión")} max={40} titulo="Cambiar subtítulo" onGuardar={t=>guardarMarca({subtitulo:t.trim()||null},showToast,"Subtítulo actualizado")} estilo={{color:"#F0A46A"}}/></div>
          </div>
          {personalizando&&<div style={{fontSize:11.5,color:"#F6D3B8",textAlign:"center",lineHeight:1.4}}>Toque la foto o cualquier nombre con ✏️ para cambiarlo.</div>}
          {personalizando&&<button onClick={()=>setPersonalizando(false)} style={{...btn(),padding:"6px 16px",fontSize:12.5}}>✓ Listo</button>}
        </div>
        <nav style={{flex:1,padding:"10px 10px",overflowY:"auto"}}>
          {GRUPOS.map(g=>{
            const activoAqui=g.items.some(it=>it.id===page);
            const enGrupo=page==="grupo:"+g.id;
            const abierto=!g.label||activoAqui||gruposAbiertos[g.id]||personalizando;
            const GIcon=g.icon;
            return(<div key={g.id} style={{marginBottom:4}}>
              {g.label&&personalizando&&<div style={{display:"flex",alignItems:"center",gap:10,padding:"9px 14px",color:"#F0A46A",fontSize:11.5,fontWeight:700,textTransform:"uppercase",letterSpacing:.6}}><GIcon size={16} style={{flexShrink:0}}/><span style={{flex:1,minWidth:0}}><TextoEditable oscuro editando valor={g.label} max={30} titulo="Cambiar nombre del grupo" onGuardar={t=>guardarEtiqueta("g:"+g.id,t,showToast)} estilo={{color:"inherit"}}/></span></div>}
              {g.label&&!personalizando&&<div data-tour={"g-"+g.id} style={{display:"flex",alignItems:"stretch",borderRadius:3,background:enGrupo?"rgba(255,255,255,.09)":"transparent",borderLeft:enGrupo?"3px solid #D9641E":"3px solid transparent"}}>
                <button className="menu-item" onClick={()=>{setPage("grupo:"+g.id);setGruposAbiertos(p=>({...p,[g.id]:true}));setSidebarOpen(false);}} title={"Ver todo lo de "+g.label} style={{display:"flex",alignItems:"center",gap:10,flex:1,minWidth:0,padding:"9px 4px 9px 11px",border:"none",borderRadius:3,cursor:"pointer",background:"transparent",color:activoAqui||enGrupo?"#F0A46A":"#C9D2E0",fontSize:11.5,fontWeight:700,textAlign:"left",fontFamily:"inherit",textTransform:"uppercase",letterSpacing:.6}}><GIcon size={16} style={{flexShrink:0}}/><span style={{flex:1}}>{g.label}</span></button>
                <button onClick={()=>setGruposAbiertos(p=>({...p,[g.id]:!abierto}))} aria-label={(abierto?"Cerrar ":"Abrir ")+g.label} aria-expanded={abierto} style={{flexShrink:0,width:34,border:"none",borderRadius:3,cursor:"pointer",background:"transparent",color:activoAqui||enGrupo?"#F0A46A":"#C9D2E0",fontFamily:"inherit",display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:11,opacity:.7,transform:abierto?"rotate(90deg)":"none",transition:"transform .15s"}}>▶</span></button>
              </div>}
              {abierto&&g.items.map(n=>{const Icon=n.icon;const a=page===n.id;
                if(personalizando){const oculta=marca.oculta(n.id);return(
                <div key={n.id} style={{display:"flex",alignItems:"center",gap:8,padding:g.label?"6px 8px 6px 30px":"8px 8px 8px 14px",marginBottom:2,color:"#C9D2E0",fontSize:13,opacity:oculta?.45:1}}>
                  <Icon size={15} style={{flexShrink:0}}/>
                  <span style={{flex:1,minWidth:0}}><TextoEditable oscuro editando valor={n.label} max={40} titulo="Cambiar nombre de la pestaña" onGuardar={t=>guardarEtiqueta("n:"+n.id,t,showToast)} estilo={{color:"inherit"}}/></span>
                  {PESTANAS_FIJAS.includes(n.id)?null:oculta
                    ?<button onClick={async()=>{const e=await mostrarPestana(n.id);showToast(e||`${n.label}: visible otra vez`,e?"error":"success");}} title="Volver a mostrar" aria-label={"Mostrar "+n.label} style={{flexShrink:0,background:"none",border:"1px solid rgba(255,255,255,.25)",borderRadius:3,color:"#fff",cursor:"pointer",fontSize:11,padding:"2px 6px",fontFamily:"inherit"}}>Mostrar</button>
                    :<button onClick={()=>setOcultarPest(n)} title="Ocultar esta pestaña (pide clave)" aria-label={"Ocultar "+n.label} style={{flexShrink:0,background:"none",border:"none",color:"#FCA5A5",cursor:"pointer",padding:2,display:"flex"}}><Trash2 size={14}/></button>}
                </div>);}
                return(
                <button key={n.id} data-tour={"n-"+n.id} className={"menu-item"+(a?" activo":"")} onClick={()=>{setPage(n.id);setSidebarOpen(false);}} style={{display:"flex",alignItems:"center",gap:10,width:"100%",padding:g.label?"8px 14px 8px 30px":"10px 14px",marginBottom:2,border:"none",borderLeft:a?"3px solid #D9641E":"3px solid transparent",borderRadius:3,cursor:"pointer",background:a?"rgba(255,255,255,.09)":"transparent",color:a?"#fff":"#B8C2D3",fontSize:13,fontWeight:a?600:400,textAlign:"left",fontFamily:"inherit"}}><Icon size={15}/>{n.label}</button>
              );})}
            </div>);
          })}
        </nav>
        {window.innerWidth<=768&&rol.perfil?.maestro_id&&modulos.activo("docentes")&&<button className="menu-vista-docente" onClick={()=>{setSidebarOpen(false);cambiarVista(true);}} style={{display:"flex",alignItems:"center",gap:8,padding:"14px 20px",border:"none",borderTop:"1px solid rgba(255,255,255,.08)",background:"transparent",color:"#F0A46A",cursor:"pointer",fontSize:13,fontWeight:600,fontFamily:"inherit"}}><GraduationCap size={16}/>Cambiar a vista docente</button>}
        <button onClick={logout} style={{display:"flex",alignItems:"center",gap:8,padding:"14px 20px",border:"none",borderTop:"1px solid rgba(255,255,255,.08)",background:"transparent",color:"#FCA5A5",cursor:"pointer",fontSize:13,fontFamily:"inherit"}}><LogOut size={16}/>Cerrar sesión</button>
      </aside>
      <main style={{flex:1,display:"flex",flexDirection:"column",minWidth:0}}>
        <header className="vidrio-barra barra-app" style={{padding:"10px 20px",margin:0,borderRadius:0,display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            {window.innerWidth<=768&&page!=="dashboard"&&<button onClick={()=>history.back()} title="Atrás" aria-label="Atrás" className="boton-atras"><AtrasIcon size={20}/></button>}
            {window.innerWidth<=768&&<button onClick={()=>setSidebarOpen(true)} aria-label="Abrir menú" title="Menú" className="boton-menu"><Menu size={22}/></button>}
            <h1 className="titulo-barra" style={{fontSize:18,fontWeight:600,color:"#1B2A4A",margin:0}}>{(()=>{if(grupoPagina)return grupoPagina.label;const n=NAV.find(x=>x.id===page);return n?(n.grupo?<><button onClick={()=>setPage("grupo:"+n.grupoId)} className="miga" title={"Ver todo lo de "+n.grupo}>{n.grupo}</button><span className="miga-sep"> · </span>{n.label}</>:n.label):"";})()}</h1>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            {data.sucursales.length>0&&<div data-tour="sucursal" className="selector-sucursal" style={{display:"flex",alignItems:"center",gap:6,background:"#F5F7FA",border:"1px solid #CDD3DC",borderRadius:4,padding:"4px 10px",minWidth:0}}>
              <BookOpen size={14} color="#1B2A4A"/>
              <select value={sucursalActiva||""} onChange={e=>{setSucursalActiva(e.target.value);try{localStorage.setItem("seeds_sucursal",e.target.value);}catch(x){}}} style={{border:"none",background:"transparent",fontSize:13,fontWeight:600,color:"#1B2A4A",cursor:"pointer",outline:"none",fontFamily:"inherit",maxWidth:160}}>
                {data.sucursales.filter(s=>s.activa!==false).map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            </div>}
            {rol.perfil?.maestro_id&&modulos.activo("docentes")&&<button className="boton-vista-docente" onClick={()=>cambiarVista(true)} title="Cambiar a la vista docente" aria-label="Vista docente" style={{display:"flex",alignItems:"center",gap:6,background:"#fff",border:"1px solid #E7B48F",borderRadius:4,cursor:"pointer",padding:"5px 10px",color:"#C2571A",fontSize:12,fontWeight:600,fontFamily:"inherit"}}><GraduationCap size={14}/><span className="txt-vista-docente">Vista docente</span></button>}
            {modulos.activo("contador")&&!permisos&&<ContadorVisible/>}
            <SelectorFondo/>
            <BotonAyuda onClick={recorrido.abrir}/>
            <button data-tour="refrescar" className="boton-refrescar" onClick={()=>{loadData();showToast("Datos actualizados");}} title="Refrescar datos" aria-label="Refrescar datos" style={{background:"#fff",border:"1px solid #CDD3DC",borderRadius:4,cursor:"pointer",padding:"5px 8px",display:"flex",alignItems:"center"}}><RefreshCw size={14} color="#64748B"/></button>
            <div style={{fontSize:12,color:"#64748B"}} className="hide-mobile">{session.user.email}</div>
          </div>
        </header>
        <div style={{flex:1,overflow:"auto",padding:20}}>{pageVisible?pageMap[pageVisible]:<div style={{...card,maxWidth:520}}><h3 style={{fontSize:16,fontWeight:700,color:"#1B2A4A",margin:"0 0 6px"}}>Todavía no tiene pantallas asignadas</h3><p style={{fontSize:13,color:"#5B6576",margin:0}}>Pida a administración que le marque los módulos que necesita en Configuración → Usuarios y permisos.</p></div>}</div>
      </main>
      {modulos.activo("asistente")&&!permisos&&<AsistenteIA data={dataSuc} session={session} nombreSucursal={data.sucursales.find(s=>s.id===sucursalActiva)?.nombre||""}/>}
      <Recorrido estado={recorrido} pasos={PASOS_ADMIN.filter(p=>modulos.activo(p.modulo)&&(!permisos||(!["personalizar","asistente"].includes(p.objetivo)&&(!p.objetivo||!/^[gn]-/.test(p.objetivo)||(p.objetivo.startsWith("g-")?GRUPOS.some(g=>"g-"+g.id===p.objetivo):NAV.some(n=>"n-"+n.id===p.objetivo))))))} abrirMenu={setSidebarOpen} irA={setPage}/>
      {ocultarPest&&<ConfirmarConClave titulo={`Ocultar «${ocultarPest.label}»`} que="ocultar una pestaña"
        consecuencia={<>La pestaña <strong>{ocultarPest.label}</strong> dejará de verse en el menú para todos. <strong>No se borra ningún dato</strong>: puede volver a mostrarla al personalizar o en Configuración → Sistema y respaldos.</>}
        textoBoton="Ocultar pestaña" accion={c=>ocultarPestana(ocultarPest.id,c)} onCerrar={()=>setOcultarPest(null)} onListo={()=>showToast(`${ocultarPest.label}: oculta`)}/>}
      {toast&&<div className="vidrio-ahumado aviso-flotante" role="status">
        <span className="aviso-icono" style={{background:toast.type==="success"?"#10B981":"#EF4444"}}>{toast.type==="success"?"✓":"!"}</span>
        <span>{toast.msg}</span>
      </div>}
    </div>
  );
}

// ── ASISTENTE FINANCIERO (chat con Claude) ──
// Resumen de los números que se envía al asistente. Solo totales y conteos:
// no incluye nombres de alumnos, padres ni maestros.
function resumenParaAsistente(data, nombreSucursal){
  const suma=(arr,f)=>arr.reduce((s,x)=>s+(Number(f(x))||0),0);
  const r2=(n)=>Math.round(n*100)/100;
  const hoy=new Date();
  // Últimos 6 meses (incluye el actual)
  const periodos=[];
  for(let i=5;i>=0;i--){const d=new Date(hoy.getFullYear(),hoy.getMonth()-i,1);periodos.push({mes:MESES[d.getMonth()],anio:d.getFullYear()});}
  const meses=periodos.map(({mes,anio})=>{
    const compMens=data.facturas.filter(f=>f.tipo_factura==="comprobante"&&esIngresoDe(f,mes,anio));
    const mens=suma(compMens,f=>f.monto_total);
    const moraCob=suma(compMens,f=>moraCobrada(f));
    const mat=(data.ventas_material||[]).filter(v=>v.estado==="pagado"&&esIngresoDe(v,mes,anio));
    const grad=(data.cobros_graduacion||[]).filter(v=>gradCuenta(v)&&esIngresoDe(v,mes,anio));
    const otrosIng=(data.otros_ingresos||[]).filter(i=>esIngresoDe(i,mes,anio));
    const gas=data.gastos.filter(g=>esGastoDe(g,mes,anio));
    const planilla=suma(gas.filter(g=>g.tipo==="salario"),g=>g.monto);
    const renta=suma(gas.filter(g=>g.tipo==="renta"),g=>g.monto);
    const otros=suma(gas.filter(g=>g.tipo!=="salario"&&g.tipo!=="renta"),g=>g.monto);
    const ingMat=suma(mat,v=>v.precio_venta),ingGrad=suma(grad,v=>gradRecibido(v)),ingOtros=suma(otrosIng,i=>i.monto);
    const costoVentas=suma(mat,v=>v.costo)+costoGradDe(data,mes,anio);
    const ingresos=mens+moraCob+ingMat+ingGrad+ingOtros;
    const gastosOp=planilla+renta+otros;
    const utilidad=ingresos-costoVentas-gastosOp;
    // Cobros de mensualidad emitidos para ese mes y cuántos se pagaron
    const cobros=data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&f.estado!=="anulada"&&f.mes_correspondiente===mes&&anioCobro(f)===anio);
    const pend=cobros.filter(f=>f.estado==="pendiente"||f.estado==="parcial");
    const rentaRegistrada=data.gastos.some(g=>g.tipo==="renta"&&g.mes_correspondiente===mes&&(anioAsignado(g.fecha,g.mes_correspondiente,g.anio_correspondiente)??anio)===anio);
    return {
      mes:`${mes} ${anio}`,
      ingresos:{mensualidades:r2(mens),mora_cobrada:r2(moraCob),materiales:r2(ingMat),graduacion:r2(ingGrad),ingresos_extra:r2(ingOtros),total:r2(ingresos)},
      costo_de_ventas:r2(costoVentas),
      gastos_operacion:{planilla:r2(planilla),pagos_de_planilla:gas.filter(g=>g.tipo==="salario").length,renta:r2(renta),otros:r2(otros),total:r2(gastosOp)},
      utilidad_neta:r2(utilidad),
      margen_pct:ingresos>0?r2(utilidad/ingresos*100):null,
      cobros_mensualidad:{emitidos:cobros.length,pagados:cobros.length-pend.length,pendientes:pend.length,monto_pendiente:r2(suma(pend,f=>Number(f.saldo)>0?f.saldo:f.monto_total)),tasa_cobro_pct:cobros.length?r2((cobros.length-pend.length)/cobros.length*100):null},
      renta_del_mes_registrada:rentaRegistrada,
    };
  });

  // Alumnos y mensualidades
  const activos=data.alumnos.filter(a=>a.estado==="activo");
  const becados=activos.filter(a=>a.beca===true);
  const pagando=activos.filter(a=>a.beca!==true);
  const mensualidadDe=(a)=>{const p=Number(a.monto_personalizado);if(p>0)return p;return Number(data.secciones.find(s=>s.id===a.seccion_id)?.mensualidad)||0;};
  const mensualidadProm=pagando.length?suma(pagando,mensualidadDe)/pagando.length:0;
  // Secciones con programa, nivel y año (ej. "Big English 3, 2026" -> Big English / 3 / 2026)
  // y el maestro asignado con un código (sin nombre).
  const codMaestro={};(data.maestros||[]).forEach((m,i)=>{codMaestro[m.id]=`M${i+1}`;});
  const maestroDe=(sid)=>(data.maestros||[]).find(m=>(m.secciones_ids||[]).includes(sid));
  const nivelDe=(nombre)=>{const t=String(nombre||"");const anio=(t.match(/(20\d{2})/)||[])[1];const sinAnio=t.replace(/(20\d{2})/,"");const m=sinAnio.match(/^(.*?)(\d+)\s*[,\-]?\s*$/)||sinAnio.match(/^(.*?)(\d+)/);return {programa:(m?m[1]:sinAnio).replace(/[,\-]/g," ").replace(/\s+/g," ").trim()||t.trim(),nivel:m?Number(m[2]):null,anio:anio?Number(anio):null};};
  const secActivas=data.secciones.filter(s=>s.activa!==false);
  const secciones=secActivas.map(s=>{const mo=maestroDe(s.id);const nv=nivelDe(s.nombre);return {seccion:s.nombre,programa:nv.programa,nivel:nv.nivel,anio:nv.anio,horario:s.horario||"",mensualidad:Number(s.mensualidad)||0,alumnos_activos:activos.filter(a=>a.seccion_id===s.id).length,becados:becados.filter(a=>a.seccion_id===s.id).length,maestro:mo?codMaestro[mo.id]:"sin asignar",...(pausadaHoy(s)?{en_pausa:true,motivo_pausa:s.pausa_motivo||""}:{})};});
  const maestros=(data.maestros||[]).map(m=>({codigo:codMaestro[m.id],salario_mensual:Number(m.salario)||0,grupos:(m.secciones_ids||[]).map(id=>data.secciones.find(s=>s.id===id)?.nombre).filter(Boolean)}));
  // Posibles uniones: grupos pequeños del mismo programa con nivel igual o de diferencia 1
  const promGrupo=secciones.length?secciones.reduce((a,x)=>a+x.alumnos_activos,0)/secciones.length:0;
  const pequeno=(x)=>x.alumnos_activos>0&&x.alumnos_activos<Math.max(6,promGrupo*0.6);
  const norm=(t)=>String(t||"").toLowerCase().replace(/\s+/g," ").trim();
  const uniones=[];
  secciones.forEach((a,i)=>secciones.forEach((b,j)=>{
    if(j<=i||!(pequeno(a)||pequeno(b)))return;
    const mismoPrograma=norm(a.programa)===norm(b.programa);
    if(!mismoPrograma||a.nivel===null||b.nivel===null||Math.abs(a.nivel-b.nivel)>1)return;
    uniones.push({grupos:[a.seccion,b.seccion],alumnos_juntos:a.alumnos_activos+b.alumnos_activos,diferencia_de_nivel:Math.abs(a.nivel-b.nivel),mensualidades:[a.mensualidad,b.mensualidad],mismo_horario:!!a.horario&&a.horario===b.horario,maestros:[a.maestro,b.maestro]});
  }));

  // Punto de equilibrio: con los gastos de operación promedio de los últimos 3 meses
  const ult3=meses.slice(-3).filter(m=>m.gastos_operacion.total>0);
  const gastosFijos=ult3.length?suma(ult3,m=>m.gastos_operacion.total)/ult3.length:0;
  const tasas=meses.slice(-3).map(m=>m.cobros_mensualidad.tasa_cobro_pct).filter(t=>t!==null);
  const tasaCobro=tasas.length?suma(tasas,t=>t)/tasas.length/100:1;
  const necesarios=mensualidadProm>0?Math.ceil(gastosFijos/mensualidadProm):null;
  const necesariosReal=mensualidadProm>0&&tasaCobro>0?Math.ceil(gastosFijos/(mensualidadProm*tasaCobro)):null;

  const deudaTotal=data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&(f.estado==="pendiente"||f.estado==="parcial"));
  const alumnosDeudores=new Set(deudaTotal.map(f=>f.alumno_id));
  const ultimaRenta=[...data.gastos.filter(g=>g.tipo==="renta")].sort((a,b)=>String(b.fecha||"").localeCompare(String(a.fecha||"")))[0];

  return {
    escuela:"Seeds English School",
    sucursal:nombreSucursal||"",
    fecha_de_hoy:hoy.toISOString().split("T")[0],
    alumnos:{activos:activos.length,pagando:pagando.length,becados:becados.length,inactivos:data.alumnos.length-activos.length,mensualidad_promedio:r2(mensualidadProm)},
    secciones,
    alumnos_promedio_por_grupo:r2(promGrupo),
    maestros,
    posibles_uniones_de_grupos:uniones.sort((a,b)=>a.diferencia_de_nivel-b.diferencia_de_nivel||b.alumnos_juntos-a.alumnos_juntos).slice(0,12),
    ultima_renta:ultimaRenta?Number(ultimaRenta.monto)||0:null,
    ultimos_6_meses:meses,
    punto_de_equilibrio:{
      explicacion:"Alumnos que deben pagar mensualidad para cubrir los gastos de operación promedio de los últimos 3 meses (sin contar ganancia de materiales y graduación).",
      gastos_operacion_promedio_mensual:r2(gastosFijos),
      mensualidad_promedio:r2(mensualidadProm),
      alumnos_necesarios_si_todos_pagan:necesarios,
      tasa_de_cobro_promedio_pct:r2(tasaCobro*100),
      alumnos_necesarios_con_tasa_de_cobro_actual:necesariosReal,
      alumnos_pagando_hoy:pagando.length,
      alumnos_que_faltan_si_todos_pagan:necesarios!==null?Math.max(necesarios-pagando.length,0):null,
      alumnos_que_faltan_con_tasa_de_cobro_actual:necesariosReal!==null?Math.max(necesariosReal-pagando.length,0):null,
    },
    morosidad_total:{cobros_pendientes:deudaTotal.length,alumnos_con_deuda:alumnosDeudores.size,monto:r2(suma(deudaTotal,f=>Number(f.saldo)>0?f.saldo:f.monto_total))},
  };
}

// Convierte el texto del asistente (markdown sencillo) en HTML seguro
function mdAHtml(t){
  const esc=(s)=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const inline=(s)=>esc(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g,"$1<em>$2</em>").replace(/`([^`]+)`/g,"<code>$1</code>");
  const out=[];let lista=null;
  const cerrar=()=>{if(lista){out.push(`</${lista}>`);lista=null;}};
  String(t).split("\n").forEach(l=>{
    const h=l.match(/^#{1,4}\s+(.*)/),ul=l.match(/^\s*[-*•]\s+(.*)/),ol=l.match(/^\s*\d+[.)]\s+(.*)/);
    if(h){cerrar();out.push(`<div class="as-h">${inline(h[1])}</div>`);}
    else if(ul){if(lista!=="ul"){cerrar();out.push("<ul>");lista="ul";}out.push(`<li>${inline(ul[1])}</li>`);}
    else if(ol){if(lista!=="ol"){cerrar();out.push("<ol>");lista="ol";}out.push(`<li>${inline(ol[1])}</li>`);}
    else if(!l.trim()){cerrar();out.push('<div class="as-sp"></div>');}
    else{cerrar();out.push(`<p>${inline(l)}</p>`);}
  });
  cerrar();
  return out.join("");
}

const PREGUNTAS_SUGERIDAS=[
  "¿Cuántos alumnos más necesito para cubrir los gastos?",
  "¿Cómo va la escuela este mes comparado con los anteriores?",
  "¿Qué gastos pesan más y dónde puedo ahorrar?",
  "¿Cuánto afecta la morosidad y qué hago para cobrar mejor?",
  "¿Qué grupos pequeños conviene unir?",
];

function AsistenteIA({data,session,nombreSucursal}){
  const[abierto,setAbierto]=useState(false);
  const[mensajes,setMensajes]=useState([]); // {role,content}
  const[texto,setTexto]=useState("");
  const[pensando,setPensando]=useState(false);
  const finRef=useRef(null);
  useEffect(()=>{finRef.current?.scrollIntoView({behavior:"smooth"});},[mensajes,pensando]);

  const enviar=async(pregunta)=>{
    const q=(pregunta??texto).trim();
    if(!q||pensando)return;
    setTexto("");
    const historial=[...mensajes,{role:"user",content:q}];
    setMensajes([...historial,{role:"assistant",content:""}]);
    setPensando(true);
    const ponerRespuesta=(t)=>setMensajes(ms=>{const c=[...ms];c[c.length-1]={role:"assistant",content:t};return c;});
    try{
      const {data:{session:s}}=await supabase.auth.getSession();
      const r=await fetch("/api/asistente",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${s?.access_token||session?.access_token||""}`},body:JSON.stringify({mensajes:historial,datos:resumenParaAsistente(data,nombreSucursal)})});
      if(!r.ok){
        let msg=`Error ${r.status}`;
        try{const j=await r.json();msg=j.error||msg;}catch(e){if(r.status===404)msg="El asistente no está disponible todavía (la función /api/asistente no está publicada).";}
        ponerRespuesta(`⚠ ${msg}`);return;
      }
      const lector=r.body.getReader();const dec=new TextDecoder();let acumulado="";
      for(;;){const{done,value}=await lector.read();if(done)break;acumulado+=dec.decode(value,{stream:true});ponerRespuesta(acumulado);}
      if(!acumulado.trim())ponerRespuesta("⚠ No llegó respuesta. Intenta de nuevo.");
    }catch(e){
      ponerRespuesta("⚠ No se pudo conectar con el asistente. Revisa tu internet e intenta de nuevo.");
    }finally{setPensando(false);}
  };

  const ancho=window.innerWidth<=520;
  return(<>
    <style>{`
      .as-burbuja p{margin:0 0 4px}.as-burbuja ul,.as-burbuja ol{margin:2px 0 6px;padding-left:20px}.as-burbuja li{margin:2px 0}
      .as-burbuja .as-h{font-weight:800;margin:6px 0 2px;color:#0F172A}.as-burbuja .as-sp{height:4px}
      .as-burbuja code{background:#F1F5F9;padding:1px 4px;border-radius:4px;font-size:12px}
      @keyframes as-punto{0%,80%,100%{opacity:.25}40%{opacity:1}}
      .as-punto{display:inline-block;width:6px;height:6px;border-radius:50%;background:#EA580C;margin:0 2px;animation:as-punto 1.2s infinite}
    `}</style>
    {!abierto&&<button data-tour="asistente" onClick={()=>setAbierto(true)} title="Asistente financiero con IA" className="vidrio-ahumado" style={{position:"fixed",right:20,bottom:20,zIndex:90,display:"flex",alignItems:"center",gap:8,padding:"12px 18px",borderRadius:30,color:"#fff",fontSize:14,fontWeight:700,fontFamily:"inherit",cursor:"pointer"}}>
      <MessageCircle size={18}/>Asistente IA
    </button>}
    {abierto&&<div style={{position:"fixed",right:ancho?0:20,bottom:ancho?0:20,top:ancho?0:"auto",left:ancho?0:"auto",zIndex:95,width:ancho?"100%":400,height:ancho?"100%":"min(640px, calc(100vh - 40px))",background:"#fff",borderRadius:ancho?0:16,boxShadow:"0 20px 60px rgba(15,23,42,.3)",display:"flex",flexDirection:"column",overflow:"hidden",border:"1px solid #E2E8F0"}}>
      <div style={{padding:"14px 16px",background:"#1E293B",color:"#fff",display:"flex",alignItems:"center",gap:10}}>
        <div style={{width:34,height:34,borderRadius:10,background:"#EA580C",display:"flex",alignItems:"center",justifyContent:"center"}}><Sparkles size={18}/></div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontWeight:800,fontSize:14}}>Asistente financiero</div>
          <div style={{fontSize:11,color:"#CBD5E1"}}>Analiza tus números con IA{nombreSucursal?` · ${nombreSucursal}`:""}</div>
        </div>
        {mensajes.length>0&&<button onClick={()=>setMensajes([])} title="Nueva conversación" style={{background:"none",border:"1px solid #475569",borderRadius:6,color:"#CBD5E1",fontSize:11,padding:"4px 8px",cursor:"pointer",fontFamily:"inherit"}}>Nueva</button>}
        <button onClick={()=>setAbierto(false)} title="Cerrar" style={{background:"none",border:"none",cursor:"pointer",padding:4,display:"flex"}}><X size={18} color="#fff"/></button>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:14,background:"#F8FAFC"}}>
        {mensajes.length===0&&<div>
          <div style={{background:"#fff",border:"1px solid #E2E8F0",borderRadius:12,padding:12,fontSize:13,color:"#334155",lineHeight:1.5}}>
            👋 Hola. Puedo analizar los ingresos, gastos, alumnos y cobros de <strong>{nombreSucursal||"la escuela"}</strong> de los últimos 6 meses y darte recomendaciones.
            <div style={{fontSize:11,color:"#94A3B8",marginTop:6}}>Solo recibo totales y cifras, nunca nombres de alumnos o padres.</div>
          </div>
          <div style={{fontSize:11,fontWeight:700,color:"#64748B",margin:"14px 2px 6px",textTransform:"uppercase",letterSpacing:.4}}>Prueba preguntar</div>
          {PREGUNTAS_SUGERIDAS.map(p=><button key={p} onClick={()=>enviar(p)} style={{display:"block",width:"100%",textAlign:"left",background:"#fff",border:"1px solid #FED7AA",borderRadius:10,padding:"9px 12px",marginBottom:6,fontSize:13,color:"#9A3412",cursor:"pointer",fontFamily:"inherit"}}>{p}</button>)}
        </div>}
        {mensajes.map((m,i)=>m.role==="user"
          ?<div key={i} style={{display:"flex",justifyContent:"flex-end",margin:"8px 0"}}><div style={{maxWidth:"85%",background:"#EA580C",color:"#fff",borderRadius:"14px 14px 4px 14px",padding:"8px 12px",fontSize:13,lineHeight:1.45,whiteSpace:"pre-wrap"}}>{m.content}</div></div>
          :<div key={i} style={{display:"flex",margin:"8px 0"}}><div className="as-burbuja" style={{maxWidth:"92%",background:"#fff",border:"1px solid #E2E8F0",color:"#1E293B",borderRadius:"14px 14px 14px 4px",padding:"10px 12px",fontSize:13,lineHeight:1.5}}>
            {m.content?<div dangerouslySetInnerHTML={{__html:mdAHtml(m.content)}}/>:<span><span className="as-punto"/><span className="as-punto" style={{animationDelay:".2s"}}/><span className="as-punto" style={{animationDelay:".4s"}}/><span style={{fontSize:12,color:"#94A3B8",marginLeft:6}}>Analizando tus números…</span></span>}
          </div></div>)}
        <div ref={finRef}/>
      </div>

      <form onSubmit={e=>{e.preventDefault();enviar();}} style={{display:"flex",gap:8,padding:10,borderTop:"1px solid #E2E8F0",background:"#fff"}}>
        <textarea value={texto} onChange={e=>setTexto(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();enviar();}}} placeholder="Escribe tu pregunta…" rows={1} maxLength={2000} style={{...input,resize:"none",minHeight:40,maxHeight:110,lineHeight:1.4}}/>
        <button type="submit" disabled={pensando||!texto.trim()} title="Enviar" style={{...btn("#EA580C"),padding:"0 14px",opacity:pensando||!texto.trim()?.5:1,cursor:pensando?"wait":"pointer"}}><Send size={16}/></button>
      </form>
      <div style={{fontSize:10,color:"#94A3B8",textAlign:"center",padding:"0 10px 8px",background:"#fff"}}>La IA puede equivocarse. Verifica las cifras importantes en Reportes.</div>
    </div>}
  </>);
}

// ── ESTILOS ──

// ── LOGIN (Supabase Auth) ──
function LoginPage({showToast,toast}){
  const marca=useMarca();
  const[email,setEmail]=useState("");const[pass,setPass]=useState("");const[error,setError]=useState("");const[show,setShow]=useState(false);const[busy,setBusy]=useState(false);
  const go=async()=>{
    if(!email||!pass){setError("Completa todos los campos");return;}
    setBusy(true);setError("");
    const {error}=await supabase.auth.signInWithPassword({email,password:pass});
    setBusy(false);
    if(error)setError("Credenciales incorrectas o usuario no existe");
  };
  return(
    <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:AZUL_MARCA,padding:20}}>
      <div style={{background:"#fff",borderRadius:6,borderTop:"4px solid #D9641E",padding:"40px 36px",width:"100%",maxWidth:380,boxShadow:"0 20px 50px rgba(0,0,0,0.3)"}}>
        <div style={{textAlign:"center",marginBottom:28}}><img src={marca.logoSrc} alt={marca.nombreO("Seeds English School")} style={{width:190,height:190,objectFit:"contain",marginBottom:4}}/><h1 style={{fontSize:23,fontWeight:700,color:"#1B2A4A",margin:0}}>{marca.nombreO("Seeds English School")}</h1><p style={{fontSize:13,color:"#64748B",margin:"6px 0 0"}}>{marca.subtituloO("Sistema de Gestión Escolar")}</p></div>
        <div style={{marginBottom:16}}><label style={label}>Correo electrónico</label><div style={{position:"relative"}}><Mail size={16} style={{position:"absolute",left:10,top:11,color:"#94A3B8"}}/><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="tu@correo.com" type="email" style={{...input,paddingLeft:34}} onKeyDown={e=>e.key==="Enter"&&go()}/></div></div>
        <div style={{marginBottom:20}}><label style={label}>Contraseña</label><div style={{position:"relative"}}><LogIn size={16} style={{position:"absolute",left:10,top:11,color:"#94A3B8"}}/><input value={pass} onChange={e=>setPass(e.target.value)} placeholder="••••••••" type={show?"text":"password"} style={{...input,paddingLeft:34}} onKeyDown={e=>e.key==="Enter"&&go()}/><button onClick={()=>setShow(!show)} style={{position:"absolute",right:8,top:7,background:"none",border:"none",cursor:"pointer",color:"#94A3B8"}}><Eye size={16}/></button></div></div>
        {error&&<div style={{padding:"8px 12px",background:"#FEF2F2",color:"#DC2626",borderRadius:6,fontSize:12,marginBottom:14,display:"flex",alignItems:"center",gap:6}}><AlertCircle size={14}/>{error}</div>}
        <button onClick={go} disabled={busy} style={{...btn(),width:"100%",padding:"11px",justifyContent:"center",fontSize:14,opacity:busy?0.7:1}}><LogIn size={16}/>{busy?"Ingresando...":"Iniciar Sesión"}</button>
        <p style={{fontSize:11,color:"#94A3B8",textAlign:"center",marginTop:16}}>Los usuarios se crean en el panel de Supabase (Authentication)</p>
      </div>
    </div>
  );
}

// ── DASHBOARD ──
function Dashboard({data,setPage,loadData,showToast,ver=()=>true}){
  const modulos=useModulos(true);
  const hoy=new Date();
  // Números de un mes (mismo criterio de siempre: Ingresos − Gastos = Ganancia)
  const numerosDe=(mes,anio)=>{
    const compMes=data.facturas.filter(f=>f.tipo_factura==="comprobante"&&esIngresoDe(f,mes,anio));
    const ingMens=compMes.reduce((s,f)=>s+(Number(f.monto_total)||0),0);
    const ingMora=compMes.reduce((s,f)=>s+moraCobrada(f),0);
    const ventMat=(data.ventas_material||[]).filter(v=>v.estado==="pagado"&&esIngresoDe(v,mes,anio));
    const ingMat=ventMat.reduce((s,v)=>s+Number(v.precio_venta),0);
    const ganMat=ventMat.reduce((s,v)=>s+Number(v.ganancia),0);
    const gradPag=(data.cobros_graduacion||[]).filter(v=>gradCuenta(v)&&esIngresoDe(v,mes,anio));
    const ingGrad=gradPag.reduce((s,v)=>s+gradRecibido(v),0);
    const ganGrad=ingGrad-costoGradDe(data,mes,anio);
    const ingOtros=(data.otros_ingresos||[]).filter(i=>esIngresoDe(i,mes,anio)).reduce((s,i)=>s+(Number(i.monto)||0),0);
    const ing=ingMens+ingMora+ingMat+ingGrad+ingOtros;
    const gastos=data.gastos.filter(g=>esGastoDe(g,mes,anio)).reduce((s,g)=>s+(Number(g.monto)||0),0);
    // Salidas totales = gastos + costo de materiales + gastos de graduación
    const gas=gastos+(ingMat-ganMat)+(ingGrad-ganGrad);
    const cobros=data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&f.estado!=="anulada"&&f.mes_correspondiente===mes&&anioCobro(f)===anio);
    const pend=cobros.filter(f=>f.estado==="pendiente"||f.estado==="parcial").length;
    return {ing,gas,cobros,pend};
  };
  // Mes que se está viendo: 0 = mes actual (por defecto), 1 = mes pasado, etc.
  const[atras,setAtras]=useState(0);
  const opcionesMes=[...Array(12)].map((_,k)=>{const d=new Date(hoy.getFullYear(),hoy.getMonth()-k,1);return {atras:k,nombre:`${MESES[d.getMonth()]} ${d.getFullYear()}`};});
  const esActual=atras===0;
  // Seis meses que terminan en el mes elegido, del más viejo al elegido
  const meses=[...Array(6)].map((_,k)=>{const d=new Date(hoy.getFullYear(),hoy.getMonth()-atras-5+k,1);const mes=MESES[d.getMonth()];const fin=new Date(d.getFullYear(),d.getMonth()+1,0).toISOString().slice(0,10);
    return {mes,anio:d.getFullYear(),nombre:`${mes} ${d.getFullYear()}`,etiqueta:mes.slice(0,3),fin,...numerosDe(mes,d.getFullYear())};});
  const act=meses[5];
  // Apertura del mes: dinero en caja y banco con que arrancó el mes.
  // Parte del efectivo del asiento de apertura (1 nov 2026, Contabilidad) y suma
  // Ingresos − Gastos de cada mes ya pasado, con el mismo cálculo de arriba.
  // Solo lectura; si no hay apertura (o el usuario no la puede ver) no se muestra.
  const[apertura,setApertura]=useState(null);
  useEffect(()=>{let vivo=true;
    supabase.from("contab_asientos").select("fecha,anio,mes,contab_lineas(cuenta,debe,haber)").eq("clase","apertura").order("fecha").limit(1)
      .then(({data:r,error})=>{if(!vivo||error||!r||!r.length)return;const a=r[0];
        const efe=(a.contab_lineas||[]).filter(l=>l.cuenta==="1.1.01").reduce((t,l)=>t+Number(l.debe)-Number(l.haber),0);
        setApertura({anio:a.anio,mes:a.mes,efe});});
    return()=>{vivo=false;};},[]);
  // Pagos que corresponden a un mes ANTERIOR a la apertura pero que se pagaron
  // después (ej. luz de octubre pagada en diciembre). La apertura ya no los
  // incluye y ningún mes desde la apertura los cuenta, así que se suman en el
  // mes en que de verdad se pagaron. Así Inicio cuadra con la caja de Finanzas.
  const atrasadosDeApertura=(k0)=>{
    const kFecha=(f)=>{const [y,m]=String(f||"").split("-").map(Number);return y&&m?y*12+m-1:null;};
    const kAsig=(mes,fecha,anioR)=>{const a=anioAsignado(fecha,mes,anioR);return mes&&a?a*12+MESES.indexOf(mes):null;};
    const r={};const sumar=(kf,campo,v)=>{if(kf==null||!v)return;(r[kf]=r[kf]||{ing:0,gas:0})[campo]+=v;};
    const antes=(ka,kf)=>ka!=null&&kf!=null&&ka<k0&&kf>=k0;
    const ingAt=(x,fecha,v)=>{const kf=kFecha(fecha);if(antes(kAsig(mesIngreso(x),fecha,x.anio_correspondiente),kf))sumar(kf,"ing",v);};
    const gasAt=(g,v)=>{const kf=kFecha(g.fecha);if(antes(kAsig(mesGasto(g),g.fecha,g.anio_correspondiente),kf))sumar(kf,"gas",v);};
    data.facturas.filter(f=>f.tipo_factura==="comprobante").forEach(f=>ingAt(f,f.fecha_pago||f.fecha_emision,(Number(f.monto_total)||0)+moraCobrada(f)));
    (data.ventas_material||[]).filter(v=>v.estado==="pagado").forEach(v=>{const fe=v.fecha_pago||v.fecha_venta;const kf=kFecha(fe);
      if(antes(kAsig(mesIngreso(v),fe,v.anio_correspondiente),kf)){sumar(kf,"ing",Number(v.precio_venta)||0);sumar(kf,"gas",(Number(v.precio_venta)||0)-(Number(v.ganancia)||0));}});
    (data.cobros_graduacion||[]).filter(gradCuenta).forEach(v=>ingAt(v,v.fecha_pago||v.fecha_venta,gradRecibido(v)));
    (data.otros_ingresos||[]).forEach(i=>ingAt(i,i.fecha_pago||i.fecha,Number(i.monto)||0));
    data.gastos.forEach(g=>gasAt(g,Number(g.monto)||0));
    (data.gastos_graduacion||[]).forEach(g=>gasAt(g,Number(g.monto)||0));
    return r;
  };
  const saldoMes=(()=>{
    if(!apertura)return null;
    const k0=apertura.anio*12+apertura.mes-1, kAct=act.anio*12+MESES.indexOf(act.mes);
    if(kAct<k0)return null;
    const at=atrasadosDeApertura(k0);const atK=(k)=>at[k]||{ing:0,gas:0};
    let ini=apertura.efe;
    for(let k=k0;k<kAct;k++){const n=numerosDe(MESES[k%12],Math.floor(k/12));ini+=n.ing+atK(k).ing-n.gas-atK(k).gas;}
    const ing=act.ing+atK(kAct).ing, gas=act.gas+atK(kAct).gas;
    return {apertura:ini,ing,gas,saldo:ini+ing-gas,atrasIng:atK(kAct).ing,atrasGas:atK(kAct).gas,
      desde:`cierre de ${MESES[(kAct+11)%12].toLowerCase()}${kAct===k0?" (Contabilidad → Apertura)":""}`,esActual};
  })();
  // Antes de la apertura registrada no hay saldo inicial que mostrar
  const sinApertura=!!apertura&&!saldoMes;
  const activos=data.alumnos.filter(a=>a.estado==="activo");
  // Alumnos activos al cierre de cada mes: ya habían ingresado y no se habían dado de baja
  const activosAl=(fin)=>data.alumnos.filter(a=>(!a.fecha_ingreso||a.fecha_ingreso<=fin)&&(a.estado==="activo"||(a.estado==="inactivo"&&a.fecha_baja&&a.fecha_baja>fin))).length;
  const serieAlumnos=meses.map((m,k)=>k===5&&esActual?activos.length:activosAl(m.fin));
  const pendTotal=esActual?data.facturas.filter(f=>(f.estado==="pendiente"||f.estado==="parcial")&&(f.tipo_factura||"cobro")==="cobro").length:act.pend;
  const Lm=(v)=>`L ${Math.round(v).toLocaleString("es-HN")}`;
  const kpis=[
    {l:esActual?"Alumnos activos":`Alumnos al cierre`,v:serieAlumnos[5],serie:serieAlumnos,p:"alumnos"},
    {l:`Ingresos ${act.mes.toLowerCase()}`,v:Lm(act.ing),serie:meses.map(m=>m.ing),p:"finanzas"},
    {l:`Gastos ${act.mes.toLowerCase()}`,v:Lm(act.gas),serie:meses.map(m=>m.gas),p:"finanzas",subirEsBueno:false},
    {l:esActual?"Cobros pendientes":`Pendientes de ${act.mes.toLowerCase()}`,v:pendTotal,serie:meses.map(m=>m.pend),p:"facturas",subirEsBueno:false},
  ];
  const cm=act.cobros;
  const cobros=[
    {k:"pagado",l:"Pagados",n:cm.filter(f=>f.estado!=="pendiente"&&f.estado!=="parcial").length},
    {k:"parcial",l:"Con abono",n:cm.filter(f=>f.estado==="parcial").length},
    {k:"pendiente",l:"Pendientes",n:cm.filter(f=>f.estado==="pendiente").length},
  ];
  const secciones=data.secciones.filter(s=>s.activa!==false&&!pausadaHoy(s)).map(s=>({nombre:s.nombre,n:activos.filter(a=>a.seccion_id===s.id).length})).filter(s=>s.n>0).sort((a,b)=>b.n-a.n).slice(0,4);
  const nombreAl=Object.fromEntries(data.alumnos.map(a=>[a.id,a.nombre]));
  const fmtF=(f)=>{if(!f)return"—";const[y,m,d]=String(f).slice(0,10).split("-");return `${d}/${m}/${y}`;};
  // Pagos recientes: en el mes actual, los últimos; en un mes pasado, los últimos de ese mes
  const ymAct=`${act.anio}-${String(MESES.indexOf(act.mes)+1).padStart(2,"0")}`;
  const recientes=data.facturas.filter(f=>f.tipo_factura==="comprobante"&&(esActual||String(f.fecha_pago||f.fecha_emision||"").slice(0,7)===ymAct)).sort((a,b)=>String(b.fecha_pago||b.fecha_emision||"").localeCompare(String(a.fecha_pago||a.fecha_emision||""))||String(b.created_at||"").localeCompare(String(a.created_at||""))).slice(0,5)
    .map(f=>({id:f.id,numero:f.numero_factura||"—",alumno:nombreAl[f.alumno_id]||"—",mes:f.mes_correspondiente,fecha:fmtF(f.fecha_pago||f.fecha_emision),monto:(Number(f.monto_total)||0)+moraCobrada(f)}));
  return(<div>
    {modulos.activo("asistencia")&&ver("alumnos")&&<AlertasInactividad data={data} loadData={loadData} showToast={showToast}/>}
    {ver("marketing")&&<AvisoNovedadesInicio data={data} setPage={setPage}/>}
    <InicioSoft kpis={kpis} meses={meses} cobros={cobros} secciones={secciones} recientes={recientes} mes={act.nombre} irA={setPage} saldoMes={saldoMes} sinApertura={sinApertura}
      opcionesMes={opcionesMes} atras={atras} setAtras={setAtras}/>
    <ResumenMesInicio data={data} setPage={setPage} verAlertas={modulos.activo("alertas")}/>
    <ResumenFinanciero data={data}/>
    <div style={card}><h3 style={{fontSize:15,fontWeight:700,color:"#1E293B",margin:"0 0 14px"}}>Acciones rápidas</h3><div style={{display:"flex",flexWrap:"wrap",gap:10}}><button onClick={()=>setPage("alumnos")} style={btn("#2563EB")}><UserPlus size={15}/>Nueva matrícula</button><button onClick={()=>setPage("facturas")} style={btn("#059669")}><FileText size={15}/>Crear cobros</button>{modulos.activo("recordatorios")&&<button onClick={()=>setPage("recordatorios")} style={btn("#7C3AED")}><Bell size={15}/>Recordatorios</button>}</div></div>
  </div>);
}

// ── RESUMEN FINANCIERO (gráfica de barras con ponderaciones) ──
function ResumenFinanciero({data}){
  const[mes,setMes]=useState(MESES[new Date().getMonth()]);
  const[anim,setAnim]=useState(false);
  // Al cargar, las barras suben y bajan como ecualizador y luego se acomodan en su valor real
  useEffect(()=>{setAnim(false);const t=setTimeout(()=>setAnim(true),1600);return()=>clearTimeout(t);},[mes]);
  const suma=(arr,k)=>arr.reduce((s,x)=>s+(Number(x[k])||0),0);

  // Ingresos del mes (mismo criterio que el reporte mensual)
  const compMes=data.facturas.filter(f=>f.tipo_factura==="comprobante"&&esIngresoDe(f,mes,ANIO_ACTUAL));
  const ingMens=suma(compMes,"monto_total");
  const ingMora=suma(compMes,"mora_cobrada");
  const mat=(data.ventas_material||[]).filter(v=>v.estado==="pagado"&&esIngresoDe(v,mes,ANIO_ACTUAL));
  const grad=(data.cobros_graduacion||[]).filter(v=>gradCuenta(v)&&esIngresoDe(v,mes,ANIO_ACTUAL));
  const ingGradR=grad.reduce((s,v)=>s+gradRecibido(v),0);
  const costoGradR=costoGradDe(data,mes,ANIO_ACTUAL);
  const ingOtros=(data.otros_ingresos||[]).filter(i=>esIngresoDe(i,mes,ANIO_ACTUAL)).reduce((s,i)=>s+(Number(i.monto)||0),0);
  const ingresos=ingMens+ingMora+suma(mat,"precio_venta")+ingGradR+ingOtros;
  const costoVentas=(suma(mat,"precio_venta")-suma(mat,"ganancia"))+costoGradR;

  // Gastos del mes
  const gMes=data.gastos.filter(g=>esGastoDe(g,mes,ANIO_ACTUAL));
  const pagosPlanilla=gMes.filter(g=>g.tipo==="salario");
  const planilla=suma(pagosPlanilla,"monto");
  const personasPlanilla=new Set(pagosPlanilla.map(g=>g.maestro_id||g.descripcion||g.id)).size;
  const otrosGastos=suma(gMes.filter(g=>g.tipo!=="salario"),"monto");
  const ganancia=ingresos-costoVentas-planilla-otrosGastos;

  const pct=(v)=>ingresos>0?(v/ingresos*100):0;
  const fmtPct=(v)=>ingresos>0?`${pct(v).toFixed(1)}%`:"—";
  const L=(v)=>`L ${Math.round(v).toLocaleString()}`;

  const barras=[
    {k:"ing",l:"Ingresos",v:ingresos,c1:"#2F6B4F",c2:"#2F6B4F",sub:"100% base"},
    {k:"pla",l:"Planilla",v:planilla,c1:"#D9641E",c2:"#D9641E",sub:`${pagosPlanilla.length} ${pagosPlanilla.length===1?"pago":"pagos"} · ${personasPlanilla} ${personasPlanilla===1?"persona":"personas"}`},
    {k:"otr",l:"Otros gastos",v:otrosGastos,c1:"#A33A3A",c2:"#A33A3A",sub:"Renta y otros"},
    ...(costoVentas>0?[{k:"cos",l:"Costo ventas",v:costoVentas,c1:"#4E4A7E",c2:"#4E4A7E",sub:"Materiales y graduación"}]:[]),
    {k:"gan",l:ganancia>=0?"Ganancia":"Pérdida",v:Math.abs(ganancia),c1:ganancia>=0?"#2B4C7E":"#8E3131",c2:ganancia>=0?"#2B4C7E":"#8E3131",sub:ganancia>=0?"Lo que queda":"Gastos superan ingresos",neg:ganancia<0},
  ];
  const max=Math.max(...barras.map(b=>b.v),1);
  const H=220;

  return(<div className="rf-soft" style={{...card,padding:0,overflow:"hidden",marginBottom:24}}>
    <style>{`
      .rf-bar{transition:height .9s cubic-bezier(.22,1,.36,1), filter .2s, transform .2s;transform-origin:bottom}
      .rf-load{animation:rf-eq .8s ease-in-out infinite alternate}
      @keyframes rf-eq{0%{height:28px}50%{height:190px}100%{height:70px}}
      .rf-info{transition:opacity .5s ease .5s, transform .5s ease .5s}
      .rf-col:hover .rf-bar{filter:brightness(1.08) saturate(1.1);transform:scaleX(1.04)}
      .rf-col:hover .rf-val{opacity:1;transform:translateY(0)}
    `}</style>
    {/* Encabezado */}
    <div className="rf-cab" style={{padding:"18px 22px",background:AZUL_MARCA,borderBottom:`3px solid ${NARANJA_MARCA}`,color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
      <div>
        <div style={{fontSize:11,letterSpacing:1.5,textTransform:"uppercase",color:"#FDBA74",fontWeight:700}}>Resumen financiero</div>
        <div style={{fontSize:20,fontWeight:800,marginTop:2}}>{mes}</div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
        <div style={{textAlign:"right"}}>
          <div className="rf-margen-t" style={{fontSize:11,color:"#CBD5E1"}}>Margen de ganancia</div>
          <div className={"rf-margen cifra "+(ganancia>=0?"bien":"mal")} style={{fontSize:22,fontWeight:800,color:ganancia>=0?"#6EE7B7":"#FCA5A5"}}>{ingresos>0?`${(ganancia/ingresos*100).toFixed(1)}%`:"—"}</div>
        </div>
        <select value={mes} onChange={e=>setMes(e.target.value)} style={{background:"rgba(255,255,255,.1)",color:"#fff",border:"1px solid rgba(255,255,255,.25)",borderRadius:8,padding:"7px 10px",fontSize:13,fontFamily:"inherit",cursor:"pointer",outline:"none"}}>
          {MESES.map(m=><option key={m} value={m} style={{color:"#1E293B"}}>{m}</option>)}
        </select>
      </div>
    </div>

    <div style={{padding:22}}>
      {/* Gráfica de barras */}
      <div style={{position:"relative",height:H+70,display:"flex",alignItems:"flex-end",gap:"clamp(10px,3vw,36px)",padding:"0 8px",borderBottom:"2px solid #E2E8F0"}}>
        {[0.25,0.5,0.75,1].map(t=><div key={t} style={{position:"absolute",left:0,right:0,bottom:H*t,borderTop:"1px dashed #EEF2F7",pointerEvents:"none"}}/>)}
        {barras.map((b,i)=>{const h=anim?Math.max(b.v/max*H,b.v>0?6:2):H*0.3;return(
          <div key={b.k} className="rf-col" style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-end",height:"100%",position:"relative",zIndex:1,minWidth:0}}>
            <div className="rf-info" style={{display:"flex",flexDirection:"column",alignItems:"center",opacity:anim?1:0,transform:anim?"translateY(0)":"translateY(8px)"}}>
            <div style={{fontSize:12,fontWeight:800,color:b.c2,background:b.c2+"14",padding:"2px 9px",borderRadius:20,marginBottom:6,whiteSpace:"nowrap"}}>{b.k==="ing"?"100%":(b.neg?"-":"")+fmtPct(b.v)}</div>
            <div className="rf-val" style={{fontSize:13,fontWeight:700,color:"#1E293B",marginBottom:6,whiteSpace:"nowrap"}}>{b.neg?"-":""}{L(b.v)}</div>
            </div>
            <div className={"rf-bar"+(anim?"":" rf-load")} style={{animationDelay:`${-i*0.23}s`,width:"100%",maxWidth:78,height:h,borderRadius:"2px 2px 0 0",background:b.c2,position:"relative",overflow:"hidden"}}>
              
            </div>
          </div>);})}
      </div>
      <div style={{display:"flex",gap:"clamp(10px,3vw,36px)",padding:"10px 8px 0"}}>
        {barras.map(b=><div key={b.k} style={{flex:1,textAlign:"center",minWidth:0}}>
          <div style={{fontSize:13,fontWeight:700,color:"#1E293B"}}>{b.l}</div>
          <div style={{fontSize:10.5,color:"#94A3B8",marginTop:2}}>{b.sub}</div>
        </div>)}
      </div>

      {ingresos===0&&<p style={{fontSize:12,color:"#94A3B8",textAlign:"center",margin:"14px 0 0"}}>No hay ingresos registrados en {mes}; los porcentajes se calculan sobre los ingresos.</p>}
    </div>
  </div>);
}

// ── ESTADO DE PADRES (al día vs. deudores, con gráfica de barras) ──
function EstadoPadres({data,fSec,fMes}){
  const mesActual=MESES[new Date().getMonth()];
  const[modo,setModo]=useState("mes"); // "mes" | "rango"
  const[mes,setMes]=useState(mesActual);
  const[desde,setDesde]=useState(MESES[Math.max(new Date().getMonth()-2,0)]);
  const[hasta,setHasta]=useState(mesActual);
  const[verLista,setVerLista]=useState(false);
  const[sec,setSec]=useState(fSec||""); // "" = general (todas las secciones)
  const[anim,setAnim]=useState(false);
  // Si se elige un mes en el filtro de la tabla, la gráfica lo sigue
  useEffect(()=>{if(fMes){setModo("mes");setMes(fMes);}},[fMes]);
  useEffect(()=>{setSec(fSec||"");},[fSec]);

  const iD=MESES.indexOf(desde),iH=MESES.indexOf(hasta);
  const mesesPeriodo=modo==="mes"?[mes]:MESES.slice(Math.min(iD,iH),Math.max(iD,iH)+1);
  const clavePeriodo=mesesPeriodo.join(",")+"|"+sec;
  useEffect(()=>{setAnim(false);const t=setTimeout(()=>setAnim(true),1400);return()=>clearTimeout(t);},[clavePeriodo]);

  // Cobros válidos del periodo (respeta el filtro de sección)
  const alumnoDe=(id)=>data.alumnos.find(a=>a.id===id);
  const cobrosDe=(meses)=>data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&f.estado!=="anulada"&&meses.includes(f.mes_correspondiente)&&anioCobro(f)===ANIO_ACTUAL).filter(f=>{if(!sec)return true;const al=alumnoDe(f.alumno_id);return al&&al.seccion_id===sec;});
  const esPend=(f)=>f.estado==="pendiente"||f.estado==="parcial";
  const saldoDe=(f)=>Number(f.saldo)>0?Number(f.saldo):Number(f.monto_total)||0;
  // Agrupa por padre: es deudor si tiene al menos un cobro pendiente en el periodo
  const agrupar=(cobros)=>{
    const m={};
    cobros.forEach(f=>{
      const al=alumnoDe(f.alumno_id);
      const padre=al?data.padres.find(p=>p.id===al.padre_id):null;
      const k=padre?.id||al?.id||f.alumno_id;
      if(!m[k])m[k]={k,nombre:padre?.nombre||al?.nombre||"Sin nombre",tel:padre?.telefono||"",hijos:new Set(),debe:0,mesesDebe:new Set(),deudor:false};
      if(al)m[k].hijos.add(al.nombre);
      if(esPend(f)){m[k].deudor=true;m[k].debe+=saldoDe(f);m[k].mesesDebe.add(f.mes_correspondiente);}
    });
    return Object.values(m);
  };
  const padres=agrupar(cobrosDe(mesesPeriodo));
  const alDia=padres.filter(p=>!p.deudor).sort((a,b)=>a.nombre.localeCompare(b.nombre));
  const deudores=padres.filter(p=>p.deudor).sort((a,b)=>b.debe-a.debe);
  const total=padres.length;
  const pct=(n,t=total)=>t>0?(n/t*100):0;
  const totalDebe=deudores.reduce((s,p)=>s+p.debe,0);

  // Datos para la gráfica: un grupo por mes (en modo mes, solo uno)
  const grupos=mesesPeriodo.map(m=>{const g=agrupar(cobrosDe([m]));const d=g.filter(p=>p.deudor).length;return{m,alDia:g.length-d,deudores:d,total:g.length};});
  const max=Math.max(...grupos.flatMap(g=>[g.alDia,g.deudores]),1);
  const H=190;
  const VERDE=["#2F6B4F","#2F6B4F"],ROJO=["#A33A3A","#A33A3A"];
  const sel={...input,width:"auto",padding:"7px 10px",cursor:"pointer"};
  const tabModo=(v,t)=><button onClick={()=>setModo(v)} style={{padding:"6px 14px",border:"none",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:700,fontFamily:"inherit",background:modo===v?"#fff":"transparent",color:modo===v?"#1E293B":"#64748B",boxShadow:modo===v?"0 1px 3px rgba(0,0,0,.12)":"none"}}>{t}</button>;
  const barra=(n,t,c,i,ancho)=>{const h=anim?Math.max(n/max*H,n>0?6:2):H*0.3;return(
    <div className="ep-col" style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-end",height:"100%",width:ancho}}>
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",opacity:anim?1:0,transform:anim?"none":"translateY(8px)",transition:"opacity .5s ease .5s, transform .5s ease .5s"}}>
        <div style={{fontSize:11,fontWeight:800,color:c[1],background:c[1]+"14",padding:"1px 8px",borderRadius:20,marginBottom:4,whiteSpace:"nowrap"}}>{t>0?`${pct(n,t).toFixed(0)}%`:"—"}</div>
        <div style={{fontSize:12,fontWeight:700,color:"#1E293B",marginBottom:5}}>{n}</div>
      </div>
      <div className={"ep-bar"+(anim?"":" ep-load")} style={{animationDelay:`${-i*0.19}s`,width:"100%",height:h,borderRadius:"2px 2px 0 0",background:c[1],position:"relative",overflow:"hidden"}}>
        
      </div>
    </div>);};
  const unMes=grupos.length===1;

  return(<div style={{...card,padding:0,overflow:"hidden"}}>
    <style>{`
      .ep-bar{transition:height .9s cubic-bezier(.22,1,.36,1), filter .2s}
      .ep-load{animation:ep-eq .8s ease-in-out infinite alternate}
      @keyframes ep-eq{0%{height:24px}50%{height:170px}100%{height:60px}}
      .ep-col:hover .ep-bar{filter:brightness(1.08) saturate(1.1)}
    `}</style>
    {/* Encabezado con selector de periodo */}
    <div style={{padding:"16px 20px",background:AZUL_MARCA,borderBottom:`3px solid ${NARANJA_MARCA}`,color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
      <div>
        <div style={{fontSize:11,letterSpacing:1.5,textTransform:"uppercase",color:"#FDBA74",fontWeight:700}}>Estado de padres</div>
        <div style={{fontSize:18,fontWeight:800,marginTop:2}}>{modo==="mes"?mes:`${mesesPeriodo[0]} – ${mesesPeriodo[mesesPeriodo.length-1]}`}{sec?<span style={{fontSize:12,fontWeight:500,color:"#CBD5E1"}}> · {data.secciones.find(s=>s.id===sec)?.nombre}</span>:null}</div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
        <select value={sec} onChange={e=>setSec(e.target.value)} style={sel}><option value="">General</option>{data.secciones.map(x=><option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
        <div style={{display:"flex",background:"#E2E8F0",borderRadius:8,padding:3}}>{tabModo("mes","Mes")}{tabModo("rango","Rango")}</div>
        {modo==="mes"
          ?<select value={mes} onChange={e=>setMes(e.target.value)} style={sel}>{MESES.map(m=><option key={m}>{m}</option>)}</select>
          :<><select value={desde} onChange={e=>setDesde(e.target.value)} style={sel}>{MESES.map(m=><option key={m}>{m}</option>)}</select><span style={{fontSize:12,color:"#CBD5E1"}}>a</span><select value={hasta} onChange={e=>setHasta(e.target.value)} style={sel}>{MESES.map(m=><option key={m}>{m}</option>)}</select></>}
      </div>
    </div>

    <div style={{padding:20}}>
      {/* Resumen ponderado */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:20}}>
        <div style={{padding:"12px 14px",borderRadius:10,background:"#ECFDF5",border:"1px solid #A7F3D0"}}>
          <div style={{fontSize:11,color:"#047857",fontWeight:600}}>Padres al día</div>
          <div style={{fontSize:22,fontWeight:800,color:"#059669"}}>{alDia.length} <span style={{fontSize:13}}>{total>0?`${pct(alDia.length).toFixed(1)}%`:"—"}</span></div>
        </div>
        <div style={{padding:"12px 14px",borderRadius:10,background:"#FEF2F2",border:"1px solid #FECACA"}}>
          <div style={{fontSize:11,color:"#B91C1C",fontWeight:600}}>Padres deudores</div>
          <div style={{fontSize:22,fontWeight:800,color:"#DC2626"}}>{deudores.length} <span style={{fontSize:13}}>{total>0?`${pct(deudores.length).toFixed(1)}%`:"—"}</span></div>
          <div style={{fontSize:11,color:"#B91C1C"}}>Deben L {totalDebe.toLocaleString()}</div>
        </div>
        <div style={{padding:"12px 14px",borderRadius:10,background:"#F8FAFC",border:"1px solid #E2E8F0"}}>
          <div style={{fontSize:11,color:"#64748B",fontWeight:600}}>Padres con cobros</div>
          <div style={{fontSize:22,fontWeight:800,color:"#1E293B"}}>{total}</div>
          <div style={{fontSize:11,color:"#94A3B8"}}>{modo==="rango"?"deudor = debe al menos un mes":"en el mes"}</div>
        </div>
      </div>

      {/* Gráfica de barras */}
      {total===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:"20px 0"}}>No hay cobros en este periodo.</p>:(<>
        <div style={{overflowX:"auto"}}>
          <div style={{minWidth:unMes?0:grupos.length*84}}>
            <div style={{position:"relative",height:H+60,display:"flex",alignItems:"flex-end",justifyContent:unMes?"center":"space-around",gap:unMes?"clamp(24px,8vw,90px)":6,borderBottom:"2px solid #E2E8F0",padding:"0 6px"}}>
              {[0.25,0.5,0.75,1].map(t=><div key={t} style={{position:"absolute",left:0,right:0,bottom:H*t,borderTop:"1px dashed #EEF2F7",pointerEvents:"none"}}/>)}
              {grupos.map((g,gi)=><div key={g.m} style={{display:"flex",alignItems:"flex-end",gap:unMes?"clamp(24px,8vw,90px)":5,height:"100%",position:"relative",zIndex:1}}>
                {barra(g.alDia,g.total,VERDE,gi*2,unMes?84:32)}
                {barra(g.deudores,g.total,ROJO,gi*2+1,unMes?84:32)}
              </div>)}
            </div>
            <div style={{display:"flex",justifyContent:unMes?"center":"space-around",gap:unMes?"clamp(24px,8vw,90px)":6,padding:"8px 6px 0"}}>
              {unMes
                ?<><div style={{width:84,textAlign:"center",fontSize:13,fontWeight:700,color:"#059669"}}>Al día</div><div style={{width:84,textAlign:"center",fontSize:13,fontWeight:700,color:"#DC2626"}}>Deudores</div></>
                :grupos.map(g=><div key={g.m} style={{width:69,textAlign:"center",fontSize:11,fontWeight:700,color:"#475569"}}>{g.m.slice(0,3)}</div>)}
            </div>
          </div>
        </div>
        {!unMes&&<div style={{display:"flex",justifyContent:"center",gap:16,marginTop:10,fontSize:12,color:"#475569"}}>
          <span style={{display:"flex",alignItems:"center",gap:6}}><span style={{width:10,height:10,borderRadius:3,background:VERDE[1]}}/>Al día</span>
          <span style={{display:"flex",alignItems:"center",gap:6}}><span style={{width:10,height:10,borderRadius:3,background:ROJO[1]}}/>Deudores</span>
        </div>}

        {/* Lista de padres */}
        <div style={{textAlign:"center",marginTop:16}}>
          <button onClick={()=>setVerLista(!verLista)} style={{...btnO,fontSize:12,padding:"6px 14px"}}><Users size={13}/>{verLista?"Ocultar padres":"Ver lista de padres"}</button>
        </div>
        {verLista&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:14,marginTop:14}}>
          <div>
            <div style={{fontSize:13,fontWeight:700,color:"#DC2626",marginBottom:8}}>Deudores ({deudores.length})</div>
            <div style={{maxHeight:320,overflowY:"auto",border:"1px solid #FECACA",borderRadius:8}}>
              {deudores.length===0?<p style={{fontSize:12,color:"#94A3B8",textAlign:"center",padding:14,margin:0}}>Nadie debe 🎉</p>:deudores.map(p=><div key={p.k} style={{display:"flex",justifyContent:"space-between",gap:8,padding:"8px 12px",borderBottom:"1px solid #FEF2F2",fontSize:12}}>
                <div style={{minWidth:0}}><div style={{fontWeight:700,color:"#1E293B"}}>{p.nombre}</div><div style={{color:"#94A3B8",fontSize:11}}>{[...p.hijos].join(", ")}{modo==="rango"?` · ${[...p.mesesDebe].join(", ")}`:""}</div></div>
                <div style={{fontWeight:800,color:"#DC2626",whiteSpace:"nowrap"}}>L {p.debe.toLocaleString()}</div>
              </div>)}
            </div>
          </div>
          <div>
            <div style={{fontSize:13,fontWeight:700,color:"#059669",marginBottom:8}}>Al día ({alDia.length})</div>
            <div style={{maxHeight:320,overflowY:"auto",border:"1px solid #A7F3D0",borderRadius:8}}>
              {alDia.length===0?<p style={{fontSize:12,color:"#94A3B8",textAlign:"center",padding:14,margin:0}}>Sin padres al día</p>:alDia.map(p=><div key={p.k} style={{padding:"8px 12px",borderBottom:"1px solid #ECFDF5",fontSize:12}}>
                <div style={{fontWeight:700,color:"#1E293B"}}>{p.nombre}</div><div style={{color:"#94A3B8",fontSize:11}}>{[...p.hijos].join(", ")}</div>
              </div>)}
            </div>
          </div>
        </div>}
      </>)}
    </div>
  </div>);
}

// ── SECCIONES ──
function SeccionesPage({data,loadData,showToast,sucursalActiva}){
  const[modal,setModal]=useState(null);const[form,setForm]=useState({nombre:"",horario:"",descripcion:"",mensualidad:""});
  const[moverModal,setMoverModal]=useState(null); // sección a mover
  const[destino,setDestino]=useState("");
  const seccionesSuc=data.secciones.filter(s=>s.sucursal_id===sucursalActiva);
  const nombreSuc=data.sucursales.find(s=>s.id===sucursalActiva)?.nombre||"";
  const[oficina,guardarOficina]=useOficina();
  const detalleSec=useMemo(()=>detalleSecciones(data,oficina),[data,oficina]);
  const[abiertas,alternar]=useAbiertas();
  const[pasarDe,setPasarDe]=useState(null); // sección de la que se pasan alumnos
  const[pausaDe,setPausaDe]=useState(null); // sección que se pausa o reactiva
  const open=(s=null)=>{setForm(s?{nombre:s.nombre,horario:s.horario||"",descripcion:s.descripcion||"",mensualidad:s.mensualidad||""}:{nombre:"",horario:"",descripcion:"",mensualidad:""});setModal(s?.id||"new");};

  const abrirMover=(s)=>{setDestino("");setMoverModal(s);};
  const moverSeccion=async()=>{
    if(!destino){showToast("Elige la sucursal destino","error");return;}
    try{
      // Mover la sección a la nueva sucursal. Alumnos y facturas van con ella
      // porque están ligados a la sección. Las ventas de material y gastos
      // guardan su propia sucursal, así que también los actualizamos.
      await db.update("secciones",moverModal.id,{sucursal_id:destino});
      // Actualizar la sucursal de las ventas de material de esa sección
      const ventasSec=data.ventas_material.filter(v=>v.seccion_id===moverModal.id);
      for(const v of ventasSec){ await db.update("ventas_material",v.id,{sucursal_id:destino}); }
      await loadData();
      const nom=data.sucursales.find(s=>s.id===destino)?.nombre||"";
      setMoverModal(null);
      showToast(`✓ "${moverModal.nombre}" movida a ${nom}`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  const sv=async()=>{
    if(!form.nombre)return;
    if(!sucursalActiva){showToast("Primero crea una sucursal en Configuración","error");return;}
    try{
      const row={nombre:form.nombre,horario:form.horario,descripcion:form.descripcion,mensualidad:parseFloat(form.mensualidad)||0};
      if(modal==="new"){await db.insert("secciones",{id:uid(),...row,activa:true,sucursal_id:sucursalActiva});showToast("Sección creada");}
      else{await db.update("secciones",modal,row);showToast("Actualizada");}
      await loadData();setModal(null);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const del=async(id)=>{
    if(!confirm("¿Eliminar esta sección?"))return;
    try{await db.remove("secciones",id);await loadData();showToast("Eliminada","error");}
    catch(e){showToast("No se puede eliminar (tiene alumnos)","error");}
  };
  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:8}}><p style={{fontSize:13,color:"#64748B",margin:0}}>{seccionesSuc.length} {seccionesSuc.length===1?"sección":"secciones"} en <strong>{nombreSuc}</strong></p><button onClick={()=>open()} style={btn()}><Plus size={15}/>Nueva sección</button></div>
    <SueldosOficina lista={oficina} guardar={guardarOficina}/>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:14,alignItems:"start"}}>
      {seccionesSuc.map(s=>{const ac=data.alumnos.filter(a=>a.seccion_id===s.id&&a.estado==="activo").length;const enPausa=pausadaHoy(s);return(<div key={s.id} style={card} className={enPausa?"sp-tarjeta-pausa":undefined}><div style={{display:"flex",justifyContent:"space-between",alignItems:"start"}}><div className={enPausa?"sp-apagado":undefined}><h3 style={{fontSize:15,fontWeight:700,color:"#1E293B",margin:0}}>{s.nombre}</h3>{s.horario&&<p style={{fontSize:12,color:"#64748B",margin:"4px 0 0"}}>{s.horario}</p>}<MaestrosTarjeta nombres={maestrosDe(data,s.id)}/></div><div style={{display:"flex",gap:4}}><button onClick={()=>abrirMover(s)} title="Mover a otra sucursal" style={{background:"none",border:"none",cursor:"pointer",padding:4}}><Send size={15} color="#7C3AED"/></button><button onClick={()=>open(s)} style={{background:"none",border:"none",cursor:"pointer",padding:4}}><Edit size={15} color="#64748B"/></button><button onClick={()=>del(s.id)} style={{background:"none",border:"none",cursor:"pointer",padding:4}}><Trash2 size={15} color="#EF4444"/></button></div></div><div style={{marginTop:12,display:"flex",gap:12,flexWrap:"wrap",alignItems:"center"}}><span style={{...badge("#2563EB"),display:"flex",alignItems:"center",gap:4}}><Users size={12}/>{ac}</span><span style={{...badge("#059669"),display:"flex",alignItems:"center",gap:4}}><DollarSign size={12}/>L {(Number(s.mensualidad)||0).toLocaleString()}</span><span style={{marginLeft:"auto",display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end"}}><BotonPausa seccion={s} onClick={()=>setPausaDe(s.id)}/>{ac>0&&<BotonCambiarSeccion texto="Pasar alumnos" onClick={()=>setPasarDe(s.id)}/>}</span></div><FranjaPausa seccion={s}/>{s.descripcion&&<p style={{fontSize:12,color:"#94A3B8",margin:"10px 0 0"}}>{s.descripcion}</p>}<FlechaDetalle abierto={!!abiertas[s.id]} onClick={()=>alternar(s.id)}/>{abiertas[s.id]&&<DetalleSeccion d={detalleSec[s.id]} precio={Number(s.mensualidad)||0}/>}</div>);})}
      {seccionesSuc.length===0&&<div style={{...card,gridColumn:"1/-1"}}><p style={{fontSize:13,color:"#94A3B8",textAlign:"center"}}>No hay secciones en {nombreSuc}. Crea la primera con el botón de arriba.</p></div>}
    </div>
    {modal&&<Modal title={modal==="new"?"Nueva sección":"Editar sección"} onClose={()=>setModal(null)} onSave={sv}><Field label="Nombre" value={form.nombre} onChange={v=>setForm({...form,nombre:v})} placeholder="Ej: Grupo A"/><Field label="Horario" value={form.horario} onChange={v=>setForm({...form,horario:v})} placeholder="Lun-Mié 3-4 PM"/><Field label="Mensualidad (L)" value={form.mensualidad} onChange={v=>setForm({...form,mensualidad:v})} type="number"/><Field label="Descripción" value={form.descripcion} onChange={v=>setForm({...form,descripcion:v})} multiline/></Modal>}

    {pausaDe&&data.secciones.find(x=>x.id===pausaDe)&&<VentanaPausa data={data} seccion={data.secciones.find(x=>x.id===pausaDe)} pausas={data.secciones_pausas} showToast={showToast} onCerrar={()=>setPausaDe(null)} onHecho={loadData}/>}
    {pasarDe&&<VentanaCambioSeccion data={{...data,secciones:seccionesSuc}} seccion={pasarDe} showToast={showToast} onCerrar={()=>setPasarDe(null)} onHecho={loadData}/>}
    {/* Modal mover sección a otra sucursal */}
    {moverModal&&<Modal title="↗️ Mover sección a otra sucursal" onClose={()=>setMoverModal(null)} onSave={moverSeccion}>
      <div style={{background:"#F5F3FF",border:"1px solid #DDD6FE",borderRadius:8,padding:12,fontSize:13,marginBottom:14}}>
        <div style={{color:"#6D28D9",fontWeight:700,marginBottom:4}}>📚 {moverModal.nombre}</div>
        <div style={{fontSize:12,color:"#7C3AED"}}>Se mueve con todo: sus alumnos, cobros, comprobantes y ventas de material. Toda su facturación pasa a la nueva sucursal.</div>
      </div>
      <div style={{marginBottom:12}}>
        <label style={label}>Mover a la sucursal:</label>
        <select value={destino} onChange={e=>setDestino(e.target.value)} style={{...input,cursor:"pointer"}}>
          <option value="">Seleccionar sucursal destino</option>
          {data.sucursales.filter(s=>s.id!==sucursalActiva&&s.activa!==false).map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
        </select>
        {data.sucursales.filter(s=>s.id!==sucursalActiva).length===0&&<div style={{fontSize:11,color:"#DC2626",marginTop:4}}>No hay otras sucursales. Crea una en Configuración primero.</div>}
      </div>
      <div style={{background:"#FEF3C7",borderRadius:8,padding:10,fontSize:12,color:"#92400E"}}>
        Después de mover, esta sección desaparecerá de <strong>{nombreSuc}</strong> y aparecerá en la sucursal destino. Cambia el selector de arriba para verla allá.
      </div>
    </Modal>}
  </div>);
}

// ── MAESTROS ──
function MaestrosPage({data,loadData,showToast}){
  const {perfiles,recargar}=useAccesosDocentes();
  const portal=useModulos(true).activo("docentes");
  // null = cerrada · "new" = nuevo maestro · objeto = maestro que se edita
  const[modal,setModal]=useState(null);
  const sv=async(row)=>{
    try{
      if(modal==="new"){await db.insert("maestros",{id:uid(),...row});showToast("Maestro registrado");}
      else{await db.update("maestros",modal.id,row);showToast("Cambios guardados");}
      await loadData();setModal(null);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const del=async(m)=>{if(!confirm(`¿Eliminar a ${m.nombre}?\n\nSe quita de la lista de maestros y de la planilla.`))return;try{await db.remove("maestros",m.id);await loadData();setModal(null);showToast("Eliminado","error");}catch(e){showToast("Error: "+e.message,"error");}};
  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}><p style={{fontSize:13,color:"#64748B",margin:0}}>{data.maestros.length} maestros</p><button onClick={()=>setModal("new")} style={btn("#2563EB")}><Plus size={15}/>Nuevo maestro</button></div>
    {perfiles===null&&<AvisoActivarModulo showToast={showToast}/>}
    <div style={card}>{data.maestros.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>No hay maestros</p>:(<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}><thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["Nombre","Teléfono","Email","Salario","Secciones",...(portal?["Portal docente"]:[])].map(h=><th key={h} style={{textAlign:"left",padding:"8px 10px",color:"#64748B",fontWeight:600}}>{h}</th>)}</tr></thead><tbody>{data.maestros.map(m=>(<tr key={m.id} style={{borderBottom:"1px solid #F1F5F9"}}><td style={{padding:"8px 10px",fontWeight:600}}><div>{m.nombre}</div><BotonEditarMaestro onClick={()=>setModal(m)}/></td><td style={{padding:"8px 10px"}}>{m.telefono||"—"}</td><td style={{padding:"8px 10px"}}>{m.email||"—"}</td><td style={{padding:"8px 10px",fontWeight:600,color:"#059669"}}>{m.salario?`L ${Number(m.salario).toLocaleString()}`:"—"}</td><td style={{padding:"8px 10px"}}>{(m.secciones_ids||[]).map(sid=>{const sec=data.secciones.find(s=>s.id===sid);return sec?<span key={sid} style={{...badge("#F97316"),marginRight:4}}>{sec.nombre}</span>:null;})}{(!m.secciones_ids||m.secciones_ids.length===0)&&"—"}</td>{portal&&<td style={{padding:"8px 10px"}}><AccesoDocente maestro={m} perfiles={perfiles} recargar={recargar} showToast={showToast}/></td>}</tr>))}</tbody></table></div>)}</div>
    {modal&&<VentanaMaestro maestro={modal==="new"?null:modal} secciones={data.secciones} maestros={data.maestros} onGuardar={sv} onEliminar={modal!=="new"?()=>del(modal):null} onCerrar={()=>setModal(null)}/>}
  </div>);
}

// ── MATRÍCULA ──
function AlumnosPage({data,loadData,showToast}){
  const[modal,setModal]=useState(null);const[search,setSearch]=useState("");const[filterSec,setFilterSec]=useState("");
  const[form,setForm]=useState({nombre:"",telefono:"",email:"",padre_nombre:"",padre_telefono:"",padre_email:"",seccion_id:"",padre_id:"",monto_personalizado:"",beca:false,mora_exenta:false});
  const open=(al=null)=>{if(al){const p=data.padres.find(p=>p.id===al.padre_id)||{};setForm({nombre:al.nombre,telefono:al.telefono||"",email:al.email||"",padre_nombre:p.nombre||"",padre_telefono:p.telefono||"",padre_email:p.email||"",seccion_id:al.seccion_id||"",padre_id:al.padre_id||"",monto_personalizado:al.monto_personalizado||"",beca:al.beca===true,mora_exenta:al.mora_exenta===true});}else{setForm({nombre:"",telefono:"",email:"",padre_nombre:"",padre_telefono:"",padre_email:"",seccion_id:"",padre_id:"",monto_personalizado:"",beca:false,mora_exenta:false});}setModal(al?.id||"new");};
  const sv=async()=>{
    if(!form.nombre||!form.padre_nombre){showToast("Nombre del alumno y padre requeridos","error");return;}
    try{
      let padreId=form.padre_id;
      const padreRow={nombre:form.padre_nombre,telefono:form.padre_telefono,email:form.padre_email};
      if(padreId){await db.update("padres",padreId,padreRow);}
      else{padreId=uid();await db.insert("padres",{id:padreId,...padreRow});}
      const alRow={nombre:form.nombre,telefono:form.telefono,email:form.email,padre_id:padreId,seccion_id:form.seccion_id||null,monto_personalizado:form.beca?0:(parseFloat(form.monto_personalizado)||0),beca:form.beca===true,mora_exenta:form.mora_exenta===true};
      if(modal==="new"){await db.insert("alumnos",{id:uid(),...alRow,estado:"activo",fecha_ingreso:new Date().toISOString().split("T")[0]});showToast("Alumno matriculado");}
      else{await db.update("alumnos",modal,alRow);showToast("Actualizado");}
      await loadData();cambiosSec.recargar();setModal(null);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const encuestas=useEncuestas();const[encuestaNueva,setEncuestaNueva]=useState(null);
  // Cambio de sección: el alumno sigue activo (no es baja ni alumno nuevo)
  const cambiosSec=useCambiosSeccion();const[cambioSec,setCambioSec]=useState(null);
  const movidos=movidosA(cambiosSec.lista,data.alumnos);
  // Dar de baja = deserción: la base de datos guarda la fecha y crea la encuesta para el padre
  const toggleEstado=async(a)=>{
    const baja=a.estado==="activo";
    if(baja&&!confirm(`¿Dar de baja a ${a.nombre}?\n\nContará como deserción y se creará una encuesta para que el padre nos diga el motivo.`))return;
    try{
      await db.update("alumnos",a.id,{estado:baja?"inactivo":"activo"});await loadData();
      if(baja){const e=await encuestaDeAlumno(a.id);encuestas.recargar();if(e&&!e.respondida_en)setEncuestaNueva({a,e,p:data.padres.find(p=>p.id===a.padre_id)});else showToast("Alumno dado de baja");}
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const filtered=data.alumnos.filter(a=>(!search||a.nombre.toLowerCase().includes(search.toLowerCase()))&&(!filterSec||a.seccion_id===filterSec));
  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:10}}>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}><div style={{position:"relative"}}><Search size={15} style={{position:"absolute",left:10,top:10,color:"#94A3B8"}}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar..." style={{...input,paddingLeft:32,width:200}}/></div><select value={filterSec} onChange={e=>setFilterSec(e.target.value)} style={{...input,width:180,cursor:"pointer"}}><option value="">Todas las secciones</option>{data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" className="cs-boton grande" onClick={()=>setCambioSec({seccion:filterSec})} title="Pasar alumnos a otra sección (no cuenta como baja)"><ArrowLeftRight size={15}/>Cambiar de sección</button><button onClick={()=>open()} style={btn("#2563EB")}><UserPlus size={15}/>Matricular</button></div>
    </div>
    <ResumenMatricula data={data} filterSec={filterSec} encuestas={encuestas} showToast={showToast} movidos={movidos}/>
    <HistorialCambios data={data} cambios={cambiosSec.lista} filterSec={filterSec}/>
    {cambioSec&&<VentanaCambioSeccion data={data} alumno={cambioSec.alumno} seccion={cambioSec.seccion} showToast={showToast} onCerrar={()=>setCambioSec(null)} onHecho={async()=>{await loadData();await cambiosSec.recargar();}}/>}
    <EncuestasDesercion data={data} filterSec={filterSec} encuestas={encuestas}/>
    {encuestaNueva&&<EnviarEncuesta alumno={encuestaNueva.a} padre={encuestaNueva.p} encuesta={encuestaNueva.e} onCerrar={()=>setEncuestaNueva(null)} onEnviada={encuestas.recargar}/>}
    <div style={card}>{filtered.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>No hay alumnos</p>:(<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13,minWidth:600}}><thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["Alumno","Padre","Tel. Padre","Sección","Monto","Estado",""].map(h=><th key={h} style={{textAlign:h===""?"center":"left",padding:"8px 10px",color:"#64748B",fontWeight:600,fontSize:12}}>{h}</th>)}</tr></thead><tbody>{filtered.map(a=>{const p=data.padres.find(p=>p.id===a.padre_id);const sec=data.secciones.find(s=>s.id===a.seccion_id);const sc={activo:"#059669",inactivo:"#DC2626",graduado:"#7C3AED"};const m=(Number(a.monto_personalizado)>0)?Number(a.monto_personalizado):Number(sec?.mensualidad)||0;return(<tr key={a.id} style={{borderBottom:"1px solid #F1F5F9"}}><td style={{padding:"8px 10px"}}><div style={{fontWeight:600}}>{a.nombre}</div>{a.telefono&&<div style={{fontSize:11,color:"#94A3B8"}}>{a.telefono}</div>}</td><td style={{padding:"8px 10px"}}>{p?.nombre||"—"}</td><td style={{padding:"8px 10px"}}>{p?.telefono||"—"}</td><td style={{padding:"8px 10px"}}>{sec?<span style={badge("#F97316")}>{sec.nombre}</span>:"—"}</td><td style={{padding:"8px 10px"}}>{a.beca?<span style={badge("#7C3AED")}>🎓 Becado</span>:(m?<span style={{fontWeight:600,color:Number(a.monto_personalizado)>0?"#7C3AED":"#1E293B"}}>L {m.toLocaleString()}{Number(a.monto_personalizado)>0?" ✎":""}</span>:"—")}</td><td style={{padding:"8px 10px"}}><span style={badge(sc[a.estado]||"#64748B")}>{a.estado}</span></td><td style={{padding:"8px 10px",textAlign:"center",whiteSpace:"nowrap"}}><button onClick={()=>open(a)} title="Editar alumno" style={{background:"none",border:"none",cursor:"pointer",padding:4}}><Edit size={15} color="#64748B"/></button>{a.estado==="activo"&&a.seccion_id&&<BotonCambiarSeccion solo onClick={()=>setCambioSec({alumno:a})}/>}<button onClick={()=>toggleEstado(a)} title={a.estado==="activo"?"Dar de baja (deserción)":"Reactivar"} style={{background:"none",border:"none",cursor:"pointer",padding:4}}>{a.estado==="activo"?<X size={15} color="#DC2626"/>:<Check size={15} color="#059669"/>}</button></td></tr>);})}</tbody></table></div>)}</div>
    {modal&&<Modal title={modal==="new"?"Matricular alumno":"Editar alumno"} onClose={()=>setModal(null)} onSave={sv} wide><div style={{display:"grid",gridTemplateColumns:window.innerWidth>500?"1fr 1fr":"1fr",gap:16}}><div><h4 style={{fontSize:13,fontWeight:700,color:"#F97316",margin:"0 0 12px",display:"flex",alignItems:"center",gap:6}}><Users size={15}/>Alumno</h4><Field label="Nombre *" value={form.nombre} onChange={v=>setForm({...form,nombre:v})}/><Field label="Teléfono" value={form.telefono} onChange={v=>setForm({...form,telefono:v})}/><Field label="Email" value={form.email} onChange={v=>setForm({...form,email:v})} type="email"/><div style={{marginBottom:12}}><label style={label}>Sección</label><select value={form.seccion_id} onChange={e=>setForm({...form,seccion_id:e.target.value})} style={{...input,cursor:"pointer"}}><option value="">Sin sección</option>{data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre} — L {s.mensualidad}</option>)}</select></div>

            {/* Opción de BECA */}
            <div onClick={()=>setForm({...form,beca:!form.beca,monto_personalizado:!form.beca?"":form.monto_personalizado})} style={{marginBottom:12,padding:"10px 12px",borderRadius:8,cursor:"pointer",border:form.beca?"2px solid #7C3AED":"1px solid #D1D5DB",background:form.beca?"#F5F3FF":"#fff",display:"flex",alignItems:"center",gap:10}}>
              <div style={{width:20,height:20,borderRadius:5,border:form.beca?"none":"2px solid #D1D5DB",background:form.beca?"#7C3AED":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                {form.beca&&<Check size={14} color="#fff"/>}
              </div>
              <div>
                <div style={{fontSize:13,fontWeight:700,color:form.beca?"#7C3AED":"#475569"}}>🎓 Alumno becado</div>
                <div style={{fontSize:11,color:"#94A3B8"}}>No se le generan cobros ni recordatorios</div>
              </div>
            </div>

            {/* Exención de mora por alumno */}
            {!form.beca&&<div onClick={()=>setForm({...form,mora_exenta:!form.mora_exenta})} style={{marginBottom:12,padding:"10px 12px",borderRadius:8,cursor:"pointer",border:form.mora_exenta?"2px solid #D97706":"1px solid #D1D5DB",background:form.mora_exenta?"#FFFBEB":"#fff",display:"flex",alignItems:"center",gap:10}}>
              <div style={{width:20,height:20,borderRadius:5,border:form.mora_exenta?"none":"2px solid #D1D5DB",background:form.mora_exenta?"#D97706":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                {form.mora_exenta&&<Check size={14} color="#fff"/>}
              </div>
              <div>
                <div style={{fontSize:13,fontWeight:700,color:form.mora_exenta?"#B45309":"#475569"}}>⏰ Sin recargo por atraso</div>
                <div style={{fontSize:11,color:"#94A3B8"}}>{form.mora_exenta?"A este alumno NO se le cobra mora, aunque la sección la tenga":"Se le aplica la mora de la sección (si está activa)"}</div>
              </div>
            </div>}
            {!form.beca&&<div style={{marginBottom:12}}><label style={label}>Monto mensual</label>{form.seccion_id&&<div style={{fontSize:11,color:"#64748B",marginBottom:4}}>Precio del grupo: L {Number(data.secciones.find(s=>s.id===form.seccion_id)?.mensualidad||0).toLocaleString()}</div>}<input type="number" value={form.monto_personalizado} onChange={e=>setForm({...form,monto_personalizado:e.target.value})} placeholder="Dejar vacío = precio del grupo" style={input}/><div style={{fontSize:11,color:"#94A3B8",marginTop:3}}>Llenar solo si tiene descuento o precio especial.</div></div>}
            {form.beca&&<div style={{marginBottom:12,padding:"10px 12px",background:"#F5F3FF",border:"1px solid #DDD6FE",borderRadius:8,fontSize:12,color:"#5B21B6"}}>Este alumno queda excluido de la generación de cobros por sección y de los recordatorios de pago.</div>}</div><div><h4 style={{fontSize:13,fontWeight:700,color:"#2563EB",margin:"0 0 12px",display:"flex",alignItems:"center",gap:6}}><Users size={15}/>Padre/Encargado</h4><Field label="Nombre *" value={form.padre_nombre} onChange={v=>setForm({...form,padre_nombre:v})}/><Field label="Teléfono" value={form.padre_telefono} onChange={v=>setForm({...form,padre_telefono:v})}/><Field label="Email" value={form.padre_email} onChange={v=>setForm({...form,padre_email:v})} type="email"/></div></div></Modal>}
  </div>);
}

// ── FACTURAS ──
function FacturasPage({data,loadData,showToast}){
  const[tab,setTab]=usePestana("facturas","cobros");const[modal,setModal]=useState(null);const[viewInv,setViewInv]=useState(null);
  const[form,setForm]=useState({alumno_id:"",fecha_pago:"",mes_correspondiente:"",monto_total:"",tipo_pago:"efectivo",notas:"",cobro_id:""});
  const[bulkSec,setBulkSec]=useState("");
  const[fSec,setFSec]=useState("");   // filtro por sección
  const[fMes,setFMes]=useState("");   // filtro por mes
  const[imgPreview,setImgPreview]=useState(null);

  const mostrarImagen = (f, tipo="cobro") => {
    const al=data.alumnos.find(a=>a.id===f.alumno_id);
    const padre=al?data.padres.find(p=>p.id===al.padre_id):null;
    const sec=al?data.secciones.find(s=>s.id===al.seccion_id):null;
    const mora=f.tipo_factura==="comprobante"?moraCobrada(f):calcMora(f, data.secciones, data.alumnos);
    const dataUrl=generarImgFactura(f,al,padre,sec,mora,tipo);
    const texto=mensajeFactura(f,al,padre,sec,mora,tipo);
    setImgPreview({dataUrl,texto,phone:padre?.telefono||"",destinatario:padre?.nombre||al?.nombre||"",numero:f.numero_factura});
  };

  const openComp=(cobro=null)=>{if(cobro){const mora=calcMora(cobro, data.secciones, data.alumnos);const base=Number(cobro.saldo)>0?Number(cobro.saldo):Number(cobro.monto_total);setForm({alumno_id:cobro.alumno_id,cobro_id:cobro.id,fecha_pago:new Date().toISOString().split("T")[0],mes_correspondiente:cobro.mes_correspondiente,monto_total:String(base),tipo_pago:"efectivo",notas:"",mora,cobrar_mora:mora>0});}else{setForm({alumno_id:"",fecha_pago:new Date().toISOString().split("T")[0],mes_correspondiente:MESES[new Date().getMonth()],monto_total:"",tipo_pago:"efectivo",notas:"",cobro_id:"",mora:0,cobrar_mora:false});}setModal("comprobante");};

  const crearCobrosSeccion = async () => {
    if(!bulkSec){showToast("Selecciona una sección","error");return;}
    const mes = form.mes_correspondiente || MESES[new Date().getMonth()];
    const sec = data.secciones.find(s=>s.id===bulkSec);
    if(!sec){showToast("Sección no encontrada","error");return;}
    if(pausadaEnMesNombre(sec,data.secciones_pausas,mes,new Date().getFullYear())){showToast(`${sec.nombre.trim()} está en pausa en ${mes}: no se le crean cobros`,"error");return;}
    const alumnosSec = data.alumnos.filter(a=>a.seccion_id===bulkSec && a.estado==="activo");
    if(alumnosSec.length===0){showToast("No hay alumnos activos en esta sección","error");return;}
    // Alumnos que ya NO necesitan cobro de este mes:
    //  - tienen un cobro de ese mes (pendiente o pagado), o
    //  - tienen un comprobante (pago) de ese mes  ← cubre pagos adelantados
    // Solo cuenta lo del mismo año (si no, en noviembre del otro año nadie recibiría cobro)
    const anio = new Date().getFullYear();
    const delAnio = (f)=>(anioFactura(f)??anio)===anio;
    const conCobro = data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&f.mes_correspondiente===mes&&f.estado!=="anulada"&&delAnio(f)).map(f=>f.alumno_id);
    const conPago = data.facturas.filter(f=>f.tipo_factura==="comprobante"&&f.mes_correspondiente===mes&&f.estado!=="anulada"&&delAnio(f)).map(f=>f.alumno_id);
    const yaCubierto = new Set([...conCobro, ...conPago]);
    // Se excluyen los becados y los que ya tienen cobro o pago de ese mes
    const sinCobro = alumnosSec.filter(a=>!yaCubierto.has(a.id) && a.beca!==true);
    if(sinCobro.length===0){showToast(`No hay cobros nuevos por crear para ${mes}`,"error");return;}
    try{
      let count = await ultimoNumeroFactura();
      const rows = sinCobro.map(al=>{
        count++;
        const montoAl = (Number(al.monto_personalizado)>0) ? Number(al.monto_personalizado) : Number(sec.mensualidad);
        return {id:uid(),numero_factura:`FC-${String(count).padStart(4,"0")}`,alumno_id:al.id,tipo_factura:"cobro",fecha_emision:new Date().toISOString().split("T")[0],fecha_pago:null,mes_correspondiente:mes,anio_correspondiente:anio,monto_total:montoAl,mora_cobrada:0,abono:0,saldo:montoAl,tipo_pago:"efectivo",estado:"pendiente",notas:"",cobro_id:null};
      });
      await db.insertMany("facturas",rows);
      await loadData();
      showToast(`✓ ${rows.length} cobros creados para ${sec.nombre} — ${mes}`);
      setModal(null);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  const saveComp=async()=>{
    if(!form.alumno_id||!form.mes_correspondiente){showToast("Selecciona cobro","error");return;}
    try{
      const total=parseFloat(form.monto_total)||0;
      const moraVal=(form.cobrar_mora && Number(form.mora)>0)?Number(form.mora):0;
      const num=`CP-${String((await ultimoNumeroFactura())+1).padStart(4,"0")}`;
      const cobroDe=form.cobro_id?data.facturas.find(f=>f.id===form.cobro_id):null;
      const anioComp=(cobroDe&&anioFactura(cobroDe))||new Date().getFullYear();
      const fac={id:uid(),numero_factura:num,alumno_id:form.alumno_id,tipo_factura:"comprobante",fecha_emision:new Date().toISOString().split("T")[0],fecha_pago:form.fecha_pago,mes_correspondiente:form.mes_correspondiente,anio_correspondiente:anioComp,monto_total:total,mora_cobrada:moraVal,abono:0,saldo:0,tipo_pago:form.tipo_pago,estado:"pagada",notas:form.notas,cobro_id:form.cobro_id||null};
      await db.insert("facturas",fac);
      if(form.cobro_id){await db.update("facturas",form.cobro_id,{estado:"pagada",fecha_pago:form.fecha_pago});}
      await loadData();setModal(null);
      setTimeout(()=>mostrarImagen(fac,"comprobante"),300);
      showToast(`Pago confirmado ✓${moraVal>0?` (+L ${moraVal.toLocaleString()} mora)`:""} — Comprobante listo para enviar`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  const anular=async(f)=>{try{await db.update("facturas",f.id,{estado:"anulada"});await loadData();showToast("Anulada","error");}catch(e){showToast("Error: "+e.message,"error");}};

  // Cobrar/pagar VARIOS MESES juntos a un alumno.
  // Crea cada mes como su propia factura (cobro + comprobante), marcados pagados.

  // Aplica filtros de sección y mes
  const pasaFiltro=(f)=>{
    if(fMes && f.mes_correspondiente!==fMes) return false;
    if(fSec){const al=data.alumnos.find(a=>a.id===f.alumno_id);if(!al||al.seccion_id!==fSec)return false;}
    return true;
  };
  const cobros=data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro").filter(pasaFiltro);
  const comps=data.facturas.filter(f=>f.tipo_factura==="comprobante").filter(pasaFiltro);
  const pendCobros=data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&(f.estado==="pendiente"||f.estado==="parcial"));
  const tBtn=(a)=>({padding:"10px 20px",border:"none",cursor:"pointer",fontSize:13,fontWeight:600,fontFamily:"inherit",borderBottom:a?"3px solid #F97316":"3px solid transparent",background:"transparent",color:a?"#F97316":"#64748B"});
  // Barra de filtros reutilizable
  const barraFiltros=(
    <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",marginBottom:12}}>
      <select value={fSec} onChange={e=>setFSec(e.target.value)} style={{...input,width:180,cursor:"pointer"}}>
        <option value="">Todas las secciones</option>
        {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      <select value={fMes} onChange={e=>setFMes(e.target.value)} style={{...input,width:150,cursor:"pointer"}}>
        <option value="">Todos los meses</option>
        {MESES.map(m=><option key={m} value={m}>{m}</option>)}
      </select>
      {(fSec||fMes)&&<button onClick={()=>{setFSec("");setFMes("");}} style={{...btnO,padding:"6px 12px",fontSize:12}}><X size={13}/>Limpiar</button>}
    </div>
  );

  // Totales de recaudacion (segun filtros de seccion/mes). Anuladas cuentan como cero.
  const cobrosValidos = cobros.filter(f=>f.estado!=="anulada");
  const totalRecaudar = cobrosValidos.reduce((s,f)=>s+(Number(f.monto_total)||0),0);
  const yaRecaudado = cobrosValidos.filter(f=>f.estado==="pagada").reduce((s,f)=>s+(Number(f.monto_total)||0),0);
  const pendienteRecaudar = cobrosValidos.filter(f=>f.estado==="pendiente"||f.estado==="parcial").reduce((s,f)=>s+(Number(f.saldo)>0?Number(f.saldo):Number(f.monto_total))||0,0);
  const nombreSecFiltro = fSec ? (data.secciones.find(s=>s.id===fSec)?.nombre||"") : "Todas las secciones";
  const panelTotales=(
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:12,marginBottom:16}}>
      <div style={{...card,margin:0,borderLeft:"3px solid #2563EB"}}>
        <div style={{fontSize:11,color:"#64748B"}}>Total a recaudar</div>
        <div style={{fontSize:22,fontWeight:800,color:"#2563EB"}}>L {totalRecaudar.toLocaleString()}</div>
        <div style={{fontSize:10,color:"#94A3B8"}}>{nombreSecFiltro}{fMes?` · ${fMes}`:""}</div>
      </div>
      <div style={{...card,margin:0,borderLeft:"3px solid #059669"}}>
        <div style={{fontSize:11,color:"#64748B"}}>Ya recaudado</div>
        <div style={{fontSize:22,fontWeight:800,color:"#059669"}}>L {yaRecaudado.toLocaleString()}</div>
        <div style={{fontSize:10,color:"#94A3B8"}}>{cobrosValidos.filter(f=>f.estado==="pagada").length} pagadas</div>
      </div>
      <div style={{...card,margin:0,borderLeft:"3px solid #DC2626"}}>
        <div style={{fontSize:11,color:"#64748B"}}>Pendiente por cobrar</div>
        <div style={{fontSize:22,fontWeight:800,color:"#DC2626"}}>L {pendienteRecaudar.toLocaleString()}</div>
        <div style={{fontSize:10,color:"#94A3B8"}}>{cobrosValidos.filter(f=>f.estado==="pendiente"||f.estado==="parcial").length} pendientes</div>
      </div>
    </div>
  );

  return(<div>
    <div style={{display:"flex",borderBottom:"1px solid #E2E8F0",marginBottom:16}}>
      <button onClick={()=>setTab("cobros")} style={tBtn(tab==="cobros")}>📄 Cobros ({pendCobros.length} pend.)</button>
      <button onClick={()=>setTab("comprobantes")} style={tBtn(tab==="comprobantes")}>✅ Comprobantes ({comps.length})</button>
    </div>

    {tab==="cobros"&&(<div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
        <p style={{fontSize:13,color:"#64748B",margin:0}}>{cobros.length} {cobros.length===1?"cobro":"cobros"}{(fSec||fMes)?" (filtrado)":""}</p>
        <button onClick={()=>{setBulkSec("");setForm({...form,mes_correspondiente:MESES[new Date().getMonth()]});setModal("bulk");}} style={btn("#059669")}><Plus size={15}/>Crear cobros por sección</button>
      </div>
      {barraFiltros}
      {panelTotales}
      <EstadoPadres data={data} fSec={fSec} fMes={fMes}/>
      <div style={card}>{cobros.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>{(fSec||fMes)?"No hay cobros con esos filtros.":"No hay cobros. Crea cobros por sección."}</p>:(<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:11,minWidth:750}}><thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["No.","Alumno","Padre","Sección","Mes","Total","Mora","Saldo","Estado",""].map(h=><th key={h} style={{textAlign:["Total","Mora","Saldo"].includes(h)?"right":"left",padding:"5px 4px",color:"#64748B",fontWeight:600,fontSize:10,whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
        <tbody>{[...cobros].reverse().map(f=>{const al=data.alumnos.find(a=>a.id===f.alumno_id);const p=al?data.padres.find(pp=>pp.id===al.padre_id):null;const sec=al?data.secciones.find(s=>s.id===al.seccion_id):null;const mora=f.tipo_factura==="comprobante"?moraCobrada(f):calcMora(f, data.secciones, data.alumnos);const tot=Number(f.monto_total)+mora;const cols={pagada:"#059669",pendiente:"#DC2626",parcial:"#D97706",anulada:"#64748B"};const isP=f.estado==="pendiente"||f.estado==="parcial";return(
          <tr key={f.id} style={{borderBottom:"1px solid #F1F5F9",background:isP&&mora>0?"#FEF2F2":"transparent"}}>
            <td style={{padding:"5px 4px",fontWeight:600}}>{f.numero_factura}</td>
            <td style={{padding:"5px 4px"}}>{al?.nombre||"—"}</td>
            <td style={{padding:"5px 4px"}}>{p?.nombre||"—"}</td>
            <td style={{padding:"5px 4px"}}>{sec?<span style={badge("#F97316")}>{sec.nombre}</span>:"—"}</td>
            <td style={{padding:"5px 4px"}}>{f.mes_correspondiente}</td>
            <td style={{padding:"5px 4px",textAlign:"right"}}>L {Number(f.monto_total).toLocaleString()}</td>
            <td style={{padding:"5px 4px",textAlign:"right",color:mora>0?"#DC2626":"#94A3B8",fontWeight:mora>0?700:400}}>{mora>0?`L ${mora}`:"—"}</td>
            <td style={{padding:"5px 4px",textAlign:"right",fontWeight:700,color:isP?"#DC2626":"#059669"}}>L {isP?tot.toLocaleString():"0"}</td>
            <td style={{padding:"5px 4px"}}><span style={badge(cols[f.estado]||"#64748B")}>{f.estado}</span></td>
            <td style={{padding:"5px 4px",textAlign:"center",whiteSpace:"nowrap"}}>
              {isP&&<button onClick={()=>mostrarImagen(f,"cobro")} title="Enviar por WhatsApp" style={{background:"#25D366",border:"none",cursor:"pointer",padding:"3px 6px",borderRadius:4,marginRight:3}}><Phone size={12} color="#fff"/></button>}
              <button onClick={()=>setViewInv(f)} style={{background:"none",border:"none",cursor:"pointer",padding:2}}><Eye size={13} color="#2563EB"/></button>
              {isP&&<button onClick={()=>openComp(f)} title="Confirmar pago" style={{background:"#059669",border:"none",cursor:"pointer",padding:"2px 5px",borderRadius:4,marginLeft:2}}><Check size={12} color="#fff"/></button>}
              {isP&&<button onClick={()=>anular(f)} style={{background:"none",border:"none",cursor:"pointer",padding:2}}><X size={13} color="#DC2626"/></button>}
            </td>
          </tr>);})}</tbody></table></div>)}</div>
    </div>)}

    {tab==="comprobantes"&&(<div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}><p style={{fontSize:13,color:"#64748B",margin:0}}>{comps.length} {comps.length===1?"comprobante":"comprobantes"}{(fSec||fMes)?" (filtrado)":""}</p><button onClick={()=>openComp()} style={btn("#2563EB")}><Plus size={15}/>Confirmar pago</button></div>
      {barraFiltros}
      <div style={card}>{comps.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>{(fSec||fMes)?"No hay comprobantes con esos filtros.":"No hay comprobantes"}</p>:(<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}><thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["No.","Alumno","Sección","Mes","Fecha","Total","Tipo","Cobro vinc.",""].map(h=><th key={h} style={{textAlign:h==="Total"?"right":"left",padding:"6px 8px",color:"#64748B",fontWeight:600,fontSize:11}}>{h}</th>)}</tr></thead><tbody>{[...comps].reverse().map(f=>{const al=data.alumnos.find(a=>a.id===f.alumno_id);const sec=al?data.secciones.find(s=>s.id===al.seccion_id):null;const cv=f.cobro_id?data.facturas.find(c=>c.id===f.cobro_id):null;return(<tr key={f.id} style={{borderBottom:"1px solid #F1F5F9"}}><td style={{padding:"6px 8px",fontWeight:600}}>{f.numero_factura}</td><td style={{padding:"6px 8px"}}>{al?.nombre||"—"}</td><td style={{padding:"6px 8px"}}>{sec?<span style={badge("#F97316")}>{sec.nombre}</span>:"—"}</td><td style={{padding:"6px 8px"}}>{f.mes_correspondiente}</td><td style={{padding:"6px 8px"}}>{f.fecha_pago||"—"}</td><td style={{padding:"6px 8px",textAlign:"right"}}>L {Number(f.monto_total).toLocaleString()}</td><td style={{padding:"6px 8px"}}>{f.tipo_pago}</td><td style={{padding:"6px 8px"}}>{cv?<span style={badge("#059669")}>✓ {cv.numero_factura}</span>:"—"}</td><td style={{padding:"6px 8px",textAlign:"center"}}><button onClick={()=>mostrarImagen(f,"comprobante")} title="Ver/enviar" style={{background:"#059669",border:"none",cursor:"pointer",padding:"4px 8px",borderRadius:4,display:"inline-flex",alignItems:"center",gap:4,color:"#fff",fontSize:11,fontWeight:600}}><Send size={11}/>Enviar</button></td></tr>);})}</tbody></table></div>)}</div>
    </div>)}

    {modal==="bulk"&&<Modal title="📄 Crear cobros por sección" onClose={()=>setModal(null)} onSave={crearCobrosSeccion} wide>
      <div style={{display:"grid",gridTemplateColumns:window.innerWidth>500?"1fr 1fr":"1fr",gap:16}}>
        <div>
          <div style={{marginBottom:12}}><label style={label}>Sección *</label>
            <select value={bulkSec} onChange={e=>setBulkSec(e.target.value)} style={{...input,cursor:"pointer"}}>
              <option value="">Seleccionar sección</option>
              {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre} — L {s.mensualidad}{pausadaHoy(s)?" (en pausa)":""}</option>)}
            </select>
          </div>
          <div style={{marginBottom:12}}><label style={label}>Mes a cobrar *</label>
            <select value={form.mes_correspondiente} onChange={e=>setForm({...form,mes_correspondiente:e.target.value})} style={{...input,cursor:"pointer"}}>
              {MESES.map(m=><option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
        <div>
          {bulkSec&&(()=>{
            const sec=data.secciones.find(s=>s.id===bulkSec);
            const mesP=form.mes_correspondiente||MESES[new Date().getMonth()];
            if(pausadaEnMesNombre(sec,data.secciones_pausas,mesP,new Date().getFullYear()))return(<div style={{background:"#FFF7ED",borderRadius:8,padding:14,fontSize:12.5,border:"1px dashed #FDBA74",color:"#9A3412",lineHeight:1.5}}>
              <div style={{fontWeight:700,marginBottom:4}}>⏸ {sec?.nombre} está en pausa en {mesP}</div>
              <div><b>Motivo:</b> {sec?.pausa_motivo||"—"}</div>
              <div style={{marginTop:6}}>No se crean cobros mientras esté en pausa. Para cobrar, reactívela en Secciones.</div>
            </div>);
            const als=data.alumnos.filter(a=>a.seccion_id===bulkSec&&a.estado==="activo");
            const becados=als.filter(a=>a.beca===true);
            const mes=form.mes_correspondiente||MESES[new Date().getMonth()];
            const conCobro=data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&f.mes_correspondiente===mes&&f.estado!=="anulada").map(f=>f.alumno_id);
            const conPago=data.facturas.filter(f=>f.tipo_factura==="comprobante"&&f.mes_correspondiente===mes&&f.estado!=="anulada").map(f=>f.alumno_id);
            const yaCubierto=new Set([...conCobro,...conPago]);
            const nuevos=als.filter(a=>!yaCubierto.has(a.id)&&a.beca!==true);
            const cubiertosCount=als.filter(a=>yaCubierto.has(a.id)&&a.beca!==true).length;
            return(<div style={{background:"#F0FDF4",borderRadius:8,padding:14,fontSize:12,border:"1px solid #BBF7D0"}}>
              <div style={{fontWeight:700,color:"#166534",marginBottom:8}}>Resumen:</div>
              <div>📚 {sec?.nombre} — L {Number(sec?.mensualidad).toLocaleString()}</div>
              <div>👥 Alumnos activos: {als.length}</div>
              {becados.length>0&&<div style={{color:"#7C3AED",fontWeight:600}}>🎓 Becados (se excluyen): {becados.length}</div>}
              <div>✅ Ya con cobro o pago de {mes}: {cubiertosCount}</div>
              <div style={{marginTop:8,padding:"8px 10px",background:"#fff",borderRadius:6,fontWeight:700,color:"#059669",fontSize:14}}>📝 Se crearán: {nuevos.length} cobros</div>
              {nuevos.length>0&&<div style={{marginTop:8,fontSize:11,color:"#475569"}}>{nuevos.map(a=>{const m=(Number(a.monto_personalizado)>0)?Number(a.monto_personalizado):Number(sec?.mensualidad);return`${a.nombre} (L ${m.toLocaleString()})`;}).join(", ")}</div>}
              {becados.length>0&&<div style={{marginTop:6,fontSize:11,color:"#7C3AED"}}>Becados: {becados.map(a=>a.nombre).join(", ")}</div>}
            </div>);
          })()}
          {!bulkSec&&<div style={{background:"#F8FAFC",borderRadius:8,padding:20,textAlign:"center",color:"#94A3B8",fontSize:13}}>Selecciona una sección</div>}
        </div>
      </div>
    </Modal>}

    {modal==="comprobante"&&<Modal title="✅ Confirmar pago" onClose={()=>setModal(null)} onSave={saveComp} wide><div style={{display:"grid",gridTemplateColumns:window.innerWidth>500?"1fr 1fr":"1fr",gap:16}}><div>
      {!form.cobro_id&&<div style={{marginBottom:12}}><label style={label}>Cobro pendiente *</label><select onChange={e=>{const c=pendCobros.find(c=>c.id===e.target.value);if(c)openComp(c);}} style={{...input,cursor:"pointer"}}><option value="">Seleccionar...</option>{pendCobros.map(c=>{const al=data.alumnos.find(a=>a.id===c.alumno_id);return<option key={c.id} value={c.id}>{c.numero_factura} — {al?.nombre} — {c.mes_correspondiente}</option>;})}</select></div>}
      {form.cobro_id&&(()=>{const cobro=data.facturas.find(f=>f.id===form.cobro_id);const al=data.alumnos.find(a=>a.id===form.alumno_id);const p=al?data.padres.find(pp=>pp.id===al.padre_id):null;const mora=cobro?calcMora(cobro, data.secciones, data.alumnos):0;return(<div style={{background:"#F0FDF4",borderRadius:8,padding:12,marginBottom:12,fontSize:12,border:"1px solid #BBF7D0"}}><div style={{fontWeight:700,color:"#166534",marginBottom:4}}>✓ {cobro?.numero_factura}</div><div><strong>Alumno:</strong> {al?.nombre} | <strong>Padre:</strong> {p?.nombre}</div><div><strong>Monto:</strong> L {Number(cobro?.monto_total).toLocaleString()}</div>{mora>0&&<div style={{color:"#DC2626",fontWeight:700}}>⚠️ Mora: L {mora}</div>}</div>);})()}
    </div><div><div style={{marginBottom:12}}><label style={label}>Fecha de pago</label><input type="date" value={form.fecha_pago} onChange={e=>setForm({...form,fecha_pago:e.target.value})} style={input}/></div><Field label="Monto recibido (L)" value={form.monto_total} onChange={v=>setForm({...form,monto_total:v})} type="number"/>{Number(form.mora)>0&&<div onClick={()=>setForm({...form,cobrar_mora:!form.cobrar_mora})} style={{marginBottom:12,padding:"10px 12px",borderRadius:8,cursor:"pointer",border:form.cobrar_mora?"2px solid #DC2626":"1px solid #D1D5DB",background:form.cobrar_mora?"#FEF2F2":"#fff",display:"flex",alignItems:"center",gap:10}}><div style={{width:20,height:20,borderRadius:5,border:form.cobrar_mora?"none":"2px solid #D1D5DB",background:form.cobrar_mora?"#DC2626":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{form.cobrar_mora&&<Check size={14} color="#fff"/>}</div><div><div style={{fontSize:13,fontWeight:700,color:form.cobrar_mora?"#991B1B":"#475569"}}>⏰ Cobré la mora (L {Number(form.mora).toLocaleString()})</div><div style={{fontSize:11,color:"#94A3B8"}}>{form.cobrar_mora?`Aparece en el recibo y suma a ingresos · Total L ${((parseFloat(form.monto_total)||0)+Number(form.mora)).toLocaleString()}`:"Destildala si le perdonaste la mora"}</div></div></div>}<div style={{marginBottom:12}}><label style={label}>Tipo de pago</label><select value={form.tipo_pago} onChange={e=>setForm({...form,tipo_pago:e.target.value})} style={{...input,cursor:"pointer"}}>{TIPOS_PAGO.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></div><Field label="Notas" value={form.notas} onChange={v=>setForm({...form,notas:v})} multiline/></div></div></Modal>}

    {imgPreview&&<ImgPreviewModal img={imgPreview} onClose={()=>setImgPreview(null)}/>}
    {viewInv&&<InvoiceView invoice={viewInv} data={data} onClose={()=>setViewInv(null)} onImagen={mostrarImagen}/>}
  </div>);
}

// ── PREVIEW DE IMAGEN (reutilizable) ──
function ImgPreviewModal({img,onClose}){
  const[estado,setEstado]=useState(null); // null | "copiado" | "error"
  const num = telWA(img.phone);

  // Copia la imagen al portapapeles.
  // Pasar la promesa directo a ClipboardItem conserva el "gesto del usuario",
  // que es lo que exige Chrome para permitir copiar.
  const copiarImagen = async () => {
    try{
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': fetch(img.dataUrl).then(r=>r.blob()) })
      ]);
      setEstado("copiado"); return true;
    }catch(e1){
      try{ // segundo intento con el método clásico
        const blob = await (await fetch(img.dataUrl)).blob();
        await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
        setEstado("copiado"); return true;
      }catch(e2){ setEstado("error"); return false; }
    }
  };

  // Copia solo el mensaje (por si WhatsApp no lo dejó escrito)
  const[msgCopiado,setMsgCopiado]=useState(false);
  const copiarMensaje = async () => {
    try{ await navigator.clipboard.writeText(img.texto||""); setMsgCopiado(true); setTimeout(()=>setMsgCopiado(false),2500); }catch(e){}
  };

  // Descarga la imagen a la carpeta de Descargas
  const descargar = () => {
    const a=document.createElement('a');
    a.download=`${img.numero}.png`; a.href=img.dataUrl; a.click();
  };

  // Copia + abre el chat del padre en la app de WhatsApp
  const abrirChat = async () => {
    await copiarImagen();
    abrirWhatsApp(img.phone, img.texto||"");
  };

  // Menú de compartir del celular (adjunta la imagen directo)
  const compartir = async () => {
    try{
      const blob = await (await fetch(img.dataUrl)).blob();
      const file = new File([blob], `${img.numero}.png`, {type:'image/png'});
      if(navigator.canShare && navigator.canShare({files:[file]})){
        await navigator.share(img.texto?{files:[file], title:img.numero, text:img.texto}:{files:[file], title:img.numero});
      }else{
        alert("Este navegador no permite compartir directo. Usa 'Descargar' y adjunta la imagen en WhatsApp.");
      }
    }catch(e){}
  };

  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:16}}>
    <div style={{background:"#fff",borderRadius:12,padding:16,maxWidth:520,width:"100%",maxHeight:"90vh",overflow:"auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
        <h3 style={{fontSize:15,fontWeight:700,color:"#1E293B",margin:0}}>📸 {img.numero}</h3>
        <button onClick={onClose} style={{background:"none",border:"none",cursor:"pointer"}}><X size={20} color="#64748B"/></button>
      </div>

      {/* Destinatario visible para verificar */}
      <div style={{background:num?"#F0FDF4":"#FEF2F2",border:`1px solid ${num?"#BBF7D0":"#FECACA"}`,borderRadius:8,padding:"8px 12px",fontSize:12,marginBottom:10}}>
        {num ? <>Se enviará a: <strong>{img.destinatario||"—"}</strong> · <strong>{telBonito(img.phone)}</strong></>
             : <span style={{color:"#DC2626"}}>⚠️ {img.destinatario||"Este contacto"} no tiene teléfono registrado.</span>}
      </div>

      <img src={img.dataUrl} alt="Factura" style={{width:"100%",borderRadius:8,border:"1px solid #E2E8F0",marginBottom:10}}/>

      {/* Mensaje formal que acompaña la factura */}
      {img.texto && <div style={{background:"#F8FAFC",border:"1px solid #E2E8F0",borderRadius:8,padding:"10px 12px",fontSize:12,color:"#334155",marginBottom:10}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
          <strong style={{color:"#1E293B"}}>Mensaje que se enviará</strong>
          <button onClick={copiarMensaje} style={{background:"none",border:"1px solid #CBD5E1",borderRadius:6,padding:"2px 8px",fontSize:11,cursor:"pointer",color:"#475569"}}>{msgCopiado?"✓ Copiado":"Copiar mensaje"}</button>
        </div>
        <div style={{whiteSpace:"pre-wrap",lineHeight:1.45}}>{img.texto}</div>
      </div>}

      {/* Estado de la copia */}
      {estado==="copiado" && <div style={{background:"#ECFDF5",border:"1px solid #059669",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#059669",marginBottom:10,fontWeight:600}}>
        ✓ Imagen copiada. En el chat de WhatsApp pega con <strong>Ctrl+V</strong> y dale Enter.
      </div>}
      {estado==="error" && <div style={{background:"#FFF7ED",border:"1px solid #F97316",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#9A3412",marginBottom:10}}>
        No se pudo copiar automáticamente. Usá <strong>"Descargar"</strong> y luego arrastrá la imagen al chat (o usá el clip 📎 de WhatsApp).
      </div>}

      <div style={{background:"#FEF3C7",borderRadius:8,padding:10,fontSize:12,color:"#92400E",marginBottom:12}}>
        <strong>💻 En computadora:</strong> "Abrir chat" → se abre WhatsApp con el padre{img.texto?", el mensaje ya escrito":""} y la imagen queda copiada → <strong>Ctrl+V</strong> → Enter{img.texto?" (si el mensaje queda en la caja, Enter otra vez)":""}.<br/>
        <strong>📱 En celular:</strong> "Compartir imagen" → elegí WhatsApp → elegí el contacto.
      </div>

      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
        {num && <button onClick={abrirChat} style={btn("#25D366")}><Phone size={14}/>Abrir chat de {img.destinatario?.split(" ")[0]||"WhatsApp"}</button>}
        <button onClick={copiarImagen} style={btn("#0891B2")}><FileText size={14}/>Copiar imagen</button>
        <button onClick={compartir} style={btn("#7C3AED")}><Send size={14}/>Compartir</button>
        <button onClick={descargar} style={btn("#2563EB")}><Download size={14}/>Descargar</button>
        <button onClick={onClose} style={btnO}><X size={14}/>Cerrar</button>
      </div>

      {num && <div style={{fontSize:11,color:"#94A3B8",textAlign:"center"}}>
        ¿No abrió la app? <a href={linkWhatsAppWeb(img.phone, img.texto||"")} target="_blank" rel="noreferrer" style={{color:"#2563EB",fontWeight:600}}>Abrir en WhatsApp Web</a>
      </div>}
    </div>
  </div>);
}

// ── VISTA FACTURA ──
function InvoiceView({invoice,data,onClose,onImagen}){
  const f=invoice;const al=data.alumnos.find(a=>a.id===f.alumno_id);const padre=al?data.padres.find(p=>p.id===al.padre_id):null;const sec=al?data.secciones.find(s=>s.id===al.seccion_id):null;const mora=f.tipo_factura==="comprobante"?moraCobrada(f):calcMora(f, data.secciones, data.alumnos);
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100,padding:20}}><div style={{background:"#fff",borderRadius:12,width:"100%",maxWidth:520,maxHeight:"90vh",overflow:"auto"}}><div style={{padding:24}}>
    <div style={{textAlign:"center",borderBottom:"2px solid #F97316",paddingBottom:16,marginBottom:16}}><div style={{fontSize:28}}>🌱</div><h2 style={{fontSize:18,fontWeight:800,color:"#1E293B",margin:"4px 0"}}>Seeds English School</h2><p style={{fontSize:11,color:"#64748B",margin:0}}>Jesús de Otoro, Intibucá</p><p style={{fontSize:13,fontWeight:700,color:"#F97316",margin:"8px 0 0"}}>{f.tipo_factura==="comprobante"?"COMPROBANTE":"FACTURA"} {f.numero_factura}</p></div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,fontSize:13,marginBottom:16}}><div><div style={{fontWeight:700,color:"#475569",marginBottom:6}}>Alumno</div><div><strong>Nombre:</strong> {al?.nombre||"—"}</div><div><strong>Padre:</strong> {padre?.nombre||"—"}</div><div><strong>Tel:</strong> {padre?.telefono||"—"}</div><div><strong>Sección:</strong> {sec?.nombre||"—"}</div></div><div><div style={{fontWeight:700,color:"#475569",marginBottom:6}}>Pago</div><div><strong>Emisión:</strong> {f.fecha_emision}</div><div><strong>Pago:</strong> {f.fecha_pago||"—"}</div><div><strong>Mes:</strong> {f.mes_correspondiente}</div><div><strong>Tipo:</strong> {f.tipo_pago}</div></div></div>
    <table style={{width:"100%",borderCollapse:"collapse",fontSize:13,marginBottom:16}}><thead><tr style={{background:"#F8FAFC"}}><th style={{textAlign:"left",padding:"8px 12px",border:"1px solid #E2E8F0"}}>Concepto</th><th style={{textAlign:"right",padding:"8px 12px",border:"1px solid #E2E8F0"}}>Monto</th></tr></thead><tbody><tr><td style={{padding:"8px 12px",border:"1px solid #E2E8F0"}}>Mensualidad {f.mes_correspondiente}</td><td style={{padding:"8px 12px",border:"1px solid #E2E8F0",textAlign:"right"}}>L {Number(f.monto_total).toLocaleString()}</td></tr>{mora>0&&<tr><td style={{padding:"8px 12px",border:"1px solid #E2E8F0",color:"#DC2626"}}>Mora</td><td style={{padding:"8px 12px",border:"1px solid #E2E8F0",textAlign:"right",color:"#DC2626"}}>L {mora.toLocaleString()}</td></tr>}</tbody></table>
    <div style={{textAlign:"right",fontSize:16,fontWeight:800,color:"#1E293B"}}>TOTAL: L {(Number(f.monto_total)+mora).toLocaleString()}</div>
  </div>
  <div style={{display:"flex",gap:8,justifyContent:"flex-end",padding:"0 24px 20px",flexWrap:"wrap"}}>
    <button onClick={onClose} style={btnO}><X size={14}/>Cerrar</button>
    <button onClick={()=>onImagen(f,f.tipo_factura==="comprobante"?"comprobante":"cobro")} style={btn("#25D366")}><Send size={14}/>{f.tipo_factura==="comprobante"?"Enviar comprobante":"Enviar cobro"}</button>
  </div></div></div>);
}

// ── HISTORIAL ──
function HistorialPage({data,loadData,showToast}){
  const[selSec,setSelSec]=useState("");const[selAl,setSelAl]=useState("");
  const anioHoy=new Date().getFullYear();
  const[anioDesde,setAnioDesde]=useState(anioHoy);
  const[anioHasta,setAnioHasta]=useState(anioHoy);
  const[imgPreview,setImgPreview]=useState(null);
  const[pagoModal,setPagoModal]=useState(null); // {mes, cobroExistente, anio, mora}
  const[pagoForm,setPagoForm]=useState({fecha_pago:new Date().toISOString().split("T")[0],tipo_pago:"efectivo"});
  const als=data.alumnos.filter(a=>!selSec||a.seccion_id===selSec);
  const alumno=selAl?data.alumnos.find(a=>a.id===selAl):null;
  const padre=alumno?data.padres.find(p=>p.id===alumno.padre_id):null;
  const sec=alumno?data.secciones.find(s=>s.id===alumno.seccion_id):null;

  // Año de una factura: usa anio_correspondiente; si no existe (datos viejos), el de fecha_emision
  const anioDe=(f)=> Number(f.anio_correspondiente) || parseInt(String(f.fecha_emision||"").split("-")[0]) || null;
  // Lista de años disponibles: desde 2020 hasta el año actual + 1 (para adelantar)
  const anioActual=new Date().getFullYear();
  const aniosDisponibles=[];
  for(let y=2020; y<=anioActual+1; y++) aniosDisponibles.push(y);
  // Rango de años seleccionado (para el control de pagos y el estado de cuenta)
  const yLo=Math.min(anioDesde,anioHasta), yHi=Math.max(anioDesde,anioHasta);
  const aniosRango=[]; for(let y=yLo; y<=yHi; y++) aniosRango.push(y);
  const rangoTxt = yLo===yHi ? `${yLo}` : `${yLo}–${yHi}`;

  const verImagen = (f, tipo) => {
    const al=data.alumnos.find(a=>a.id===f.alumno_id);
    const p=al?data.padres.find(pp=>pp.id===al.padre_id):null;
    const s=al?data.secciones.find(ss=>ss.id===al.seccion_id):null;
    const mora=f.tipo_factura==="comprobante"?moraCobrada(f):calcMora(f, data.secciones, data.alumnos);
    const dataUrl=generarImgFactura(f,al,p,s,mora,tipo);
    const texto=mensajeFactura(f,al,p,s,mora,tipo);
    setImgPreview({dataUrl,texto,phone:p?.telefono||"",destinatario:p?.nombre||al?.nombre||"",numero:f.numero_factura});
  };

  // Estado de cuenta anual (los 12 meses) para enviar al padre — PDF vía impresión
  // Calcula los datos del estado de cuenta (compartido por PDF e imagen)
  const calcularEstadoCuenta=(anio)=>{
    const mensual=(Number(alumno.monto_personalizado)>0)?Number(alumno.monto_personalizado):Number(sec?.mensualidad)||0;
    const becado=alumno.beca===true;
    let totalPagado=0, totalFaltante=0, totalMora=0;
    const Lx=(n)=>`L ${Number(n).toLocaleString()}`;
    const filasData=MESES.map(mes=>{
      const comp=data.facturas.find(f=>f.alumno_id===alumno.id&&f.mes_correspondiente===mes&&anioDe(f)===anio&&f.tipo_factura==="comprobante");
      const cobro=data.facturas.find(f=>f.alumno_id===alumno.id&&f.mes_correspondiente===mes&&anioDe(f)===anio&&(f.tipo_factura||"cobro")==="cobro"&&f.estado!=="anulada");
      const pendiente = cobro && cobro.estado!=="pagada";
      const esFut = !mesCargado(MESES.indexOf(mes), anio);
      if(becado){
        return {mes,estadoTxt:"Becado",estadoColor:"#7C3AED",fecha:"-",montoTxt:"-",montoColor:"#94A3B8"};
      }
      if(esFut){
        // El mes todavia no se ha cargado (antes del dia 20) - no cuenta
        return {mes,estadoTxt:"No cargado aun",estadoColor:"#A78BFA",fecha:"-",montoTxt:"-",montoColor:"#CBD5E1"};
      }
      if(pendiente){
        // Solo los meses marcados como pendientes cuentan como deuda
        const mora=calcMora(cobro,data.secciones,data.alumnos);
        totalFaltante+=Number(cobro.monto_total)||mensual; totalMora+=mora;
        return {mes,estadoTxt:"Pendiente",estadoColor:"#DC2626",fecha:"-",montoTxt:mora>0?`${Lx(cobro.monto_total||mensual)} + ${Lx(mora)} mora`:Lx(cobro.monto_total||mensual),montoColor:"#DC2626",mora};
      }
      if(comp){
        // Pago real registrado
        totalPagado+=Number(comp.monto_total)||mensual;
        return {mes,estadoTxt:"Pagado",estadoColor:"#059669",fecha:comp.fecha_pago||"-",montoTxt:Lx(comp.monto_total||mensual),montoColor:"#1E293B"};
      }
      // Por defecto: al dia (saldado) - cuenta como pagado
      // Por defecto: saldado. Para el padre se muestra como "Pagado" (al dia = pagado)
      totalPagado+=mensual;
      return {mes,estadoTxt:"Pagado",estadoColor:"#059669",fecha:"-",montoTxt:Lx(mensual),montoColor:"#1E293B"};
    });
    return {anio,mensual,becado,filasData,totales:{mensual,pagado:totalPagado,faltante:totalFaltante,mora:totalMora,deuda:totalFaltante+totalMora}};
  };

  // Totales globales sumando todos los años del rango
  const totalesDeBloques=(bloques)=>bloques.reduce((t,b)=>({mensual:b.totales.mensual,pagado:t.pagado+b.totales.pagado,faltante:t.faltante+b.totales.faltante,mora:t.mora+b.totales.mora,deuda:t.deuda+b.totales.deuda}),{mensual:0,pagado:0,faltante:0,mora:0,deuda:0});

  // Generar y mostrar la IMAGEN del estado de cuenta (para WhatsApp)
  const estadoCuentaImagen=()=>{
    if(!alumno){showToast("Selecciona un alumno","error");return;}
    const bloques=aniosRango.map(a=>({anio:a,...calcularEstadoCuenta(a)}));
    const tg=totalesDeBloques(bloques);
    const dataUrl = bloques.length===1
      ? generarImgEstadoCuenta(alumno,padre,sec,bloques[0].anio,bloques[0].filasData,bloques[0].totales)
      : generarImgEstadoCuentaRango(alumno,padre,sec,bloques,tg,rangoTxt);
    const texto=mensajeEstadoCuentaWA(alumno,padre,tg,rangoTxt);
    setImgPreview({dataUrl,texto,phone:padre?.telefono||"",destinatario:padre?.nombre||alumno?.nombre||"",numero:"Estado "+rangoTxt});
  };

  const estadoCuentaPDF=()=>{
    if(!alumno){showToast("Selecciona un alumno","error");return;}
    const L=(n)=>`L ${Number(n).toLocaleString()}`;
    const hoy=new Date().toLocaleDateString("es-HN",{year:"numeric",month:"long",day:"numeric"});
    const bloques=aniosRango.map(a=>({anio:a,...calcularEstadoCuenta(a)}));
    const mensual=bloques[0]?.mensual||0, becado=bloques[0]?.becado;
    const tg=totalesDeBloques(bloques);
    const totalMora=tg.mora, totalDeuda=tg.deuda;
    const varios=bloques.length>1;
    const tablaDeBloque=(r)=>{
      const filas=r.filasData.map(f=>{
        let montoHtml=f.montoTxt;
        if(f.montoTxt.indexOf("mora")>=0){
          const partes=f.montoTxt.split(" + ");
          montoHtml=partes[0]+' <span style="color:#DC2626">+ '+(partes[1]||"")+'</span>';
        }
        const marca=f.estadoTxt==="Pagado"?"&#10003; ":"";
        return `<tr><td>${f.mes}</td><td style="text-align:center;color:${f.estadoColor};font-weight:700">${marca}${f.estadoTxt}</td><td style="text-align:right">${f.fecha}</td><td style="text-align:right">${montoHtml}</td></tr>`;
      }).join("");
      const subt=varios?`<div class="yr">Año ${r.anio}${r.totales.deuda>0?` <span class="yrp">· Pendiente ${L(r.totales.deuda)}</span>`:` <span class="yrok">· Al día</span>`}</div>`:"";
      return `${subt}<table>
        <thead><tr><th>Mes</th><th style="text-align:center">Estado</th><th style="text-align:right">Fecha de pago</th><th style="text-align:right">Monto</th></tr></thead>
        <tbody>${filas}</tbody>
      </table>`;
    };
    const cuerpo=bloques.map(tablaDeBloque).join("");
    const html=`<!DOCTYPE html><html><head><meta charset="utf-8">${LINK_FUENTES}<title>Estado de cuenta ${alumno.nombre} ${rangoTxt}</title>
      <style>
        @page { size: letter portrait; margin: 15mm; }
        *{margin:0;padding:0;box-sizing:border-box;font-family:'IBM Plex Sans',Arial,sans-serif}${CSS_CIFRAS}
        body{padding:0;color:#1E293B}
        .head{display:flex;align-items:center;gap:20px;border-bottom:3px solid #F97316;padding-bottom:14px;margin-bottom:18px}
        .head .htxt{text-align:left}
        .head h1{font-size:22px;color:#C2410C}
        .head p{font-size:12px;color:#64748B;margin-top:3px}
        .info{background:#FFF7ED;border:1px solid #FED7AA;border-radius:8px;padding:12px 14px;margin-bottom:18px;font-size:13px}
        .info b{color:#9A3412}
        .yr{font-size:15px;font-weight:800;color:#9A3412;margin:6px 0 8px;padding-bottom:4px;border-bottom:2px solid #FED7AA}
        .yr .yrp{font-size:12px;font-weight:600;color:#DC2626}
        .yr .yrok{font-size:12px;font-weight:600;color:#059669}
        table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:18px}
        th{background:#F1F5F9;text-align:left;padding:8px 10px;font-size:12px;color:#475569}
        td{padding:7px 10px;border-bottom:1px solid #F1F5F9}
        .tot{display:flex;gap:12px;flex-wrap:wrap}
        .box{flex:1;min-width:150px;border-radius:8px;padding:12px;text-align:center}
        .box .l{font-size:11px;opacity:.85}
        .box .v{font-size:20px;font-weight:800;margin-top:2px}
        .foot{margin-top:26px;text-align:center;font-size:11px;color:#94a3b8;border-top:1px solid #eee;padding-top:12px}
        @media print{body{padding:0}}
      </style></head><body>
      <div class="head">
        <div style="width:110px;height:110px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:14px;padding:6px"><img src="${LOGO_SEEDS}" alt="Seeds" style="max-width:100%;max-height:100%;object-fit:contain"/></div>
        <div class="htxt">
          <h1>Seeds English School</h1>
          <p>Jesús de Otoro, Intibucá, Honduras</p>
          <p style="margin-top:8px;font-size:16px;font-weight:700;color:#1E293B">Estado de cuenta ${rangoTxt}</p>
          <p>Generado el ${hoy}</p>
        </div>
      </div>
      <div class="info">
        <div><b>Alumno:</b> ${alumno.nombre}</div>
        <div><b>Padre/Encargado:</b> ${padre?.nombre||"—"} &nbsp;·&nbsp; <b>Tel:</b> ${padre?.telefono||"—"}</div>
        <div><b>Sección:</b> ${sec?.nombre||"—"} &nbsp;·&nbsp; <b>Mensualidad:</b> ${becado?"Becado":L(mensual)}</div>
      </div>
      ${(()=>{const m=mensajeEstadoCuenta(alumno,padre,tg);return `<div style="background:#FFF7ED;border-left:5px solid #F97316;border-radius:8px;padding:12px 16px;margin-bottom:18px;font-size:13px;line-height:1.5;color:#334155"><div style="font-weight:700;color:#9A3412;margin-bottom:4px">${m.titulo}</div>${m.parrafo}</div>`;})()}
      ${cuerpo}
      <div class="tot">
        ${totalMora>0?`<div class="box" style="background:#FEF2F2;color:#991B1B"><div class="l">Mora por atraso${varios?` (${rangoTxt})`:""}</div><div class="v">${L(totalMora)}</div></div>`:""}
        <div class="box" style="background:#FFF7ED;color:#9A3412"><div class="l">Total pendiente${varios?` (${rangoTxt})`:""}${totalMora>0?" (con mora)":""}</div><div class="v">${L(totalDeuda)}</div></div>
      </div>
      ${totalMora>0?`<p style="font-size:11px;color:#94a3b8;margin-top:10px">* El total pendiente incluye la mora por los meses atrasados.</p>`:""}
      <div class="foot">Seeds English School — Área Administrativa</div>
      </body></html>`;
    const w=window.open("","_blank");
    if(!w){showToast("Permite las ventanas emergentes para descargar el PDF","error");return;}
    w.document.write(html); w.document.close();
    setTimeout(()=>{w.focus();w.print();},400);
  };

  // Abrir modal para marcar un mes como pagado desde el historial
  const abrirPago=(mes,cobroExistente,anio)=>{
    const mora=cobroExistente?calcMora(cobroExistente,data.secciones,data.alumnos):0;
    setPagoForm({fecha_pago:new Date().toISOString().split("T")[0],tipo_pago:cobroExistente?.tipo_pago||"efectivo",mes_ingreso:MESES[new Date().getMonth()],cobrar_mora:mora>0});
    setPagoModal({mes,cobroExistente,anio,mora});
  };

  // Marcar pagado: crea el cobro si no existe, y el comprobante, todo en un paso
  const marcarPagado=async()=>{
    if(!alumno){return;}
    const {mes,cobroExistente,anio,mora}=pagoModal;
    try{
      const monto=(Number(alumno.monto_personalizado)>0)?Number(alumno.monto_personalizado):Number(sec?.mensualidad)||0;
      const moraVal=(pagoForm.cobrar_mora && Number(mora)>0)?Number(mora):0;
      let n=await ultimoNumeroFactura();
      let cobroId;
      const nuevas=[];
      if(cobroExistente){
        cobroId=cobroExistente.id;
      }else{
        // crear el cobro (ya pagado)
        n++; cobroId=uid();
        nuevas.push({id:cobroId,numero_factura:`FC-${String(n).padStart(4,"0")}`,alumno_id:alumno.id,tipo_factura:"cobro",fecha_emision:new Date().toISOString().split("T")[0],fecha_pago:pagoForm.fecha_pago,mes_correspondiente:mes,anio_correspondiente:anio,monto_total:monto,mora_cobrada:0,abono:0,saldo:0,tipo_pago:pagoForm.tipo_pago,estado:"pagada",notas:"",cobro_id:null});
      }
      // crear el comprobante (con la mora cobrada si aplica)
      n++;
      const mesIng=pagoForm.mes_ingreso||MESES[new Date().getMonth()];
      const comp={id:uid(),numero_factura:`CP-${String(n).padStart(4,"0")}`,alumno_id:alumno.id,tipo_factura:"comprobante",fecha_emision:new Date().toISOString().split("T")[0],fecha_pago:pagoForm.fecha_pago,mes_correspondiente:mes,anio_correspondiente:anio,mes_ingreso:mesIng,monto_total:monto,mora_cobrada:moraVal,abono:0,saldo:0,tipo_pago:pagoForm.tipo_pago,estado:"pagada",notas:"",cobro_id:cobroId};
      nuevas.push(comp);
      await db.insertMany("facturas",nuevas);
      if(cobroExistente&&cobroExistente.estado!=="pagada"){await db.update("facturas",cobroExistente.id,{estado:"pagada",fecha_pago:pagoForm.fecha_pago});}
      await loadData();setPagoModal(null);
      setTimeout(()=>verImagen(comp,"comprobante"),300);
      showToast(`✓ ${mes} ${anio} pagado${moraVal>0?` (+L ${moraVal.toLocaleString()} mora)`:""} — comprobante listo`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  // Marcar un mes como PENDIENTE (crea un cobro pendiente para gestionar la deuda)
  const marcarPendiente=async(mes,anio)=>{
    if(!alumno)return;
    const clave=`${alumno.id}|${mes}|${anio}`;
    if(PENDIENTES_EN_CURSO.has(clave))return; // doble clic: ya se está guardando
    PENDIENTES_EN_CURSO.add(clave);
    try{
      const monto=(Number(alumno.monto_personalizado)>0)?Number(alumno.monto_personalizado):Number(sec?.mensualidad)||0;
      const n=(await ultimoNumeroFactura())+1;
      const cobro={id:uid(),numero_factura:`FC-${String(n).padStart(4,"0")}`,alumno_id:alumno.id,tipo_factura:"cobro",fecha_emision:`${anio}-${String(MESES.indexOf(mes)+1).padStart(2,"0")}-01`,fecha_pago:null,mes_correspondiente:mes,anio_correspondiente:anio,monto_total:monto,mora_cobrada:0,abono:0,saldo:monto,tipo_pago:"efectivo",estado:"pendiente",notas:"",cobro_id:null};
      await db.insert("facturas",cobro);
      await loadData();
      showToast(`${mes} ${anio} marcado como pendiente`);
    }catch(e){showToast("Error: "+e.message,"error");}
    finally{PENDIENTES_EN_CURSO.delete(clave);}
  };

  // Marcar un mes pendiente como "al día" (quita el cobro pendiente de ese mes)
  const quitarRegistro=async(mes,cobro,comp,anio)=>{
    if(!confirm(`¿Marcar ${mes} ${anio} como al día? Se quitará el pendiente de ese mes.`))return;
    try{
      if(comp) await db.remove("facturas",comp.id);
      if(cobro) await db.remove("facturas",cobro.id);
      await loadData();
      showToast(`${mes} ${anio} marcado como al día`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  // Revocar (borrar) un pago registrado por error - con DOBLE confirmacion
  const revocarPago=async(mes,cobro,comp,anio)=>{
    const monto=comp?Number(comp.monto_total)+moraCobrada(comp):0;
    // Primera confirmacion
    if(!confirm(`⚠️ ¿Revocar el pago de ${mes} ${anio} (L ${monto.toLocaleString()})?\n\nEl mes volverá a quedar sin pago y el ingreso se quitará de los reportes.`))return;
    // Segunda confirmacion
    if(!confirm(`Esta acción NO se puede deshacer.\n\n¿Confirmás que querés BORRAR el pago de ${mes} ${anio}?`))return;
    try{
      if(comp) await db.remove("facturas",comp.id);
      if(cobro) await db.remove("facturas",cobro.id);
      await loadData();
      showToast(`Pago de ${mes} ${anio} revocado`,"error");
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  // Tabla de 12 meses para un año dado (cobro/comprobante de cada mes)
  const tablaDe = (anio) => MESES.map(mes => {
    const cobro = data.facturas.find(f=>f.alumno_id===selAl&&f.mes_correspondiente===mes&&anioDe(f)===anio&&(f.tipo_factura||"cobro")==="cobro"&&f.estado!=="anulada");
    const comp = data.facturas.find(f=>f.alumno_id===selAl&&f.mes_correspondiente===mes&&anioDe(f)===anio&&f.tipo_factura==="comprobante");
    return { mes, cobro, comp };
  });

  const monto = alumno ? ((Number(alumno.monto_personalizado)>0)?Number(alumno.monto_personalizado):Number(sec?.mensualidad)||0) : 0;

  // Control de pagos de un año (tabla interactiva de 12 meses)
  const ControlAnio=(anio)=>{
    const filas=tablaDe(anio);
    const pagados=filas.filter(t=>t.comp || (!(t.cobro&&t.cobro.estado!=="pagada")&&mesCargado(MESES.indexOf(t.mes),anio))).length;
    const pendientes=filas.filter(t=>t.cobro&&t.cobro.estado!=="pagada"&&!t.comp).length;
    return(<div style={card} key={anio}>
      <h3 style={{fontSize:14,fontWeight:700,color:"#1E293B",margin:"0 0 14px",display:"flex",alignItems:"center",gap:6}}><Calendar size={16}/>Control de pagos — {anio}</h3>
      {anio===yLo&&<div style={{background:"#F0F9FF",border:"1px solid #BAE6FD",borderRadius:8,padding:"10px 12px",marginBottom:12,fontSize:12,color:"#075985"}}>
        Por defecto cada mes está <strong>al día</strong>. Solo marcá los meses que el alumno debe. Marcar aquí NO afecta tus reportes de ganancias — es solo control de deudas. Los pagos reales se registran en <strong>Facturas</strong>.
      </div>}
      <div style={{overflowX:"auto"}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
          <thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>
            <th style={{textAlign:"left",padding:"8px 10px",color:"#64748B",fontWeight:700,width:90}}>Mes</th>
            <th style={{textAlign:"left",padding:"8px 10px",color:"#64748B",fontWeight:700}}>Estado</th>
            <th style={{textAlign:"right",padding:"8px 10px",color:"#64748B",fontWeight:700}}>Monto</th>
            <th style={{textAlign:"center",padding:"8px 10px",color:"#64748B",fontWeight:700,width:180}}>Acción</th>
          </tr></thead>
          <tbody>
            {filas.map(({mes,cobro,comp})=>{
              const noCargado = !mesCargado(MESES.indexOf(mes), anio);
              const esFuturo = noCargado;
              const pendiente = cobro && cobro.estado!=="pagada";
              const mora = pendiente ? calcMora(cobro,data.secciones,data.alumnos) : 0;
              const moraPag = comp ? moraCobrada(comp) : 0;
              let estadoBadge, montoTxt, accion;
              if(comp){
                estadoBadge = <span style={badge("#059669")}>Pagado</span>;
                montoTxt = <span style={{fontWeight:600}}>L {Number(comp.monto_total).toLocaleString()}{moraPag>0?<span style={{fontSize:10,color:"#059669"}}> +L {moraPag.toLocaleString()} mora</span>:""}</span>;
                accion = <div style={{display:"flex",gap:4,justifyContent:"center",alignItems:"center"}}>
                  <span style={{fontSize:10,color:"#94A3B8"}}>{comp.fecha_pago}</span>
                  <button onClick={()=>verImagen(comp,"comprobante")} title="Ver comprobante" style={{background:"#059669",border:"none",cursor:"pointer",padding:"3px 7px",borderRadius:4}}><Send size={11} color="#fff"/></button>
                  <button onClick={()=>revocarPago(mes,cobro,comp,anio)} title="Revocar este pago (borrarlo)" style={{background:"#FEF2F2",border:"1px solid #FECACA",cursor:"pointer",padding:"3px 7px",borderRadius:4}}><Trash2 size={11} color="#DC2626"/></button>
                </div>;
              } else if(pendiente){
                estadoBadge = <span style={badge("#DC2626")}>Pendiente</span>;
                montoTxt = <span style={{fontWeight:700,color:"#DC2626"}}>L {Number(cobro.monto_total).toLocaleString()}{mora>0?<span style={{fontSize:10}}> +L {mora.toLocaleString()} mora</span>:""}</span>;
                accion = <div style={{display:"flex",gap:4,justifyContent:"center",alignItems:"center",flexWrap:"wrap"}}>
                  <button onClick={()=>verImagen(cobro,"cobro")} title="Enviar cobro por WhatsApp" style={{background:"#25D366",border:"none",cursor:"pointer",padding:"4px 7px",borderRadius:4}}><Phone size={11} color="#fff"/></button>
                  <button onClick={()=>abrirPago(mes,cobro,anio)} title="Registrar pago recibido (elegís a qué mes suma)" style={{background:"#2563EB",border:"none",cursor:"pointer",padding:"4px 8px",borderRadius:5,color:"#fff",fontSize:11,fontWeight:600}}>Registrar pago</button>
                  <button onClick={()=>quitarRegistro(mes,cobro,comp,anio)} title="Quitar el pendiente sin registrar ingreso (ya estaba saldado)" style={{background:"#F1F5F9",border:"1px solid #CBD5E1",cursor:"pointer",padding:"4px 8px",borderRadius:5,color:"#475569",fontSize:11,fontWeight:600}}>Sin cobro</button>
                </div>;
              } else if(esFuturo){
                estadoBadge = <span style={{fontSize:11,color:"#A78BFA",fontWeight:600}}>No cargado aún</span>;
                montoTxt = <span style={{color:"#CBD5E1"}}>—</span>;
                accion = <button onClick={()=>abrirPago(mes,cobro,anio)} title="Registrar pago adelantado (elegís a qué mes suma)" style={{background:"#7C3AED",border:"none",cursor:"pointer",padding:"4px 10px",borderRadius:5,color:"#fff",fontSize:11,fontWeight:600}}>Pagar adelantado</button>;
              } else {
                estadoBadge = <span style={badge("#059669")}>Pagado</span>;
                montoTxt = <span style={{color:"#CBD5E1"}}>—</span>;
                accion = <div style={{display:"flex",gap:4,justifyContent:"center",alignItems:"center",flexWrap:"wrap"}}>
                  <button onClick={()=>abrirPago(mes,cobro,anio)} title="Registrar pago recibido (elegís a qué mes suma)" style={{background:"#2563EB",border:"none",cursor:"pointer",padding:"4px 8px",borderRadius:5,color:"#fff",fontSize:11,fontWeight:600}}>Registrar pago</button>
                  <button onClick={()=>marcarPendiente(mes,anio)} title="Marcar como pendiente (deuda)" style={{background:"#FEF2F2",border:"1px solid #FECACA",cursor:"pointer",padding:"4px 8px",borderRadius:5,color:"#DC2626",fontSize:11,fontWeight:600}}>Marcar pendiente</button>
                </div>;
              }
              return(<tr key={mes} style={{borderBottom:"1px solid #F1F5F9",background:esFuturo?"#FAFAFF":"transparent"}}>
                <td style={{padding:"8px 10px",fontWeight:700,color:esFuturo?"#7C3AED":"#1E293B"}}>{mes}</td>
                <td style={{padding:"8px 10px"}}>{estadoBadge}</td>
                <td style={{padding:"8px 10px",textAlign:"right"}}>{montoTxt}</td>
                <td style={{padding:"8px 10px",textAlign:"center"}}>{accion}</td>
              </tr>);
            })}
          </tbody>
        </table>
      </div>
      <div style={{marginTop:14,display:"flex",gap:12,flexWrap:"wrap",fontSize:12}}>
        <span style={badge("#059669")}>Pagados: {pagados}</span>
        <span style={badge("#DC2626")}>Pendientes: {pendientes}</span>
      </div>
    </div>);
  };

  return(<div>
    <div style={{display:"flex",gap:10,marginBottom:16,flexWrap:"wrap"}}>
      <select value={selSec} onChange={e=>{setSelSec(e.target.value);setSelAl("");}} style={{...input,width:200,cursor:"pointer"}}>
        <option value="">Todas las secciones</option>
        {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      <select value={selAl} onChange={e=>setSelAl(e.target.value)} style={{...input,width:250,cursor:"pointer"}}>
        <option value="">Seleccionar alumno</option>
        {als.map(a=><option key={a.id} value={a.id}>{a.nombre}</option>)}
      </select>
      <div style={{display:"flex",alignItems:"center",gap:6}}>
        <select value={anioDesde} onChange={e=>{const v=parseInt(e.target.value);setAnioDesde(v);if(v>anioHasta)setAnioHasta(v);}} style={{...input,width:120,cursor:"pointer"}} title="Año desde">
          {aniosDisponibles.map(y=><option key={y} value={y}>Año {y}</option>)}
        </select>
        <span style={{fontSize:12,color:"#94A3B8"}}>a</span>
        <select value={anioHasta} onChange={e=>{const v=parseInt(e.target.value);setAnioHasta(v);if(v<anioDesde)setAnioDesde(v);}} style={{...input,width:120,cursor:"pointer"}} title="Año hasta">
          {aniosDisponibles.map(y=><option key={y} value={y}>Año {y}</option>)}
        </select>
      </div>
    </div>
    {alumno&&<div style={{...card,borderLeft:"4px solid #F97316"}}>
      <div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
        <div>
          <h3 style={{fontSize:16,fontWeight:700,color:"#1E293B",margin:"0 0 4px"}}>{alumno.nombre}</h3>
          <div style={{fontSize:13,color:"#64748B"}}>Padre: <strong>{padre?.nombre||"—"}</strong> · Tel: {padre?.telefono||"—"} · Sección: <strong>{sec?.nombre||"—"}</strong></div>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:12,color:"#64748B"}}>Mensualidad</div>
          {alumno.beca
            ? <div style={{fontSize:18,fontWeight:800,color:"#7C3AED"}}>🎓 Becado</div>
            : <><div style={{fontSize:20,fontWeight:800,color:"#F97316"}}>L {monto.toLocaleString()}</div>
                {Number(alumno.monto_personalizado)>0&&<div style={{fontSize:11,color:"#7C3AED"}}>Precio especial ✎</div>}</>}
          <div style={{display:"flex",gap:6,marginTop:8,flexWrap:"wrap",justifyContent:"flex-end"}}>
            <button onClick={estadoCuentaImagen} style={{...btn("#25D366"),fontSize:12,padding:"7px 12px"}}><Phone size={14}/>Enviar por WhatsApp</button>
            <button onClick={estadoCuentaPDF} style={{...btn("#DC2626"),fontSize:12,padding:"7px 12px"}}><Download size={14}/>PDF</button>
          </div>
        </div>
      </div>
    </div>}
    {selAl&&aniosRango.map(a=>ControlAnio(a))}
    {!selAl&&<div style={card}><h3 style={{fontSize:14,fontWeight:700,color:"#1E293B",margin:"0 0 8px"}}>Selecciona un alumno</h3><p style={{fontSize:13,color:"#94A3B8"}}>Filtra por sección y selecciona el alumno para ver su control de pagos del año. Por defecto los meses están al día; solo marcá los pendientes.</p></div>}

    {/* Modal registrar pago recibido desde historial */}
    {pagoModal&&alumno&&<Modal title={`💵 Registrar pago recibido — ${pagoModal.mes} ${pagoModal.anio}`} onClose={()=>setPagoModal(null)} onSave={marcarPagado}>
      <div style={{background:"#EFF6FF",borderRadius:8,padding:12,marginBottom:14,fontSize:13,border:"1px solid #BFDBFE"}}>
        <div><strong>Alumno:</strong> {alumno.nombre}</div>
        <div><strong>Corresponde a:</strong> {pagoModal.mes} {pagoModal.anio}</div>
        <div><strong>Monto:</strong> L {monto.toLocaleString()}</div>
        <div style={{color:"#1D4ED8",fontSize:12,marginTop:6,fontWeight:600}}>Este pago suma a tus ingresos del "mes al que suma" que elijas abajo. Genera comprobante para el padre.</div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <div><label style={label}>Fecha en que entró el pago</label><input type="date" value={pagoForm.fecha_pago} onChange={e=>setPagoForm({...pagoForm,fecha_pago:e.target.value})} style={input}/><div style={{fontSize:10,color:"#94A3B8",marginTop:2}}>Va en el comprobante</div></div>
        <div><label style={label}>Mes al que suma el ingreso</label><select value={pagoForm.mes_ingreso} onChange={e=>setPagoForm({...pagoForm,mes_ingreso:e.target.value})} style={{...input,cursor:"pointer",borderColor:"#059669"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select><div style={{fontSize:10,color:"#059669",marginTop:2}}>En qué mes cuenta en tus reportes</div></div>
      </div>
      <div style={{marginTop:12}}><label style={label}>Tipo de pago</label><select value={pagoForm.tipo_pago} onChange={e=>setPagoForm({...pagoForm,tipo_pago:e.target.value})} style={{...input,cursor:"pointer"}}>{TIPOS_PAGO.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
      {Number(pagoModal.mora)>0&&<div onClick={()=>setPagoForm({...pagoForm,cobrar_mora:!pagoForm.cobrar_mora})} style={{marginTop:12,padding:"10px 12px",borderRadius:8,cursor:"pointer",border:pagoForm.cobrar_mora?"2px solid #DC2626":"1px solid #D1D5DB",background:pagoForm.cobrar_mora?"#FEF2F2":"#fff",display:"flex",alignItems:"center",gap:10}}>
        <div style={{width:20,height:20,borderRadius:5,border:pagoForm.cobrar_mora?"none":"2px solid #D1D5DB",background:pagoForm.cobrar_mora?"#DC2626":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
          {pagoForm.cobrar_mora&&<Check size={14} color="#fff"/>}
        </div>
        <div>
          <div style={{fontSize:13,fontWeight:700,color:pagoForm.cobrar_mora?"#991B1B":"#475569"}}>⏰ Cobré la mora por atraso (L {Number(pagoModal.mora).toLocaleString()})</div>
          <div style={{fontSize:11,color:"#94A3B8"}}>{pagoForm.cobrar_mora?`El recibo mostrará la mora y se sumará a tus ingresos. Total: L ${(monto+Number(pagoModal.mora)).toLocaleString()}`:"Destildala si le perdonaste la mora a este alumno"}</div>
        </div>
      </div>}
      <div style={{fontSize:11,color:"#94A3B8",marginTop:8}}>El "mes al que suma" empieza en el mes actual. Cambialo si querés que cuente en otro mes.</div>
    </Modal>}

    {imgPreview&&<ImgPreviewModal img={imgPreview} onClose={()=>setImgPreview(null)}/>}
  </div>);
}

// ── RECORDATORIOS ──
function RecordatoriosPage({data,showToast}){
  const[selSec,setSelSec]=useState("");const[enviando,setEnviando]=useState(false);const[enviados,setEnviados]=useState([]);
  // El texto del mensaje y el historial de avisos se guardan en la base de datos
  const[mensaje,setMensaje]=useAjuste("plantilla_recordatorio","Estimado padre de familia, le recordamos que la mensualidad de {mes} está pendiente (L {monto}). Favor enviar comprobante de pago. Seeds English School 🌱");
  const mes=MESES[new Date().getMonth()];const anioRec=new Date().getFullYear();
  const[ultimos,setUltimos]=useState({});
  useEffect(()=>{ultimosRecordatorios(mes,anioRec).then(setUltimos);},[mes,anioRec]);
  const anotar=(ids,canal)=>{const ahora=new Date().toISOString();setUltimos(p=>{const n={...p};ids.forEach(id=>{n[id]={fecha:ahora,canal};});return n;});registrarRecordatorios(ids.map(alumno_id=>({alumno_id,mes,anio:anioRec,canal})));};
  const contactos=(selSec?data.alumnos.filter(a=>a.seccion_id===selSec&&a.estado==="activo"):data.alumnos.filter(a=>a.estado==="activo")).filter(al=>al.beca!==true).filter(al=>!data.facturas.some(f=>f.alumno_id===al.id&&f.mes_correspondiente===mes&&f.estado==="pagada"&&(f.tipo_factura||"cobro")==="cobro"))
    // Sección en pausa este mes: solo se recuerda si quedó un cobro pendiente sin anular
    .filter(al=>{const sc=data.secciones.find(s=>s.id===al.seccion_id);if(!pausadaEnMesNombre(sc,data.secciones_pausas,mes,anioRec))return true;return data.facturas.some(f=>f.alumno_id===al.id&&f.mes_correspondiente===mes&&(f.tipo_factura||"cobro")==="cobro"&&(f.estado==="pendiente"||f.estado==="parcial"));}).map(al=>{const p=data.padres.find(p=>p.id===al.padre_id);const sec=data.secciones.find(s=>s.id===al.seccion_id);const cobro=data.facturas.find(f=>f.alumno_id===al.id&&f.mes_correspondiente===mes&&(f.tipo_factura||"cobro")==="cobro");const mora=cobro?calcMora(cobro, data.secciones, data.alumnos):0;const base=(Number(al.monto_personalizado)>0)?Number(al.monto_personalizado):Number(sec?.mensualidad)||0;return{alumno_id:al.id,alumno:al.nombre,padre:p?.nombre,telefono:p?.telefono,email:p?.email,seccion:sec?.nombre,monto:base+mora,mora};});
  const envUno=(c)=>{if(!c.telefono){showToast(`${c.alumno}: Sin teléfono`,"error");return;}const msg=mensaje.replace("{mes}",mes).replace("{monto}",c.monto.toLocaleString());abrirWhatsApp(c.telefono,msg);setEnviados(p=>[...p,c.alumno_id]);anotar([c.alumno_id],"whatsapp");showToast(`Chat abierto: ${c.padre||c.alumno}`);};
  const envTodos=()=>{const ct=contactos.filter(c=>c.telefono&&!enviados.includes(c.alumno_id));if(!ct.length){showToast("Sin pendientes","error");return;}setEnviando(true);let i=0;const iv=setInterval(()=>{if(i>=ct.length){clearInterval(iv);setEnviando(false);showToast(`✓ ${ct.length} enviados`);return;}envUno(ct[i]);i++;},2500);};
  const envEmail=()=>{const ct=contactos.filter(c=>c.email&&!enviados.includes(c.alumno_id));if(!ct.length){showToast("Sin correos","error");return;}const msg=mensaje.replace("{mes}",mes).replace("{monto}","su monto");window.open(`mailto:${ct.map(c=>c.email).join(",")}?subject=${encodeURIComponent("Recordatorio - Seeds")}&body=${encodeURIComponent(msg)}`,"_blank");setEnviados(p=>[...p,...ct.map(c=>c.alumno_id)]);anotar(ct.map(c=>c.alumno_id),"correo");showToast(`Correo con ${ct.length} destinatarios`);};
  return(<div>
    <div style={card}><h3 style={{fontSize:14,fontWeight:700,color:"#1E293B",margin:"0 0 14px",display:"flex",alignItems:"center",gap:6}}><Bell size={16} color="#7C3AED"/>Recordatorios — {mes}</h3>
      <div style={{display:"grid",gridTemplateColumns:window.innerWidth>500?"1fr 1fr":"1fr",gap:16,marginBottom:16}}><div><label style={label}>Sección</label><select value={selSec} onChange={e=>{setSelSec(e.target.value);setEnviados([]);}} style={{...input,cursor:"pointer"}}><option value="">Todas</option>{data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div><div><label style={label}>Resumen</label><div style={{display:"flex",gap:10,fontSize:13}}><span style={badge("#DC2626")}>{contactos.length} pendientes</span><span style={badge("#059669")}>{enviados.length} enviados</span></div></div></div>
      <div style={{marginBottom:16}}><label style={label}>Mensaje ({"{mes}"} y {"{monto}"})</label><textarea value={mensaje} onChange={e=>setMensaje(e.target.value)} rows={3} style={{...input,resize:"vertical"}}/></div>
      <div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button onClick={envTodos} disabled={enviando} style={{...btn("#25D366"),opacity:enviando?0.6:1}}><Phone size={15}/>{enviando?"Enviando...":`WhatsApp a todos (${contactos.filter(c=>c.telefono).length})`}</button><button onClick={envEmail} style={btn("#2563EB")}><Mail size={15}/>Email a todos ({contactos.filter(c=>c.email).length})</button></div>
    </div>
    <div style={card}><h3 style={{fontSize:14,fontWeight:700,color:"#1E293B",margin:"0 0 14px"}}>Pendientes ({contactos.length})</h3>
      {contactos.length===0?<p style={{fontSize:13,color:"#059669",padding:20,textAlign:"center"}}>✓ Todos al día</p>:(<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}><thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["Alumno","Padre","Tel.","Sección","Monto","Mora","Enviar"].map(h=><th key={h} style={{textAlign:h==="Enviar"?"center":h==="Monto"||h==="Mora"?"right":"left",padding:"6px 8px",color:"#64748B",fontWeight:600}}>{h}</th>)}</tr></thead>
        <tbody>{contactos.map((c,i)=>{const done=enviados.includes(c.alumno_id);return(<tr key={i} style={{borderBottom:"1px solid #F1F5F9",background:done?"#F0FDF4":"transparent"}}><td style={{padding:"6px 8px",fontWeight:600}}>{c.alumno}{ultimos[c.alumno_id]&&<div style={{fontSize:10.5,fontWeight:400,color:"#64748B"}}>Último aviso: {new Date(ultimos[c.alumno_id].fecha).toLocaleDateString("es-HN",{day:"numeric",month:"short"})} ({ultimos[c.alumno_id].canal==="correo"?"correo":"WhatsApp"})</div>}</td><td style={{padding:"6px 8px"}}>{c.padre||"—"}</td><td style={{padding:"6px 8px"}}>{c.telefono?telBonito(c.telefono):<span style={{color:"#DC2626"}}>Sin tel.</span>}</td><td style={{padding:"6px 8px"}}>{c.seccion?<span style={badge("#F97316")}>{c.seccion}</span>:"—"}</td><td style={{padding:"6px 8px",textAlign:"right",fontWeight:600}}>L {c.monto.toLocaleString()}</td><td style={{padding:"6px 8px",textAlign:"right",color:c.mora>0?"#DC2626":"#94A3B8"}}>{c.mora>0?`L ${c.mora}`:"—"}</td>
          <td style={{padding:"6px 8px",textAlign:"center"}}>{done?<span style={badge("#059669")}>✓</span>:c.telefono?<button onClick={()=>envUno(c)} style={{background:"#25D366",border:"none",cursor:"pointer",padding:"4px 7px",borderRadius:4}}><Phone size={12} color="#fff"/></button>:<span style={{fontSize:11,color:"#DC2626"}}>Sin tel.</span>}</td></tr>);})}</tbody></table></div>)}
    </div>
  </div>);
}

// ── FINANZAS ──
function FinanzasPage({data,loadData,showToast,sucursalActiva}){
  const[tab,setTab]=usePestana("finanzas","resumen");const[modal,setModal]=useState(null);
  const[vista,setVista]=useVista();
  const[imgPreview,setImgPreview]=useState(null);
  const[cxpForm,setCxpForm]=useState(null); // nueva cuenta por pagar
  const[cierre,setCierre]=useState(null); // {mes, real, tipoSalida}
  const finDeMes=(mes)=>{const i=MESES.indexOf(mes);const d=new Date(ANIO_ACTUAL,i+1,0);const f=`${ANIO_ACTUAL}-${String(i+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;const h=hoyLocal();return f<h?f:h;};
  const guardarCierre=async()=>{
    const app=cajaDelMes(data,cierre.mes,ANIO_ACTUAL).saldo;
    if(cierre.real===""||isNaN(parseFloat(cierre.real))){showToast("Escribe cuánto dinero hay realmente","error");return;}
    const d=Math.round((parseFloat(cierre.real)-app)*100)/100;
    try{
      const fecha=finDeMes(cierre.mes);
      if(d<0){
        const deuda=cierre.tipoSalida==="deuda";
        await db.insert("gastos",{id:uid(),tipo:deuda?"deuda":"otro",maestro_id:null,descripcion:deuda?`Pago de deudas sin detalle (cierre de ${cierre.mes})`:`Ajuste de caja: salida sin registrar (cierre de ${cierre.mes})`,monto:Math.abs(d),fecha,mes_correspondiente:cierre.mes,mes_deduccion:cierre.mes,sucursal_id:sucursalActiva});
      }else if(d>0){
        await db.insert("otros_ingresos",{id:uid(),descripcion:`Ajuste de caja: entrada sin registrar (cierre de ${cierre.mes})`,monto:d,categoria:"Otro",fecha,fecha_pago:fecha,mes_ingreso:cierre.mes,anio_correspondiente:ANIO_ACTUAL,alumno_id:null,sucursal_id:sucursalActiva,notas:"Registrado al cerrar el mes para cuadrar con el dinero real"});
      }
      await loadData();const mesCerrado=cierre.mes;setCierre(null);setPdfCierreMes(mesCerrado);
      showToast(d===0?`✓ ${cierre.mes} cerrado: la caja ya cuadraba`:`✓ ${cierre.mes} cerrado: caja ajustada a L ${parseFloat(cierre.real).toLocaleString()}`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const pagarCxp=async(c)=>{
    if(!confirm(`¿Registrar como pagado: ${c.descripcion} — L ${Number(c.monto).toLocaleString()}?`))return;
    try{
      const gid=uid();const hoy=hoyLocal();
      await db.insert("gastos",{id:gid,tipo:c.tipo||"otro",maestro_id:c.maestro_id||null,descripcion:c.descripcion,monto:Number(c.monto),fecha:hoy,mes_correspondiente:c.mes_correspondiente,mes_deduccion:c.mes_correspondiente,sucursal_id:c.sucursal_id||sucursalActiva});
      await db.update("cuentas_por_pagar",c.id,{pagada:true,fecha_pago:hoy,gasto_id:gid});
      await loadData();showToast(`✓ Pagado: ${c.descripcion} (se resta de ${c.mes_correspondiente})`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const guardarCxp=async()=>{
    if(!cxpForm.descripcion.trim()){showToast("¿Qué se debe?","error");return;}
    if(!(parseFloat(cxpForm.monto)>0)){showToast("Ingresa el monto","error");return;}
    try{
      await db.insert("cuentas_por_pagar",{id:uid(),tipo:cxpForm.tipo,maestro_id:cxpForm.tipo==="salario"&&cxpForm.maestro_id?cxpForm.maestro_id:null,descripcion:cxpForm.descripcion.trim(),monto:parseFloat(cxpForm.monto),mes_correspondiente:cxpForm.mes,anio_correspondiente:ANIO_ACTUAL,pagada:false,sucursal_id:sucursalActiva});
      await loadData();setCxpForm(null);showToast("✓ Cuenta por pagar agregada");
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const eliminarCxp=async(c)=>{if(!confirm(`¿Quitar "${c.descripcion}" de las cuentas por pagar?`))return;try{await db.remove("cuentas_por_pagar",c.id);await loadData();showToast("Quitada","error");}catch(e){showToast("Error: "+e.message,"error");}};
  const[form,setForm]=useState({tipo:"salario",maestro_id:"",descripcion:"",monto:"",fecha:new Date().toISOString().split("T")[0],mes_correspondiente:MESES[new Date().getMonth()],mes_deduccion:MESES[new Date().getMonth()],ach:false});
  const mesActual=MESES[new Date().getMonth()];
  const achMonto=achDeSucursal(data.sucursales,sucursalActiva);

  const openGasto=(tipo="salario")=>{setForm({tipo,maestro_id:"",descripcion:tipo==="renta"?"Renta del local":tipo==="deuda"?"Pago de deuda":"",monto:"",fecha:new Date().toISOString().split("T")[0],mes_correspondiente:mesActual,mes_deduccion:mesActual,ach:false});setModal("gasto");};
  const selMaestro=(mid)=>{const m=data.maestros.find(x=>x.id===mid);setForm({...form,maestro_id:mid,monto:String(m?.salario||""),descripcion:`Salario ${m?.nombre||""}`});};

  const saveGasto=async()=>{
    if(!form.monto||parseFloat(form.monto)<=0){showToast("Ingresa el monto","error");return;}
    if(form.tipo==="salario"&&!form.maestro_id){showToast("Selecciona un maestro","error");return;}
    try{
      const mesDeuda=mesDeFecha(form.fecha)||form.mes_correspondiente;
      const gasto={id:uid(),tipo:form.tipo,maestro_id:form.maestro_id||null,descripcion:form.descripcion,monto:parseFloat(form.monto),fecha:form.fecha,mes_correspondiente:form.tipo==="deuda"?mesDeuda:form.mes_correspondiente,mes_deduccion:form.tipo==="deuda"?mesDeuda:(form.mes_deduccion||form.mes_correspondiente),sucursal_id:sucursalActiva};
      const aInsertar=[gasto];
      // Comisión ACH: si pagó por transferencia, se suma como gasto aparte
      if(form.ach && achMonto>0){
        const refTxt=form.tipo==="salario"?(data.maestros.find(x=>x.id===form.maestro_id)?.nombre||form.descripcion):(form.descripcion||"gasto");
        aInsertar.push({id:uid(),tipo:"comision",maestro_id:null,descripcion:`Comisión ACH (transferencia) · ${refTxt}`,monto:achMonto,fecha:form.fecha,mes_correspondiente:form.mes_correspondiente,mes_deduccion:form.mes_deduccion||form.mes_correspondiente,sucursal_id:sucursalActiva});
      }
      await db.insertMany("gastos",aInsertar);
      await loadData();setModal(null);
      const achTxt=(form.ach&&achMonto>0)?` (+L ${achMonto} ACH)`:"";
      if(form.tipo==="salario"){
        const m=data.maestros.find(x=>x.id===form.maestro_id);
        setTimeout(()=>mostrarPagoImg(gasto,m),300);
        showToast(`✓ Pago a ${m?.nombre} registrado${achTxt}`);
      }else{showToast(`✓ Gasto registrado${achTxt}`);}
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  const mostrarPagoImg = (gasto,maestro) => {
    const cv=document.createElement('canvas');cv.width=600;cv.height=500;
    const c=cv.getContext('2d');
    c.fillStyle='#fff';c.fillRect(0,0,600,500);
    c.fillStyle='#059669';c.fillRect(0,0,600,80);
    c.fillStyle='#fff';c.font='bold 22px Segoe UI,sans-serif';c.textAlign='center';c.fillText('Seeds English School',300,35);
    c.fillStyle='#D1FAE5';c.font='12px Segoe UI,sans-serif';c.fillText('Jesús de Otoro, Intibucá, Honduras',300,55);
    c.fillStyle='#059669';c.fillRect(0,80,600,4);
    c.fillStyle='#059669';c.font='bold 18px Segoe UI,sans-serif';c.fillText('COMPROBANTE DE PAGO',300,115);
    c.fillStyle='#1E293B';c.font='bold 14px Segoe UI,sans-serif';c.fillText(`${gasto.mes_correspondiente} — ${gasto.fecha}`,300,138);
    c.strokeStyle='#E2E8F0';c.beginPath();c.moveTo(40,155);c.lineTo(560,155);c.stroke();
    c.textAlign='left';c.fillStyle='#059669';c.font='bold 12px Segoe UI,sans-serif';c.fillText('DATOS DEL MAESTRO',50,180);
    c.fillStyle='#1E293B';c.font='14px Segoe UI,sans-serif';
    c.fillText(`Nombre: ${maestro?.nombre||'—'}`,50,205);
    c.fillText(`Teléfono: ${maestro?.telefono||'—'}`,50,228);
    const secs=(maestro?.secciones_ids||[]).map(sid=>data.secciones.find(s=>s.id===sid)?.nombre).filter(Boolean).join(", ");
    c.fillText(`Secciones: ${secs||'—'}`,50,251);
    c.beginPath();c.moveTo(40,275);c.lineTo(560,275);c.stroke();
    c.fillStyle='#F1F5F9';c.fillRect(40,285,520,35);
    c.fillStyle='#475569';c.font='bold 12px Segoe UI,sans-serif';c.fillText('Concepto',55,307);
    c.textAlign='right';c.fillText('Monto',545,307);
    c.textAlign='left';c.fillStyle='#1E293B';c.font='14px Segoe UI,sans-serif';
    c.fillText(gasto.descripcion||`Salario ${gasto.mes_correspondiente}`,55,342);
    c.textAlign='right';c.fillText(`L ${Number(gasto.monto).toLocaleString()}`,545,342);
    c.fillStyle='#059669';c.fillRect(40,365,520,45);
    c.fillStyle='#fff';c.font='bold 20px Segoe UI,sans-serif';c.textAlign='left';c.fillText('TOTAL PAGADO:',60,394);
    c.textAlign='right';c.fillText(`L ${Number(gasto.monto).toLocaleString()}`,540,394);
    c.save();c.translate(300,455);c.strokeStyle='#059669';c.lineWidth=3;c.font='bold 36px Segoe UI,sans-serif';c.textAlign='center';c.strokeText('✓ PAGADO',0,0);c.restore();
    c.strokeStyle='#E2E8F0';c.lineWidth=2;c.strokeRect(1,1,598,498);
    const dataUrl=cv.toDataURL('image/png');
    setImgPreview({dataUrl,phone:maestro?.telefono||"",destinatario:maestro?.nombre||"",numero:`Pago ${gasto.mes_correspondiente}`});
  };

  const eliminarGasto=async(id)=>{if(!confirm("¿Eliminar gasto?"))return;try{await db.remove("gastos",id);await loadData();showToast("Eliminado","error");}catch(e){showToast("Error: "+e.message,"error");}};

  const ingresosMes=(mes)=>data.facturas.filter(f=>f.tipo_factura==="comprobante"&&esIngresoDe(f,mes,ANIO_ACTUAL)).reduce((s,f)=>s+(Number(f.monto_total)||0),0);
  const moraMes=(mes)=>data.facturas.filter(f=>f.tipo_factura==="comprobante"&&esIngresoDe(f,mes,ANIO_ACTUAL)).reduce((s,f)=>s+moraCobrada(f),0);
  const gastosMes=(mes)=>data.gastos.filter(g=>esGastoDe(g,mes,ANIO_ACTUAL)).reduce((s,g)=>s+(Number(g.monto)||0),0);
  const salariosMes=(mes)=>data.gastos.filter(g=>g.tipo==="salario"&&esGastoDe(g,mes,ANIO_ACTUAL)).reduce((s,g)=>s+(Number(g.monto)||0),0);
  const rentaMes=(mes)=>data.gastos.filter(g=>g.tipo==="renta"&&esGastoDe(g,mes,ANIO_ACTUAL)).reduce((s,g)=>s+(Number(g.monto)||0),0);
  // Materiales y graduacion pagados del mes (por fecha de pago), igual que Dashboard/Reportes
  const matMes=(mes)=>(data.ventas_material||[]).filter(v=>v.estado==="pagado"&&esIngresoDe(v,mes,ANIO_ACTUAL));
  const gradMesF=(mes)=>(data.cobros_graduacion||[]).filter(v=>gradCuenta(v)&&esIngresoDe(v,mes,ANIO_ACTUAL));
  const ingMatMes=(mes)=>matMes(mes).reduce((s,v)=>s+Number(v.precio_venta),0);
  const ganMatMes=(mes)=>matMes(mes).reduce((s,v)=>s+Number(v.ganancia),0);
  const ingGradMes=(mes)=>gradMesF(mes).reduce((s,v)=>s+gradRecibido(v),0);
  const ganGradMes=(mes)=>ingGradMes(mes)-costoGradDe(data,mes,ANIO_ACTUAL);
  // Ingresos extra / justificados del mes (100% ganancia, sin costo)
  const otrosIngMes=(mes)=>(data.otros_ingresos||[]).filter(i=>esIngresoDe(i,mes,ANIO_ACTUAL)).reduce((s,i)=>s+(Number(i.monto)||0),0);
  // Ingreso total del mes (lo que entra a caja): mensualidades + mora + materiales + graduacion + ingresos extra
  const ingresoTotalMes=(mes)=>ingresosMes(mes)+moraMes(mes)+ingMatMes(mes)+ingGradMes(mes)+otrosIngMes(mes);
  // Resultado del mes: mensualidades + mora + ganancia de materiales/graduacion + ingresos extra - gastos
  const resultadoMes=(mes)=>ingresosMes(mes)+moraMes(mes)+ganMatMes(mes)+ganGradMes(mes)+otrosIngMes(mes)-gastosMes(mes);
  // Renta pendiente: mes ya pasado, con actividad, sin renta registrada para ese mes → cuenta por pagar
  const rentasReg=data.gastos.filter(g=>g.tipo==="renta");
  const ultimaRentaF=[...rentasReg].sort((a,b)=>String(b.fecha||"").localeCompare(String(a.fecha||"")))[0];
  const mesHoy=new Date().getMonth();
  const rentaPendMes=(mes)=>{const i=MESES.indexOf(mes);if(i>=mesHoy||!ultimaRentaF)return 0;if(ingresoTotalMes(mes)<=0)return 0;
    if((data.cuentas_por_pagar||[]).some(c=>c.tipo==="renta"&&c.mes_correspondiente===mes))return 0;
    const pagada=rentasReg.some(g=>g.mes_correspondiente===mes&&(anioAsignado(g.fecha,g.mes_correspondiente,g.anio_correspondiente)??ANIO_ACTUAL)===ANIO_ACTUAL);
    return pagada?0:Number(ultimaRentaF.monto)||0;};
  // Conciliación: ganancia de los meses → pagos de deudas → caja → lo que falta pagar → disponible real
  const mesesConActividad=MESES.slice(0,mesHoy+1).filter(m=>ingresoTotalMes(m)>0||gastosMes(m)>0);
  const ganAcum=mesesConActividad.reduce((s,m)=>s+resultadoMes(m),0);
  const deudasAnio=data.gastos.filter(g=>g.tipo==="deuda"&&(anioAsignado(g.fecha,mesDeFecha(g.fecha))??ANIO_ACTUAL)===ANIO_ACTUAL).reduce((s,g)=>s+(Number(g.monto)||0),0);
  const cajaHoy=cajaDelMes(data,MESES[mesHoy],ANIO_ACTUAL).saldo;
  const difFechas=Math.round((cajaHoy-ganAcum)*100)/100;
  const rentasPend=mesesConActividad.map(m=>({mes:m,monto:rentaPendMes(m)})).filter(x=>x.monto>0);
  const totRentasPend=rentasPend.reduce((s,x)=>s+x.monto,0);
  const disponible=cajaHoy-totRentasPend;
  // Datos para la vista Excel (mismas cifras que la vista sencilla)
  const excelFin=(()=>{
    const cxpP=cxpPendientes(data).sort((a,b)=>MESES.indexOf(a.mes_correspondiente)-MESES.indexOf(b.mes_correspondiente));
    const totCxp=cxpP.reduce((s,c)=>s+(Number(c.monto)||0),0);
    let deuda=null;
    if((data.deudas||[]).length>0){const iniciales=[...data.deudas].sort((a,b)=>String(a.fecha||"").localeCompare(String(b.fecha||"")));const desde=iniciales[0]?.fecha||"";
      const total=iniciales.reduce((s,d)=>s+(Number(d.monto)||0),0);const pagos=data.gastos.filter(g=>g.tipo==="deuda"&&String(g.fecha||"")>=desde);
      const enGastos=iniciales.reduce((s,d)=>s+(Number(d.pagado_en_gastos)||0),0);const pm={};pagos.forEach(g=>{const m=mesDeFecha(g.fecha)||"—";pm[m]=(pm[m]||0)+(Number(g.monto)||0);});
      const pagado=pagos.reduce((s,g)=>s+(Number(g.monto)||0),0)+enGastos;deuda={iniciales,total,enGastos,porMes:MESES.filter(m=>pm[m]).map(m=>[m,pm[m]]),falta:Math.round((total-pagado)*100)/100};}
    const meses=MESES.slice(0,mesHoy+1).reverse().map(mes=>{const c=cajaDelMes(data,mes,ANIO_ACTUAL);const im=MESES.indexOf(mes);
      const pendiente=rentasPend.filter(x=>MESES.indexOf(x.mes)<=im).reduce((s,x)=>s+x.monto,0)+cxpP.filter(x=>MESES.indexOf(x.mes_correspondiente)<=im).reduce((s,x)=>s+(Number(x.monto)||0),0);
      return{mes,inicio:c.saldo-c.neto,entradas:c.entradas,salidas:c.salidas,saldo:c.saldo,pendiente,libre:c.saldo-pendiente};}).filter(m=>m.entradas||m.salidas||m.saldo);
    return{cxpP,quedaHoy:cajaHoy-totRentasPend-totCxp,deuda,meses};
  })();
  // ── PDF del cierre de mes (formal, para compartir) ──
  const[pdfListo,setPdfListo]=useState(null);const[generandoPdf,setGenerandoPdf]=useState(false);const[pdfCierreMes,setPdfCierreMes]=useState(null);const[verDeud,setVerDeud]=useState({});
  const documentoCierre=(mes)=>{
    const L=(n)=>`L ${(Math.round((Number(n)||0)*100)/100).toLocaleString("es-HN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
    const Ln=(n)=>n<0?`(${L(Math.abs(n))})`:L(n);
    const esc=(t)=>String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const fC=(f)=>f?String(f).split("-").reverse().join("/"):"—";
    const im=MESES.indexOf(mes);const c=cajaDelMes(data,mes,ANIO_ACTUAL);const inicio=c.saldo-c.neto;
    const ORD_E=["Mensualidades","Mora cobrada","Materiales vendidos","Graduación","Ingresos extra"];
    const ORD_S=["Salarios","Renta","Otros gastos","Pagos de deudas anteriores","Costo de materiales","Gastos de graduación"];
    const filasE=ORD_E.filter(k=>c.ent[k]>0).map(k=>`<tr><td class="i">${k}</td><td class="r">${L(c.ent[k])}</td></tr>`).join("")||`<tr><td class="i muted" colspan="2">Sin entradas</td></tr>`;
    const filasS=ORD_S.filter(k=>c.sal[k]>0).map(k=>`<tr><td class="i">${k}</td><td class="r">(${L(c.sal[k])})</td></tr>`).join("")||`<tr><td class="i muted" colspan="2">Sin salidas</td></tr>`;
    const pend=[...rentasPend.filter(x=>MESES.indexOf(x.mes)<=im).map(x=>({d:`Renta del local`,m:x.mes,v:x.monto})),...cxpPendientes(data).filter(x=>MESES.indexOf(x.mes_correspondiente)<=im).map(x=>({d:x.descripcion,m:x.mes_correspondiente,v:Number(x.monto)||0}))];
    const totPend=pend.reduce((s,x)=>s+x.v,0);const final=c.saldo-totPend;
    const dd=deudoresDelMes(data,mes,ANIO_ACTUAL);const P1=(n)=>`${(Number(n)||0).toFixed(1)}%`;
    const tablaDeud=dd.total.padres?`<h2>4. Padres que deben ${mes}</h2>
      <table><thead><tr><th>Sección</th><th class="r">Padres</th><th class="r">Deben</th><th class="r">% que debe</th><th class="r">Cuánto deben</th></tr></thead><tbody>
        ${dd.secciones.map(x=>`<tr><td>${esc(x.nombre)}</td><td class="r">${x.padres}</td><td class="r">${x.deudores}</td><td class="r${x.deudores?" rojo":""}">${P1(x.pct)}</td><td class="r${x.deudores?" rojo":""}">${x.deudores?L(x.monto):"Al día"}</td></tr>`).join("")}
        <tr class="tot"><td>Toda la escuela</td><td class="r">${dd.total.padres}</td><td class="r">${dd.total.deudores}</td><td class="r">${P1(dd.total.pct)}</td><td class="r ${dd.total.deudores?"rojo":"verde"}">${L(dd.total.monto)}</td></tr>
      </tbody></table>
      <div class="nota">${dd.total.deudores?`${dd.total.deudores} de ${dd.total.padres} padres (${P1(dd.total.pct)}) no han pagado la mensualidad de ${mes}; entre todos deben ${L(dd.total.monto)}.`:`Todos los padres pagaron la mensualidad de ${mes}.`} Estado al ${new Date().toLocaleDateString("es-HN",{day:"numeric",month:"long",year:"numeric"})}.</div>`:"";
    const TL={salario:"Salario",renta:"Renta",otro:"Gasto",comision:"Comisión",deuda:"Pago de deuda"};
    const kDet=ANIO_ACTUAL*12+im, enDet=(g)=>kMesCaja(g.fecha,mesGasto(g),g.anio_correspondiente)===kDet;
    const det=[...data.gastos.filter(enDet).map(g=>({f:g.fecha,d:g.descripcion,t:TL[g.tipo]||"Gasto",m:mesGasto(g),v:Number(g.monto)||0})),
      ...(data.gastos_graduacion||[]).filter(enDet).map(g=>({f:g.fecha,d:g.descripcion,t:"Graduación",m:mesGasto(g),v:Number(g.monto)||0}))]
      .sort((a,b)=>String(a.f).localeCompare(String(b.f)));
    const filasDet=det.map(x=>`<tr><td>${fC(x.f)}</td><td>${esc(x.d||"—")}${x.m&&x.m!==mes?` <span class="muted">(de ${esc(x.m)})</span>`:""}</td><td>${x.t}</td><td class="r">${L(x.v)}</td></tr>`).join("");
    const ultimo=new Date(ANIO_ACTUAL,im+1,0).getDate();
    const hoy=new Date().toLocaleDateString("es-HN",{year:"numeric",month:"long",day:"numeric"});
    const sucNombre=data.sucursales?.find(x=>x.id===sucursalActiva)?.nombre||"";
    // Fondo de graduación como préstamo interno: lo cobrado antes que la escuela usó, y lo que repuso este mes
    const iniMes=`${ANIO_ACTUAL}-${String(im+1).padStart(2,"0")}-01`;
    const gCob=(data.cobros_graduacion||[]).filter(v=>gradCuenta(v)&&v.fecha_pago);
    const gGas=(data.gastos_graduacion||[]).filter(g=>g.fecha);
    const cobAntes=gCob.filter(v=>String(v.fecha_pago)<iniMes).reduce((s,v)=>s+gradRecibido(v),0);
    const gasAntes=gGas.filter(g=>String(g.fecha)<iniMes).reduce((s,g)=>s+(Number(g.monto)||0),0);
    const cobMes=gCob.filter(v=>enMesFecha(v.fecha_pago,mes,ANIO_ACTUAL)).reduce((s,v)=>s+gradRecibido(v),0);
    const gasMes=gGas.filter(g=>enMesFecha(g.fecha,mes,ANIO_ACTUAL)).reduce((s,g)=>s+(Number(g.monto)||0),0);
    const prestado=Math.max(0,cobAntes-gasAntes);           // fondo del evento que la escuela usó antes de este mes
    const repuesto=Math.min(prestado,Math.max(0,gasMes-cobMes)); // gastos del evento pagados con dinero de la escuela este mes
    const mesesCob=MESES.filter((m,i)=>i<im&&gCob.some(v=>enMesFecha(v.fecha_pago,m,ANIO_ACTUAL)));
    const lista=(a)=>a.length<=1?a.join(""):a.slice(0,-1).join(", ")+" y "+a[a.length-1];
    const gCobTot=gCob.reduce((s,v)=>s+gradRecibido(v),0), gGasTot=gGas.reduce((s,g)=>s+(Number(g.monto)||0),0);
    const gPend=(data.cobros_graduacion||[]).filter(v=>v.estado==="pendiente"||v.estado==="abonado").reduce((s,v)=>s+((Number(v.precio_venta)||0)-gradRecibido(v)),0);
    const notaGrad=(gasMes>0&&repuesto>0)?`<h2>Nota: fondo de graduación (préstamo interno)</h2>
      <table><tbody>
        <tr><td>Cobrado de graduación en ${esc(lista(mesesCob)||"meses anteriores")} y usado por la escuela para cubrir gastos</td><td class="r">${L(prestado)}</td></tr>
        <tr><td>Gastos del evento pagados en ${mes}</td><td class="r">${L(gasMes)}</td></tr>
        <tr><td class="i">Pagado con lo cobrado de graduación en ${mes}</td><td class="r">${L(Math.min(cobMes,gasMes))}</td></tr>
        <tr><td class="i">Pagado con dinero de la escuela (reposición del préstamo interno)</td><td class="r rojo">${L(repuesto)}</td></tr>
        <tr class="sub"><td>Préstamo interno repuesto en ${mes}</td><td class="r">${L(repuesto)}</td></tr>
        <tr><td>Fondo de graduación usado por la escuela que no tuvo que reponerse (ganancia del evento)</td><td class="r verde">${L(prestado-repuesto)}</td></tr>
      </tbody></table>
      <div class="nota">En ${esc(lista(mesesCob)||"meses anteriores")} la escuela utilizó ${L(prestado)} cobrados de graduación para cubrir sus gastos de operación, como préstamo interno del fondo del evento. En ${mes}, al pagar los gastos del evento (${L(gasMes)}), lo cobrado de graduación en el mes (${L(cobMes)}) no alcanzó y la escuela repuso ${L(repuesto)} con sus propios ingresos (mensualidades). Por eso las salidas de ${mes} son mayores: incluyen la devolución de ese préstamo interno, no un gasto adicional de la escuela. El evento cobró en total ${L(gCobTot)} y gastó ${L(gGasTot)}, con una ganancia de ${L(gCobTot-gGasTot)}${gPend>0?`; quedan ${L(gPend)} por cobrar`:""}.</div>`:"";
    return `<!DOCTYPE html><html><head><meta charset="utf-8">${LINK_FUENTES}<title>Cierre de ${mes} ${ANIO_ACTUAL}</title><style>
      @page { size: letter portrait; margin: 14mm; }
      *{margin:0;padding:0;box-sizing:border-box;font-family:'IBM Plex Sans',Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}${CSS_CIFRAS}
      body{color:#000;font-size:12.5px}
      .head{display:flex;align-items:center;gap:18px;border-bottom:2px solid #000;padding-bottom:12px;margin-bottom:16px}
      .head h1{font-size:22px;letter-spacing:.3px}
      .head p{font-size:12px;color:#444;margin-top:2px}
      .head .t{font-size:15px;font-weight:700;color:#000;margin-top:8px;letter-spacing:.8px}
      .kpis{display:flex;gap:10px;margin-bottom:18px}
      .k{flex:1;border:1px solid #000;border-radius:3px;padding:10px 12px}
      .k .l{font-size:10.5px;text-transform:uppercase;letter-spacing:.5px;color:#444}
      .k .v{font-size:18px;font-weight:700;margin-top:3px}
      h2{font-size:12.5px;text-transform:uppercase;letter-spacing:.8px;margin:18px 0 6px;padding-bottom:3px;border-bottom:1px solid #000}
      table{width:100%;border-collapse:collapse}
      td,th{padding:5px 8px;vertical-align:top}
      th{text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.4px;border-bottom:1px solid #000}
      tbody td{border-bottom:1px solid #E5E5E5}
      .r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
      .i{padding-left:22px}
      .sub td{font-weight:700;border-top:1px solid #000;border-bottom:none}
      .tot td{font-weight:700;font-size:14px;border-top:2px solid #000;border-bottom:4px double #000;padding-top:8px;padding-bottom:8px}
      .muted{color:#666;font-size:11px}
      .verde{color:#15803D}.rojo{color:#B91C1C}
      .nota{margin-top:10px;font-size:11.5px;line-height:1.5;color:#222;border-left:3px solid #000;padding:6px 10px}
      .firmas{display:flex;gap:60px;margin-top:46px}
      .firmas div{flex:1;border-top:1px solid #000;padding-top:6px;text-align:center;font-size:11px;color:#333}
      .foot{margin-top:18px;text-align:center;font-size:10px;color:#666}
    </style></head><body>
      <div class="head">
        <div style="width:96px;height:96px;flex-shrink:0;display:flex;align-items:center;justify-content:center"><img src="${LOGO_SEEDS}" alt="Seeds" style="max-width:100%;max-height:100%;object-fit:contain"/></div>
        <div>
          <h1>Seeds English School</h1>
          <p>Jesús de Otoro, Intibucá, Honduras${sucNombre?` · ${esc(sucNombre)}`:""}</p>
          <div class="t">CIERRE DE MES — ${mes.toUpperCase()} ${ANIO_ACTUAL}</div>
          <p>Del 1 al ${ultimo} de ${mes} de ${ANIO_ACTUAL} · Cifras en Lempiras · Generado el ${hoy}</p>
        </div>
      </div>
      <div class="kpis">
        <div class="k"><div class="l">Dinero en caja al cierre</div><div class="v">${Ln(c.saldo)}</div></div>
        <div class="k"><div class="l">Cuentas por pagar</div><div class="v rojo">${totPend?`(${L(totPend)})`:L(0)}</div></div>
        <div class="k"><div class="l">${final>=0?"Queda libre":"Falta"}</div><div class="v ${final>=0?"verde":"rojo"}">${L(Math.abs(final))}</div></div>
      </div>

      <h2>1. Movimiento de caja</h2>
      <table><tbody>
        <tr><td>Saldo al iniciar el mes</td><td class="r">${Ln(inicio)}</td></tr>
        <tr><td style="font-weight:700">Entradas</td><td></td></tr>
        ${filasE}
        <tr class="sub"><td>Total entradas</td><td class="r verde">${L(c.entradas)}</td></tr>
        <tr><td style="font-weight:700;padding-top:10px">Salidas</td><td></td></tr>
        ${filasS}
        <tr class="sub"><td>Total salidas</td><td class="r rojo">(${L(c.salidas)})</td></tr>
        <tr class="tot"><td>Saldo en caja al cierre</td><td class="r">${Ln(c.saldo)}</td></tr>
      </tbody></table>
      ${c.atrasados>0?`<div class="nota">Las salidas incluyen ${L(c.atrasados)} de gastos de meses anteriores pagados en ${mes}.</div>`:""}

      <h2>2. Cuentas por pagar al cierre</h2>
      <table><thead><tr><th>Concepto</th><th>Corresponde a</th><th class="r">Monto</th></tr></thead><tbody>
        ${pend.map(x=>`<tr><td>${esc(x.d)}</td><td>${esc(x.m)}</td><td class="r rojo">(${L(x.v)})</td></tr>`).join("")||`<tr><td colspan="3" class="muted">No quedan cuentas por pagar.</td></tr>`}
        ${pend.length?`<tr class="sub"><td colspan="2">Total por pagar</td><td class="r rojo">(${L(totPend)})</td></tr>`:""}
      </tbody></table>

      <h2>3. Resultado del cierre</h2>
      <table><tbody>
        <tr><td>Dinero en caja al cierre</td><td class="r">${Ln(c.saldo)}</td></tr>
        <tr><td>(−) Cuentas por pagar</td><td class="r rojo">(${L(totPend)})</td></tr>
        <tr class="tot"><td>${final>=0?"Queda libre":"Falta para cubrir lo pendiente"}</td><td class="r ${final>=0?"verde":"rojo"}">${L(Math.abs(final))}</td></tr>
      </tbody></table>
      <div class="nota">${final>=0?`Después de pagar lo pendiente quedan ${L(final)} disponibles.`:`El dinero en caja no alcanza para cubrir lo que se debe; faltan ${L(Math.abs(final))}, que se cubrirán con los ingresos del mes siguiente.`}</div>

      ${tablaDeud}

      ${notaGrad}

      ${det.length?`<h2>${dd.total.padres?5:4}. Detalle de pagos realizados en ${mes}</h2>
      <table><thead><tr><th>Fecha</th><th>Descripción</th><th>Tipo</th><th class="r">Monto</th></tr></thead><tbody>${filasDet}
        <tr class="sub"><td colspan="3">Total pagado</td><td class="r">${L(det.reduce((s,x)=>s+x.v,0))}</td></tr></tbody></table>
      <div class="muted" style="margin-top:4px">El total de salidas de caja incluye además el costo de materiales vendidos.</div>`:""}

      <div class="firmas"><div>Elaborado por</div><div>Revisado / Aprobado</div></div>
      <div class="foot">Seeds English School — Área Administrativa</div>
    </body></html>`;
  };
  const pdfCierre=async(mes)=>{if(generandoPdf)return;setGenerandoPdf(true);showToast("Generando PDF del cierre…");
    try{setPdfListo(await htmlAPdf(documentoCierre(mes),`Cierre de ${mes} ${ANIO_ACTUAL} - Seeds English School`));}catch(e){showToast("No se pudo generar el PDF: "+e.message,"error");}finally{setGenerandoPdf(false);}};
  // Después de guardar un cierre, se genera su PDF con los datos ya actualizados
  useEffect(()=>{if(pdfCierreMes){const m=pdfCierreMes;setPdfCierreMes(null);pdfCierre(m);}},[data,pdfCierreMes]);

  const tBtn=(a)=>({padding:"10px 18px",border:"none",cursor:"pointer",fontSize:13,fontWeight:600,fontFamily:"inherit",borderBottom:a?"3px solid #F97316":"3px solid transparent",background:"transparent",color:a?"#F97316":"#64748B"});

  return(<div>
    <div style={{display:"flex",borderBottom:"1px solid #E2E8F0",marginBottom:16,flexWrap:"wrap"}}>
      <button onClick={()=>setTab("resumen")} style={tBtn(tab==="resumen")}>📊 Resumen</button>
      <button onClick={()=>setTab("maestros")} style={tBtn(tab==="maestros")}>👩‍🏫 Pagos a maestros</button>
      <button onClick={()=>setTab("gastos")} style={tBtn(tab==="gastos")}>📋 Todos los gastos</button>
      <span style={{flex:1}}/><div style={{alignSelf:"center",padding:"4px 0",display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
        <DescargasFinanzas showToast={showToast} titulo={tab==="resumen"?"Gastos, deudas y caja":tab==="maestros"?"Pagos a maestros":"Gastos"} hojas={()=>tab==="resumen"?hojasResumen({cajaHoy,rentasPend,cxp:excelFin.cxpP,quedaHoy:excelFin.quedaHoy,deuda:excelFin.deuda,meses:excelFin.meses}):tab==="maestros"?hojasMaestros({maestros:data.maestros,gastos:data.gastos,meses:MESES.slice(0,mesHoy+1)}):hojasGastos({gastos:data.gastos,nombreMaestro:(id)=>data.maestros.find(m=>m.id===id)?.nombre||""})}/>
        <SelectorVista vista={vista} setVista={setVista}/></div>
    </div>
    <EstilosVistas/>
    {tab==="resumen"&&vista==="excel"&&<FinResumenExcel cajaHoy={cajaHoy} rentasPend={rentasPend} cxp={excelFin.cxpP} quedaHoy={excelFin.quedaHoy} deuda={excelFin.deuda} meses={excelFin.meses}/>}
    {tab==="maestros"&&vista==="excel"&&<FinMaestrosExcel maestros={data.maestros} gastos={data.gastos} meses={MESES.slice(0,mesHoy+1)}/>}

    {tab==="resumen"&&vista!=="excel"&&(()=>{
      const Lc=(n)=>`L ${(Math.round((Number(n)||0)*100)/100).toLocaleString("es-HN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
      const Ln=(n)=>n<0?`(${Lc(Math.abs(n))})`:Lc(n);
      // Rentas pendientes acumuladas hasta un mes (meses ya pasados sin renta registrada)
      const pendHasta=(mes)=>rentasPend.filter(x=>MESES.indexOf(x.mes)<=MESES.indexOf(mes));
      const fila=(t,v,o={})=><div key={t} style={{display:"flex",justifyContent:"space-between",gap:8,opacity:o.dim?.45:1,fontWeight:o.b?800:400,color:o.c||"inherit",borderTop:o.b?"1px solid #E2E8F0":"none",paddingTop:o.b?3:0}}><span style={{color:o.c||(o.b?"#1E293B":"#64748B")}}>{t}</span><span style={{whiteSpace:"nowrap"}}>{v}</span></div>;
      const ORD_E=["Mensualidades","Mora cobrada","Materiales vendidos","Graduación","Ingresos extra"];
      const ORD_S=["Salarios","Renta","Otros gastos","Pagos de deudas anteriores","Costo de materiales","Gastos de graduación"];
      const cxpP=cxpPendientes(data).sort((a,b)=>MESES.indexOf(a.mes_correspondiente)-MESES.indexOf(b.mes_correspondiente));
      const totCxp=cxpP.reduce((s,c)=>s+(Number(c.monto)||0),0);
      const quedaHoy=cajaHoy-totRentasPend-totCxp;
      return(<div>
        <div style={{...card,borderLeft:`4px solid ${quedaHoy>=0?"#059669":"#DC2626"}`,marginBottom:14}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap",marginBottom:8}}>
            <div style={{fontSize:15,fontWeight:800,color:"#1E293B"}}>💵 Lo que realmente queda hoy</div>
            <button onClick={()=>setCierre({mes:MESES[new Date().getDate()<=10?Math.max(0,mesHoy-1):mesHoy],real:"",tipoSalida:"otro"})} style={btn("#1E293B")}><Check size={15}/>Cerrar mes</button>
          </div>
          <div style={{fontSize:13,maxWidth:520,display:"grid",gap:3}}>
            {fila("Dinero en caja hoy",Lc(cajaHoy))}
            {rentasPend.map(x=>fila(`(−) Renta de ${x.mes} por pagar`,`(${Lc(x.monto)})`,{c:"#DC2626"}))}
            {cxpP.map(c=><div key={c.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,color:"#DC2626"}}>
              <span>(−) {c.descripcion} <span style={{color:"#94A3B8",fontSize:11}}>· {c.mes_correspondiente}</span></span>
              <span style={{display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap"}}>({Lc(c.monto)})
                <button onClick={()=>pagarCxp(c)} title="Registrar como pagado" style={{background:"#059669",color:"#fff",border:"none",borderRadius:5,padding:"2px 8px",fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Pagar</button>
                <button onClick={()=>eliminarCxp(c)} title="Quitar" style={{background:"none",border:"none",cursor:"pointer",padding:0}}><Trash2 size={12} color="#94A3B8"/></button>
              </span></div>)}
            {fila(quedaHoy>=0?"= Queda libre":"= Faltante",Ln(quedaHoy),{b:true,c:quedaHoy>=0?"#059669":"#DC2626"})}
          </div>
          <button onClick={()=>setCxpForm({descripcion:"",monto:"",tipo:"otro",maestro_id:"",mes:MESES[Math.max(0,mesHoy-1)]})} style={{...btnO,fontSize:12,padding:"5px 10px",marginTop:8}}><Plus size={13}/>Agregar cuenta por pagar</button>
          <div style={{fontSize:11.5,color:"#475569",background:"#F8FAFC",borderRadius:6,padding:"8px 10px",marginTop:10}}>{quedaHoy>=0?`Después de pagar lo pendiente quedan ${Lc(quedaHoy)} libres.`:`Lo que hay en caja no alcanza para todo lo que se debe: faltan ${Lc(Math.abs(quedaHoy))}.`}{deudasAnio>0?` Desde julio se han pagado ${Lc(deudasAnio)} de la deuda que venía de antes.`:""}</div>
        </div>
        {(data.deudas||[]).length>0&&(()=>{
          const iniciales=[...data.deudas].sort((a,b)=>String(a.fecha||"").localeCompare(String(b.fecha||"")));
          const desde=iniciales[0]?.fecha||"";
          const totDeuda=iniciales.reduce((s,d)=>s+(Number(d.monto)||0),0);
          const pagos=data.gastos.filter(g=>g.tipo==="deuda"&&String(g.fecha||"")>=desde).sort((a,b)=>String(a.fecha||"").localeCompare(String(b.fecha||"")));
          const enGastos=iniciales.reduce((s,d)=>s+(Number(d.pagado_en_gastos)||0),0);
          const pagado=pagos.reduce((s,g)=>s+(Number(g.monto)||0),0)+enGastos;const falta=Math.round((totDeuda-pagado)*100)/100;
          const porMes={};pagos.forEach(g=>{const m=mesDeFecha(g.fecha)||"—";porMes[m]=(porMes[m]||0)+(Number(g.monto)||0);});
          const pct=totDeuda>0?Math.min(100,Math.round(pagado/totDeuda*100)):0;
          return(<div style={{...card,borderLeft:"4px solid #B45309",marginBottom:14}}>
            <div style={{fontSize:15,fontWeight:800,color:"#1E293B",marginBottom:2}}>📕 Deuda que venía de antes</div>
            <div style={{fontSize:12,color:"#64748B",marginBottom:10}}>Aparte de la planilla y los gastos de cada mes. Se va pagando con los gastos tipo "Pago de deuda".</div>
            <div style={{fontSize:13,maxWidth:520,display:"grid",gap:3}}>
              {iniciales.map(d=>fila(`${d.descripcion||"Deuda"}`,Lc(d.monto)))}
              {MESES.filter(m=>porMes[m]).map(m=>fila(`(−) Pagado en ${m} (Pago de deuda)`,`(${Lc(porMes[m])})`,{c:"#059669"}))}
              {enGastos>0&&fila("(−) Pagado dentro de rentas, salarios y otros gastos ya registrados",`(${Lc(enGastos)})`,{c:"#059669"})}
              {fila(falta>0?"= Deuda que falta pagar":"= Deuda pagada por completo ✓",Lc(Math.max(0,falta)),{b:true,c:falta>0?"#B45309":"#059669"})}
            </div>
            <div style={{height:8,background:"#F1F5F9",borderRadius:6,marginTop:10,maxWidth:520,overflow:"hidden"}}><div style={{width:`${pct}%`,height:"100%",background:"#059669"}}/></div>
            <div style={{fontSize:11,color:"#64748B",marginTop:4}}>{pct}% pagado · {Lc(pagado)} de {Lc(totDeuda)}</div>
          </div>);})()}
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(250px,1fr))",gap:14}}>
        {MESES.slice(0,mesHoy+1).reverse().map(mes=>{
          const c=cajaDelMes(data,mes,ANIO_ACTUAL);const im=MESES.indexOf(mes);
          // Lo que este mes (o anteriores) todavía debía al cierre: gastos de meses ≤ este pagados después, + rentas sin registrar
          const NOM={salario:"Salarios",renta:"Renta",comision:"Comisión ACH"};
          const debidos=data.gastos.filter(g=>g.tipo!=="deuda"&&g.fecha&&MESES.indexOf(mesGasto(g))>=0&&MESES.indexOf(mesGasto(g))<=im&&(anioAsignado(g.fecha,mesGasto(g),g.anio_correspondiente)??ANIO_ACTUAL)===ANIO_ACTUAL&&!hastaFinDe(g.fecha,mes,ANIO_ACTUAL));
          const grp={};debidos.forEach(g=>{const k=`${NOM[g.tipo]||"Otros gastos"} de ${mesGasto(g)}`;grp[k]=(grp[k]||0)+(Number(g.monto)||0);});
          // Ya pagados después (solo informativo, NO es deuda) y lo que de verdad falta pagar hoy
          const pagadosDespues=Object.entries(grp).map(([k,v])=>({t:k,monto:v}));const totPD=pagadosDespues.reduce((s,x)=>s+x.monto,0);
          const pend=[...pendHasta(mes).map(x=>({t:`Renta de ${x.mes}`,monto:x.monto})),...cxpPendientes(data).filter(c=>MESES.indexOf(c.mes_correspondiente)<=im).map(c=>({t:`${c.descripcion}${c.mes_correspondiente!==mes?` (${c.mes_correspondiente})`:""}`,monto:Number(c.monto)||0}))];
          const totPend=pend.reduce((s,x)=>s+x.monto,0);const queda=c.saldo;const libre=c.saldo-totPend;
          const inicio=c.saldo-c.neto;
          return(<div key={mes} style={{...card,borderLeft:`4px solid ${totPend>0?"#EA580C":"#059669"}`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
              <div style={{fontSize:14,fontWeight:700,color:"#1E293B"}}>{mes}</div>
              {(c.entradas>0||c.salidas>0)&&<button onClick={()=>pdfCierre(mes)} disabled={generandoPdf} title="PDF del cierre para compartir" style={{...btnO,fontSize:11,padding:"3px 9px"}}><FileText size={12}/>PDF</button>}
            </div>
            <div style={{display:"grid",gap:3,fontSize:12}}>
              {fila("Había en caja al iniciar",Ln(inicio))}
              <div style={{fontSize:11,fontWeight:700,color:"#059669",textTransform:"uppercase",letterSpacing:.4,marginTop:4}}>Entró en el mes</div>
              {ORD_E.map(k=>fila(k,Lc(c.ent[k]||0),{dim:!(c.ent[k]>0)}))}
              {fila("Total que entró",Lc(c.entradas),{b:true,c:"#059669"})}
              <div style={{fontSize:11,fontWeight:700,color:"#DC2626",textTransform:"uppercase",letterSpacing:.4,marginTop:4}}>Salió en el mes</div>
              {ORD_S.map(k=>fila(k,Lc(c.sal[k]||0),{dim:!(c.sal[k]>0)}))}
              {c.atrasados>0&&<div style={{fontSize:10.5,color:"#B45309"}}>Incluye {Lc(c.atrasados)} de gastos de otros meses pagados ahora.</div>}
              {fila("Total que salió",`(${Lc(c.salidas)})`,{b:true,c:"#DC2626"})}
            </div>
            <div style={{marginTop:8,padding:"6px 10px",borderRadius:6,background:"#F8FAFC",border:"1px solid #E2E8F0",fontSize:12,color:"#1E293B",textAlign:"right"}}>
              <div style={{fontSize:11,color:"#64748B"}}>{Ln(inicio)} + {Lc(c.entradas)} − {Lc(c.salidas)}</div>
              <div style={{fontWeight:800,fontSize:14}}>Quedó en caja al cierre: {Ln(queda)}</div>
            </div>
            {totPD>0&&<div style={{marginTop:6,fontSize:11,color:"#475569",background:"#F0FDF4",border:"1px solid #BBF7D0",borderRadius:6,padding:"6px 8px"}}>
              ✓ Incluye gastos de este mes pagados a inicios del mes siguiente: {pagadosDespues.map(x=>`${x.t} (${Lc(x.monto)})`).join(", ")}. Ya están pagados, no es deuda.
            </div>}
            {totPend>0?<div style={{marginTop:6,padding:"6px 10px",borderRadius:6,background:"#FFF7ED",border:"1px solid #FED7AA",fontSize:12,color:"#9A3412"}}>
              {pend.map(x=>fila(`Por pagar: ${x.t}`,`(${Lc(x.monto)})`,{c:"#9A3412"}))}
              {fila(libre>=0?"Libre después de pagarlo":"Falta para pagarlo",Lc(Math.abs(libre)),{b:true,c:libre>=0?"#059669":"#DC2626"})}
            </div>:<div style={{marginTop:6,fontSize:11,color:"#059669",fontWeight:700,textAlign:"right"}}>✓ Sin deudas pendientes de este mes</div>}
            {(()=>{const dd=deudoresDelMes(data,mes,ANIO_ACTUAL);const t=dd.total;if(!t.padres)return null;const ab=!!verDeud[mes];const P1=(n)=>`${n.toFixed(1)}%`;const L0=(n)=>`L ${Math.round(n).toLocaleString("es-HN")}`;const ROJ="#C0504D",VER="#2F8A5F";const col=t.deudores?ROJ:VER;
              const cifra={fontFamily:"var(--letra-cifra)",fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap",textAlign:"right"};
              return(<div style={{marginTop:8,borderRadius:10,border:"1px solid var(--borde, #E2E8F0)",padding:"8px 10px",fontSize:12}}>
                <button type="button" onClick={()=>setVerDeud(v=>({...v,[mes]:!ab}))} aria-expanded={ab} title={ab?"Ocultar secciones":"Ver por sección"} style={{all:"unset",cursor:"pointer",display:"block",width:"100%",boxSizing:"border-box"}}>
                  <div style={{display:"flex",justifyContent:"space-between",gap:8,fontWeight:700}}><span>{ab?"▾":"▸"} Padres que deben</span><span style={{fontSize:10.5,fontWeight:600,opacity:.65}}>{ab?"ocultar":"ver por sección"}</span></div>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,marginTop:3}}>
                    <span style={{...cifra,color:col,fontWeight:600,fontSize:13}}>{t.deudores} de {t.padres} · {P1(t.pct)}</span>
                    <span style={{...cifra,color:col,fontWeight:700,fontSize:13}}>{L0(t.monto)}</span>
                  </div>
                </button>
                {ab&&<div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto auto auto",columnGap:8,rowGap:3,marginTop:7,paddingTop:7,borderTop:"1px solid var(--borde, #E2E8F0)",fontSize:11.5}}>
                  {dd.secciones.map(x=>{const c=x.deudores?ROJ:VER;return[
                    <span key={x.id+"n"} title={x.nombre} style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",opacity:.85}}>{x.nombre}</span>,
                    <span key={x.id+"d"} style={{...cifra,color:c}}>{x.deudores}/{x.padres}</span>,
                    <span key={x.id+"p"} style={{...cifra,color:c}}>{P1(x.pct)}</span>,
                    <span key={x.id+"m"} style={{...cifra,color:c,fontWeight:600}}>{x.deudores?L0(x.monto):"al día"}</span>];})}
                  <div style={{gridColumn:"1 / -1",fontSize:10.5,opacity:.65,marginTop:3}}>Mensualidades de {mes} sin pagar, a hoy.</div>
                </div>}
              </div>);})()}
          </div>);
        })}
        </div>
      </div>);})()}

    {cierre&&(()=>{
      const Lc=(n)=>`L ${(Math.round((Number(n)||0)*100)/100).toLocaleString("es-HN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
      const c=cajaDelMes(data,cierre.mes,ANIO_ACTUAL);const app=c.saldo;
      const real=parseFloat(cierre.real);const hay=cierre.real!==""&&!isNaN(real);const d=hay?Math.round((real-app)*100)/100:0;
      const cx=cxpPendientes(data).filter(x=>x.mes_correspondiente===cierre.mes);const totCx=cx.reduce((s,x)=>s+(Number(x.monto)||0),0);
      const paso=(n,t)=><div style={{fontSize:12,fontWeight:800,color:"#1E293B",margin:"14px 0 6px"}}>{n}. {t}</div>;
      const linea=(t,v,col)=><div style={{display:"flex",justifyContent:"space-between",fontSize:13,padding:"2px 0",color:col||"#1E293B"}}><span>{t}</span><span style={{whiteSpace:"nowrap"}}>{v}</span></div>;
      return(<Modal title={`🔒 Cerrar ${cierre.mes}`} onClose={()=>setCierre(null)} onSave={guardarCierre}>
        <div style={{marginBottom:6}}><label style={label}>Mes a cerrar</label><select value={cierre.mes} onChange={e=>setCierre({...cierre,mes:e.target.value})} style={{...input,cursor:"pointer"}}>{MESES.slice(0,mesHoy+1).map(m=><option key={m} value={m}>{m}</option>)}</select></div>
        {paso(1,"Revisa lo que dice la app")}
        <div style={{background:"#F8FAFC",border:"1px solid #E2E8F0",borderRadius:8,padding:"8px 12px"}}>
          {linea("Había al iniciar el mes",Lc(app-c.neto))}
          {linea("(+) Entró en el mes",Lc(c.entradas),"#059669")}
          {linea("(−) Salió en el mes",`(${Lc(c.salidas)})`,"#DC2626")}
          <div style={{borderTop:"1px solid #E2E8F0",marginTop:4,paddingTop:4}}>{linea(<strong>Caja según la app al cierre</strong>,<strong>{Lc(app)}</strong>)}</div>
        </div>
        {paso(2,"¿Cuánto dinero hay realmente? (caja + cuenta)")}
        <Field label="Dinero real al cierre (L)" value={cierre.real} onChange={v=>setCierre({...cierre,real:v})} type="number" placeholder={String(Math.round(app*100)/100)}/>
        {hay&&(d===0?<div style={{fontSize:12,color:"#059669",fontWeight:700}}>✓ Cuadra exacto, no hay que ajustar nada.</div>
          :d<0?<div style={{background:"#FEF2F2",border:"1px solid #FECACA",borderRadius:8,padding:10,fontSize:12,color:"#991B1B"}}>
            Salió <strong>{Lc(Math.abs(d))}</strong> que no está registrado. ¿Qué fue?
            <div style={{display:"flex",gap:14,marginTop:6,flexWrap:"wrap"}}>
              <label style={{display:"flex",alignItems:"center",gap:5,cursor:"pointer"}}><input type="radio" checked={cierre.tipoSalida==="otro"} onChange={()=>setCierre({...cierre,tipoSalida:"otro"})}/>Gastos sin detalle</label>
              <label style={{display:"flex",alignItems:"center",gap:5,cursor:"pointer"}}><input type="radio" checked={cierre.tipoSalida==="deuda"} onChange={()=>setCierre({...cierre,tipoSalida:"deuda"})}/>Pago de deudas</label>
            </div>
            <div style={{marginTop:6,color:"#7F1D1D"}}>Si sabes qué fue cada cosa, mejor regístralo en Gastos con su detalle antes de cerrar.</div>
          </div>
          :<div style={{background:"#F0FDF4",border:"1px solid #BBF7D0",borderRadius:8,padding:10,fontSize:12,color:"#065F46"}}>Hay <strong>{Lc(d)}</strong> más de lo registrado. Se anotará como ingreso extra "Ajuste de caja". Si sabes de dónde vino (un pago sin registrar), mejor regístralo antes de cerrar.</div>)}
        {paso(3,`¿Qué queda pendiente de pagar de ${cierre.mes}?`)}
        <div style={{border:"1px solid #E2E8F0",borderRadius:8,padding:"6px 10px"}}>
          {cx.length===0&&<div style={{fontSize:12,color:"#94A3B8",padding:"4px 0"}}>No hay cuentas por pagar de este mes.</div>}
          {cx.map(x=><div key={x.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,fontSize:13,padding:"3px 0"}}>
            <span>{x.descripcion}</span>
            <span style={{display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",color:"#DC2626"}}>({Lc(x.monto)})
              <button onClick={()=>eliminarCxp(x)} title="Quitar" style={{background:"none",border:"none",cursor:"pointer",padding:0}}><Trash2 size={12} color="#94A3B8"/></button></span>
          </div>)}
          {cx.length>0&&<div style={{borderTop:"1px solid #E2E8F0",marginTop:4,paddingTop:4}}>{linea(<strong>Total por pagar</strong>,<strong>({Lc(totCx)})</strong>,"#DC2626")}</div>}
          <button onClick={()=>setCxpForm({descripcion:"",monto:"",tipo:"otro",maestro_id:"",mes:cierre.mes})} style={{...btnO,fontSize:12,padding:"5px 10px",marginTop:6}}><Plus size={13}/>Agregar lo que se debe</button>
        </div>
        {paso(4,"Resultado del cierre")}
        <div style={{background:"#F8FAFC",border:"1px solid #E2E8F0",borderRadius:8,padding:"8px 12px"}}>
          {linea("Dinero real",Lc(hay?real:app))}
          {linea("(−) Lo que se debe",`(${Lc(totCx)})`,"#DC2626")}
          <div style={{borderTop:"1px solid #E2E8F0",marginTop:4,paddingTop:4}}>{(()=>{const f=(hay?real:app)-totCx;return linea(<strong>{f>=0?"Queda libre":"Falta"}</strong>,<strong>{Lc(Math.abs(f))}</strong>,f>=0?"#059669":"#DC2626");})()}</div>
        </div>
        <div style={{fontSize:11,color:"#64748B",marginTop:8}}>Al guardar se genera el PDF del cierre para compartir por WhatsApp. Se registra el ajuste (si hay diferencia) con fecha del último día del mes. Las cuentas por pagar quedan en la lista hasta que toques "Pagar".</div>
      </Modal>);})()}

    <PdfListoModal pdf={pdfListo} onClose={()=>{if(pdfListo)setTimeout(()=>URL.revokeObjectURL(pdfListo.url),60000);setPdfListo(null);}}/>
    {cxpForm&&<Modal title="🧾 Agregar cuenta por pagar" onClose={()=>setCxpForm(null)} onSave={guardarCxp}>
      <div style={{background:"#FFF7ED",border:"1px solid #FED7AA",borderRadius:8,padding:10,fontSize:12,color:"#9A3412",marginBottom:12}}>Algo que ya se debe pero todavía no se ha pagado. No sale de caja hasta que toques "Pagar"; ahí se registra como gasto del mes al que corresponde.</div>
      <div style={{marginBottom:12}}><label style={label}>Tipo</label><select value={cxpForm.tipo} onChange={e=>setCxpForm({...cxpForm,tipo:e.target.value})} style={{...input,cursor:"pointer"}}><option value="otro">Gasto (luz, agua, internet…)</option><option value="renta">Renta</option><option value="salario">Salario</option></select></div>
      {cxpForm.tipo==="salario"&&<div style={{marginBottom:12}}><label style={label}>Maestro</label><select value={cxpForm.maestro_id} onChange={e=>{const m=data.maestros.find(x=>x.id===e.target.value);setCxpForm({...cxpForm,maestro_id:e.target.value,descripcion:m?`Salario ${m.nombre}`:cxpForm.descripcion});}} style={{...input,cursor:"pointer"}}><option value="">Seleccionar</option>{data.maestros.map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select></div>}
      <Field label="¿Qué se debe? *" value={cxpForm.descripcion} onChange={v=>setCxpForm({...cxpForm,descripcion:v})} placeholder="Ej: Luz de octubre"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <Field label="Monto (L) *" value={cxpForm.monto} onChange={v=>setCxpForm({...cxpForm,monto:v})} type="number"/>
        <div style={{marginBottom:12}}><label style={label}>Mes al que corresponde</label><select value={cxpForm.mes} onChange={e=>setCxpForm({...cxpForm,mes:e.target.value})} style={{...input,cursor:"pointer"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select></div>
      </div>
    </Modal>}

    {tab==="maestros"&&vista!=="excel"&&<div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:8}}>
        <p style={{fontSize:13,color:"#64748B",margin:0}}>Pagos: {data.gastos.filter(g=>g.tipo==="salario").length}</p>
        <button onClick={()=>openGasto("salario")} style={btn("#059669")}><Plus size={15}/>Pagar maestro</button>
      </div>
      {data.maestros.map(m=>{
        const pagos=data.gastos.filter(g=>g.tipo==="salario"&&g.maestro_id===m.id);
        const mesesPag=pagos.map(p=>p.mes_correspondiente);
        return(<div key={m.id} style={{...card,borderLeft:"4px solid #2563EB"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"start",marginBottom:10,flexWrap:"wrap",gap:8}}>
            <div><h4 style={{fontSize:14,fontWeight:700,color:"#1E293B",margin:0}}>{m.nombre}</h4><div style={{fontSize:12,color:"#64748B"}}>{m.telefono||""} · Salario: <strong style={{color:"#059669"}}>L {Number(m.salario||0).toLocaleString()}</strong></div></div>
            <button onClick={()=>{setForm({tipo:"salario",maestro_id:m.id,descripcion:`Salario ${m.nombre}`,monto:String(m.salario||""),fecha:new Date().toISOString().split("T")[0],mes_correspondiente:mesActual,mes_deduccion:mesActual,ach:false});setModal("gasto");}} style={btn("#059669")}><DollarSign size={13}/>Pagar</button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(70px,1fr))",gap:6}}>
            {MESES.map(mes=>{const pagado=mesesPag.includes(mes);const pago=pagos.find(p=>p.mes_correspondiente===mes);return(
              <div key={mes} onClick={()=>{if(pagado&&pago)mostrarPagoImg(pago,m);}} style={{padding:6,borderRadius:6,textAlign:"center",background:pagado?"#ECFDF5":"#F8FAFC",border:`1px solid ${pagado?"#059669":"#E2E8F0"}`,cursor:pagado?"pointer":"default"}}>
                <div style={{fontSize:10,fontWeight:700,color:pagado?"#059669":"#94A3B8"}}>{mes.slice(0,3)}</div>
                <div style={{fontSize:14}}>{pagado?"✓":"—"}</div>
              </div>);})}
          </div>
        </div>);
      })}
      {data.maestros.length===0&&<div style={card}><p style={{fontSize:13,color:"#94A3B8",textAlign:"center"}}>Registra maestros primero (con su salario)</p></div>}
    </div>}

    {tab==="gastos"&&<div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:8}}>
        <p style={{fontSize:13,color:"#64748B",margin:0}}>{data.gastos.length} gastos</p>
        <div style={{display:"flex",gap:8}}>
          <button onClick={()=>openGasto("renta")} style={btn("#7C3AED")}><Plus size={15}/>Renta</button>
          <button onClick={()=>openGasto("otro")} style={btn("#64748B")}><Plus size={15}/>Otro gasto</button>
          <button onClick={()=>openGasto("deuda")} style={btn("#B45309")}><Plus size={15}/>Pago de deuda</button>
        </div>
      </div>
      {vista==="excel"&&<FinGastosExcel gastos={data.gastos} nombreMaestro={(id)=>data.maestros.find(m=>m.id===id)?.nombre||""}/>}
      {vista!=="excel"&&<div style={card}>{data.gastos.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>No hay gastos</p>:(<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}><thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["Fecha","Tipo","Descripción","Mes","Monto",""].map(h=><th key={h} style={{textAlign:h==="Monto"?"right":"left",padding:"6px 8px",color:"#64748B",fontWeight:600}}>{h}</th>)}</tr></thead><tbody>{[...data.gastos].reverse().map(g=>{const tc={salario:"#059669",renta:"#7C3AED",otro:"#64748B",comision:"#0891B2",deuda:"#B45309"};const tl={salario:"Salario",renta:"Renta",otro:"Otro",comision:"ACH",deuda:"Pago de deuda"};return(<tr key={g.id} style={{borderBottom:"1px solid #F1F5F9"}}><td style={{padding:"6px 8px"}}>{g.fecha}</td><td style={{padding:"6px 8px"}}><span style={badge(tc[g.tipo]||"#64748B")}>{tl[g.tipo]||g.tipo}</span></td><td style={{padding:"6px 8px"}}>{g.descripcion}</td><td style={{padding:"6px 8px"}}>{mesGasto(g)||g.mes_correspondiente}</td><td style={{padding:"6px 8px",textAlign:"right",fontWeight:700,color:"#DC2626"}}>L {Number(g.monto).toLocaleString()}</td><td style={{padding:"6px 8px"}}><button onClick={()=>eliminarGasto(g.id)} style={{background:"none",border:"none",cursor:"pointer",padding:2}}><Trash2 size={13} color="#EF4444"/></button></td></tr>);})}</tbody></table></div>)}</div>}
    </div>}

    {modal==="gasto"&&<Modal title={form.tipo==="salario"?"💰 Pagar maestro":form.tipo==="renta"?"🏠 Registrar renta":form.tipo==="deuda"?"💳 Pago de deuda anterior":"📋 Registrar gasto"} onClose={()=>setModal(null)} onSave={saveGasto}>
      {form.tipo==="salario"&&<div style={{marginBottom:12}}><label style={label}>Maestro *</label><select value={form.maestro_id} onChange={e=>selMaestro(e.target.value)} style={{...input,cursor:"pointer"}}><option value="">Seleccionar</option>{data.maestros.map(m=><option key={m.id} value={m.id}>{m.nombre} — L {Number(m.salario||0).toLocaleString()}</option>)}</select></div>}
      {form.maestro_id&&form.tipo==="salario"&&(()=>{const m=data.maestros.find(x=>x.id===form.maestro_id);const pagos=data.gastos.filter(g=>g.tipo==="salario"&&g.maestro_id===m?.id).map(g=>g.mes_correspondiente);return(<div style={{background:"#F0FDF4",borderRadius:8,padding:10,marginBottom:12,fontSize:12,border:"1px solid #BBF7D0"}}><strong>{m?.nombre}</strong> — L {Number(m?.salario).toLocaleString()}<br/>Meses pagados: {pagos.length>0?pagos.join(", "):"Ninguno"}</div>);})()}
      <Field label="Descripción" value={form.descripcion} onChange={v=>setForm({...form,descripcion:v})}/>
      <Field label="Monto (L)" value={form.monto} onChange={v=>setForm({...form,monto:v})} type="number"/>
      {form.tipo==="deuda"&&<div style={{background:"#FFFBEB",border:"1px solid #FDE68A",borderRadius:8,padding:10,fontSize:12,color:"#92400E",marginBottom:12}}>Un pago de deuda se resta de la ganancia del <strong>mes en que lo pagas</strong> (según la fecha), porque ese dinero ya no queda disponible. Si es la renta, luz o salario de un mes que sí está en la app, regístralo mejor como Renta / Otro gasto con su mes.</div>}
      {form.tipo!=="deuda"&&<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <div style={{marginBottom:12}}><label style={label}>Mes que corresponde</label><select value={form.mes_correspondiente} onChange={e=>setForm({...form,mes_correspondiente:e.target.value,mes_deduccion:e.target.value})} style={{...input,cursor:"pointer"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select><div style={{fontSize:10,color:"#94A3B8",marginTop:2}}>A qué mes pertenece (ej: renta de septiembre)</div></div>
        <div style={{marginBottom:12}}><label style={label}>Mes al que se resta</label><select value={form.mes_deduccion} onChange={e=>setForm({...form,mes_deduccion:e.target.value})} style={{...input,cursor:"pointer",borderColor:"#7C3AED"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select><div style={{fontSize:10,color:form.mes_deduccion!==form.mes_correspondiente?"#DC2626":"#7C3AED",marginTop:2}}>{form.mes_deduccion!==form.mes_correspondiente?`Ojo: se restará de ${form.mes_deduccion}, no de ${form.mes_correspondiente}. Lo normal es el mismo mes aunque se pague después.`:"Se resta del mismo mes al que corresponde, aunque lo pagues después"}</div></div>
      </div>}
      <div style={{marginBottom:12}}><label style={label}>Fecha</label><input type="date" value={form.fecha} onChange={e=>setForm({...form,fecha:e.target.value})} style={input}/></div>
      {/* Comisión ACH por transferencia */}
      <div onClick={()=>setForm({...form,ach:!form.ach})} style={{marginBottom:4,padding:"10px 12px",borderRadius:8,cursor:"pointer",border:form.ach?"2px solid #0891B2":"1px solid #D1D5DB",background:form.ach?"#ECFEFF":"#fff",display:"flex",alignItems:"center",gap:10}}>
        <div style={{width:20,height:20,borderRadius:5,border:form.ach?"none":"2px solid #D1D5DB",background:form.ach?"#0891B2":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
          {form.ach&&<Check size={14} color="#fff"/>}
        </div>
        <div>
          <div style={{fontSize:13,fontWeight:700,color:form.ach?"#0E7490":"#475569"}}>🏦 Pagué por transferencia (comisión ACH L {achMonto})</div>
          <div style={{fontSize:11,color:"#94A3B8"}}>{form.ach?`Se agregará un gasto aparte de L ${achMonto} por la comisión del banco`:"Márcalo si el banco te cobró comisión por esta transferencia"}</div>
        </div>
      </div>
    </Modal>}

    {imgPreview&&<ImgPreviewModal img={imgPreview} onClose={()=>setImgPreview(null)}/>}
  </div>);
}

// ── SISTEMA (usuarios, respaldos) ──
function SistemaPage({data,loadData,showToast,session,personalizar}){
  const exportar=()=>{
    const backup={fecha:new Date().toISOString(),version:5,...data};
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
    const a=document.createElement('a');
    a.download=`seeds_respaldo_${new Date().toISOString().split("T")[0]}.json`;
    a.href=URL.createObjectURL(blob);a.click();
    showToast("Respaldo descargado");
  };
  const importar=async(e)=>{
    const file=e.target.files[0];if(!file)return;
    if(!confirm("Esto restaurará los datos del respaldo (se combinan con los actuales). ¿Continuar?"))return;
    try{
      const text=await file.text();const backup=JSON.parse(text);
      for(const table of ["sucursales","secciones","maestros","padres","alumnos","facturas","gastos","materiales","ventas_material","conceptos_graduacion","cobros_graduacion","otros_ingresos","gastos_graduacion","deudas","cuentas_por_pagar"]){
        if(backup[table]?.length) await db.upsertMany(table,backup[table]);
      }
      await loadData();showToast("Respaldo restaurado");
    }catch(err){showToast("Error al restaurar: "+err.message,"error");}
    e.target.value="";
  };
  const datos=[[data.alumnos.length,"alumnos"],[data.secciones.length,"secciones"],[data.facturas.length,"facturas"],[data.gastos.length,"gastos"],[data.maestros.length,"maestros"],[(data.otros_ingresos||[]).length,"ingresos extra"],[(data.gastos_graduacion||[]).length,"gastos de graduación"]];
  return(<div className="cf-pagina">
    <CabeceraConfig titulo="Sistema y respaldos" texto="Respaldos de la información, módulos activos, clave de seguridad y la apariencia del sistema. Abra cada bloque para ver sus opciones."/>
    <Desplegable icono={HardDrive} titulo="Respaldos" texto="Copias automáticas cada mes y descargas a su computadora." abierto>
      <p className="cf-p">Sus datos viven seguros en Supabase (nube) y se copian solos una vez al mes. Aun así, de vez en cuando descargue un respaldo y guárdelo en su computadora como protección extra.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12}}>
        <button onClick={exportar} style={btn()}><Download size={15}/>Descargar respaldo</button>
        <label style={{...btnO,cursor:"pointer"}} className="cf-secundario"><Upload size={15}/>Restaurar respaldo<input type="file" accept=".json" onChange={importar} style={{display:"none"}}/></label>
      </div>
      <RespaldosAutomaticos showToast={showToast}/>
      <div className="cf-nota" style={{marginTop:14}}><AlertCircle size={15}/><span><strong>Plan gratuito de Supabase:</strong> si nadie entra a la app durante 7 días seguidos, Supabase pausa el proyecto (los datos no se borran). Para reactivarlo: supabase.com → su proyecto → botón «Restore». Con el uso diario de la escuela esto no pasa; solo en vacaciones largas.</span></div>
    </Desplegable>
    <Desplegable icono={Puzzle} titulo="Módulos del sistema" texto="Encienda solo las partes que usa la institución. Apagar no borra datos.">
      <ModulosPanel showToast={showToast} sinMarco/>
    </Desplegable>
    <Desplegable icono={Lock} titulo="Clave de seguridad" texto="Se pide para apagar un módulo u ocultar una pestaña.">
      <ClaveSeguridadPanel showToast={showToast} sinMarco/>
    </Desplegable>
    <Desplegable icono={Palette} titulo="Apariencia y menú" texto="Logo, nombre de la institución y nombres de las pestañas.">
      <PersonalizarPanel showToast={showToast} {...personalizar} sinMarco/>
    </Desplegable>
    <Desplegable icono={UserCircle} titulo="Su cuenta" texto={session.user.email}>
      <p className="cf-p">Sesión activa: <strong>{session.user.email}</strong></p>
      <p className="cf-p suave" style={{marginTop:6}}>Para dar acceso a otra persona o cambiar lo que puede ver, use Configuración → Usuarios y permisos.</p>
    </Desplegable>
    <Desplegable icono={Database} titulo="Datos actuales" texto="Cuántos registros tiene guardados el sistema.">
      <div className="cf-datos">{datos.map(([n,t])=><div key={t} className="cf-dato"><b>{n.toLocaleString()}</b><span>{t}</span></div>)}</div>
    </Desplegable>
  </div>);
}

// ── CONFIGURACIÓN (mora por sección + materiales por sección) ──
function ConfiguracionPage({data,loadData,showToast,sucursalActiva}){
  const[editSec,setEditSec]=useState(null); // sección en edición de mora
  const[moraForm,setMoraForm]=useState({mora_activa:false,mora_porcentaje:"",dia_vencimiento:"28"});
  const[matModal,setMatModal]=useState(null); // {seccion_id} o {id} para editar
  const[matForm,setMatForm]=useState({nombre:"",precio_venta:"",costo:"",seccion_id:""});
  const[gradModal,setGradModal]=useState(null); // concepto de graduación
  const[gradForm,setGradForm]=useState({nombre:"",precio_venta:"",costo:"",seccion_id:""});
  const[sucModal,setSucModal]=useState(null); // "new" o id
  const[sucForm,setSucForm]=useState({nombre:"",descripcion:""});
  const sucActiva=data.sucursales.find(s=>s.id===sucursalActiva);
  const[achVal,setAchVal]=useState(String(sucActiva?.ach_monto ?? 40));
  // Si cambia la sucursal activa, reflejar su ACH en el campo
  useEffect(()=>{setAchVal(String(sucActiva?.ach_monto ?? 40));},[sucursalActiva, sucActiva?.ach_monto]);

  // Solo las secciones de la sucursal activa
  const seccionesSuc=data.secciones.filter(s=>s.sucursal_id===sucursalActiva);

  const guardarAch=async()=>{
    if(!sucursalActiva){showToast("Selecciona una sucursal","error");return;}
    const monto=parseFloat(achVal);
    if(!(monto>=0)){showToast("Pon un monto válido para el ACH","error");return;}
    try{
      await db.update("sucursales",sucursalActiva,{ach_monto:monto});
      await loadData();showToast(`✓ Comisión ACH guardada: L ${monto}`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  const abrirSuc=(s=null)=>{if(s){setSucForm({nombre:s.nombre,descripcion:s.descripcion||""});setSucModal(s.id);}else{setSucForm({nombre:"",descripcion:""});setSucModal("new");}};
  const guardarSuc=async()=>{
    if(!sucForm.nombre){showToast("Ponle nombre a la sucursal","error");return;}
    try{
      if(sucModal==="new"){await db.insert("sucursales",{id:uid(),nombre:sucForm.nombre,descripcion:sucForm.descripcion,activa:true});showToast("Sucursal creada");}
      else{await db.update("sucursales",sucModal,{nombre:sucForm.nombre,descripcion:sucForm.descripcion});showToast("Sucursal actualizada");}
      await loadData();setSucModal(null);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const borrarSuc=async(id)=>{
    const secs=data.secciones.filter(s=>s.sucursal_id===id);
    if(secs.length>0){showToast("No se puede: la sucursal tiene secciones. Muévelas o elimínalas primero.","error");return;}
    if(!confirm("¿Eliminar esta sucursal?"))return;
    try{await db.remove("sucursales",id);await loadData();showToast("Sucursal eliminada","error");}catch(e){showToast("Error: "+e.message,"error");}
  };

  const abrirMora=(s)=>{setMoraForm({mora_activa:s.mora_activa===true,mora_porcentaje:s.mora_porcentaje||"",dia_vencimiento:String(s.dia_vencimiento||28)});setEditSec(s.id);};
  const guardarMora=async()=>{
    try{
      const dia=Math.min(Math.max(parseInt(moraForm.dia_vencimiento)||28,1),31);
      await db.update("secciones",editSec,{mora_activa:moraForm.mora_activa===true,mora_porcentaje:parseFloat(moraForm.mora_porcentaje)||0,dia_vencimiento:dia});
      await loadData();setEditSec(null);showToast("Configuración de mora guardada");
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  const abrirMat=(seccion_id,mat=null)=>{
    if(mat){setMatForm({nombre:mat.nombre,precio_venta:mat.precio_venta||"",costo:mat.costo||"",seccion_id:mat.seccion_id});setMatModal(mat.id);}
    else{setMatForm({nombre:"",precio_venta:"",costo:"",seccion_id});setMatModal("new");}
  };
  const guardarMat=async()=>{
    if(!matForm.nombre){showToast("Ponle nombre al material","error");return;}
    try{
      const row={nombre:matForm.nombre,precio_venta:parseFloat(matForm.precio_venta)||0,costo:parseFloat(matForm.costo)||0,seccion_id:matForm.seccion_id};
      if(matModal==="new"){await db.insert("materiales",{id:uid(),...row,activo:true});showToast("Material agregado");}
      else{await db.update("materiales",matModal,row);showToast("Material actualizado");}
      await loadData();setMatModal(null);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const borrarMat=async(id)=>{if(!confirm("¿Eliminar este material?"))return;try{await db.remove("materiales",id);await loadData();showToast("Eliminado","error");}catch(e){showToast("Error: "+e.message,"error");}};

  // Conceptos de graduación (catálogo por sección)
  const abrirGrad=(seccion_id,cg=null)=>{
    if(cg){setGradForm({nombre:cg.nombre,precio_venta:cg.precio_venta||"",costo:cg.costo||"",seccion_id:cg.seccion_id});setGradModal(cg.id);}
    else{setGradForm({nombre:"",precio_venta:"",costo:"",seccion_id});setGradModal("new");}
  };
  const guardarGrad=async()=>{
    if(!gradForm.nombre){showToast("Ponle nombre al concepto","error");return;}
    try{
      const row={nombre:gradForm.nombre,precio_venta:parseFloat(gradForm.precio_venta)||0,costo:parseFloat(gradForm.costo)||0,seccion_id:gradForm.seccion_id,sucursal_id:sucursalActiva};
      if(gradModal==="new"){await db.insert("conceptos_graduacion",{id:uid(),...row,activo:true});showToast("Concepto agregado");}
      else{await db.update("conceptos_graduacion",gradModal,row);showToast("Concepto actualizado");}
      await loadData();setGradModal(null);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const borrarGrad=async(id)=>{if(!confirm("¿Eliminar este concepto?"))return;try{await db.remove("conceptos_graduacion",id);await loadData();showToast("Eliminado","error");}catch(e){showToast("Error: "+e.message,"error");}};

  const tablaPrecios=(filas,onEditar,onBorrar,titulo)=>filas.length>0&&<div style={{overflowX:"auto"}}><table className="cf-tabla">
    <thead><tr><th>{titulo}</th><th className="num">Precio de venta</th><th className="num">Costo</th><th className="num">Ganancia</th><th/></tr></thead>
    <tbody>{filas.map(m=>{const g=Number(m.precio_venta)-Number(m.costo);return(<tr key={m.id}>
      <td style={{fontWeight:600}}>{m.nombre}</td>
      <td className="num">L {Number(m.precio_venta).toLocaleString()}</td>
      <td className="num">L {Number(m.costo).toLocaleString()}</td>
      <td className="num" style={{fontWeight:700}}>L {g.toLocaleString()}</td>
      <td style={{textAlign:"right",whiteSpace:"nowrap"}}><span style={{display:"inline-flex"}}>
        <button onClick={()=>onEditar(m)} className="cf-icono-btn" title="Editar" aria-label={"Editar "+m.nombre}><Edit size={14}/></button>
        <button onClick={()=>onBorrar(m.id)} className="cf-icono-btn borrar" title="Eliminar" aria-label={"Eliminar "+m.nombre}><Trash2 size={14}/></button>
      </span></td></tr>);})}</tbody>
  </table></div>;

  return(<div className="cf-pagina">
    <CabeceraConfig titulo="Sucursales y secciones" texto="Sucursales, comisión bancaria y, para cada sección, el vencimiento del cobro, la mora, los materiales y la graduación."/>

    <Desplegable icono={Building2} titulo="Sucursales" texto="Separe su operación por modalidad o campus. Cambie entre ellas con el selector de arriba." estado={`${data.sucursales.length} ${data.sucursales.length===1?"sucursal":"sucursales"}`} abierto>
      <div className="cf-chips">
        {data.sucursales.map(s=>{
          const nSec=data.secciones.filter(sec=>sec.sucursal_id===s.id).length;
          const activa=s.id===sucursalActiva;
          return(<div key={s.id} className={"cf-chip"+(activa?" on":"")}>
            <div><div className="cf-chip-nombre">{s.nombre}</div><div className="cf-chip-sub">{nSec} {nSec===1?"sección":"secciones"}{activa?" · en uso":""}</div></div>
            <button onClick={()=>abrirSuc(s)} className="cf-icono-btn" title="Editar" aria-label={"Editar "+s.nombre}><Edit size={14}/></button>
            <button onClick={()=>borrarSuc(s.id)} className="cf-icono-btn borrar" title="Eliminar" aria-label={"Eliminar "+s.nombre}><Trash2 size={14}/></button>
          </div>);
        })}
      </div>
      <div style={{marginTop:14}}><button onClick={()=>abrirSuc()} style={btn()}><Plus size={15}/>Nueva sucursal</button></div>
    </Desplegable>

    <Desplegable icono={Landmark} titulo="Comisión bancaria (ACH)" texto="Lo que cobra el banco por cada transferencia, por ejemplo al pagar la planilla." estado={`L ${Number(sucActiva?.ach_monto ?? 40).toLocaleString()}`}>
      <div className="cf-fila" style={{alignItems:"flex-end"}}>
        <div style={{maxWidth:460}}>
          <p className="cf-p">Al registrar un gasto puede marcar «pagué por transferencia» y se suma esta comisión. Cámbiela aquí si el banco la modifica.</p>
          <p className="cf-p suave" style={{marginTop:4}}>Sucursal: <strong>{sucActiva?.nombre||"—"}</strong></p>
        </div>
        <div style={{display:"flex",alignItems:"flex-end",gap:8}}>
          <div>
            <label style={label}>Comisión ACH (L)</label>
            <input type="number" value={achVal} onChange={e=>setAchVal(e.target.value)} style={{...input,width:110}} placeholder="40"/>
          </div>
          <button onClick={guardarAch} style={btn()}><Check size={15}/>Guardar</button>
        </div>
      </div>
    </Desplegable>

    <div className="cf-eyebrow" style={{margin:"22px 0 10px"}}>Secciones de {sucActiva?.nombre||"esta sucursal"}</div>
    {seccionesSuc.length===0&&<div className="cf-vacio">Esta sucursal no tiene secciones. Créelas en Escuela y alumnado → Secciones.</div>}

    {seccionesSuc.map(s=>{
      const mats=data.materiales.filter(m=>m.seccion_id===s.id);
      const grads=data.conceptos_graduacion.filter(cg=>cg.seccion_id===s.id);
      const mora=s.mora_activa===true&&Number(s.mora_porcentaje)>0;
      return(<Desplegable key={s.id} icono={Layers} titulo={s.nombre} texto={`L ${Number(s.mensualidad).toLocaleString()} al mes · vence el día ${s.dia_vencimiento||28}${mora?` · mora ${s.mora_porcentaje}%`:""}`} estado={`${mats.length} ${mats.length===1?"material":"materiales"}`}>
        <div className="cf-bloque">
          <div className="cf-fila">
            <div>
              <div className="cf-sub">Vencimiento y recargo</div>
              <p className="cf-p">Vence el día <strong>{s.dia_vencimiento||28}</strong> de cada mes.</p>
              <p className="cf-p suave">{mora?`Mora: ${s.mora_porcentaje}% por cada mes de atraso`:"Sin recargo por atraso"}</p>
            </div>
            <button onClick={()=>abrirMora(s)} style={btnO} className="cf-secundario"><Edit size={13}/>Configurar</button>
          </div>
        </div>
        <div className="cf-bloque">
          <div className="cf-fila">
            <div className="cf-sub" style={{margin:0}}>Materiales (libros, llaves)</div>
            <button onClick={()=>abrirMat(s.id)} style={btnO} className="cf-secundario"><Plus size={13}/>Agregar material</button>
          </div>
          {tablaPrecios(mats,(m)=>abrirMat(s.id,m),borrarMat,"Material")}
        </div>
        <div className="cf-bloque">
          <div className="cf-fila">
            <div className="cf-sub" style={{margin:0}}>Graduación (certificado, entrega)</div>
            <button onClick={()=>abrirGrad(s.id)} style={btnO} className="cf-secundario"><Plus size={13}/>Agregar concepto</button>
          </div>
          {tablaPrecios(grads,(cg)=>abrirGrad(s.id,cg),borrarGrad,"Concepto")}
        </div>
      </Desplegable>);
    })}

    {/* Modal vencimiento y mora */}
    {editSec&&<Modal title="Vencimiento y recargo por atraso" onClose={()=>setEditSec(null)} onSave={guardarMora}>
      <div style={{marginBottom:16}}>
        <label style={label}>Día de vencimiento del cobro</label>
        <select value={moraForm.dia_vencimiento} onChange={e=>setMoraForm({...moraForm,dia_vencimiento:e.target.value})} style={{...input,cursor:"pointer"}}>
          {Array.from({length:31},(_,i)=>i+1).map(d=><option key={d} value={String(d)}>Día {d} de cada mes</option>)}
        </select>
        <div style={{fontSize:11,color:"#94A3B8",marginTop:4}}>Es la fecha límite que aparece en la factura de cobro. Si hay mora, empieza a contar después de este día.</div>
      </div>
      <div style={{borderTop:"1px solid #E2E8F0",paddingTop:14}}>
        <div onClick={()=>setMoraForm({...moraForm,mora_activa:!moraForm.mora_activa})} style={{padding:"10px 12px",borderRadius:8,cursor:"pointer",border:moraForm.mora_activa?"2px solid #059669":"1px solid #D1D5DB",background:moraForm.mora_activa?"#ECFDF5":"#fff",display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
          <div style={{width:20,height:20,borderRadius:5,border:moraForm.mora_activa?"none":"2px solid #D1D5DB",background:moraForm.mora_activa?"#059669":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{moraForm.mora_activa&&<Check size={14} color="#fff"/>}</div>
          <div><div style={{fontSize:13,fontWeight:700,color:moraForm.mora_activa?"#059669":"#475569"}}>Aplicar recargo por atraso</div><div style={{fontSize:11,color:"#94A3B8"}}>Si está apagado, esta sección no tiene mora</div></div>
        </div>
        {moraForm.mora_activa&&<div style={{marginBottom:12}}>
          <label style={label}>Porcentaje de recargo (%)</label>
          <input type="number" value={moraForm.mora_porcentaje} onChange={e=>setMoraForm({...moraForm,mora_porcentaje:e.target.value})} placeholder="Ej: 12" style={input}/>
          <div style={{fontSize:11,color:"#94A3B8",marginTop:4}}>Se cobra este % de la mensualidad por CADA mes de atraso. Ej: 12% en una mensualidad de L 1,000 con 2 meses de atraso = L 240.</div>
        </div>}
      </div>
    </Modal>}

    {/* Modal sucursal */}
    {sucModal&&<Modal title={sucModal==="new"?"Nueva sucursal":"Editar sucursal"} onClose={()=>setSucModal(null)} onSave={guardarSuc}>
      <Field label="Nombre" value={sucForm.nombre} onChange={v=>setSucForm({...sucForm,nombre:v})} placeholder="Ej: Seeds Online, Campus Norte"/>
      <Field label="Descripción (opcional)" value={sucForm.descripcion} onChange={v=>setSucForm({...sucForm,descripcion:v})} multiline/>
    </Modal>}

    {/* Modal material */}
    {matModal&&<Modal title={matModal==="new"?"Nuevo material":"Editar material"} onClose={()=>setMatModal(null)} onSave={guardarMat}>
      <Field label="Nombre del material" value={matForm.nombre} onChange={v=>setMatForm({...matForm,nombre:v})} placeholder="Ej: Llave digital Top Notch 2"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <Field label="Precio de venta (L)" value={matForm.precio_venta} onChange={v=>setMatForm({...matForm,precio_venta:v})} type="number" placeholder="1000"/>
        <Field label="Costo real (L)" value={matForm.costo} onChange={v=>setMatForm({...matForm,costo:v})} type="number" placeholder="560"/>
      </div>
      {(matForm.precio_venta||matForm.costo)&&<div style={{background:"#ECFDF5",border:"1px solid #BBF7D0",borderRadius:8,padding:10,fontSize:13,color:"#059669",fontWeight:700}}>
        Ganancia por unidad: L {((parseFloat(matForm.precio_venta)||0)-(parseFloat(matForm.costo)||0)).toLocaleString()}
      </div>}
    </Modal>}

    {/* Modal concepto de graduación */}
    {gradModal&&<Modal title={gradModal==="new"?"Nuevo concepto de graduación":"Editar concepto"} onClose={()=>setGradModal(null)} onSave={guardarGrad}>
      <Field label="Nombre del concepto" value={gradForm.nombre} onChange={v=>setGradForm({...gradForm,nombre:v})} placeholder="Ej: Certificado, Gastos de entrega"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <Field label="Precio de venta (L)" value={gradForm.precio_venta} onChange={v=>setGradForm({...gradForm,precio_venta:v})} type="number" placeholder="300"/>
        <Field label="Costo real (L)" value={gradForm.costo} onChange={v=>setGradForm({...gradForm,costo:v})} type="number" placeholder="120"/>
      </div>
      {(gradForm.precio_venta||gradForm.costo)&&<div style={{background:"#ECFDF5",border:"1px solid #BBF7D0",borderRadius:8,padding:10,fontSize:13,color:"#059669",fontWeight:700}}>
        Ganancia: L {((parseFloat(gradForm.precio_venta)||0)-(parseFloat(gradForm.costo)||0)).toLocaleString()}
      </div>}
    </Modal>}
  </div>);
}

// ── MATERIALES (cobro + comprobante, igual que mensualidades) ──
function MaterialesPage({data,loadData,showToast,sucursalActiva}){
  const[tab,setTab]=usePestana("materiales","cobros");
  const[modal,setModal]=useState(null);
  const[imgPreview,setImgPreview]=useState(null);
  const[form,setForm]=useState({seccion_id:"",material_id:"",alumno_id:"",cantidad:"1",tipo_pago:"efectivo",mes_correspondiente:MESES[new Date().getMonth()],dia_vencimiento:"28",notas:"",pagar_ya:false});
  const[filtroSec,setFiltroSec]=useState("");
  const[compForm,setCompForm]=useState(null); // venta pendiente que se está cobrando
  const[bulkMat,setBulkMat]=useState({seccion_id:"",material_id:"",mes_correspondiente:MESES[new Date().getMonth()],dia_vencimiento:"28",alumnos:[]});

  const matsSeccion=form.seccion_id?data.materiales.filter(m=>m.seccion_id===form.seccion_id&&m.activo!==false):[];
  const alumnosSeccion=form.seccion_id?data.alumnos.filter(a=>a.seccion_id===form.seccion_id&&a.estado==="activo"):[];

  // Mostrar imagen (cobro o comprobante) de una venta
  const mostrarImagen=(v,tipo)=>{
    const al=data.alumnos.find(a=>a.id===v.alumno_id);
    const padre=al?data.padres.find(p=>p.id===al.padre_id):null;
    const sec=data.secciones.find(s=>s.id===v.seccion_id);
    const dataUrl=generarImgMaterial(v,al,padre,sec,tipo);
    setImgPreview({dataUrl,phone:padre?.telefono||"",destinatario:padre?.nombre||al?.nombre||"",numero:v.numero});
  };

  const abrir=()=>{setForm({seccion_id:"",material_id:"",alumno_id:"",cantidad:"1",tipo_pago:"efectivo",mes_correspondiente:MESES[new Date().getMonth()],dia_vencimiento:"28",notas:"",pagar_ya:false});setModal("new");};

  // Crear cobros de un material para VARIOS alumnos de una sección a la vez.
  // Se crean como cobros pendientes (luego se confirma el pago de cada uno).
  const crearCobrosMaterialSeccion = async () => {
    if(!bulkMat.material_id){showToast("Selecciona el material","error");return;}
    if(bulkMat.alumnos.length===0){showToast("Selecciona al menos un alumno","error");return;}
    try{
      const mat=data.materiales.find(m=>m.id===bulkMat.material_id);
      const pv=Number(mat.precio_venta), co=Number(mat.costo);
      let n=data.ventas_material.length;
      const nuevas=bulkMat.alumnos.map(aid=>{
        n++;
        return {id:uid(),numero:`MT-${String(n).padStart(4,"0")}`,material_id:mat.id,alumno_id:aid,seccion_id:bulkMat.seccion_id,sucursal_id:sucursalActiva,nombre_material:mat.nombre,precio_venta:pv,costo:co,ganancia:pv-co,cantidad:1,fecha_venta:new Date().toISOString().split("T")[0],mes_correspondiente:bulkMat.mes_correspondiente,dia_vencimiento:Math.min(Math.max(parseInt(bulkMat.dia_vencimiento)||28,1),31),estado:"pendiente",fecha_pago:null,tipo_pago:"efectivo",notas:""};
      });
      await db.insertMany("ventas_material",nuevas);
      await loadData();setModal(null);
      showToast(`✓ ${nuevas.length} cobros de "${mat.nombre}" creados`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  // Crear la venta: como cobro pendiente, o pagada de una vez
  const guardar=async()=>{
    if(!form.material_id){showToast("Selecciona el material","error");return;}
    if(!form.alumno_id){showToast("Selecciona el alumno","error");return;}
    try{
      const mat=data.materiales.find(m=>m.id===form.material_id);
      const cant=parseInt(form.cantidad)||1;
      const pv=Number(mat.precio_venta), co=Number(mat.costo);
      const num=`MT-${String(data.ventas_material.length+1).padStart(4,"0")}`;
      const hoy=new Date().toISOString().split("T")[0];
      const venta={id:uid(),numero:num,material_id:mat.id,alumno_id:form.alumno_id,seccion_id:form.seccion_id,sucursal_id:sucursalActiva,nombre_material:mat.nombre,precio_venta:pv*cant,costo:co*cant,ganancia:(pv-co)*cant,cantidad:cant,fecha_venta:hoy,mes_correspondiente:form.mes_correspondiente,dia_vencimiento:Math.min(Math.max(parseInt(form.dia_vencimiento)||28,1),31),estado:form.pagar_ya?"pagado":"pendiente",fecha_pago:form.pagar_ya?hoy:null,tipo_pago:form.tipo_pago,notas:form.notas};
      await db.insert("ventas_material",venta);
      await loadData();setModal(null);
      if(form.pagar_ya){setTimeout(()=>mostrarImagen(venta,"comprobante"),300);showToast(`✓ ${num} pagado — comprobante listo`);}
      else{setTimeout(()=>mostrarImagen(venta,"cobro"),300);showToast(`✓ Cobro ${num} creado`);}
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  // Confirmar pago de un cobro pendiente
  const confirmarPago=async(v,tipoPago)=>{
    try{
      const hoy=new Date().toISOString().split("T")[0];
      await db.update("ventas_material",v.id,{estado:"pagado",fecha_pago:hoy,tipo_pago:tipoPago||v.tipo_pago||"efectivo"});
      await loadData();setCompForm(null);
      const actualizada={...v,estado:"pagado",fecha_pago:hoy,tipo_pago:tipoPago||v.tipo_pago};
      setTimeout(()=>mostrarImagen(actualizada,"comprobante"),300);
      showToast("Pago confirmado ✓ — comprobante listo");
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  const anular=async(v)=>{if(!confirm("¿Anular esta venta?"))return;try{await db.update("ventas_material",v.id,{estado:"anulado"});await loadData();showToast("Anulada","error");}catch(e){showToast("Error: "+e.message,"error");}};

  const todas=data.ventas_material.filter(v=>!filtroSec||v.seccion_id===filtroSec);
  const cobros=todas.filter(v=>v.estado==="pendiente");
  const pagados=todas.filter(v=>v.estado==="pagado");
  const totVenta=pagados.reduce((s,v)=>s+Number(v.precio_venta),0);
  const totGanancia=pagados.reduce((s,v)=>s+Number(v.ganancia),0);
  const totPend=cobros.reduce((s,v)=>s+Number(v.precio_venta),0);
  const tBtn=(a)=>({padding:"10px 20px",border:"none",cursor:"pointer",fontSize:13,fontWeight:600,fontFamily:"inherit",borderBottom:a?"3px solid #D97706":"3px solid transparent",background:"transparent",color:a?"#D97706":"#64748B"});

  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
      <select value={filtroSec} onChange={e=>setFiltroSec(e.target.value)} style={{...input,width:200,cursor:"pointer"}}>
        <option value="">Todas las secciones</option>
        {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button onClick={()=>{setBulkMat({seccion_id:"",material_id:"",mes_correspondiente:MESES[new Date().getMonth()],dia_vencimiento:"28",alumnos:[]});setModal("bulkmat");}} style={btn("#7C3AED")}><Users size={15}/>Cobrar a una sección</button>
        <button onClick={abrir} style={btn("#D97706")}><Plus size={15}/>Registrar material</button>
      </div>
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:16}}>
      <div style={{...card,borderLeft:"3px solid #DC2626",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Pendiente de cobro</div><div style={{fontSize:20,fontWeight:800,color:"#DC2626"}}>L {totPend.toLocaleString()}</div></div>
      <div style={{...card,borderLeft:"3px solid #D97706",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Total cobrado</div><div style={{fontSize:20,fontWeight:800,color:"#D97706"}}>L {totVenta.toLocaleString()}</div></div>
      <div style={{...card,borderLeft:"3px solid #059669",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Ganancia cobrada</div><div style={{fontSize:20,fontWeight:800,color:"#059669"}}>L {totGanancia.toLocaleString()}</div></div>
    </div>

    <div style={{display:"flex",borderBottom:"1px solid #E2E8F0",marginBottom:16}}>
      <button onClick={()=>setTab("cobros")} style={tBtn(tab==="cobros")}>📄 Cobros pendientes ({cobros.length})</button>
      <button onClick={()=>setTab("pagados")} style={tBtn(tab==="pagados")}>✅ Pagados ({pagados.length})</button>
    </div>

    {/* COBROS PENDIENTES */}
    {tab==="cobros"&&<div style={card}>
      {cobros.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>No hay cobros de material pendientes</p>:(
        <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
          <thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["No.","Material","Alumno","Sección","Cant.","Total","Mes",""].map(h=><th key={h} style={{textAlign:["Total","Cant."].includes(h)?"right":"left",padding:"5px 6px",color:"#64748B",fontWeight:600,fontSize:11,whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
          <tbody>{[...cobros].reverse().map(v=>{const al=data.alumnos.find(a=>a.id===v.alumno_id);const sec=data.secciones.find(s=>s.id===v.seccion_id);return(<tr key={v.id} style={{borderBottom:"1px solid #F1F5F9"}}>
            <td style={{padding:"5px 6px",fontWeight:600}}>{v.numero}</td>
            <td style={{padding:"5px 6px"}}>{v.nombre_material}</td>
            <td style={{padding:"5px 6px"}}>{al?.nombre||"—"}</td>
            <td style={{padding:"5px 6px"}}>{sec?<span style={badge("#F97316")}>{sec.nombre}</span>:"—"}</td>
            <td style={{padding:"5px 6px",textAlign:"right"}}>{v.cantidad}</td>
            <td style={{padding:"5px 6px",textAlign:"right",fontWeight:700,color:"#DC2626"}}>L {Number(v.precio_venta).toLocaleString()}</td>
            <td style={{padding:"5px 6px"}}>{v.mes_correspondiente}</td>
            <td style={{padding:"5px 6px",textAlign:"right",whiteSpace:"nowrap"}}>
              <button onClick={()=>mostrarImagen(v,"cobro")} title="Enviar cobro" style={{background:"#25D366",border:"none",cursor:"pointer",padding:"3px 6px",borderRadius:4,marginRight:3}}><Phone size={12} color="#fff"/></button>
              <button onClick={()=>setCompForm({venta:v,tipo_pago:v.tipo_pago||"efectivo"})} title="Confirmar pago" style={{background:"#059669",border:"none",cursor:"pointer",padding:"3px 6px",borderRadius:4,marginRight:3}}><Check size={12} color="#fff"/></button>
              <button onClick={()=>anular(v)} style={{background:"none",border:"none",cursor:"pointer",padding:2}}><X size={13} color="#DC2626"/></button>
            </td></tr>);})}</tbody>
        </table></div>
      )}
    </div>}

    {/* PAGADOS */}
    {tab==="pagados"&&<div style={card}>
      {pagados.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>No hay materiales pagados aún</p>:(
        <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
          <thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["No.","Material","Alumno","Sección","Cant.","Venta","Ganancia","Fecha pago",""].map(h=><th key={h} style={{textAlign:["Venta","Ganancia","Cant."].includes(h)?"right":"left",padding:"5px 6px",color:"#64748B",fontWeight:600,fontSize:11,whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
          <tbody>{[...pagados].reverse().map(v=>{const al=data.alumnos.find(a=>a.id===v.alumno_id);const sec=data.secciones.find(s=>s.id===v.seccion_id);return(<tr key={v.id} style={{borderBottom:"1px solid #F1F5F9"}}>
            <td style={{padding:"5px 6px",fontWeight:600}}>{v.numero}</td>
            <td style={{padding:"5px 6px"}}>{v.nombre_material}</td>
            <td style={{padding:"5px 6px"}}>{al?.nombre||"—"}</td>
            <td style={{padding:"5px 6px"}}>{sec?<span style={badge("#F97316")}>{sec.nombre}</span>:"—"}</td>
            <td style={{padding:"5px 6px",textAlign:"right"}}>{v.cantidad}</td>
            <td style={{padding:"5px 6px",textAlign:"right",fontWeight:600}}>L {Number(v.precio_venta).toLocaleString()}</td>
            <td style={{padding:"5px 6px",textAlign:"right",fontWeight:700,color:"#059669"}}>L {Number(v.ganancia).toLocaleString()}</td>
            <td style={{padding:"5px 6px"}}>{v.fecha_pago||"—"}</td>
            <td style={{padding:"5px 6px",textAlign:"center"}}><button onClick={()=>mostrarImagen(v,"comprobante")} title="Ver/enviar comprobante" style={{background:"#059669",border:"none",cursor:"pointer",padding:"4px 8px",borderRadius:4,display:"inline-flex",alignItems:"center",gap:4,color:"#fff",fontSize:11,fontWeight:600}}><Send size={11}/>Enviar</button></td>
          </tr>);})}</tbody>
        </table></div>
      )}
    </div>}

    {/* Modal registrar */}
    {modal==="bulkmat"&&<Modal title="👥 Cobrar material a una sección" onClose={()=>setModal(null)} onSave={crearCobrosMaterialSeccion} wide>
      <div style={{background:"#F5F3FF",border:"1px solid #DDD6FE",borderRadius:8,padding:10,fontSize:12,color:"#6D28D9",marginBottom:14}}>
        Crea el cobro del mismo material (ej: una llave) a varios alumnos de la sección de una vez. Quedan como cobros pendientes; luego confirmás el pago de cada uno.
      </div>
      <div style={{display:"grid",gridTemplateColumns:window.innerWidth>500?"1fr 1fr":"1fr",gap:16}}>
        <div>
          <div style={{marginBottom:12}}><label style={label}>Sección *</label>
            <select value={bulkMat.seccion_id} onChange={e=>{const sc=data.secciones.find(s=>s.id===e.target.value);setBulkMat({...bulkMat,seccion_id:e.target.value,material_id:"",alumnos:[],dia_vencimiento:String(sc?.dia_vencimiento||28)});}} style={{...input,cursor:"pointer"}}>
              <option value="">Seleccionar</option>
              {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </div>
          <div style={{marginBottom:12}}><label style={label}>Material *</label>
            <select value={bulkMat.material_id} onChange={e=>setBulkMat({...bulkMat,material_id:e.target.value})} style={{...input,cursor:"pointer"}} disabled={!bulkMat.seccion_id}>
              <option value="">{bulkMat.seccion_id?"Seleccionar":"Elige sección primero"}</option>
              {(bulkMat.seccion_id?data.materiales.filter(m=>m.seccion_id===bulkMat.seccion_id&&m.activo!==false):[]).map(m=><option key={m.id} value={m.id}>{m.nombre} — L {Number(m.precio_venta).toLocaleString()}</option>)}
            </select>
            {bulkMat.seccion_id&&data.materiales.filter(m=>m.seccion_id===bulkMat.seccion_id).length===0&&<div style={{fontSize:11,color:"#DC2626",marginTop:4}}>Esta sección no tiene materiales. Agrégalos en "Configuración".</div>}
          </div>
          <div style={{marginBottom:12}}><label style={label}>Mes</label>
            <select value={bulkMat.mes_correspondiente} onChange={e=>setBulkMat({...bulkMat,mes_correspondiente:e.target.value})} style={{...input,cursor:"pointer"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select>
          </div>
          <div style={{marginBottom:12}}><label style={label}>Día de vencimiento del cobro</label>
            <select value={bulkMat.dia_vencimiento} onChange={e=>setBulkMat({...bulkMat,dia_vencimiento:e.target.value})} style={{...input,cursor:"pointer"}}>{Array.from({length:31},(_,i)=>i+1).map(d=><option key={d} value={String(d)}>Día {d}</option>)}</select>
          </div>
        </div>
        <div>
          {bulkMat.seccion_id&&(()=>{
            const als=data.alumnos.filter(a=>a.seccion_id===bulkMat.seccion_id&&a.estado==="activo");
            if(als.length===0)return<div style={{background:"#F8FAFC",borderRadius:8,padding:20,textAlign:"center",color:"#94A3B8",fontSize:13}}>No hay alumnos activos en esta sección</div>;
            const todosSel=bulkMat.alumnos.length===als.length;
            return(<div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <label style={{...label,margin:0}}>Alumnos ({bulkMat.alumnos.length}/{als.length})</label>
                <button onClick={()=>setBulkMat({...bulkMat,alumnos:todosSel?[]:als.map(a=>a.id)})} style={{...btnO,padding:"4px 10px",fontSize:11}}>{todosSel?"Ninguno":"Todos"}</button>
              </div>
              <div style={{maxHeight:220,overflowY:"auto",border:"1px solid #E2E8F0",borderRadius:8,padding:6}}>
                {als.map(a=>{const sel=bulkMat.alumnos.includes(a.id);return(
                  <div key={a.id} onClick={()=>{const arr=sel?bulkMat.alumnos.filter(x=>x!==a.id):[...bulkMat.alumnos,a.id];setBulkMat({...bulkMat,alumnos:arr});}} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 8px",borderRadius:6,cursor:"pointer",background:sel?"#F5F3FF":"transparent"}}>
                    <div style={{width:18,height:18,borderRadius:4,border:sel?"none":"2px solid #D1D5DB",background:sel?"#7C3AED":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{sel&&<Check size={12} color="#fff"/>}</div>
                    <span style={{fontSize:13}}>{a.nombre}</span>
                  </div>);})}
              </div>
              {bulkMat.material_id&&bulkMat.alumnos.length>0&&(()=>{const mat=data.materiales.find(m=>m.id===bulkMat.material_id);const tot=Number(mat?.precio_venta)*bulkMat.alumnos.length;return(
                <div style={{marginTop:10,padding:10,background:"#ECFDF5",border:"1px solid #BBF7D0",borderRadius:8,fontSize:13}}>
                  <div style={{fontWeight:700,color:"#166534"}}>{bulkMat.alumnos.length} cobros de "{mat?.nombre}"</div>
                  <div style={{color:"#059669"}}>Total a cobrar: <strong>L {tot.toLocaleString()}</strong></div>
                </div>);})()}
            </div>);
          })()}
          {!bulkMat.seccion_id&&<div style={{background:"#F8FAFC",borderRadius:8,padding:20,textAlign:"center",color:"#94A3B8",fontSize:13}}>Selecciona una sección</div>}
        </div>
      </div>
    </Modal>}

    {modal==="new"&&<Modal title="📦 Registrar material" onClose={()=>setModal(null)} onSave={guardar} wide>
      <div style={{display:"grid",gridTemplateColumns:window.innerWidth>500?"1fr 1fr":"1fr",gap:16}}>
        <div>
          <div style={{marginBottom:12}}><label style={label}>Sección *</label>
            <select value={form.seccion_id} onChange={e=>{const sc=data.secciones.find(s=>s.id===e.target.value);setForm({...form,seccion_id:e.target.value,material_id:"",alumno_id:"",dia_vencimiento:String(sc?.dia_vencimiento||28)});}} style={{...input,cursor:"pointer"}}>
              <option value="">Seleccionar</option>
              {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </div>
          <div style={{marginBottom:12}}><label style={label}>Material *</label>
            <select value={form.material_id} onChange={e=>setForm({...form,material_id:e.target.value})} style={{...input,cursor:"pointer"}} disabled={!form.seccion_id}>
              <option value="">{form.seccion_id?"Seleccionar":"Elige sección primero"}</option>
              {matsSeccion.map(m=><option key={m.id} value={m.id}>{m.nombre} — L {Number(m.precio_venta).toLocaleString()}</option>)}
            </select>
            {form.seccion_id&&matsSeccion.length===0&&<div style={{fontSize:11,color:"#DC2626",marginTop:4}}>Esta sección no tiene materiales. Agrégalos en "Configuración".</div>}
          </div>
          <div style={{marginBottom:12}}><label style={label}>Alumno *</label>
            <select value={form.alumno_id} onChange={e=>setForm({...form,alumno_id:e.target.value})} style={{...input,cursor:"pointer"}} disabled={!form.seccion_id}>
              <option value="">{form.seccion_id?"Seleccionar":"Elige sección primero"}</option>
              {alumnosSeccion.map(a=><option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
          </div>
        </div>
        <div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <Field label="Cantidad" value={form.cantidad} onChange={v=>setForm({...form,cantidad:v})} type="number"/>
            <div style={{marginBottom:12}}><label style={label}>Mes</label><select value={form.mes_correspondiente} onChange={e=>setForm({...form,mes_correspondiente:e.target.value})} style={{...input,cursor:"pointer"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select></div>
          </div>
          {!form.pagar_ya&&<div style={{marginBottom:12}}><label style={label}>Día de vencimiento del cobro</label>
            <select value={form.dia_vencimiento} onChange={e=>setForm({...form,dia_vencimiento:e.target.value})} style={{...input,cursor:"pointer"}}>{Array.from({length:31},(_,i)=>i+1).map(d=><option key={d} value={String(d)}>Día {d}</option>)}</select>
            <div style={{fontSize:11,color:"#94A3B8",marginTop:4}}>Fecha límite que aparece en la factura de cobro.</div>
          </div>}
          <div onClick={()=>setForm({...form,pagar_ya:!form.pagar_ya})} style={{padding:"10px 12px",borderRadius:8,cursor:"pointer",border:form.pagar_ya?"2px solid #059669":"1px solid #D1D5DB",background:form.pagar_ya?"#ECFDF5":"#fff",display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
            <div style={{width:20,height:20,borderRadius:5,border:form.pagar_ya?"none":"2px solid #D1D5DB",background:form.pagar_ya?"#059669":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{form.pagar_ya&&<Check size={14} color="#fff"/>}</div>
            <div><div style={{fontSize:13,fontWeight:700,color:form.pagar_ya?"#059669":"#475569"}}>Ya está pagado</div><div style={{fontSize:11,color:"#94A3B8"}}>{form.pagar_ya?"Se genera el comprobante de una vez":"Se crea como cobro pendiente"}</div></div>
          </div>
          {form.pagar_ya&&<div style={{marginBottom:12}}><label style={label}>Tipo de pago</label><select value={form.tipo_pago} onChange={e=>setForm({...form,tipo_pago:e.target.value})} style={{...input,cursor:"pointer"}}>{TIPOS_PAGO.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></div>}
          {form.material_id&&(()=>{const mat=data.materiales.find(m=>m.id===form.material_id);const cant=parseInt(form.cantidad)||1;const pv=Number(mat?.precio_venta)*cant;const g=(Number(mat?.precio_venta)-Number(mat?.costo))*cant;return(
            <div style={{background:"#ECFDF5",border:"1px solid #BBF7D0",borderRadius:8,padding:12,fontSize:13}}>
              <div style={{color:"#166534",fontWeight:700,marginBottom:4}}>Resumen</div>
              <div>Total a cobrar: <strong>L {pv.toLocaleString()}</strong></div>
              <div style={{color:"#059669"}}>Tu ganancia: <strong>L {g.toLocaleString()}</strong></div>
            </div>);})()}
        </div>
      </div>
    </Modal>}

    {/* Modal confirmar pago de un cobro pendiente */}
    {compForm&&<Modal title="✅ Confirmar pago de material" onClose={()=>setCompForm(null)} onSave={()=>confirmarPago(compForm.venta,compForm.tipo_pago)}>
      {(()=>{const v=compForm.venta;const al=data.alumnos.find(a=>a.id===v.alumno_id);return(
        <div style={{background:"#F0FDF4",borderRadius:8,padding:12,marginBottom:12,fontSize:13,border:"1px solid #BBF7D0"}}>
          <div style={{fontWeight:700,color:"#166534",marginBottom:4}}>✓ {v.numero}</div>
          <div><strong>Material:</strong> {v.nombre_material} ×{v.cantidad}</div>
          <div><strong>Alumno:</strong> {al?.nombre}</div>
          <div><strong>Total:</strong> L {Number(v.precio_venta).toLocaleString()}</div>
        </div>);})()}
      <div style={{marginBottom:12}}><label style={label}>Tipo de pago</label>
        <select value={compForm.tipo_pago} onChange={e=>setCompForm({...compForm,tipo_pago:e.target.value})} style={{...input,cursor:"pointer"}}>{TIPOS_PAGO.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select>
      </div>
    </Modal>}

    {imgPreview&&<ImgPreviewModal img={imgPreview} onClose={()=>setImgPreview(null)}/>}
  </div>);
}


// ── GRADUACIÓN (certificados + entrega, cobro con varios conceptos juntos) ──
function GraduacionPage({data,loadData,showToast,sucursalActiva}){
  const[tab,setTab]=usePestana("graduacion","cobros");
  const[modal,setModal]=useState(null);
  const[imgPreview,setImgPreview]=useState(null);
  const[filtroSec,setFiltroSec]=useState("");
  const[compForm,setCompForm]=useState(null);
  const[pdfListo,setPdfListo]=useState(null);const[generandoPdf,setGenerandoPdf]=useState(false);
  const abrirPdf=async(html,nombre)=>{if(generandoPdf)return;setGenerandoPdf(true);showToast("Generando PDF…");try{setPdfListo(await htmlAPdf(html,nombre));}catch(e){showToast("No se pudo generar el PDF: "+e.message,"error");}finally{setGenerandoPdf(false);}};
  const[gastoForm,setGastoForm]=useState(null); // gasto del evento de graduación
  // form individual: sección, alumno, conceptos seleccionados, mes, vencimiento
  const[form,setForm]=useState({seccion_id:"",alumno_id:"",conceptos:[],mes_correspondiente:MESES[new Date().getMonth()],dia_vencimiento:"28",tipo_pago:"efectivo",notas:"",pagar_ya:false});
  // bulk: sección, conceptos, mes, vencimiento, alumnos
  const[bulk,setBulk]=useState({seccion_id:"",conceptos:[],mes_correspondiente:MESES[new Date().getMonth()],dia_vencimiento:"28",alumnos:[]});

  const conceptosSeccion=(secId)=>data.conceptos_graduacion.filter(cg=>cg.seccion_id===secId&&cg.activo!==false);
  const alumnosSeccion=form.seccion_id?data.alumnos.filter(a=>a.seccion_id===form.seccion_id&&a.estado==="activo"):[];

  const mostrarImagen=(v,tipo)=>{
    const al=data.alumnos.find(a=>a.id===v.alumno_id);
    const padre=al?data.padres.find(p=>p.id===al.padre_id):null;
    const sec=data.secciones.find(s=>s.id===v.seccion_id);
    const dataUrl=generarImgGraduacion(v,al,padre,sec,tipo);
    setImgPreview({dataUrl,phone:padre?.telefono||"",destinatario:padre?.nombre||al?.nombre||"",numero:v.numero});
  };

  const abrir=()=>{setForm({seccion_id:"",alumno_id:"",conceptos:[],mes_correspondiente:MESES[new Date().getMonth()],dia_vencimiento:"28",tipo_pago:"efectivo",notas:"",pagar_ya:false});setModal("new");};
  const abrirBulk=()=>{setBulk({seccion_id:"",conceptos:[],mes_correspondiente:MESES[new Date().getMonth()],dia_vencimiento:"28",alumnos:[]});setModal("bulk");};

  // Construye el detalle y totales a partir de una lista de ids de conceptos
  const armarDetalle=(ids)=>{
    const items=ids.map(cid=>data.conceptos_graduacion.find(c=>c.id===cid)).filter(Boolean);
    const detalle=items.map(c=>({nombre:c.nombre,precio_venta:Number(c.precio_venta),costo:Number(c.costo)}));
    const precio=detalle.reduce((s,d)=>s+d.precio_venta,0);
    const costo=detalle.reduce((s,d)=>s+d.costo,0);
    return {detalle,precio,costo,ganancia:precio-costo};
  };

  // Crear cobro individual (uno o varios conceptos juntos)
  const guardar=async()=>{
    if(!form.alumno_id){showToast("Selecciona el alumno","error");return;}
    if(form.conceptos.length===0){showToast("Selecciona al menos un concepto","error");return;}
    try{
      const {detalle,precio,costo,ganancia}=armarDetalle(form.conceptos);
      const num=`GR-${String(data.cobros_graduacion.length+1).padStart(4,"0")}`;
      const hoy=new Date().toISOString().split("T")[0];
      const cobro={id:uid(),numero:num,alumno_id:form.alumno_id,seccion_id:form.seccion_id,sucursal_id:sucursalActiva,mes_correspondiente:form.mes_correspondiente,dia_vencimiento:Math.min(Math.max(parseInt(form.dia_vencimiento)||28,1),31),fecha_venta:hoy,precio_venta:precio,costo,ganancia,detalle,estado:form.pagar_ya?"pagado":"pendiente",fecha_pago:form.pagar_ya?hoy:null,tipo_pago:form.tipo_pago,notas:form.notas};
      await db.insert("cobros_graduacion",cobro);
      await loadData();setModal(null);
      if(form.pagar_ya){setTimeout(()=>mostrarImagen(cobro,"comprobante"),300);showToast(`✓ ${num} pagado — comprobante listo`);}
      else{setTimeout(()=>mostrarImagen(cobro,"cobro"),300);showToast(`✓ Cobro ${num} creado`);}
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  // Crear cobros de graduación para VARIOS alumnos de una sección
  const crearBulk=async()=>{
    if(bulk.conceptos.length===0){showToast("Selecciona al menos un concepto","error");return;}
    if(bulk.alumnos.length===0){showToast("Selecciona al menos un alumno","error");return;}
    try{
      const {detalle,precio,costo,ganancia}=armarDetalle(bulk.conceptos);
      let n=data.cobros_graduacion.length;
      const hoy=new Date().toISOString().split("T")[0];
      const nuevas=bulk.alumnos.map(aid=>{n++;return {id:uid(),numero:`GR-${String(n).padStart(4,"0")}`,alumno_id:aid,seccion_id:bulk.seccion_id,sucursal_id:sucursalActiva,mes_correspondiente:bulk.mes_correspondiente,dia_vencimiento:Math.min(Math.max(parseInt(bulk.dia_vencimiento)||28,1),31),fecha_venta:hoy,precio_venta:precio,costo,ganancia,detalle,estado:"pendiente",fecha_pago:null,tipo_pago:"efectivo",notas:""};});
      await db.insertMany("cobros_graduacion",nuevas);
      await loadData();setModal(null);
      showToast(`✓ ${nuevas.length} cobros de graduación creados`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  // Confirmar pago: cf = {venta, tipo_pago, modo, monto}
  // modo "completo" = paga el total; "abono" = parcial, queda saldo;
  // modo "final" = parcial pero se salda (trato especial, ya no debe nada)
  const confirmarPago=async(cf)=>{
    try{
      const v=cf.venta;
      const hoy=new Date().toISOString().split("T")[0];
      const precio=Number(v.precio_venta)||0;
      const yaAbonado=Number(v.abonado)||0;
      const modo=cf.modo||"completo";
      let nuevoAbonado, nuevoEstado, montoEstePago;
      if(modo==="completo"){
        montoEstePago=precio-yaAbonado;       // lo que falta para completar
        nuevoAbonado=precio;
        nuevoEstado="pagado";
      } else {
        const abono=Number(cf.monto)||0;
        if(abono<=0){showToast("Ingresa el monto del abono","error");return;}
        montoEstePago=abono;
        nuevoAbonado=yaAbonado+abono;
        if(modo==="final"){
          // Trato especial: se salda con lo que pagó (ya no debe el resto)
          nuevoEstado="pagado";
        } else {
          // Abono normal: si ya cubrió el precio, pagado; si no, queda abonado (parcial)
          nuevoEstado = nuevoAbonado>=precio ? "pagado" : "abonado";
        }
      }
      await db.update("cobros_graduacion",v.id,{estado:nuevoEstado,abonado:nuevoAbonado,fecha_pago:hoy,tipo_pago:cf.tipo_pago||v.tipo_pago||"efectivo"});
      await loadData();setCompForm(null);
      const actualizada={...v,estado:nuevoEstado,abonado:nuevoAbonado,fecha_pago:hoy,tipo_pago:cf.tipo_pago||v.tipo_pago};
      setTimeout(()=>mostrarImagen(actualizada,"comprobante"),300);
      const saldo=precio-nuevoAbonado;
      if(nuevoEstado==="abonado") showToast(`Abono de L ${montoEstePago.toLocaleString()} registrado · saldo L ${saldo.toLocaleString()}`);
      else showToast(`Pago confirmado ✓ (L ${montoEstePago.toLocaleString()})`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };

  const anular=async(v)=>{if(!confirm("¿Anular este cobro de graduación?"))return;try{await db.update("cobros_graduacion",v.id,{estado:"anulado"});await loadData();showToast("Anulado","error");}catch(e){showToast("Error: "+e.message,"error");}};

  // ── Gastos del evento (fondo del evento) ──
  const abrirGasto=()=>setGastoForm({descripcion:"",monto:"",comentario:"",fecha:new Date().toISOString().split("T")[0],seccion_id:"",mes_correspondiente:""});
  const guardarGasto=async()=>{
    if(!gastoForm.descripcion.trim()){showToast("¿En qué se gastó?","error");return;}
    if(!(parseFloat(gastoForm.monto)>0)){showToast("Ingresa el monto","error");return;}
    try{
      await db.insert("gastos_graduacion",{id:uid(),descripcion:gastoForm.descripcion.trim(),monto:parseFloat(gastoForm.monto),comentario:gastoForm.comentario||"",fecha:gastoForm.fecha,seccion_id:gastoForm.seccion_id||null,sucursal_id:sucursalActiva,mes_correspondiente:gastoForm.mes_correspondiente||null});
      await loadData();setGastoForm(null);showToast("✓ Gasto del evento registrado");
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const cambiarMesGasto=async(g,mes)=>{try{await db.update("gastos_graduacion",g.id,{mes_correspondiente:mes||null});await loadData();showToast(mes?`✓ Gasto asignado a ${mes}`:"✓ Gasto según su fecha");}catch(e){showToast("Error: "+e.message,"error");}};
  const eliminarGasto=async(id)=>{if(!confirm("¿Eliminar este gasto del evento?"))return;try{await db.remove("gastos_graduacion",id);await loadData();showToast("Eliminado","error");}catch(e){showToast("Error: "+e.message,"error");}};

  const todas=data.cobros_graduacion.filter(v=>!filtroSec||v.seccion_id===filtroSec);
  // Pendientes = sin pagar + abonados (aún deben saldo). Pagados = saldados por completo.
  const saldoDe=(v)=>(Number(v.precio_venta)||0)-(Number(v.abonado)||0);
  const cobros=todas.filter(v=>v.estado==="pendiente"||v.estado==="abonado");
  const pagados=todas.filter(v=>v.estado==="pagado");
  // Total cobrado = lo realmente recibido (abonos incluidos, de pagados y abonados)
  const totVenta=[...pagados,...todas.filter(v=>v.estado==="abonado")].reduce((s,v)=>s+gradRecibido(v),0);
  const totGanancia=[...pagados,...todas.filter(v=>v.estado==="abonado")].reduce((s,v)=>s+gradGananciaReal(v),0);
  // Pendiente de cobro = suma de saldos sin pagar
  const totPend=cobros.reduce((s,v)=>s+saldoDe(v),0);

  // ── Fondo del evento (global: todas las secciones de esta sucursal, sin importar el filtro) ──
  // Saldo disponible = todo lo recibido de graduación; restante = lo que queda después de los gastos reales (= ganancia).
  const gradGlobal=data.cobros_graduacion.filter(v=>v.estado==="pagado"||v.estado==="abonado");
  const dispEvento=gradGlobal.reduce((s,v)=>s+gradRecibido(v),0);
  const gastosEvento=data.gastos_graduacion||[];
  const gastadoEvento=gastosEvento.reduce((s,g)=>s+(Number(g.monto)||0),0);
  const restanteEvento=dispEvento-gastadoEvento;
  // Gastos del evento que corresponden al filtro actual (todas o una sección)
  const gastosFiltro=filtroSec?gastosEvento.filter(g=>g.seccion_id===filtroSec):gastosEvento;
  const gastadoFiltro=gastosFiltro.reduce((s,g)=>s+(Number(g.monto)||0),0);
  // Ganancia real = lo cobrado menos lo que realmente se gastó en el evento
  const ganNeta=totVenta-gastadoFiltro;
  const fmtL=(n)=>Number(n||0).toLocaleString("es-HN",{maximumFractionDigits:2});

  // Resumen por mes + explicación del evento (lo usan el reporte de gastos y el informe de graduación)
  const armarResumenEvento=(L,esc)=>{
    // Resumen por mes: lo cobrado (mes en que entró) vs lo gastado (mes del evento al que corresponde)
    const porMes={};
    gradGlobal.forEach(v=>{const k=mesIngreso(v)||"Sin mes";(porMes[k]=porMes[k]||{c:0,g:0}).c+=gradRecibido(v);});
    gastosEvento.forEach(g=>{const k=mesGasto(g)||"Sin mes";(porMes[k]=porMes[k]||{c:0,g:0}).g+=Number(g.monto)||0;});
    const mesesRes=[...MESES,"Sin mes"].filter(m=>porMes[m]).map(m=>({mes:m,...porMes[m],r:porMes[m].c-porMes[m].g}));
    const pendEvento=data.cobros_graduacion.filter(v=>v.estado==="pendiente"||v.estado==="abonado").reduce((s,v)=>s+((Number(v.precio_venta)||0)-gradRecibido(v)),0);
    const filasMes=mesesRes.map(x=>`<tr><td>${esc(x.mes)}</td><td class="r">${L(x.c)}</td><td class="r">${x.g?`(${L(x.g)})`:"—"}</td><td class="r" style="font-weight:700;color:${x.r>=0?"#065F46":"#991B1B"}">${x.r>=0?L(x.r):`(${L(Math.abs(x.r))})`}</td></tr>`).join("");
    const conCobro=mesesRes.filter(x=>x.r>0).map(x=>x.mes), enContra=mesesRes.filter(x=>x.r<0);
    const lista=(arr)=>arr.length<=1?arr.join(""):arr.slice(0,-1).join(", ")+" y "+arr[arr.length-1];
    const explicacion=[
      `Los ingresos de graduación se registran en el mes en que se cobraron y los gastos en el mes del evento al que corresponden.`,
      ...enContra.map(x=>`En ${esc(x.mes)} los gastos del evento (${L(x.g)}) superaron lo cobrado de graduación en ese mes (${L(x.c)}) por ${L(Math.abs(x.r))}. Esa diferencia se cubrió con otros ingresos de la escuela (mensualidades) de ese mes.`),
      enContra.length&&conCobro.length?`No representa una pérdida del evento: la mayor parte de la graduación se cobró en ${esc(lista(conCobro))}, donde aparece como ingreso sin costo, y ese dinero se utilizó en esos meses.`:"",
      `Resultado del evento: se cobró ${L(dispEvento)} y se gastó ${L(gastadoEvento)}, con una ${restanteEvento>=0?"ganancia":"pérdida"} real de ${L(Math.abs(restanteEvento))}.`,
      pendEvento>0?`Quedan ${L(pendEvento)} pendientes de cobro de graduación. Como los gastos del evento ya están pagados, lo que se cobre se registra como ingreso del mes en que se reciba${enContra.length?" y compensa lo que se cubrió con mensualidades":""}.`:""
    ].filter(Boolean).map(t=>`<p>${t}</p>`).join("");
    return {mesesRes,filasMes,explicacion,pendEvento};
  };
  // Reporte PDF de gastos del evento (saldo disponible / gastado / restante + detalle)
  const reporteGastosPDF=()=>{
    const L=(n)=>`L ${Number(n||0).toLocaleString("es-HN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
    const esc=(t)=>String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const hoy=new Date().toLocaleDateString("es-HN",{year:"numeric",month:"long",day:"numeric"});
    const {filasMes,explicacion}=armarResumenEvento(L,esc);
    const sucNombre=data.sucursales.find(s=>s.id===sucursalActiva)?.nombre||"";
    const filas=[...gastosEvento].sort((a,b)=>String(a.fecha||"").localeCompare(String(b.fecha||""))).map(g=>{
      const sec=g.seccion_id?data.secciones.find(s=>s.id===g.seccion_id):null;
      return `<tr><td>${g.fecha||"—"}</td><td>${esc(mesGasto(g)||"—")}</td><td>${esc(g.descripcion||"—")}${sec?` <span style="color:#000000;font-size:11px">· ${esc(sec.nombre)}</span>`:""}</td><td>${esc(g.comentario||"—")}</td><td style="text-align:right;white-space:nowrap">${L(g.monto)}</td></tr>`;
    }).join("");
    const html=`<!DOCTYPE html><html><head><meta charset="utf-8">${LINK_FUENTES}<title>Reporte del evento — Graduación</title>
      <style>
        @page { size: letter portrait; margin: 15mm; }
        *{margin:0;padding:0;box-sizing:border-box;font-family:'IBM Plex Sans',Arial,sans-serif}${CSS_CIFRAS}
        body{color:#000000}
        .head{display:flex;align-items:center;gap:18px;border-bottom:3px solid #000000;padding-bottom:14px;margin-bottom:18px}
        .head h1{font-size:21px;color:#000000}
        .head p{font-size:12px;color:#555555;margin-top:3px}
        .tot{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:18px}
        .box{flex:1;min-width:150px;border:1px solid #000000;border-radius:4px;padding:14px;text-align:center}
        .box .l{font-size:11px;opacity:.9}
        .box .v{font-size:22px;font-weight:800;margin-top:3px}
        table{width:100%;border-collapse:collapse;font-size:12.5px}
        th{background:#FFFFFF;text-align:left;padding:8px 10px;font-size:11px;color:#000000}
        th.r,td.r{text-align:right}
        td{padding:7px 10px;border-bottom:1px solid #FFFFFF;vertical-align:top}
        tfoot td{font-weight:800;border-top:2px solid #E5E5E5;padding-top:10px}
        h2{font-size:14px;color:#000000;margin:20px 0 8px}
        .nota{background:#FFFFFF;border-left:3px solid #000000;border-radius:6px;padding:12px 14px;font-size:12px;line-height:1.55;color:#000000}
        .nota p+p{margin-top:6px}
        .foot{margin-top:26px;text-align:center;font-size:11px;color:#888888;border-top:1px solid #F2F2F2;padding-top:12px}
      </style></head><body>
      <div class="head">
        <div style="width:96px;height:96px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#F2F2F2;border-radius:14px"><img src="${LOGO_SEEDS}" alt="Seeds" style="max-width:100%;max-height:100%;object-fit:contain"/></div>
        <div>
          <h1>Seeds English School</h1>
          <p>Jesús de Otoro, Intibucá, Honduras</p>
          <p style="margin-top:8px;font-size:16px;font-weight:700;color:#000000">Reporte del evento de graduación${sucNombre?` · ${esc(sucNombre)}`:""}</p>
          <p>Generado el ${hoy}</p>
        </div>
      </div>
      <div class="tot">
        <div class="box" style="background:#FFFFFF;color:#000000"><div class="l">Total cobrado de graduación</div><div class="v">${L(dispEvento)}</div></div>
        <div class="box" style="background:#FFFFFF;color:#B91C1C"><div class="l">Total gastado en el evento</div><div class="v">${L(gastadoEvento)}</div></div>
        <div class="box" style="background:${restanteEvento>=0?"#FFFFFF":"#FFFFFF"};color:${restanteEvento>=0?"#15803D":"#B91C1C"}"><div class="l">${restanteEvento>=0?"Ganancia real del evento":"Pérdida del evento"}</div><div class="v">${L(Math.abs(restanteEvento))}</div></div>
      </div>
      <h2>Resumen por mes</h2>
      <table>
        <thead><tr><th>Mes</th><th class="r">Cobrado de graduación</th><th class="r">Gastos del evento</th><th class="r">Resultado del mes</th></tr></thead>
        <tbody>${filasMes}</tbody>
        <tfoot><tr><td>Total del evento</td><td class="r">${L(dispEvento)}</td><td class="r">(${L(gastadoEvento)})</td><td class="r">${restanteEvento>=0?L(restanteEvento):`(${L(Math.abs(restanteEvento))})`}</td></tr></tfoot>
      </table>
      <h2>Explicación</h2>
      <div class="nota">${explicacion}</div>
      <h2>Detalle de gastos del evento</h2>
      <table>
        <thead><tr><th>Fecha de pago</th><th>Mes del evento</th><th>En qué se gastó</th><th>Dónde / cómo se compró</th><th class="r">Monto</th></tr></thead>
        <tbody>${filas||`<tr><td colspan="5" style="text-align:center;color:#888888;padding:18px">Aún no hay gastos registrados</td></tr>`}</tbody>
        <tfoot><tr><td colspan="4">Total gastado</td><td class="r">${L(gastadoEvento)}</td></tr></tfoot>
      </table>
      <div class="foot">Seeds English School — Área Administrativa</div>
      </body></html>`;
    abrirPdf(html,"Reporte de gastos del evento de graduación");
  };
  const tBtn=(a)=>({padding:"10px 20px",border:"none",cursor:"pointer",fontSize:13,fontWeight:600,fontFamily:"inherit",borderBottom:a?"3px solid #7C3AED":"3px solid transparent",background:"transparent",color:a?"#7C3AED":"#64748B"});

  // Informe completo de graduación (todas las secciones): resumen, secciones, alumnos, gastos y explicación
  const informeGraduacionPDF=()=>{
    const L=(n)=>`L ${Number(n||0).toLocaleString("es-HN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
    const esc=(t)=>String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const hoy=new Date().toLocaleDateString("es-HN",{year:"numeric",month:"long",day:"numeric"});
    const sucNombre=data.sucursales.find(s=>s.id===sucursalActiva)?.nombre||"";
    const {filasMes,explicacion,pendEvento}=armarResumenEvento(L,esc);
    const vigentes=data.cobros_graduacion.filter(v=>v.estado!=="anulado");
    const totalACobrar=vigentes.reduce((s,v)=>s+(Number(v.precio_venta)||0),0);
    const nPag=vigentes.filter(v=>v.estado==="pagado").length, nAb=vigentes.filter(v=>v.estado==="abonado").length, nPend=vigentes.filter(v=>v.estado==="pendiente").length;
    const pctCob=totalACobrar>0?Math.round(dispEvento/totalACobrar*100):0;
    const neg=(n)=>n>=0?L(n):`(${L(Math.abs(n))})`;
    const nomAl=(id)=>data.alumnos.find(a=>a.id===id)?.nombre||"—";
    const fCorta=(f)=>f?String(f).split("-").reverse().join("/"):"—";
    const nomSec=(id)=>data.secciones.find(s=>s.id===id)?.nombre||"Sin sección";
    // Por sección
    const secIds=[...new Set(vigentes.map(v=>v.seccion_id||""))];
    const secs=secIds.map(id=>{const vs=vigentes.filter(v=>(v.seccion_id||"")===id);return{id,nombre:nomSec(id),vs,n:vs.length,pag:vs.filter(v=>v.estado==="pagado").length,total:vs.reduce((s,v)=>s+(Number(v.precio_venta)||0),0),cob:vs.reduce((s,v)=>s+gradRecibido(v),0)};}).sort((a,b)=>a.nombre.localeCompare(b.nombre));
    const gastosGenerales=gastosEvento.filter(g=>!g.seccion_id).reduce((s,g)=>s+(Number(g.monto)||0),0);
    const filasSec=secs.map(x=>`<tr><td>${esc(x.nombre)}</td><td class="c">${x.n}</td><td class="c">${x.pag}/${x.n}</td><td class="r">${L(x.total)}</td><td class="r">${L(x.cob)}</td><td class="r" style="color:#B91C1C">${L(x.total-x.cob)}</td></tr>`).join("");
    const estadoTxt=(v)=>v.estado==="pagado"?`<span class="ok">Pagado</span>`:v.estado==="abonado"?`<span class="ab">Abonado</span>`:`<span class="pe">Pendiente</span>`;
    const tablasAlumnos=secs.map(x=>`<h3>${esc(x.nombre)} <span>· ${x.n} ${x.n===1?"alumno":"alumnos"}</span></h3>
      <table><thead><tr><th>No.</th><th>Alumno</th><th>Conceptos</th><th>Estado</th><th>Fecha de pago</th><th class="r">Precio</th><th class="r">Pagado</th><th class="r">Saldo</th></tr></thead>
      <tbody>${[...x.vs].sort((a,b)=>nomAl(a.alumno_id).localeCompare(nomAl(b.alumno_id))).map(v=>{const det=Array.isArray(v.detalle)?v.detalle.map(d=>d.nombre).join(" + "):"";const rec=gradRecibido(v);const sal=(Number(v.precio_venta)||0)-rec;return `<tr><td>${esc(v.numero||"")}</td><td>${esc(nomAl(v.alumno_id))}</td><td class="sm">${esc(det||"—")}</td><td>${estadoTxt(v)}</td><td>${v.estado==="pendiente"?"—":fCorta(v.fecha_pago)}</td><td class="r">${L(v.precio_venta)}</td><td class="r">${L(rec)}</td><td class="r">${sal>0?L(sal):"—"}</td></tr>`;}).join("")}</tbody>
      <tfoot><tr><td colspan="5">Subtotal ${esc(x.nombre)}</td><td class="r">${L(x.total)}</td><td class="r">${L(x.cob)}</td><td class="r">${L(x.total-x.cob)}</td></tr></tfoot></table>`).join("");
    const filasGastos=[...gastosEvento].sort((a,b)=>String(a.fecha||"").localeCompare(String(b.fecha||""))).map(g=>`<tr><td>${fCorta(g.fecha)}</td><td>${esc(mesGasto(g)||"—")}</td><td>${esc(g.descripcion||"—")}</td><td>${esc(g.seccion_id?nomSec(g.seccion_id):"Todo el evento")}</td><td class="sm">${esc(g.comentario||"—")}</td><td class="r">${L(g.monto)}</td></tr>`).join("");
    const proyectada=totalACobrar-gastadoEvento;
    const html=`<!DOCTYPE html><html><head><meta charset="utf-8">${LINK_FUENTES}<title>Informe de graduación</title>
      <style>
        @page { size: letter portrait; margin: 14mm; }
        *{margin:0;padding:0;box-sizing:border-box;font-family:'IBM Plex Sans',Arial,sans-serif}${CSS_CIFRAS}
        body{color:#000000;font-size:12px}
        .head{display:flex;align-items:center;gap:18px;border-bottom:3px solid #000000;padding-bottom:14px;margin-bottom:16px}
        .head h1{font-size:21px;color:#000000}
        .head p{font-size:12px;color:#555555;margin-top:3px}
        .kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:6px}
        .k{border:1px solid #000000;border-radius:4px;padding:11px 12px}
        .k .l{font-size:10.5px;opacity:.85}
        .k .v{font-size:19px;font-weight:800;margin-top:2px}
        .k .s{font-size:10px;opacity:.75;margin-top:2px}
        h2{font-size:14.5px;color:#000000;margin:20px 0 8px;padding-bottom:4px;border-bottom:1px solid #E5E5E5}
        h3{font-size:12.5px;color:#000000;margin:14px 0 6px}
        h3 span{font-weight:400;color:#555555}
        table{width:100%;border-collapse:collapse;font-size:11.5px}
        th{background:#FFFFFF;text-align:left;padding:6px 8px;font-size:10.5px;color:#000000}
        td{padding:5px 8px;border-bottom:1px solid #FFFFFF;vertical-align:top}
        th.r,td.r{text-align:right;white-space:nowrap}
        th.c,td.c{text-align:center}
        td.sm{font-size:10.5px;color:#555555}
        tfoot td{font-weight:800;border-top:2px solid #E5E5E5;padding-top:7px}
        .ok{color:#15803D;font-weight:700}.ab{color:#000000;font-weight:700}.pe{color:#B91C1C;font-weight:700}
        .nota{background:#FFFFFF;border-left:3px solid #000000;border-radius:6px;padding:11px 13px;line-height:1.55;color:#000000}
        .nota p+p{margin-top:6px}
        .sec{page-break-inside:avoid}
        .foot{margin-top:24px;text-align:center;font-size:10.5px;color:#888888;border-top:1px solid #F2F2F2;padding-top:10px}
      </style></head><body>
      <div class="head">
        <div style="width:90px;height:90px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#F2F2F2;border-radius:14px"><img src="${LOGO_SEEDS}" alt="Seeds" style="max-width:100%;max-height:100%;object-fit:contain"/></div>
        <div>
          <h1>Seeds English School</h1>
          <p>Jesús de Otoro, Intibucá, Honduras</p>
          <p style="margin-top:8px;font-size:16px;font-weight:700;color:#000000">Informe de graduación${sucNombre?` · ${esc(sucNombre)}`:""}</p>
          <p>Generado el ${hoy} · Cifras en Lempiras</p>
        </div>
      </div>

      <h2>1. Resumen general</h2>
      <div class="kpis">
        <div class="k" style="background:#FFFFFF;color:#000000"><div class="l">Total a cobrar</div><div class="v">${L(totalACobrar)}</div><div class="s">${vigentes.length} alumnos · ${secs.length} ${secs.length===1?"sección":"secciones"}</div></div>
        <div class="k" style="background:#FFFFFF;color:#000000"><div class="l">Cobrado</div><div class="v">${L(dispEvento)}</div><div class="s">${pctCob}% del total · ${nPag} pagados${nAb?` · ${nAb} con abono`:""}</div></div>
        <div class="k" style="background:#FFFFFF;color:#B91C1C"><div class="l">Pendiente de cobro</div><div class="v">${L(pendEvento)}</div><div class="s">${nPend+nAb} ${nPend+nAb===1?"alumno":"alumnos"} por pagar</div></div>
        <div class="k" style="background:#FFFFFF;color:#000000"><div class="l">Gastos del evento</div><div class="v">${L(gastadoEvento)}</div><div class="s">${gastosEvento.length} ${gastosEvento.length===1?"gasto":"gastos"} registrados</div></div>
        <div class="k" style="background:${restanteEvento>=0?"#FFFFFF":"#FFFFFF"};color:${restanteEvento>=0?"#15803D":"#B91C1C"}"><div class="l">Ganancia real (cobrado − gastos)</div><div class="v">${neg(restanteEvento)}</div><div class="s">a la fecha de este informe</div></div>
        <div class="k" style="background:#FFFFFF;color:#000000"><div class="l">Ganancia proyectada</div><div class="v">${neg(proyectada)}</div><div class="s">si se cobra todo lo pendiente</div></div>
      </div>

      <div class="sec"><h2>2. Resumen por sección</h2>
      <table><thead><tr><th>Sección</th><th class="c">Alumnos</th><th class="c">Pagados</th><th class="r">Total a cobrar</th><th class="r">Cobrado</th><th class="r">Pendiente</th></tr></thead>
        <tbody>${filasSec||`<tr><td colspan="6" style="text-align:center;color:#888888">Sin cobros de graduación</td></tr>`}</tbody>
        <tfoot><tr><td>Total</td><td class="c">${vigentes.length}</td><td class="c">${nPag}/${vigentes.length}</td><td class="r">${L(totalACobrar)}</td><td class="r">${L(dispEvento)}</td><td class="r">${L(pendEvento)}</td></tr></tfoot>
      </table></div>

      <div class="sec"><h2>3. Cobrado y gastado por mes</h2>
      <table><thead><tr><th>Mes</th><th class="r">Cobrado de graduación</th><th class="r">Gastos del evento</th><th class="r">Resultado del mes</th></tr></thead>
        <tbody>${filasMes}</tbody>
        <tfoot><tr><td>Total del evento</td><td class="r">${L(dispEvento)}</td><td class="r">(${L(gastadoEvento)})</td><td class="r">${neg(restanteEvento)}</td></tr></tfoot>
      </table>
      <h3>Explicación</h3>
      <div class="nota">${explicacion}</div></div>

      <div class="sec"><h2>4. Gastos del evento</h2>
      <table><thead><tr><th>Fecha de pago</th><th>Mes del evento</th><th>En qué se gastó</th><th>Sección</th><th>Dónde / cómo</th><th class="r">Monto</th></tr></thead>
        <tbody>${filasGastos||`<tr><td colspan="6" style="text-align:center;color:#888888">Aún no hay gastos registrados</td></tr>`}</tbody>
        <tfoot><tr><td colspan="5">Total gastado${gastosGenerales>0?` <span style="font-weight:400;color:#555555">(de estos, ${L(gastosGenerales)} son de todo el evento)</span>`:""}</td><td class="r">${L(gastadoEvento)}</td></tr></tfoot>
      </table></div>

      <h2>5. Detalle de alumnos por sección</h2>
      ${tablasAlumnos||`<p style="color:#888888">Sin cobros de graduación</p>`}

      <div class="foot">Seeds English School — Área Administrativa · Los ingresos se registran en el mes en que se cobran y los gastos en el mes del evento al que corresponden.</div>
      </body></html>`;
    abrirPdf(html,`Informe de graduación ${ANIO_ACTUAL}`);
  };

  // Selector de conceptos (checkboxes) reutilizable
  const selectorConceptos=(secId,seleccion,onToggle)=>{
    const cs=conceptosSeccion(secId);
    if(!secId)return <div style={{background:"#F8FAFC",borderRadius:8,padding:16,textAlign:"center",color:"#94A3B8",fontSize:13}}>Elige una sección primero</div>;
    if(cs.length===0)return <div style={{fontSize:12,color:"#DC2626",padding:8}}>Esta sección no tiene conceptos de graduación. Agrégalos en "Configuración".</div>;
    return(<div style={{border:"1px solid #E2E8F0",borderRadius:8,padding:6}}>
      {cs.map(c=>{const sel=seleccion.includes(c.id);return(
        <div key={c.id} onClick={()=>onToggle(c.id)} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 8px",borderRadius:6,cursor:"pointer",background:sel?"#F5F3FF":"transparent"}}>
          <div style={{width:18,height:18,borderRadius:4,border:sel?"none":"2px solid #D1D5DB",background:sel?"#7C3AED":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{sel&&<Check size={12} color="#fff"/>}</div>
          <div style={{flex:1}}><span style={{fontSize:13,fontWeight:600}}>{c.nombre}</span></div>
          <span style={{fontSize:13,fontWeight:700,color:"#7C3AED"}}>L {Number(c.precio_venta).toLocaleString()}</span>
        </div>);})}
    </div>);
  };

  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
      <select value={filtroSec} onChange={e=>setFiltroSec(e.target.value)} style={{...input,width:200,cursor:"pointer"}}>
        <option value="">Todas las secciones</option>
        {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button onClick={informeGraduacionPDF} disabled={generandoPdf} style={{...btnO,opacity:generandoPdf?.6:1}}><FileText size={15}/>{generandoPdf?"Generando PDF…":"Informe de graduación (PDF)"}</button>
        <button onClick={abrirBulk} style={btn("#7C3AED")}><Users size={15}/>Cobrar a una sección</button>
        <button onClick={abrir} style={btn("#7C3AED")}><Plus size={15}/>Registrar graduación</button>
      </div>
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:16}}>
      <div style={{...card,borderLeft:"3px solid #DC2626",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Pendiente de cobro</div><div style={{fontSize:20,fontWeight:800,color:"#DC2626"}}>L {totPend.toLocaleString()}</div></div>
      <div style={{...card,borderLeft:"3px solid #7C3AED",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Total cobrado</div><div style={{fontSize:20,fontWeight:800,color:"#7C3AED"}}>L {fmtL(totVenta)}</div></div>
      <div style={{...card,borderLeft:"3px solid #059669",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Ganancia cobrada</div><div style={{fontSize:20,fontWeight:800,color:ganNeta>=0?"#059669":"#DC2626"}}>L {fmtL(ganNeta)}</div><div style={{fontSize:10,color:"#94A3B8"}}>cobrado − gastos del evento</div></div>
      <div style={{...card,borderLeft:"3px solid #EA580C",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Gastos del evento</div><div style={{fontSize:20,fontWeight:800,color:"#EA580C"}}>L {fmtL(gastadoFiltro)}</div><div style={{fontSize:10,color:"#94A3B8"}}>{gastosFiltro.length} {gastosFiltro.length===1?"gasto registrado":"gastos registrados"}</div></div>
    </div>

    <div style={{display:"flex",borderBottom:"1px solid #E2E8F0",marginBottom:16,flexWrap:"wrap"}}>
      <button onClick={()=>setTab("cobros")} style={tBtn(tab==="cobros")}>📄 Cobros pendientes ({cobros.length})</button>
      <button onClick={()=>setTab("pagados")} style={tBtn(tab==="pagados")}>✅ Pagados ({pagados.length})</button>
      <button onClick={()=>setTab("gastos")} style={tBtn(tab==="gastos")}>💸 Gastos del evento ({gastosEvento.length})</button>
    </div>

    {tab==="cobros"&&<div style={card}>
      {cobros.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>No hay cobros de graduación pendientes</p>:(
        <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
          <thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["No.","Alumno","Sección","Conceptos","Total","Mes",""].map(h=><th key={h} style={{textAlign:h==="Total"?"right":"left",padding:"5px 6px",color:"#64748B",fontWeight:600,fontSize:11,whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
          <tbody>{[...cobros].reverse().map(v=>{const al=data.alumnos.find(a=>a.id===v.alumno_id);const sec=data.secciones.find(s=>s.id===v.seccion_id);const det=Array.isArray(v.detalle)?v.detalle:[];return(<tr key={v.id} style={{borderBottom:"1px solid #F1F5F9"}}>
            <td style={{padding:"5px 6px",fontWeight:600}}>{v.numero}</td>
            <td style={{padding:"5px 6px"}}>{al?.nombre||"—"}</td>
            <td style={{padding:"5px 6px"}}>{sec?<span style={badge("#7C3AED")}>{sec.nombre}</span>:"—"}</td>
            <td style={{padding:"5px 6px",fontSize:11,color:"#64748B"}}>{det.map(d=>d.nombre).join(" + ")||"—"}{Number(v.abonado)>0&&<span style={{...badge("#D97706"),marginLeft:4,fontSize:9}}>Abonó L {Number(v.abonado).toLocaleString()}</span>}</td>
            <td style={{padding:"5px 6px",textAlign:"right",fontWeight:700,color:"#DC2626"}}>L {saldoDe(v).toLocaleString()}{Number(v.abonado)>0&&<div style={{fontSize:9,color:"#94A3B8",fontWeight:400}}>de L {Number(v.precio_venta).toLocaleString()}</div>}</td>
            <td style={{padding:"5px 6px"}}>{v.mes_correspondiente}</td>
            <td style={{padding:"5px 6px",textAlign:"right",whiteSpace:"nowrap"}}>
              <button onClick={()=>mostrarImagen(v,"cobro")} title="Enviar cobro" style={{background:"#25D366",border:"none",cursor:"pointer",padding:"3px 6px",borderRadius:4,marginRight:3}}><Phone size={12} color="#fff"/></button>
              <button onClick={()=>setCompForm({venta:v,tipo_pago:v.tipo_pago||"efectivo",modo:"completo",monto:String((Number(v.precio_venta)||0)-(Number(v.abonado)||0))})} title="Confirmar pago" style={{background:"#059669",border:"none",cursor:"pointer",padding:"3px 6px",borderRadius:4,marginRight:3}}><Check size={12} color="#fff"/></button>
              <button onClick={()=>anular(v)} style={{background:"none",border:"none",cursor:"pointer",padding:2}}><X size={13} color="#DC2626"/></button>
            </td></tr>);})}</tbody>
        </table></div>
      )}
    </div>}

    {tab==="pagados"&&<div style={card}>
      {pagados.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>No hay graduaciones pagadas aún</p>:(
        <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
          <thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["No.","Alumno","Sección","Conceptos","Venta","Ganancia","Fecha pago",""].map(h=><th key={h} style={{textAlign:["Venta","Ganancia"].includes(h)?"right":"left",padding:"5px 6px",color:"#64748B",fontWeight:600,fontSize:11,whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
          <tbody>{[...pagados].reverse().map(v=>{const al=data.alumnos.find(a=>a.id===v.alumno_id);const sec=data.secciones.find(s=>s.id===v.seccion_id);const det=Array.isArray(v.detalle)?v.detalle:[];return(<tr key={v.id} style={{borderBottom:"1px solid #F1F5F9"}}>
            <td style={{padding:"5px 6px",fontWeight:600}}>{v.numero}</td>
            <td style={{padding:"5px 6px"}}>{al?.nombre||"—"}</td>
            <td style={{padding:"5px 6px"}}>{sec?<span style={badge("#7C3AED")}>{sec.nombre}</span>:"—"}</td>
            <td style={{padding:"5px 6px",fontSize:11,color:"#64748B"}}>{det.map(d=>d.nombre).join(" + ")||"—"}</td>
            <td style={{padding:"5px 6px",textAlign:"right",fontWeight:600}}>L {Number(v.precio_venta).toLocaleString()}</td>
            <td style={{padding:"5px 6px",textAlign:"right",fontWeight:700,color:"#059669"}}>L {Number(v.ganancia).toLocaleString()}</td>
            <td style={{padding:"5px 6px"}}>{v.fecha_pago||"—"}</td>
            <td style={{padding:"5px 6px",textAlign:"center"}}><button onClick={()=>mostrarImagen(v,"comprobante")} title="Ver/enviar comprobante" style={{background:"#059669",border:"none",cursor:"pointer",padding:"4px 8px",borderRadius:4,display:"inline-flex",alignItems:"center",gap:4,color:"#fff",fontSize:11,fontWeight:600}}><Send size={11}/>Enviar</button></td>
          </tr>);})}</tbody>
        </table></div>
      )}
    </div>}

    {tab==="gastos"&&<div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,marginBottom:14}}>
        <div style={{...card,borderLeft:"3px solid #7C3AED",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Saldo disponible</div><div style={{fontSize:20,fontWeight:800,color:"#7C3AED"}}>L {fmtL(dispEvento)}</div><div style={{fontSize:10,color:"#94A3B8"}}>total cobrado de graduación</div></div>
        <div style={{...card,borderLeft:"3px solid #DC2626",margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Saldo gastado</div><div style={{fontSize:20,fontWeight:800,color:"#DC2626"}}>L {fmtL(gastadoEvento)}</div><div style={{fontSize:10,color:"#94A3B8"}}>{gastosEvento.length} {gastosEvento.length===1?"gasto":"gastos"}</div></div>
        <div style={{...card,borderLeft:`3px solid ${restanteEvento>=0?"#059669":"#DC2626"}`,margin:0}}><div style={{fontSize:12,color:"#64748B"}}>Saldo restante</div><div style={{fontSize:20,fontWeight:800,color:restanteEvento>=0?"#059669":"#DC2626"}}>L {fmtL(restanteEvento)}</div><div style={{fontSize:10,color:restanteEvento>=0?"#94A3B8":"#DC2626"}}>{restanteEvento>=0?"ganancia real del evento":"faltante (se cubrió con otra caja)"}</div></div>
      </div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
        <div style={{fontSize:11.5,color:"#64748B",maxWidth:460}}>Fondo global del evento (todas las secciones). Estos gastos se restan como costo de graduación en tus reportes, en el mes de su fecha.</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <button onClick={reporteGastosPDF} style={{...btnO,fontSize:12,padding:"7px 12px"}}><Download size={14}/>Reporte PDF</button>
          <button onClick={abrirGasto} style={btn("#7C3AED")}><Plus size={15}/>Registrar gasto</button>
        </div>
      </div>
      <div style={card}>
        {gastosEvento.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>Aún no hay gastos del evento. Registrá el primero con "Registrar gasto".</p>:(
          <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
            <thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["Fecha","Mes del evento","En qué se gastó","Dónde / cómo se compró","Monto",""].map(h=><th key={h} style={{textAlign:h==="Monto"?"right":"left",padding:"6px 8px",color:"#64748B",fontWeight:600,fontSize:11,whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
            <tbody>{[...gastosEvento].sort((a,b)=>String(b.fecha||"").localeCompare(String(a.fecha||""))).map(g=>{const sec=g.seccion_id?data.secciones.find(s=>s.id===g.seccion_id):null;return(<tr key={g.id} style={{borderBottom:"1px solid #F1F5F9"}}>
              <td style={{padding:"6px 8px",whiteSpace:"nowrap"}}>{g.fecha||"—"}</td>
              <td style={{padding:"6px 8px"}}><select value={g.mes_correspondiente||""} onChange={e=>cambiarMesGasto(g,e.target.value)} title="Mes del evento al que corresponde este gasto" style={{...input,padding:"3px 6px",fontSize:11,width:"auto",cursor:"pointer"}}><option value="">{mesDeFecha(g.fecha)||"—"} (fecha)</option>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select></td>
              <td style={{padding:"6px 8px"}}>{g.descripcion}{sec&&<span style={{...badge("#7C3AED"),marginLeft:4,fontSize:9}}>{sec.nombre}</span>}</td>
              <td style={{padding:"6px 8px",fontSize:11,color:"#64748B"}}>{g.comentario||"—"}</td>
              <td style={{padding:"6px 8px",textAlign:"right",fontWeight:700,color:"#DC2626"}}>L {Number(g.monto).toLocaleString()}</td>
              <td style={{padding:"6px 8px",textAlign:"center"}}><button onClick={()=>eliminarGasto(g.id)} style={{background:"none",border:"none",cursor:"pointer",padding:2}}><Trash2 size={13} color="#EF4444"/></button></td>
            </tr>);})}</tbody>
          </table></div>
        )}
      </div>
    </div>}

    <PdfListoModal pdf={pdfListo} onClose={()=>{if(pdfListo)setTimeout(()=>URL.revokeObjectURL(pdfListo.url),60000);setPdfListo(null);}}/>
    {/* Modal registrar gasto del evento */}
    {gastoForm&&<Modal title="💸 Registrar gasto del evento" onClose={()=>setGastoForm(null)} onSave={guardarGasto}>
      <div style={{background:"#F5F3FF",border:"1px solid #DDD6FE",borderRadius:8,padding:10,fontSize:12,color:"#6D28D9",marginBottom:14}}>
        Saldo disponible del evento: <strong>L {fmtL(dispEvento)}</strong> · Restante tras lo gastado: <strong>L {fmtL(restanteEvento)}</strong>
      </div>
      <Field label="¿En qué se gastó? *" value={gastoForm.descripcion} onChange={v=>setGastoForm({...gastoForm,descripcion:v})} placeholder="Ej: Certificados impresos"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <Field label="Monto (L) *" value={gastoForm.monto} onChange={v=>setGastoForm({...gastoForm,monto:v})} type="number" placeholder="1500"/>
        <div style={{marginBottom:12}}><label style={label}>Fecha</label><input type="date" value={gastoForm.fecha} onChange={e=>setGastoForm({...gastoForm,fecha:e.target.value})} style={input}/></div>
      </div>
      <div style={{marginBottom:12}}><label style={label}>Mes del evento al que corresponde</label>
        <select value={gastoForm.mes_correspondiente} onChange={e=>setGastoForm({...gastoForm,mes_correspondiente:e.target.value})} style={{...input,cursor:"pointer"}}>
          <option value="">El mismo mes de la fecha de pago</option>
          {MESES.map(m=><option key={m} value={m}>{m}</option>)}
        </select>
        <div style={{fontSize:10.5,color:"#94A3B8",marginTop:3}}>Ej: si la graduación fue en octubre pero pagaste algo en noviembre, elige Octubre.</div>
      </div>
      <Field label="¿Dónde o cómo se compró? (comentario)" value={gastoForm.comentario} onChange={v=>setGastoForm({...gastoForm,comentario:v})} placeholder="Ej: Librería Central, pagado en efectivo" multiline/>
      <div style={{marginBottom:4}}><label style={label}>Sección relacionada (opcional)</label>
        <select value={gastoForm.seccion_id} onChange={e=>setGastoForm({...gastoForm,seccion_id:e.target.value})} style={{...input,cursor:"pointer"}}>
          <option value="">— Todo el evento —</option>
          {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
        </select>
      </div>
    </Modal>}

    {/* Modal cobrar a una sección */}
    {modal==="bulk"&&<Modal title="👥 Cobrar graduación a una sección" onClose={()=>setModal(null)} onSave={crearBulk} wide>
      <div style={{background:"#F5F3FF",border:"1px solid #DDD6FE",borderRadius:8,padding:10,fontSize:12,color:"#6D28D9",marginBottom:14}}>
        Cobra los mismos conceptos de graduación (certificado + entrega) a varios alumnos de la sección de una vez. Quedan pendientes; luego confirmás el pago de cada uno.
      </div>
      <div style={{display:"grid",gridTemplateColumns:window.innerWidth>500?"1fr 1fr":"1fr",gap:16}}>
        <div>
          <div style={{marginBottom:12}}><label style={label}>Sección *</label>
            <select value={bulk.seccion_id} onChange={e=>{const sc=data.secciones.find(s=>s.id===e.target.value);setBulk({...bulk,seccion_id:e.target.value,conceptos:[],alumnos:[],dia_vencimiento:String(sc?.dia_vencimiento||28)});}} style={{...input,cursor:"pointer"}}>
              <option value="">Seleccionar</option>
              {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </div>
          <div style={{marginBottom:12}}><label style={label}>Conceptos a cobrar *</label>
            {selectorConceptos(bulk.seccion_id,bulk.conceptos,(cid)=>{const arr=bulk.conceptos.includes(cid)?bulk.conceptos.filter(x=>x!==cid):[...bulk.conceptos,cid];setBulk({...bulk,conceptos:arr});})}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <div><label style={label}>Mes</label><select value={bulk.mes_correspondiente} onChange={e=>setBulk({...bulk,mes_correspondiente:e.target.value})} style={{...input,cursor:"pointer"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select></div>
            <div><label style={label}>Vencimiento</label><select value={bulk.dia_vencimiento} onChange={e=>setBulk({...bulk,dia_vencimiento:e.target.value})} style={{...input,cursor:"pointer"}}>{Array.from({length:31},(_,i)=>i+1).map(d=><option key={d} value={String(d)}>Día {d}</option>)}</select></div>
          </div>
        </div>
        <div>
          {bulk.seccion_id&&(()=>{
            const als=data.alumnos.filter(a=>a.seccion_id===bulk.seccion_id&&a.estado==="activo");
            if(als.length===0)return<div style={{background:"#F8FAFC",borderRadius:8,padding:20,textAlign:"center",color:"#94A3B8",fontSize:13}}>No hay alumnos activos en esta sección</div>;
            const todosSel=bulk.alumnos.length===als.length;
            const tot=armarDetalle(bulk.conceptos).precio;
            return(<div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <label style={{...label,margin:0}}>Alumnos ({bulk.alumnos.length}/{als.length})</label>
                <button onClick={()=>setBulk({...bulk,alumnos:todosSel?[]:als.map(a=>a.id)})} style={{...btnO,padding:"4px 10px",fontSize:11}}>{todosSel?"Ninguno":"Todos"}</button>
              </div>
              <div style={{maxHeight:200,overflowY:"auto",border:"1px solid #E2E8F0",borderRadius:8,padding:6}}>
                {als.map(a=>{const sel=bulk.alumnos.includes(a.id);return(
                  <div key={a.id} onClick={()=>{const arr=sel?bulk.alumnos.filter(x=>x!==a.id):[...bulk.alumnos,a.id];setBulk({...bulk,alumnos:arr});}} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 8px",borderRadius:6,cursor:"pointer",background:sel?"#F5F3FF":"transparent"}}>
                    <div style={{width:18,height:18,borderRadius:4,border:sel?"none":"2px solid #D1D5DB",background:sel?"#7C3AED":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{sel&&<Check size={12} color="#fff"/>}</div>
                    <span style={{fontSize:13}}>{a.nombre}</span>
                  </div>);})}
              </div>
              {bulk.conceptos.length>0&&bulk.alumnos.length>0&&<div style={{marginTop:10,padding:10,background:"#ECFDF5",border:"1px solid #BBF7D0",borderRadius:8,fontSize:13}}>
                <div style={{fontWeight:700,color:"#166534"}}>{bulk.alumnos.length} cobros × L {tot.toLocaleString()}</div>
                <div style={{color:"#059669"}}>Total: <strong>L {(tot*bulk.alumnos.length).toLocaleString()}</strong></div>
              </div>}
            </div>);
          })()}
          {!bulk.seccion_id&&<div style={{background:"#F8FAFC",borderRadius:8,padding:20,textAlign:"center",color:"#94A3B8",fontSize:13}}>Selecciona una sección</div>}
        </div>
      </div>
    </Modal>}

    {/* Modal registrar individual */}
    {modal==="new"&&<Modal title="🎓 Registrar graduación" onClose={()=>setModal(null)} onSave={guardar} wide>
      <div style={{display:"grid",gridTemplateColumns:window.innerWidth>500?"1fr 1fr":"1fr",gap:16}}>
        <div>
          <div style={{marginBottom:12}}><label style={label}>Sección *</label>
            <select value={form.seccion_id} onChange={e=>{const sc=data.secciones.find(s=>s.id===e.target.value);setForm({...form,seccion_id:e.target.value,alumno_id:"",conceptos:[],dia_vencimiento:String(sc?.dia_vencimiento||28)});}} style={{...input,cursor:"pointer"}}>
              <option value="">Seleccionar</option>
              {data.secciones.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </div>
          <div style={{marginBottom:12}}><label style={label}>Alumno *</label>
            <select value={form.alumno_id} onChange={e=>setForm({...form,alumno_id:e.target.value})} style={{...input,cursor:"pointer"}} disabled={!form.seccion_id}>
              <option value="">{form.seccion_id?"Seleccionar":"Elige sección primero"}</option>
              {alumnosSeccion.map(a=><option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
          </div>
          <div style={{marginBottom:12}}><label style={label}>Conceptos a cobrar *</label>
            {selectorConceptos(form.seccion_id,form.conceptos,(cid)=>{const arr=form.conceptos.includes(cid)?form.conceptos.filter(x=>x!==cid):[...form.conceptos,cid];setForm({...form,conceptos:arr});})}
          </div>
        </div>
        <div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <div style={{marginBottom:12}}><label style={label}>Mes</label><select value={form.mes_correspondiente} onChange={e=>setForm({...form,mes_correspondiente:e.target.value})} style={{...input,cursor:"pointer"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select></div>
            {!form.pagar_ya&&<div style={{marginBottom:12}}><label style={label}>Vencimiento</label><select value={form.dia_vencimiento} onChange={e=>setForm({...form,dia_vencimiento:e.target.value})} style={{...input,cursor:"pointer"}}>{Array.from({length:31},(_,i)=>i+1).map(d=><option key={d} value={String(d)}>Día {d}</option>)}</select></div>}
          </div>
          <div onClick={()=>setForm({...form,pagar_ya:!form.pagar_ya})} style={{padding:"10px 12px",borderRadius:8,cursor:"pointer",border:form.pagar_ya?"2px solid #059669":"1px solid #D1D5DB",background:form.pagar_ya?"#ECFDF5":"#fff",display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
            <div style={{width:20,height:20,borderRadius:5,border:form.pagar_ya?"none":"2px solid #D1D5DB",background:form.pagar_ya?"#059669":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{form.pagar_ya&&<Check size={14} color="#fff"/>}</div>
            <div><div style={{fontSize:13,fontWeight:700,color:form.pagar_ya?"#059669":"#475569"}}>Ya está pagado</div><div style={{fontSize:11,color:"#94A3B8"}}>{form.pagar_ya?"Se genera el comprobante de una vez":"Se crea como cobro pendiente"}</div></div>
          </div>
          {form.pagar_ya&&<div style={{marginBottom:12}}><label style={label}>Tipo de pago</label><select value={form.tipo_pago} onChange={e=>setForm({...form,tipo_pago:e.target.value})} style={{...input,cursor:"pointer"}}>{TIPOS_PAGO.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></div>}
          {form.conceptos.length>0&&(()=>{const r=armarDetalle(form.conceptos);return(
            <div style={{background:"#ECFDF5",border:"1px solid #BBF7D0",borderRadius:8,padding:12,fontSize:13}}>
              <div style={{color:"#166534",fontWeight:700,marginBottom:6}}>Resumen</div>
              {r.detalle.map((d,i)=><div key={i} style={{display:"flex",justifyContent:"space-between"}}><span>{d.nombre}</span><span>L {d.precio_venta.toLocaleString()}</span></div>)}
              <div style={{borderTop:"1px solid #BBF7D0",marginTop:6,paddingTop:6,display:"flex",justifyContent:"space-between",fontWeight:700}}><span>Total a cobrar:</span><span>L {r.precio.toLocaleString()}</span></div>
              <div style={{color:"#059669",display:"flex",justifyContent:"space-between"}}><span>Tu ganancia:</span><strong>L {r.ganancia.toLocaleString()}</strong></div>
            </div>);})()}
        </div>
      </div>
    </Modal>}

    {/* Modal confirmar pago */}
    {compForm&&<Modal title="✅ Confirmar pago de graduación" onClose={()=>setCompForm(null)} onSave={()=>confirmarPago(compForm)}>
      {(()=>{const v=compForm.venta;const al=data.alumnos.find(a=>a.id===v.alumno_id);const det=Array.isArray(v.detalle)?v.detalle:[];const precio=Number(v.precio_venta)||0;const yaAb=Number(v.abonado)||0;const saldo=precio-yaAb;return(
        <div style={{background:"#F0FDF4",borderRadius:8,padding:12,marginBottom:12,fontSize:13,border:"1px solid #BBF7D0"}}>
          <div style={{fontWeight:700,color:"#166534",marginBottom:4}}>✓ {v.numero}</div>
          <div><strong>Alumno:</strong> {al?.nombre}</div>
          <div><strong>Conceptos:</strong> {det.map(d=>d.nombre).join(", ")}</div>
          <div><strong>Total:</strong> L {precio.toLocaleString()}</div>
          {yaAb>0&&<div style={{color:"#D97706"}}><strong>Ya abonado:</strong> L {yaAb.toLocaleString()} · <strong>Saldo:</strong> L {saldo.toLocaleString()}</div>}
        </div>);})()}

      {/* Opción de pago: completo o parcial */}
      <div style={{marginBottom:12}}><label style={label}>¿Cómo pagó?</label>
        <div style={{display:"flex",flexDirection:"column",gap:6,marginTop:4}}>
          {[
            {k:"completo",t:"Pagó completo",d:"Paga todo el saldo pendiente"},
            {k:"abono",t:"Abono (pago parcial)",d:"Paga una parte, queda saldo por cobrar"},
            {k:"final",t:"Monto final acordado",d:"Trato especial: paga esto y ya no debe el resto"},
          ].map(op=>{const sel=compForm.modo===op.k;return(
            <div key={op.k} onClick={()=>{const v=compForm.venta;const rem=(Number(v.precio_venta)||0)-(Number(v.abonado)||0);setCompForm({...compForm,modo:op.k,monto:op.k==="completo"?String(rem):compForm.monto});}} style={{border:sel?"2px solid #7C3AED":"1px solid #D1D5DB",borderRadius:8,padding:"8px 10px",cursor:"pointer",background:sel?"#F5F3FF":"#fff"}}>
              <div style={{fontWeight:700,fontSize:13,color:sel?"#6D28D9":"#334155"}}>{op.t}</div>
              <div style={{fontSize:11,color:"#94A3B8"}}>{op.d}</div>
            </div>);})}
        </div>
      </div>

      {/* Monto del abono (solo si es parcial) */}
      {compForm.modo!=="completo"&&<div style={{marginBottom:12}}>
        <label style={label}>¿Cuánto pagó? (L)</label>
        <input type="number" value={compForm.monto} onChange={e=>setCompForm({...compForm,monto:e.target.value})} placeholder="Ej: 400" style={input}/>
        {(()=>{const v=compForm.venta;const precio=Number(v.precio_venta)||0;const yaAb=Number(v.abonado)||0;const abono=Number(compForm.monto)||0;const saldoRest=precio-yaAb-abono;
          if(compForm.modo==="abono") return <div style={{fontSize:11,color:saldoRest>0?"#DC2626":"#059669",marginTop:4}}>{saldoRest>0?`Quedará un saldo de L ${saldoRest.toLocaleString()}`:"Cubre el total, quedará saldado ✓"}</div>;
          if(compForm.modo==="final") return <div style={{fontSize:11,color:"#7C3AED",marginTop:4}}>Se saldará con L {abono.toLocaleString()}. El resto (L {Math.max(0,saldoRest).toLocaleString()}) no se cobrará.</div>;
          return null;})()}
      </div>}

      <div style={{marginBottom:12}}><label style={label}>Tipo de pago</label>
        <select value={compForm.tipo_pago} onChange={e=>setCompForm({...compForm,tipo_pago:e.target.value})} style={{...input,cursor:"pointer"}}>{TIPOS_PAGO.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select>
      </div>
    </Modal>}

    {imgPreview&&<ImgPreviewModal img={imgPreview} onClose={()=>setImgPreview(null)}/>}
  </div>);
}

// ── REPORTES (resumen económico mensual completo) ──
// ── Cifras de un mes para el Informe financiero en Excel (mismas reglas que Reportes) ──
export function calcularMesReporte(data,mes,anio){
  const sum=(xs,f)=>xs.reduce((s,x)=>s+(Number(f(x))||0),0);
  const comps=data.facturas.filter(f=>f.tipo_factura==="comprobante"&&esIngresoDe(f,mes,anio));
  const mensualidades=sum(comps,f=>f.monto_total), mora=sum(comps,moraCobrada);
  const ventas=data.ventas_material.filter(v=>v.estado==="pagado"&&esIngresoDe(v,mes,anio));
  const materiales=sum(ventas,v=>v.precio_venta), costoMat=sum(ventas,v=>v.costo);
  const grad=data.cobros_graduacion.filter(v=>gradCuenta(v)&&esIngresoDe(v,mes,anio));
  const graduacion=sum(grad,gradRecibido), costoGrad=sum(gastosGradDe(data,mes,anio),g=>g.monto);
  const extra=sum((data.otros_ingresos||[]).filter(i=>esIngresoDe(i,mes,anio)),i=>i.monto);
  const gm=data.gastos.filter(g=>esGastoDe(g,mes,anio));
  const salarios=sum(gm.filter(g=>g.tipo==="salario"),g=>g.monto), renta=sum(gm.filter(g=>g.tipo==="renta"),g=>g.monto);
  const comisiones=sum(gm.filter(g=>g.tipo==="comision"),g=>g.monto), deudas=sum(gm.filter(g=>g.tipo==="deuda"),g=>g.monto);
  const servicios=sum(gm.filter(g=>g.tipo==="otro"&&/(luz|energ|agua|internet|tel[eé]fono|cable)/i.test(g.descripcion||"")),g=>g.monto);
  const otros=sum(gm.filter(g=>!["salario","renta","comision","deuda"].includes(g.tipo)),g=>g.monto)-servicios;
  const ingresos=mensualidades+mora+materiales+graduacion+extra, costos=costoMat+costoGrad, utilBruta=ingresos-costos;
  const gastosOp=salarios+renta+servicios+otros, utilOp=utilBruta-gastosOp, otrosGastos=comisiones+deudas, neta=utilOp-otrosGastos;
  const caja=cajaDelMes(data,mes,anio);
  // Cobranza del mes: cobros enviados (uno por alumno) contra los ya pagados
  const cob={};data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&f.estado!=="anulada"&&f.mes_correspondiente===mes&&anioCobro(f)===anio).forEach(f=>{if(!cob[f.alumno_id]||String(f.created_at)<String(cob[f.alumno_id].created_at))cob[f.alumno_id]=f;});
  const cobros=Object.values(cob), facturado=sum(cobros,f=>f.monto_total), pendiente=sum(cobros.filter(f=>f.estado==="pendiente"||f.estado==="parcial"),f=>Number(f.saldo)>0?f.saldo:f.monto_total);
  return{mes,anio,mensualidades,mora,materiales,graduacion,extra,ingresos,costoMat,costoGrad,costos,utilBruta,salarios,renta,servicios,otros,gastosOp,utilOp,comisiones,deudas,otrosGastos,neta,
    cajaInicio:caja.saldo-caja.neto,entradas:caja.entradas,salidas:caja.salidas,cajaFin:caja.saldo,facturado,cobrado:facturado-pendiente,pendiente,alumnos:cobros.length};
}

function ReportesPage({data,showToast}){
  const marcaRep=useMarca();
  const[mesSel,setMesSel]=useState(MESES[new Date().getMonth()]);
  const[anioSel,setAnioSel]=useState(ANIO_ACTUAL);
  // Qué rubros se desglosan (se recuerda en este navegador)
  const[desglose,setDesglose]=useState(()=>{try{return JSON.parse(localStorage.getItem("seeds_desglose"))||["salarios"];}catch(e){return["salarios"];}});
  // Vista sencilla (explicada) o contable (estado de resultados); se recuerda en este navegador
  const[vista,setVista]=useState(()=>{try{return localStorage.getItem("seeds_vista_reporte")||"sencilla";}catch(e){return"sencilla";}});
  const cambiarVista=(v)=>{setVista(v);try{localStorage.setItem("seeds_vista_reporte",v);}catch(e){}};
  const toggleDesglose=(k)=>{const n=desglose.includes(k)?desglose.filter(x=>x!==k):[...desglose,k];setDesglose(n);try{localStorage.setItem("seeds_desglose",JSON.stringify(n));}catch(e){}};

  // Ingresos por mensualidades: cuentan en el mes en que ENTRÓ el pago (fecha_pago real)
  const compsMes=data.facturas.filter(f=>f.tipo_factura==="comprobante"&&esIngresoDe(f,mesSel,anioSel));
  const ingMensualidades=compsMes.reduce((s,f)=>s+Number(f.monto_total||0),0);
  // Mora efectivamente cobrada en esos pagos (ingreso extra, 100% ganancia)
  const compsConMora=compsMes.filter(f=>moraCobrada(f)>0);
  const ingMora=compsMes.reduce((s,f)=>s+moraCobrada(f),0);

  // Materiales: solo PAGADOS, contados por la fecha real de pago.
  const ventasMes=data.ventas_material.filter(v=>v.estado==="pagado"&&esIngresoDe(v,mesSel,anioSel));
  // Pendientes: aún no hay ingreso; se muestran aparte por su mes asignado.
  const ventasPendMes=data.ventas_material.filter(v=>v.mes_correspondiente===mesSel&&v.estado==="pendiente"&&(anioAsignado(v.fecha_venta,v.mes_correspondiente)??anioSel)===anioSel);
  const pendMateriales=ventasPendMes.reduce((s,v)=>s+Number(v.precio_venta),0);
  const ingMateriales=ventasMes.reduce((s,v)=>s+Number(v.precio_venta),0);
  const costoMateriales=ventasMes.reduce((s,v)=>s+Number(v.costo),0);

  // Graduación: solo PAGADAS, contadas por la fecha real de pago.
  const gradMes=data.cobros_graduacion.filter(v=>gradCuenta(v)&&esIngresoDe(v,mesSel,anioSel));
  const gradPendMes=data.cobros_graduacion.filter(v=>v.mes_correspondiente===mesSel&&(v.estado==="pendiente"||v.estado==="abonado")&&(anioAsignado(v.fecha_venta,v.mes_correspondiente)??anioSel)===anioSel);
  // Pendiente = saldo sin cobrar (precio - lo abonado)
  const pendGraduacion=gradPendMes.reduce((s,v)=>s+(Number(v.precio_venta)-gradRecibido(v)),0);
  const ingGraduacion=gradMes.reduce((s,v)=>s+gradRecibido(v),0);
  const gastosGradMesSel=gastosGradDe(data,mesSel,anioSel);
  const costoGraduacion=gastosGradMesSel.reduce((s,g)=>s+(Number(g.monto)||0),0);

  // Nota del evento de graduación: explica en el reporte de dónde salió cada parte
  const gradEvCobros=data.cobros_graduacion.filter(v=>v.estado==="pagado"||v.estado==="abonado");
  const gradEvPorMes=(()=>{const m={};gradEvCobros.forEach(v=>{const k=mesIngreso(v)||"Sin mes";m[k]=(m[k]||0)+gradRecibido(v);});return MESES.filter(x=>m[x]).map(x=>({mes:x,monto:m[x]})).concat(m["Sin mes"]?[{mes:"Sin mes",monto:m["Sin mes"]}]:[]);})();
  const gradEvCobrado=gradEvCobros.reduce((s,v)=>s+gradRecibido(v),0);
  const gradEvGastos=(data.gastos_graduacion||[]).reduce((s,g)=>s+(Number(g.monto)||0),0);
  const gradEvGan=gradEvCobrado-gradEvGastos;
  const gradEvPend=data.cobros_graduacion.filter(v=>v.estado==="pendiente"||v.estado==="abonado").reduce((s,v)=>s+((Number(v.precio_venta)||0)-gradRecibido(v)),0);
  const gradResMes=ingGraduacion-costoGraduacion;
  const cajaRep=cajaDelMes(data,mesSel,anioSel);
  // Ingresos extra / justificados: 100% ganancia, sin costo asociado
  const otrosIngArr=(data.otros_ingresos||[]).filter(i=>esIngresoDe(i,mesSel,anioSel));
  const ingExtra=otrosIngArr.reduce((s,i)=>s+Number(i.monto||0),0);

  // Gastos: por el mes asignado (los salarios se asignan al mes que corresponden)
  const gastosMes=data.gastos.filter(g=>esGastoDe(g,mesSel,anioSel));
  const totSalarios=gastosMes.filter(g=>g.tipo==="salario").reduce((s,g)=>s+Number(g.monto),0);
  const totRenta=gastosMes.filter(g=>g.tipo==="renta").reduce((s,g)=>s+Number(g.monto),0);
  const totOtros=gastosMes.filter(g=>g.tipo!=="salario"&&g.tipo!=="renta").reduce((s,g)=>s+Number(g.monto),0);
  const totGastos=totSalarios+totRenta+totOtros;

  // Detalle de cada rubro de egreso (para desglosar)
  const nombreMaestro=(g)=>data.maestros.find(m=>m.id===g.maestro_id)?.nombre||g.descripcion||"Sin maestro";
  const fechaCorta=(f)=>f?String(f).split("-").reverse().slice(0,2).join("/"):"";
  const L2=(n)=>`L ${(Math.round(Number(n)*100)/100).toLocaleString()}`;
  // Describe a qué mes corresponde un gasto y con dinero de qué mes se pagó
  const describirMes=(g,que)=>{const corr=g.mes_correspondiente,ded=mesGasto(g);const partes=[];
    if(corr&&ded&&corr!==ded)partes.push(`${que} de ${corr}, pagado con dinero de ${ded}`);else if(corr)partes.push(`${que} de ${corr}`);
    if(g.fecha)partes.push(`pagado el ${fechaCorta(g.fecha)}`);return partes.join(" · ");};
  const detSalarios=gastosMes.filter(g=>g.tipo==="salario").sort((x,y)=>nombreMaestro(x).localeCompare(nombreMaestro(y))).map(g=>({label:nombreMaestro(g),sub:describirMes(g,"Salario"),monto:Number(g.monto)}));
  const detRenta=gastosMes.filter(g=>g.tipo==="renta").map(g=>({label:g.descripcion||"Renta",sub:describirMes(g,"Renta"),monto:Number(g.monto)}));
  const detOtros=gastosMes.filter(g=>g.tipo!=="salario"&&g.tipo!=="renta").sort((x,y)=>Number(y.monto)-Number(x.monto)).map(g=>({label:g.descripcion||"Gasto",sub:describirMes(g,"Gasto"),monto:Number(g.monto)}));
  // Materiales: agrupados por material y costo unitario → "3 × L 300 c/u (vendidos a L 500 c/u)"
  const detMateriales=(()=>{const m={};ventasMes.forEach(v=>{const cant=Number(v.cantidad)||1;const cu=Number(v.costo)/cant,pu=Number(v.precio_venta)/cant;const k=`${v.nombre_material}|${cu}|${pu}`;if(!m[k])m[k]={nombre:v.nombre_material||"Material",cu,pu,cant:0,costo:0};m[k].cant+=cant;m[k].costo+=Number(v.costo);});
    return Object.values(m).sort((a,b)=>b.costo-a.costo).map(x=>({label:x.nombre,sub:`${x.cant} ${x.cant===1?"unidad":"unidades"} × ${L2(x.cu)} c/u a la editorial · vendidos a ${L2(x.pu)} c/u (ganancia ${L2((x.pu-x.cu)*x.cant)})`,monto:x.costo}));})();
  // Graduación: por concepto y costo unitario → "5 × L 400 c/u"
  const detGraduacion=[...gastosGradMesSel].sort((a,b)=>Number(b.monto)-Number(a.monto)).map(g=>{const sec=g.seccion_id?data.secciones.find(x=>x.id===g.seccion_id):null;return{label:g.descripcion||"Gasto del evento",sub:[sec?.nombre,g.comentario,g.fecha?`pagado el ${fechaCorta(g.fecha)}`:""].filter(Boolean).join(" · "),monto:Number(g.monto)||0};});
  const egresos=[
    {k:"salarios",label:"Salarios a maestros",total:totSalarios,items:detSalarios},
    {k:"renta",label:"Renta",total:totRenta,items:detRenta},
    {k:"otros",label:"Otros gastos",total:totOtros,items:detOtros},
    {k:"materiales",label:"Costo de materiales vendidos",total:costoMateriales,items:detMateriales},
    {k:"graduacion",label:"Costo de graduación",total:costoGraduacion,items:detGraduacion},
  ];
  const totalEgresos=egresos.reduce((s,e)=>s+e.total,0);

  // Ingreso total = mensualidades + mora cobrada + venta de materiales + graduación + ingresos extra
  const ingresoTotal=ingMensualidades+ingMora+ingMateriales+ingGraduacion+ingExtra;
  // Resultado neto = ingreso total - egresos (gastos + costo de materiales/graduación)
  const resultado=ingresoTotal-totalEgresos;
  const pctIng=(v)=>ingresoTotal>0?`${(v/ingresoTotal*100).toFixed(1)}%`:"—";
  const margen=ingresoTotal>0?`${(resultado/ingresoTotal*100).toFixed(1)}%`:"—";

  // ── Pendientes ──
  // Renta: se paga todos los meses. Si no hay una renta registrada PARA este mes
  // (mes al que corresponde), se considera que se debe, por el monto de la última renta.
  const rentas=data.gastos.filter(g=>g.tipo==="renta");
  const rentaPagadaMes=rentas.some(g=>g.mes_correspondiente===mesSel&&(anioAsignado(g.fecha,g.mes_correspondiente,g.anio_correspondiente)??anioSel)===anioSel);
  const ultimaRenta=[...rentas].sort((a,b)=>String(b.fecha||"").localeCompare(String(a.fecha||"")))[0];
  const mesYaLlego=anioSel<ANIO_ACTUAL||(anioSel===ANIO_ACTUAL&&MESES.indexOf(mesSel)<=new Date().getMonth());
  const cxpMesSel=(data.cuentas_por_pagar||[]).filter(c=>!c.pagada&&c.mes_correspondiente===mesSel&&(Number(c.anio_correspondiente)||anioSel)===anioSel);
  const hayCxpRenta=(data.cuentas_por_pagar||[]).some(c=>c.tipo==="renta"&&c.mes_correspondiente===mesSel&&(Number(c.anio_correspondiente)||anioSel)===anioSel);
  const rentaPendiente=(!rentaPagadaMes&&!hayCxpRenta&&ultimaRenta&&mesYaLlego)?Number(ultimaRenta.monto)||0:0;
  const porPagar=[...cxpMesSel.map(c=>({k:c.tipo==="salario"?"salarios":c.tipo==="renta"?"renta":"otros",label:c.descripcion,sub:"Cuenta por pagar · todavía no se ha pagado",monto:Number(c.monto)||0})),...(rentaPendiente>0?[{k:"renta",label:`Renta de ${mesSel}`,sub:`No está registrada como pagada · monto de la última renta (${ultimaRenta.descripcion||"Renta"})`,monto:rentaPendiente}]:[])];
  const totPorPagar=porPagar.reduce((s,x)=>s+x.monto,0);
  // Por cobrar: mensualidades, materiales y graduación de este mes que siguen pendientes
  const mensPend=data.facturas.filter(f=>(f.tipo_factura||"cobro")==="cobro"&&(f.estado==="pendiente"||f.estado==="parcial")&&f.mes_correspondiente===mesSel&&anioCobro(f)===anioSel);
  const totMensPend=mensPend.reduce((s,f)=>s+(Number(f.saldo)>0?Number(f.saldo):Number(f.monto_total)||0),0);
  const porCobrar=[
    {label:"Mensualidades",sub:`${mensPend.length} ${mensPend.length===1?"cobro pendiente":"cobros pendientes"}`,monto:totMensPend},
    {label:"Materiales",sub:`${ventasPendMes.length} ${ventasPendMes.length===1?"venta pendiente":"ventas pendientes"}`,monto:pendMateriales},
    {label:"Graduación",sub:`${gradPendMes.length} ${gradPendMes.length===1?"cobro pendiente":"cobros pendientes"}`,monto:pendGraduacion},
  ].filter(x=>x.monto>0);
  const totPorCobrar=porCobrar.reduce((s,x)=>s+x.monto,0);

  // ── Gráfica de barras (SVG: se ve igual en pantalla y en el PDF) ──
  const barrasRep=[
    {l:"Ingresos",v:ingresoTotal,c:["#15803D","#15803D"]},
    {l:"Egresos",v:totalEgresos,c:["#B91C1C","#B91C1C"]},
    {l:"Planilla",v:totSalarios,c:["#333333","#333333"]},
    {l:"Renta",v:totRenta,c:["#333333","#333333"]},
    {l:"Otros gastos",v:totOtros,c:["#333333","#333333"]},
    {l:"Por pagar",v:totPorPagar,c:["#B91C1C","#B91C1C"],rayas:true},
    {l:"Por cobrar",v:totPorCobrar,c:["#15803D","#15803D"],rayas:true},
  ];
  const svgGrafica=(()=>{const W=760,H=300,top=46,base=250,n=barrasRep.length,slot=W/n,bw=Math.min(62,slot*0.56);const max=Math.max(...barrasRep.map(b=>b.v),1);
    const fmt=(v)=>`L ${(Math.round(v*100)/100).toLocaleString()}`;
    let out=`<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'IBM Plex Sans',Arial,sans-serif;display:block"><defs>`;
    barrasRep.forEach((b,i)=>{out+=`<linearGradient id="gr${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.c[0]}"/><stop offset="1" stop-color="${b.c[1]}"/></linearGradient>`;});
    out+=`<pattern id="rayas" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="8" fill="rgba(255,255,255,.35)"/></pattern></defs>`;
    [0.25,0.5,0.75,1].forEach(t=>{const y=base-(base-top)*t;out+=`<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#FFFFFF" stroke-dasharray="4 4"/>`;});
    out+=`<line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="#E5E5E5" stroke-width="2"/>`;
    barrasRep.forEach((b,i)=>{const h=b.v>0?Math.max(b.v/max*(base-top),4):2;const x=slot*i+(slot-bw)/2,y=base-h,cx=slot*i+slot/2;
      out+=`<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="2" fill="url(#gr${i})"/>`;
      if(b.rayas&&b.v>0)out+=`<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="7" fill="url(#rayas)"/>`;
      out+=`<text x="${cx}" y="${y-8}" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">${fmt(b.v)}</text>`;
      if(i>0&&ingresoTotal>0)out+=`<text x="${cx}" y="${y-24}" text-anchor="middle" font-size="11" font-weight="700" fill="#555555">${(b.v/ingresoTotal*100).toFixed(1)}%</text>`;
      out+=`<text x="${cx}" y="${base+20}" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">${b.l}</text>`;});
    return out+`<text x="${W/2}" y="${H-4}" text-anchor="middle" font-size="10" fill="#888888">Porcentajes sobre el ingreso total · barras con rayas = pendientes</text></svg>`;})();

  // ── ESTADO DE RESULTADOS (formato contable) ──
  // Se arma una sola vez como HTML y se usa igual en pantalla y en el PDF.
  const M=(n)=>`L ${Number(n||0).toLocaleString("es-HN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const Mneg=(n)=>`(${M(n)})`; // en contabilidad las restas van entre paréntesis
  const P=(n)=>ingresoTotal>0?`${(n/ingresoTotal*100).toFixed(1)}%`:"—";
  const esc=(t)=>String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const utilidadBruta=ingresoTotal-costoMateriales-costoGraduacion;
  const gastosOperacion=egresos.filter(e=>["salarios","renta","otros"].includes(e.k));
  const costosVenta=egresos.filter(e=>["materiales","graduacion"].includes(e.k));
  const hoyTxt=new Date().toLocaleDateString("es-HN",{year:"numeric",month:"long",day:"numeric"});

  const fSec=(t)=>`<tr class="sec"><td colspan="4">${t}</td></tr>`;
  const fCuenta=(label,total,neg=false,nota="")=>`<tr class="cta"><td>${label}${nota?`<span class="nota">${nota}</span>`:""}</td><td></td><td class="num">${neg?Mneg(total):M(total)}</td><td class="pct">${P(total)}</td></tr>`;
  const fDet=(it,neg)=>`<tr class="det"><td>${esc(it.label)}${it.sub?`<span class="nota">${esc(it.sub)}</span>`:""}</td><td class="num">${neg?Mneg(it.monto):M(it.monto)}</td><td></td><td></td></tr>`;
  const fDetalles=(e)=>desglose.includes(e.k)?(e.items.length?e.items.map(it=>fDet(it,true)).join(""):`<tr class="det"><td><span class="nota">Sin registros este mes</span></td><td></td><td></td><td></td></tr>`):"";
  const fPendRubro=(k)=>porPagar.filter(x=>x.k===k).map(x=>`<tr class="pend"><td><span class="badge">⚠ PENDIENTE DE PAGO</span> ${esc(x.label)}<span class="nota">${esc(x.sub)} · no incluido en el total</span></td><td class="num">${M(x.monto)}</td><td></td><td></td></tr>`).join("");
  const fTotal=(label,total,cls="tot",neg=false)=>`<tr class="${cls}"><td>${label}</td><td></td><td class="num">${neg?Mneg(total):M(total)}</td><td class="pct">${P(total)}</td></tr>`;

  const avisoPend=porPagar.length?`<div class="aviso">⚠ <strong>Gastos pendientes de pago en ${mesSel}:</strong> ${porPagar.map(x=>`${esc(x.label)} (${M(x.monto)})`).join(", ")}. Total pendiente: <strong>${M(totPorPagar)}</strong>.</div>`:"";
  // El reporte contable se arma por hojas (como un libro de Excel): en pantalla se ve una a la vez,
  // en el PDF van todas seguidas y al descargar Excel cada una es una hoja del archivo.
  const hResultados=`${avisoPend}
    <table class="edo"><colgroup><col/><col style="width:130px"/><col style="width:130px"/><col style="width:64px"/></colgroup>
      <thead><tr><th>Concepto</th><th class="num">Parcial</th><th class="num">Total</th><th class="pct">% ingr.</th></tr></thead>
      <tbody>
        ${fSec("I. Ingresos")}
        ${fCuenta("Mensualidades cobradas",ingMensualidades,false,`${compsMes.length} ${compsMes.length===1?"pago recibido":"pagos recibidos"}`)}
        ${ingMora>0?fCuenta("Mora por atraso cobrada",ingMora,false,`${compsConMora.length} ${compsConMora.length===1?"pago con mora":"pagos con mora"}`):""}
        ${fCuenta("Venta de materiales",ingMateriales,false,`${(u=>`${u} ${u===1?"unidad pagada":"unidades pagadas"}`)(ventasMes.reduce((s,v)=>s+(Number(v.cantidad)||1),0))}`)}
        ${fCuenta("Cobros de graduación",ingGraduacion,false,`${gradMes.length} ${gradMes.length===1?"alumno":"alumnos"}`)}
        ${ingExtra>0?fCuenta("Ingresos extra / justificados",ingExtra,false,`${otrosIngArr.length} ${otrosIngArr.length===1?"registro":"registros"}`)+otrosIngArr.map(i=>fDet({label:i.descripcion||"Ingreso",sub:`${i.categoria||"Otro"} · ${fechaCorta(i.fecha)}`,monto:Number(i.monto)},false)).join(""):""}
        ${fTotal("Total ingresos",ingresoTotal)}

        ${fSec("II. Costo de ventas")}
        ${costosVenta.map(e=>fCuenta(e.label,e.total,true)+fDetalles(e)).join("")}
        ${fTotal("Total costo de ventas",costoMateriales+costoGraduacion,"tot",true)}
        ${fTotal("Utilidad bruta (I − II)",utilidadBruta,"sub")}

        ${fSec("III. Gastos de operación")}
        ${gastosOperacion.map(e=>fCuenta(e.label==="Salarios a maestros"?"Planilla (salarios a maestros)":e.label,e.total,true)+fDetalles(e)+fPendRubro(e.k)).join("")}
        ${fTotal("Total gastos de operación",totGastos,"tot",true)}

        <tr class="${resultado>=0?"neta":"neta perdida"}"><td>${resultado>=0?"Utilidad neta del mes":"Pérdida neta del mes"} (bruta − III)</td><td></td><td class="num">${resultado>=0?M(resultado):Mneg(Math.abs(resultado))}</td><td class="pct">${margen}</td></tr>
      </tbody>
    </table>`;
  const hPendientes=`<h3 class="tit">IV. Cuentas pendientes <span class="nota">(no afectan la utilidad del mes hasta que se paguen o cobren)</span></h3>
    <table class="edo"><colgroup><col/><col style="width:130px"/><col style="width:130px"/><col style="width:64px"/></colgroup>
      <tbody>
        ${fSec("Cuentas por pagar")}
        ${porPagar.length?porPagar.map(x=>`<tr class="pend"><td><span class="badge">⚠ PENDIENTE</span> ${esc(x.label)}<span class="nota">${esc(x.sub)}</span></td><td></td><td class="num">${M(x.monto)}</td><td></td></tr>`).join(""):`<tr class="cta"><td class="ok">✓ Sin cuentas por pagar (renta al día)</td><td></td><td></td><td></td></tr>`}
        ${fTotal("Total por pagar",totPorPagar)}
        ${fSec("Cuentas por cobrar")}
        ${porCobrar.length?porCobrar.map(x=>`<tr class="cta"><td>${esc(x.label)}<span class="nota">${esc(x.sub)}</span></td><td></td><td class="num">${M(x.monto)}</td><td></td></tr>`).join(""):`<tr class="cta"><td class="ok">✓ Sin cuentas por cobrar</td><td></td><td></td><td></td></tr>`}
        ${fTotal("Total por cobrar",totPorCobrar)}
        ${totPorPagar>0?`<tr class="sub"><td>Utilidad ajustada (si se paga lo pendiente)</td><td></td><td class="num">${resultado-totPorPagar>=0?M(resultado-totPorPagar):Mneg(Math.abs(resultado-totPorPagar))}</td><td class="pct">${P(resultado-totPorPagar)}</td></tr>`:""}
      </tbody>
    </table>`;
  const hFlujo=`<h3 class="tit">Flujo de caja del mes <span class="nota">(dinero que realmente entró y salió, por fecha de pago)</span></h3>
    <table class="edo"><colgroup><col/><col style="width:130px"/><col style="width:130px"/><col style="width:64px"/></colgroup>
      <tbody>
        <tr class="cta"><td>Saldo en caja al inicio del mes</td><td></td><td class="num">${cajaRep.saldo-cajaRep.neto>=0?M(cajaRep.saldo-cajaRep.neto):Mneg(Math.abs(cajaRep.saldo-cajaRep.neto))}</td><td></td></tr>
        <tr class="cta"><td>(+) Dinero que entró en el mes</td><td></td><td class="num">${M(cajaRep.entradas)}</td><td></td></tr>
        <tr class="cta"><td>(−) Gastos del mes pagados en el mes</td><td></td><td class="num">${Mneg(cajaRep.gastosMes+cajaRep.material+cajaRep.graduacion)}</td><td></td></tr>
        <tr class="cta"><td>(−) Gastos de meses anteriores pagados ahora<span class="nota">Cuentas por pagar que se cancelaron este mes. No bajan la ganancia de este mes: ya se restaron en su mes.</span></td><td></td><td class="num">${Mneg(cajaRep.atrasados)}</td><td></td></tr>
        ${cajaRep.detAtrasados.map(g=>`<tr class="det"><td>${esc(g.descripcion||"Gasto")}<span class="nota">gasto de ${esc(mesGasto(g)||"—")} · pagado el ${fechaCorta(g.fecha)}</span></td><td class="num">${Mneg(g.monto)}</td><td></td><td></td></tr>`).join("")}
        <tr class="cta"><td>(−) Pagos de deudas anteriores<span class="nota">Se restan de la utilidad de este mes (en Otros gastos), porque ese dinero ya no queda disponible.</span></td><td></td><td class="num">${Mneg(cajaRep.deudas)}</td><td></td></tr>
        ${cajaRep.detDeudas.map(g=>`<tr class="det"><td>${esc(g.descripcion||"Pago de deuda")}<span class="nota">pagado el ${fechaCorta(g.fecha)}</span></td><td class="num">${Mneg(g.monto)}</td><td></td><td></td></tr>`).join("")}
        ${fTotal("Saldo en caja al cierre del mes",Math.abs(cajaRep.saldo),"tot",cajaRep.saldo<0)}
      </tbody>
    </table>
    <p class="pie">La utilidad del mes y el dinero en caja no son iguales: la utilidad resta cada gasto en el mes al que pertenece; la caja muestra cuándo salió el dinero (pagos atrasados, deudas). Las cuentas por pagar pendientes aparecen en la sección IV.</p>`;
  const hGraduacion=(ingGraduacion>0||costoGraduacion>0)?`<h3 class="tit">Nota sobre el evento de graduación</h3>
    <table class="edo"><colgroup><col/><col style="width:130px"/><col style="width:130px"/><col style="width:64px"/></colgroup>
      <tbody>
        ${fSec("En este mes")}
        <tr class="cta"><td>Cobrado de graduación este mes</td><td></td><td class="num">${M(ingGraduacion)}</td><td></td></tr>
        <tr class="cta"><td>Gastos reales del evento asignados a este mes</td><td></td><td class="num">${Mneg(costoGraduacion)}</td><td></td></tr>
        ${fTotal("Resultado de graduación en el mes",Math.abs(gradResMes),"tot",gradResMes<0)}
        ${fSec("Evento completo (todas las secciones)")}
        ${gradEvPorMes.map(x=>`<tr class="det"><td>Cobrado en ${esc(x.mes)}</td><td class="num">${M(x.monto)}</td><td></td><td></td></tr>`).join("")}
        <tr class="cta"><td>Total cobrado del evento</td><td></td><td class="num">${M(gradEvCobrado)}</td><td></td></tr>
        <tr class="cta"><td>Total gastado en el evento</td><td></td><td class="num">${Mneg(gradEvGastos)}</td><td></td></tr>
        ${fTotal("Ganancia real del evento hasta hoy",Math.abs(gradEvGan),"tot",gradEvGan<0)}
        ${gradEvPend>0?`<tr class="det"><td><span class="nota">Pendiente de cobro de graduación: ${M(gradEvPend)}. Cuando se cobre, entra como ingreso del mes en que se pague.</span></td><td></td><td></td><td></td></tr>`:""}
      </tbody>
    </table>
    <p class="pie">${gradResMes<0
      ?`Los gastos del evento asignados a ${esc(mesSel)} superan lo cobrado de graduación en este mes por ${M(Math.abs(gradResMes))}. Esa diferencia se cubrió con los demás ingresos del mes (mensualidades). No es una pérdida del evento: la mayor parte de la graduación se cobró en meses anteriores, donde aparece como ingreso sin costo, y ese dinero se usó en esos meses. Sumando todos los meses, el evento deja la ganancia indicada arriba.`
      :`Los ingresos de graduación se registran en el mes en que se cobran y sus gastos en el mes del evento al que corresponden. La ganancia real del evento es lo cobrado menos todo lo gastado.`}</p>`:"";
  const hGrafica=`<h3 class="tit">V. Análisis gráfico</h3>
    <div class="grafica">${svgGrafica}</div>`;
  const hAnexos=`<h3 class="tit">Anexos</h3>
    <table class="edo"><colgroup><col/><col style="width:130px"/><col style="width:130px"/><col style="width:64px"/></colgroup>
      <tbody>
        ${fSec("Anexo A — Materiales cobrados")}
        ${ventasMes.length?ventasMes.map(v=>{const al=data.alumnos.find(a=>a.id===v.alumno_id);return `<tr class="det"><td>${esc(v.nombre_material)} ×${v.cantidad||1}${al?`<span class="nota">${esc(al.nombre)}${v.fecha_pago?` · pagado el ${fechaCorta(v.fecha_pago)}`:""}</span>`:""}</td><td class="num">${M(v.precio_venta)}</td><td></td><td></td></tr>`;}).join(""):`<tr class="det"><td><span class="nota">Sin materiales cobrados este mes</span></td><td></td><td></td><td></td></tr>`}
        ${fSec("Anexo B — Graduaciones cobradas")}
        ${gradMes.length?gradMes.map(v=>{const al=data.alumnos.find(a=>a.id===v.alumno_id);const det=Array.isArray(v.detalle)?v.detalle:[];return `<tr class="det"><td>${esc(al?.nombre||"—")}${det.length?`<span class="nota">${esc(det.map(d=>d.nombre).join(" + "))}</span>`:""}</td><td class="num">${M(v.precio_venta)}</td><td></td><td></td></tr>`;}).join(""):`<tr class="det"><td><span class="nota">Sin graduaciones cobradas este mes</span></td><td></td><td></td><td></td></tr>`}
      </tbody>
    </table>
    <p class="pie">Criterios: los ingresos cuentan en el mes al que se asignó el pago; los gastos en el mes al que se restan. En costo de ventas se resta lo que cuestan los materiales y los gastos reales registrados del evento de graduación. Las cifras entre paréntesis son restas.</p>`;
  // Padres que deben la mensualidad del mes, por sección (mismo cálculo que los cierres de mes)
  const deudRep=deudoresDelMes(data,mesSel,anioSel);
  const P1=(n)=>`${(Number(n)||0).toFixed(1)}%`;
  const hDeudores=`<h3 class="tit">Padres que deben ${mesSel} <span class="nota">(mensualidad del mes sin pagar, por sección · estado al ${hoyTxt})</span></h3>
    ${deudRep.total.padres?`<table class="edo"><colgroup><col/><col style="width:78px"/><col style="width:78px"/><col style="width:96px"/><col style="width:130px"/></colgroup>
      <thead><tr><th>Sección</th><th class="num">Padres</th><th class="num">Deben</th><th class="num">% que debe</th><th class="num">Cuánto deben</th></tr></thead>
      <tbody>
        ${deudRep.secciones.map(x=>`<tr class="cta${x.deudores?" deu":""}"><td>${esc(x.nombre)}</td><td class="num">${x.padres}</td><td class="num">${x.deudores}</td><td class="num">${P1(x.pct)}</td><td class="num">${x.deudores?M(x.monto):"Al día"}</td></tr>`).join("")}
        <tr class="tot"><td>Toda la escuela</td><td class="num">${deudRep.total.padres}</td><td class="num">${deudRep.total.deudores}</td><td class="num">${P1(deudRep.total.pct)}</td><td class="num">${M(deudRep.total.monto)}</td></tr>
      </tbody>
    </table>
    <p class="pie">${deudRep.total.deudores?`${deudRep.total.deudores} de ${deudRep.total.padres} padres (${P1(deudRep.total.pct)}) no han pagado la mensualidad de ${mesSel}; entre todos deben ${M(deudRep.total.monto)}.`:`Todos los padres pagaron la mensualidad de ${mesSel}.`} Un padre con hijos en dos secciones cuenta en cada una, pero una sola vez en el total.</p>`
    :`<p class="pie">Todavía no hay cobros de ${mesSel} enviados a los padres.</p>`}`;
  const hojas=[
    {k:"resultados",t:"Estado de resultados",html:hResultados},
    {k:"pendientes",t:"Pendientes",html:hPendientes},
    {k:"deudores",t:"Padres que deben",html:hDeudores,excelPropio:true},
    {k:"flujo",t:"Flujo de caja",html:hFlujo},
    ...(hGraduacion?[{k:"graduacion",t:"Graduación",html:hGraduacion}]:[]),
    {k:"grafica",t:"Gráfica",html:hGrafica,sinExcel:true},
    {k:"anexos",t:"Anexos",html:hAnexos},
  ];
  const estadoHTML=hojas.map(h=>h.html).join("\n");

  const EDO_CSS=`
    .edo,.tit,.pie,.aviso{font-family:'IBM Plex Sans',Arial,sans-serif}
    .edo .num,.edo .pct{font-family:'IBM Plex Mono',Consolas,monospace}
    .edo{width:100%;table-layout:fixed;border-collapse:collapse;font-size:13px;color:#000000}
    .edo th{font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#555555;font-weight:700;text-align:left;padding:6px 8px;border-bottom:2px solid #000000}
    .edo td{padding:6px 8px;vertical-align:top}
    .edo .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
    .edo .pct{text-align:right;white-space:nowrap;color:#888888;font-size:11px}
    .edo .sec td{padding-top:16px;font-weight:800;font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:#000000;border-bottom:1px solid #000000}
    .edo .cta td{border-bottom:1px solid #FFFFFF}
    .edo .cta td:first-child{padding-left:16px}
    .edo .det td{font-size:12px;color:#000000;padding-top:3px;padding-bottom:3px}
    .edo .det td:first-child{padding-left:34px}
    .edo .det .num{color:#555555}
    .edo .nota{display:block;font-size:10.5px;color:#888888;font-weight:400;text-transform:none;letter-spacing:0}
    .edo .tot td{font-weight:700;border-top:1px solid #000000}
    .edo .sub td{font-weight:800;background:#FFFFFF;border-top:1px solid #000000;border-bottom:1px solid #000000}
    .edo .neta td{font-weight:800;font-size:15px;background:#FFFFFF;color:#15803D;border-top:2px solid #000000;border-bottom:4px double #000000;padding-top:10px;padding-bottom:10px}
    .edo .neta.perdida td{background:#FFFFFF;color:#B91C1C}
    .edo .ok{color:#000000}
    .edo .pend td{background:#FFFFFF;color:#B91C1C;font-weight:600;border-top:1px dashed #000000;border-bottom:1px dashed #000000}
    .edo .pend td:first-child{padding-left:34px;border-left:3px solid #000000}
    .edo .pend .num{color:#B91C1C}
    .edo .deu .num:nth-last-child(-n+2){color:#B91C1C}
    .edo .badge,.aviso .badge{display:inline-block;background:#B91C1C;color:#FFFFFF;font-size:9.5px;font-weight:800;letter-spacing:.4px;padding:2px 7px;border-radius:10px;margin-right:4px;vertical-align:1px}
    .aviso{background:#FFFFFF;border:1px solid #000000;border-left:4px solid #000000;border-radius:8px;padding:10px 14px;font-size:13px;color:#000000;margin-bottom:14px}
    .tit{font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:#000000;margin:26px 0 6px}
    .tit .nota{display:inline;font-size:11px;color:#888888;font-weight:400;text-transform:none;letter-spacing:0}
    .grafica{border:1px solid #E5E5E5;border-radius:8px;padding:10px 12px}
    .grafica svg{max-width:760px;margin:0 auto}
    .pie{font-size:11px;color:#888888;margin-top:18px;line-height:1.5}`;

  // ── VISTA SENCILLA (para quien no sabe de contabilidad) ──
  // Usa exactamente las mismas cifras del estado de resultados; solo cambia
  // cómo se explican: frases cortas, barras y palabras de todos los días.
  const Ls=(n)=>`L ${Math.round(Number(n)||0).toLocaleString("es-HN")}`;
  const deCien=(v)=>ingresoTotal>0?Math.round(v/ingresoTotal*100):0;
  const fuentes=[
    {t:"Mensualidades",e:`Lo que pagaron los padres por las clases (${compsMes.length} ${compsMes.length===1?"pago":"pagos"})`,v:ingMensualidades},
    {t:"Recargos por pagar tarde",e:"Lo extra que pagaron quienes se atrasaron (mora)",v:ingMora},
    {t:"Libros y materiales",e:"Lo que pagaron los padres por libros y materiales",v:ingMateriales},
    {t:"Graduación",e:`Cuotas de graduación cobradas este mes (${gradMes.length} ${gradMes.length===1?"alumno":"alumnos"})`,v:ingGraduacion},
    {t:"Otros ingresos",e:"Donaciones, eventos y otros ingresos registrados",v:ingExtra},
  ].filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
  const topOtros=detOtros.slice(0,3).map(x=>x.label).join(", ");
  const usos=[
    {t:"Salarios de maestros",e:`${detSalarios.length} ${detSalarios.length===1?"pago":"pagos"} de salario`,v:totSalarios},
    {t:"Renta del local",e:"Lo que se paga por el lugar donde funciona la escuela",v:totRenta},
    {t:"Otros gastos",e:topOtros?`Por ejemplo: ${topOtros}${detOtros.length>3?"…":""}`:"Servicios, compras y otros pagos",v:totOtros},
    {t:"Compra de libros y materiales",e:"Lo que costaron a la editorial los libros que se vendieron",v:costoMateriales},
    {t:"Gastos de la graduación",e:"Lo que se gastó en el evento este mes",v:costoGraduacion},
  ].filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
  const maxBarra=Math.max(ingresoTotal,totalEgresos,1);
  const fila=(x,total,cls)=>`<div class="fila"><div class="txt"><b>${esc(x.t)}</b><span>${esc(x.e)}</span></div><div class="monto">${Ls(x.v)}<small>${total>0?Math.round(x.v/total*100):0}%</small></div><div class="barra"><i class="${cls}" style="width:${total>0?Math.max(x.v/total*100,1.5):0}%"></i></div></div>`;
  const sinMov=ingresoTotal===0&&totalEgresos===0;
  const titular=sinMov?`Todavía no hay movimientos registrados en ${mesSel}.`
    :resultado>=0?`En ${mesSel} a la escuela le quedaron <b class="bien">${Ls(resultado)}</b> de ganancia.`
    :`En ${mesSel} se gastó <b class="mal">${Ls(Math.abs(resultado))} más</b> de lo que entró.`;
  const bajada=sinMov?"Cuando registres cobros y gastos de este mes, aquí verás el resumen."
    :`Entraron ${Ls(ingresoTotal)} y se gastaron ${Ls(totalEgresos)}. `+(resultado>=0
      ?(ingresoTotal>0?`De cada L 100 que entraron, quedaron L ${deCien(resultado)}.`:"")
      :"Esa diferencia sale del dinero que había guardado de meses anteriores.");
  const puntos=[];
  if(totSalarios>0&&ingresoTotal>0)puntos.push(`Los salarios se llevan <b>L ${deCien(totSalarios)} de cada L 100</b> que entran.`);
  if(resultado<0&&usos[0])puntos.push(`El gasto más grande del mes fue <b>${esc(usos[0].t.toLowerCase())}</b> (${Ls(usos[0].v)}).`);
  if(totPorPagar>0)puntos.push(`Falta pagar <b>${Ls(totPorPagar)}</b> de este mes (${esc(porPagar.map(x=>x.label).join(", "))}). Todavía no está restado: cuando se pague, la ganancia del mes quedaría en <b>${resultado-totPorPagar<0?"−":""}${Ls(Math.abs(resultado-totPorPagar))}</b>.`);
  if(totPorCobrar>0)puntos.push(`Todavía le deben a la escuela <b>${Ls(totPorCobrar)}</b> de este mes (${esc(porCobrar.map(x=>`${x.label.toLowerCase()} ${Ls(x.monto)}`).join(", "))}). Se sumará como ingreso cuando lo paguen.`);
  if(!totPorPagar&&!totPorCobrar&&!sinMov)puntos.push("No hay cuentas pendientes: nadie le debe a la escuela y la escuela no debe nada de este mes.");
  puntos.push(`Al cierre del mes debería haber <b>${cajaRep.saldo<0?"−":""}${Ls(Math.abs(cajaRep.saldo))}</b> en caja. La ganancia y la caja no siempre coinciden: a veces se pagan cosas de meses anteriores o se cobra por adelantado.`);
  const GLOSARIO=[
    ["Ingresos","Todo el dinero que entró a la escuela."],
    ["Egresos","Todo lo que se gastó."],
    ["Utilidad neta","La ganancia: lo que queda después de pagar todo. Si es negativa se llama pérdida."],
    ["Margen neto","De cada L 100 que entran, cuántos quedan de ganancia."],
    ["Costo de ventas","Lo que costó comprar lo que se vendió (libros, materiales, graduación)."],
    ["Gastos de operación","Lo necesario para que la escuela funcione: salarios, renta, servicios."],
    ["Cuentas por cobrar","Dinero que le deben a la escuela."],
    ["Cuentas por pagar","Dinero que la escuela debe."],
    ["Flujo de caja","Cuándo entró y salió el dinero de verdad, por fecha de pago."],
    ["(L 1,000)","Un número entre paréntesis es una resta."],
  ];
  const sencilloHTML=(paraPdf=false)=>`<div class="sen${paraPdf?" pdf":""}">
    <div class="titular"><h2>${titular}</h2><p>${bajada}</p></div>
    <div class="tres">
      <div class="caja"><span>Dinero que entró</span><strong class="bien">${Ls(ingresoTotal)}</strong><em>Mensualidades, libros, graduación y otros</em></div>
      <div class="caja"><span>Dinero que se gastó</span><strong class="gasto">${Ls(totalEgresos)}</strong><em>Salarios, renta, compras y otros</em></div>
      <div class="caja fuerte"><span>${resultado>=0?"Lo que quedó (ganancia)":"Lo que faltó (pérdida)"}</span><strong class="${resultado>=0?"bien":"mal"}">${resultado<0?"−":""}${Ls(Math.abs(resultado))}</strong><em>${ingresoTotal>0?(resultado>=0?`L ${deCien(resultado)} de cada L 100`:"Se gastó más de lo que entró"):"—"}</em></div>
    </div>
    <div class="balanza">
      <div class="lin"><span>Entró</span><div class="barra"><i class="ent" style="width:${ingresoTotal/maxBarra*100}%"></i></div><b>${Ls(ingresoTotal)}</b></div>
      <div class="lin"><span>Se gastó</span><div class="barra"><i class="sal" style="width:${totalEgresos/maxBarra*100}%"></i></div><b>${Ls(totalEgresos)}</b></div>
    </div>
    <div class="dos">
      <div class="bloque"><h3>¿De dónde vino el dinero?</h3>${fuentes.length?fuentes.map(x=>fila(x,ingresoTotal,"ent")).join(""):`<p class="vacio">No entró dinero este mes.</p>`}</div>
      <div class="bloque"><h3>¿En qué se gastó?</h3>${usos.length?usos.map(x=>fila(x,totalEgresos,"sal")).join(""):`<p class="vacio">No hay gastos registrados este mes.</p>`}</div>
    </div>
    ${deudRep.total.padres?`<div class="bloque deud"><h3>Padres que deben ${mesSel}</h3>
      <div class="dtot"><div><span>Padres que deben</span><strong class="${deudRep.total.deudores?"mal":"bien"}">${deudRep.total.deudores} de ${deudRep.total.padres}</strong></div><div><span>% de la escuela</span><strong class="${deudRep.total.deudores?"mal":"bien"}">${P1(deudRep.total.pct)}</strong></div><div><span>Cuánto deben juntos</span><strong class="${deudRep.total.monto?"mal":"bien"}">${Ls(deudRep.total.monto)}</strong></div></div>
      ${deudRep.secciones.map(x=>`<div class="fila"><div class="txt"><b>${esc(x.nombre)}</b><span>${x.deudores} de ${x.padres} ${x.padres===1?"padre debe":"padres deben"}</span></div><div class="monto ${x.deudores?"mal":"bien"}">${x.deudores?Ls(x.monto):"Al día"}<small>${P1(x.pct)}</small></div><div class="barra"><i class="deu" style="width:${Math.min(100,x.pct)}%"></i></div></div>`).join("")}
    </div>`:""}
    <div class="bloque"><h3>Lo más importante</h3><ul>${puntos.map(p=>`<li>${p}</li>`).join("")}</ul></div>
    ${paraPdf?`<div class="bloque glos"><h3>Palabras del reporte contable</h3>${GLOSARIO.map(([a,b])=>`<p><b>${a}:</b> ${b}</p>`).join("")}</div>`
      :`<details class="bloque glos"><summary>¿Qué significan las palabras del reporte contable?</summary>${GLOSARIO.map(([a,b])=>`<p><b>${a}:</b> ${b}</p>`).join("")}</details>`}
    <p class="pie">Son las mismas cifras del estado de resultados, explicadas de forma sencilla. Cifras en Lempiras, redondeadas.</p>
  </div>`;
  const SEN_CSS=`
    .sen{--t:#1F2937;--s:#5B6576;--b:#DCE1E8;--sup:#FFFFFF;--sup2:#F5F7FA;--ent:#2A5E45;--sal:#D9641E;--mal:#8E3131;--az:#1B2A4A;font-family:'IBM Plex Sans',Arial,sans-serif;color:var(--t)}
    html[data-fondo="oscuro"] .sen:not(.pdf){--t:#E9EDEF;--s:#8696A0;--b:#40444A;--sup:#2A2D31;--sup2:#33363B;--ent:#7FC9A3;--sal:#F0A46A;--mal:#EE9A9A;--az:#E9EDEF}
    .sen h2,.sen h3,.sen strong{font-family:'IBM Plex Sans',Arial,sans-serif}
    .sen .lin b,.sen .fila .monto{font-family:'IBM Plex Mono',Consolas,monospace}
    .sen .titular{border-left:4px solid var(--sal);padding:4px 0 4px 14px;margin-bottom:16px}
    .sen .titular h2{font-size:21px;font-weight:600;margin:0;color:var(--az);line-height:1.35}
    .sen .titular p{font-size:14px;color:var(--s);margin:6px 0 0;line-height:1.5}
    .sen .bien{color:var(--ent)} .sen .mal{color:var(--mal)} .sen .gasto{color:var(--sal)}
    .sen .tres{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px}
    .sen .caja{border:1px solid var(--b);border-radius:6px;padding:12px 14px;background:var(--sup)}
    .sen .caja.fuerte{background:var(--sup2)}
    .sen .caja span{display:block;font-size:12px;color:var(--s)}
    .sen .caja strong{display:block;font-size:24px;margin:2px 0}
    .sen .caja em{display:block;font-size:11.5px;color:var(--s);font-style:normal}
    .sen .balanza{border:1px solid var(--b);border-radius:6px;padding:12px 14px;margin-bottom:16px;background:var(--sup)}
    .sen .lin{display:grid;grid-template-columns:70px 1fr 110px;gap:10px;align-items:center;font-size:13px;padding:4px 0}
    .sen .lin b{text-align:right;font-variant-numeric:tabular-nums}
    .sen .barra{height:12px;background:var(--sup2);border-radius:2px;overflow:hidden}
    .sen .barra i{display:block;height:100%;border-radius:2px}
    .sen .barra i.ent{background:var(--ent)} .sen .barra i.sal{background:var(--sal)}
    .sen .dos{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .sen .bloque{border:1px solid var(--b);border-radius:6px;padding:12px 14px;margin-bottom:12px;background:var(--sup)}
    .sen .bloque h3{font-size:15px;font-weight:600;margin:0 0 8px;color:var(--az)}
    .sen .fila{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:8px 0;border-bottom:1px solid var(--b)}
    .sen .fila:last-child{border-bottom:none}
    .sen .fila .txt b{display:block;font-size:13.5px}
    .sen .fila .txt span{display:block;font-size:11.5px;color:var(--s);line-height:1.4}
    .sen .fila .monto{text-align:right;font-weight:700;font-size:13.5px;white-space:nowrap;font-variant-numeric:tabular-nums}
    .sen .fila .monto small{display:block;font-weight:400;font-size:11px;color:var(--s)}
    .sen .fila .barra{grid-column:1/-1;height:8px;margin-top:4px}
    .sen ul{margin:0;padding-left:18px} .sen li{font-size:13.5px;line-height:1.55;margin-bottom:6px}
    .sen .vacio{font-size:13px;color:var(--s);margin:0}
    .sen .glos summary{cursor:pointer;font-family:'IBM Plex Sans',Arial,sans-serif;font-weight:600;font-size:14px;color:var(--az)}
    .sen .glos p{font-size:13px;margin:6px 0 0;line-height:1.45}
    .sen .pie{font-size:11px;color:var(--s);margin-top:6px}
    .sen .barra i.deu{background:var(--mal)}
    .sen .dtot{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 6px;padding-bottom:10px;border-bottom:1px solid var(--b)}
    .sen .dtot span{display:block;font-size:11.5px;color:var(--s)}
    .sen .dtot strong{display:block;font-family:'IBM Plex Mono',Consolas,monospace;font-size:19px;font-weight:600;white-space:nowrap}
    @media (max-width:700px){.sen .tres,.sen .dos{grid-template-columns:1fr}.sen .lin{grid-template-columns:60px 1fr 90px}}`;

  // Documento completo del reporte (se usa para descargar el PDF y para imprimir)
  const nombreArchivo=`${vista==="sencilla"?"Resumen del mes":"Estado de resultados"} ${mesSel} ${anioSel}`;
  const documentoHTML=()=>{
    return `<!DOCTYPE html><html><head><meta charset="utf-8">${LINK_FUENTES}<title>${nombreArchivo}</title>
      <style>
        @page { size: letter portrait; margin: 14mm; }
        *{margin:0;padding:0;box-sizing:border-box;font-family:'IBM Plex Sans',Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}${CSS_CIFRAS}
        body{color:#000000}
        .head{display:flex;align-items:center;gap:18px;border-bottom:3px solid #000000;padding-bottom:12px;margin-bottom:16px}
        .head h1{font-size:24px;color:#000000}
        .head p{font-size:12px;color:#555555;margin-top:2px}
        .cards{display:flex;gap:10px;margin-bottom:18px}
        .card{flex:1;border:1px solid #E5E5E5;border-radius:8px;padding:10px}
        .card .lbl{font-size:10px;color:#555555;text-transform:uppercase;letter-spacing:.4px}
        .card .val{font-size:17px;font-weight:800;margin-top:2px}
        tr{page-break-inside:avoid}
        .firmas{display:flex;gap:60px;margin-top:50px}
        .firmas div{flex:1;border-top:1px solid #000000;padding-top:6px;text-align:center;font-size:11px;color:#000000}
        ${vista==="sencilla"?SEN_CSS:EDO_CSS}
      </style></head><body>
      <div class="head">
        <div style="width:140px;height:140px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#F2F2F2;border:1px solid #E5E5E5;border-radius:16px;padding:8px"><img src="${LOGO_SEEDS}" alt="Seeds English School" style="max-width:100%;max-height:100%;object-fit:contain"/></div>
        <div>
          <h1>Seeds English School</h1>
          <p>Jesús de Otoro, Intibucá, Honduras</p>
          <p style="margin-top:6px;font-size:15px;font-weight:800;color:#000000">${vista==="sencilla"?"RESUMEN DEL MES":"ESTADO DE RESULTADOS"} — ${mesSel.toUpperCase()} ${anioSel}</p>
          <p>Del 1 al ${new Date(anioSel,MESES.indexOf(mesSel)+1,0).getDate()} de ${mesSel} de ${anioSel} · Cifras en Lempiras · Generado el ${hoyTxt}</p>
        </div>
      </div>
      ${vista==="sencilla"?sencilloHTML(true):`<div class="cards">
        <div class="card"><div class="lbl">Total ingresos</div><div class="val">${M(ingresoTotal)}</div></div>
        <div class="card"><div class="lbl">Total egresos</div><div class="val">${M(totalEgresos)}</div></div>
        <div class="card" style="border-color:${resultado>=0?"#15803D":"#B91C1C"}"><div class="lbl">${resultado>=0?"Utilidad neta":"Pérdida neta"}</div><div class="val" style="color:${resultado>=0?"#15803D":"#B91C1C"}">${resultado>=0?M(resultado):`(${M(Math.abs(resultado))})`}</div></div>
        <div class="card"><div class="lbl">Margen neto</div><div class="val">${margen}</div></div>
      </div>
      ${estadoHTML}
      <div class="firmas"><div>Elaborado por</div><div>Revisado / Aprobado</div></div>`}
      </body></html>`;
  };

  // Descargar el PDF directamente como archivo (sin ventana de impresión)
  const[generando,setGenerando]=useState(false);
  const[pdfListo,setPdfListo]=useState(null); // {url,nombre,blob}
  const cerrarPdf=()=>{if(pdfListo){setTimeout(()=>URL.revokeObjectURL(pdfListo.url),60000);}setPdfListo(null);};
  const descargarPDF=async()=>{
    if(generando)return;
    setGenerando(true);
    const html=documentoHTML();
    // Se toma el estilo y el cuerpo del documento y se limitan a un contenedor
    // para no afectar el resto de la aplicación mientras se genera el archivo.
    const css=(html.match(/<style>([\s\S]*?)<\/style>/)||[])[1]||"";
    const cuerpo=(html.match(/<body>([\s\S]*)<\/body>/)||[])[1]||"";
    const cssLocal=css.replace(/@page[^}]*\}/,"").replace(/@media print\{[^}]*\}\}/,"").replace(/\*\{/g,".pdfroot,.pdfroot *{").replace(/(^|\s)body\{/,"$1.pdfroot{");
    const contenido=`<div class="pdfroot" style="width:100%;background:#F2F2F2"><style>${cssLocal}</style>${cuerpo}</div>`;
    try{
      const html2pdf=(await import("html2pdf.js")).default;
      await cargarFuentesInforme();
      const pdfBlob=await html2pdf().set({
        margin:[10,10,12,10],
        filename:`${nombreArchivo}.pdf`,
        image:{type:"jpeg",quality:0.96},
        html2canvas:{scale:2,useCORS:true,backgroundColor:"#F2F2F2",scrollY:0},
        jsPDF:{unit:"mm",format:"letter",orientation:"portrait"},
        pagebreak:{mode:["css","legacy"],avoid:["tr",".grafica",".cards",".aviso",".firmas",".head",".fila",".caja",".titular",".balanza",".glos p",".sen li"]},
      }).from(contenido,"string").outputPdf("blob");
      // Se genera el archivo y se muestra una ventana con el enlace de descarga:
      // el clic del usuario sobre el enlace es lo que más confiable funciona
      // en todos los navegadores (algunos bloquean descargas automáticas).
      const blob=pdfBlob instanceof Blob?pdfBlob:new Blob([pdfBlob],{type:"application/pdf"});
      const pdf=new Blob([blob],{type:"application/pdf"});
      if(pdfListo)URL.revokeObjectURL(pdfListo.url);
      setPdfListo({url:URL.createObjectURL(pdf),nombre:`${nombreArchivo}.pdf`,blob:pdf});
    }catch(e){
      showToast&&showToast("No se pudo generar el PDF: "+e.message,"error");
    }finally{
      setGenerando(false);
    }
  };

  // Imprimir (abre el diálogo de impresión del navegador)
  const imprimir=()=>{
    const html=documentoHTML();
    const w=window.open("","_blank");
    if(!w){showToast&&showToast("Permite las ventanas emergentes para descargar el PDF","error");return;}
    w.document.write(html);
    w.document.close();
    setTimeout(()=>{w.focus();w.print();},400);
  };

  // ── Vista tipo hoja de cálculo en pantalla ──
  const[hojaSel,setHojaSel]=useState("resultados");
  const hojaActiva=hojas.find(h=>h.k===hojaSel)||hojas[0];
  // Agrega la columna de número de fila (como en Excel) a las tablas de la hoja
  const comoHoja=(html)=>html.replace(/<colgroup>/g,'<colgroup><col style="width:38px"/>').replace(/<tr([^>]*)>\s*<th/g,'<tr$1><th class="rn"></th><th').replace(/<tr([^>]*)>(?!\s*<th)/g,'<tr$1><td class="rn"></td>');
  const HOJA_CSS=`
    .hojaW{counter-reset:fila}
    .hojaW .edo{border:1px solid #C9D1DC;margin-bottom:4px}
    .hojaW .edo td,.hojaW .edo th{border:1px solid #DCE1E8 !important;padding:5px 8px}
    .hojaW .edo th{background:#EEF1F5;color:#3F4A5A}
    .hojaW .edo tr{counter-increment:fila}
    .hojaW .edo .rn{background:#EEF1F5;color:#7A8597;font-size:10.5px;text-align:center;padding:5px 2px !important;font-family:Calibri,Arial,sans-serif}
    .hojaW .edo td.rn::before,.hojaW .edo th.rn::before{content:counter(fila)}
    .hojaW .edo .sec td{background:#F3F5F8;padding-top:7px}
    .hojaW .edo .sec td.rn{background:#EEF1F5}
    .hojaW .edo .cta td:nth-child(2){padding-left:14px}
    .hojaW .edo .det td:nth-child(2){padding-left:28px}
    .hojaW .edo .pend td:nth-child(2){padding-left:28px}
    .hojaW .edo .pend td:first-child{border-left:1px solid #DCE1E8 !important}
    .hojaW .tit{margin:14px 0 6px}
    .hojaW .tit:first-child{margin-top:0}
    .pestanas{display:flex;gap:2px;flex-wrap:wrap;border-bottom:2px solid #1B2A4A;margin-bottom:12px}
    .pestanas button{padding:7px 14px;border:1px solid #CDD3DC;border-bottom:none;border-radius:4px 4px 0 0;background:#F3F5F8;color:#3F4A5A;font-size:12.5px;font-weight:600;font-family:inherit;cursor:pointer}
    .pestanas button[aria-selected="true"]{background:#1B2A4A;color:#fff;border-color:#1B2A4A}
    html[data-fondo="oscuro"] .hojaW .edo,html[data-fondo="oscuro"] .hojaW .edo td,html[data-fondo="oscuro"] .hojaW .edo th{border-color:#40444A !important}
    html[data-fondo="oscuro"] .hojaW .edo th,html[data-fondo="oscuro"] .hojaW .edo .rn,html[data-fondo="oscuro"] .hojaW .edo .sec td{background:#33363B !important}
    html[data-fondo="oscuro"] .hojaW .edo .rn{color:#8696A0 !important}
    html[data-fondo="oscuro"] .pestanas{border-color:#D9641E}
    html[data-fondo="oscuro"] .pestanas button{background:#33363B;color:#D1D7DB;border-color:#40444A}
    html[data-fondo="oscuro"] .pestanas button[aria-selected="true"]{background:#D9641E;color:#fff;border-color:#D9641E}`;

  // ── Descargar Excel: una hoja por cada parte del reporte ──
  const[generandoXls,setGenerandoXls]=useState(false);
  const aNumero=(t)=>{const s=String(t).trim();if(!/^\(?L\s?-?[\d,]+(\.\d+)?\)?$/.test(s))return null;const v=parseFloat(s.replace(/[^\d.\-]/g,""));return s.startsWith("(")?-v:v;};
  const FMT_L='"L "#,##0.00;("L "#,##0.00)';
  const hojaAFilas=(html)=>{
    const raiz=new DOMParser().parseFromString(`<div>${html}</div>`,"text/html").body.firstChild;
    const filas=[];
    const texto=(el)=>(el?.textContent||"").replace(/\s+/g," ").trim();
    raiz.childNodes.forEach(n=>{
      if(n.nodeType!==1)return;
      if(n.matches("h3.tit")){if(filas.length)filas.push([]);filas.push([{value:texto(n),fontWeight:"bold",fontSize:12,textColor:"#1B2A4A"}]);return;}
      if(n.matches("p.pie,div.aviso")){filas.push([{value:texto(n),textColor:n.matches(".aviso")?"#8E3131":"#5B6576",columnSpan:5},null,null,null,null]);return;}
      if(!n.matches("table"))return;
      n.querySelectorAll("tr").forEach(tr=>{
        const cls=tr.className||"";
        const celdas=[...tr.children];
        if(celdas[0]?.tagName==="TH"){filas.push(["Concepto","Parcial","Total","% ingr.","Detalle"].map(v=>({value:v,fontWeight:"bold",backgroundColor:"#1B2A4A",textColor:"#FFFFFF",align:v==="Concepto"||v==="Detalle"?"left":"right"})));return;}
        const c0=celdas[0]?.cloneNode(true);const notas=c0?[...c0.querySelectorAll(".nota")].map(x=>texto(x)).join(" · "):"";
        c0&&c0.querySelectorAll(".nota").forEach(x=>x.remove());
        const negrita=/\b(sec|tot|sub|neta)\b/.test(cls);
        const base={fontWeight:negrita?"bold":undefined,backgroundColor:/\bsec\b/.test(cls)?"#E8ECF2":/\b(sub|neta)\b/.test(cls)?"#F3F5F8":undefined,
          textColor:/\bpend\b|perdida/.test(cls)?"#8E3131":/\bneta\b/.test(cls)?"#2A5E45":undefined,topBorderStyle:/\b(tot|sub|neta)\b/.test(cls)?"thin":undefined};
        let concepto=texto(c0),detalle=notas;if(!concepto&&detalle){concepto=detalle;detalle="";}
        const fila=[{...base,value:concepto,indent:/\bdet\b|\bpend\b/.test(cls)?2:/\bcta\b/.test(cls)?1:0}];
        [1,2,3].forEach(i=>{const t=texto(celdas[i]);const v=aNumero(t);const pct=/^-?[\d.]+%$/.test(t)?parseFloat(t)/100:null;
          fila.push(v!==null?{...base,value:v,type:Number,format:FMT_L}:pct!==null?{...base,value:pct,type:Number,format:"0.0%"}:{...base,value:t||null,align:"right"});});
        fila.push({...base,value:detalle||null,textColor:"#5B6576",fontWeight:undefined});
        filas.push(fila);
      });
    });
    return filas;
  };
  const descargarExcel=async()=>{
    if(generandoXls)return;setGenerandoXls(true);
    try{
      const writeExcelFile=(await import("write-excel-file/browser")).default;
      // Encabezado formal: fila con el logo, nombre de la institución, título y fecha
      const logoXls=await logoParaExcel(marcaRep.logoSrc);
      const encabezado=(t)=>encabezadoExcel("A",{ancho:5,logo:logoXls,nombre:marcaRep.nombreO("Seeds English School"),sub:"Finanzas · Reportes",titulo:t,periodo:`${mesSel} ${anioSel}`});
      const cols=[{width:46},{width:16},{width:16},{width:10},{width:60}];
      const resumen=[...encabezado("Resumen del mes"),
        [{value:"Concepto",fontWeight:"bold",backgroundColor:"#1B2A4A",textColor:"#FFFFFF"},{value:"Monto",fontWeight:"bold",backgroundColor:"#1B2A4A",textColor:"#FFFFFF",align:"right"},{value:"%",fontWeight:"bold",backgroundColor:"#1B2A4A",textColor:"#FFFFFF",align:"right"},null,{value:"Qué es",fontWeight:"bold",backgroundColor:"#1B2A4A",textColor:"#FFFFFF"}],
        [{value:"Dinero que entró",fontWeight:"bold",backgroundColor:"#E8ECF2"},{value:ingresoTotal,type:Number,format:FMT_L,fontWeight:"bold",backgroundColor:"#E8ECF2"},{value:1,type:Number,format:"0%",backgroundColor:"#E8ECF2"},null,null],
        ...fuentes.map(x=>[{value:x.t,indent:1},{value:x.v,type:Number,format:FMT_L},{value:ingresoTotal?x.v/ingresoTotal:0,type:Number,format:"0.0%"},null,{value:x.e,textColor:"#5B6576"}]),
        [{value:"Dinero que se gastó",fontWeight:"bold",backgroundColor:"#E8ECF2"},{value:totalEgresos,type:Number,format:FMT_L,fontWeight:"bold",backgroundColor:"#E8ECF2"},{value:ingresoTotal?totalEgresos/ingresoTotal:0,type:Number,format:"0.0%",backgroundColor:"#E8ECF2"},null,null],
        ...usos.map(x=>[{value:x.t,indent:1},{value:x.v,type:Number,format:FMT_L},{value:ingresoTotal?x.v/ingresoTotal:0,type:Number,format:"0.0%"},null,{value:x.e,textColor:"#5B6576"}]),
        [{value:resultado>=0?"Lo que quedó (ganancia)":"Lo que faltó (pérdida)",fontWeight:"bold",topBorderStyle:"thin",textColor:resultado>=0?"#2A5E45":"#8E3131"},{value:resultado,type:Number,format:FMT_L,fontWeight:"bold",topBorderStyle:"thin",textColor:resultado>=0?"#2A5E45":"#8E3131"},{value:ingresoTotal?resultado/ingresoTotal:0,type:Number,format:"0.0%",topBorderStyle:"thin"},null,null],
        [],[{value:"Falta pagar de este mes"},{value:totPorPagar,type:Number,format:FMT_L}],[{value:"Le deben a la escuela de este mes"},{value:totPorCobrar,type:Number,format:FMT_L}],[{value:"Dinero en caja al cierre"},{value:cajaRep.saldo,type:Number,format:FMT_L}],
      ];
      const img=logoXls?[{...logoXls,dpi:96,anchor:{row:1,column:1},offsetX:4,offsetY:2,title:"Logo"}]:undefined;
      // Hoja 1: Informe financiero tipo tablero (mes vs. mes anterior, bloques y gráficas)
      const [{hojaInforme},{calcularAntiguedad},{extraHoja}]=await Promise.all([import("./informeExcel"),import("./contabilidadExtra"),import("./alertasExcel")]);
      const kSel=anioSel*12+MESES.indexOf(mesSel);
      const mesDe=(k)=>({mes:MESES[((k%12)+12)%12],anio:Math.floor(k/12)});
      const serie=[4,3,2,1,0].map(d=>{const m=mesDe(kSel-d);return{...calcularMesReporte(data,m.mes,m.anio),etq:`${m.mes.slice(0,3)} ${String(m.anio).slice(2)}`};});
      const ant=mesDe(kSel-1);
      const finSel=`${anioSel}-${String(MESES.indexOf(mesSel)+1).padStart(2,"0")}-${String(new Date(anioSel,MESES.indexOf(mesSel)+1,0).getDate()).padStart(2,"0")}`;
      const hoyISO=new Date().toISOString().slice(0,10);
      const informe=await hojaInforme({marca:{nombre:marcaRep.nombreO("Seeds English School")},logo:logoXls,mesTxt:`${mesSel} ${anioSel}`,antTxt:`${ant.mes} ${ant.anio}`,
        actual:serie[4],anterior:serie[3],serie,
        balance:{caja:cajaRep.saldo,porCobrar:calcularAntiguedad(data,finSel<hoyISO?finSel:hoyISO).totCxc,porPagar:(data.cuentas_por_pagar||[]).filter(c=>!c.pagada).reduce((t,c)=>t+(Number(c.monto)||0),0)+rentaPendiente}});
      const libro=[informe,{data:resumen,sheet:"Resumen",columns:cols,images:img,showGridLines:false},
        ...hojas.filter(h=>!h.sinExcel&&!h.excelPropio).map(h=>({data:[...encabezado(h.t),...hojaAFilas(h.html)],sheet:h.t.slice(0,31),columns:cols,images:img,showGridLines:false})),
        ...(deudRep.total.padres?[{sheet:"Padres que deben",columns:[{width:40},{width:12},{width:12},{width:14},{width:18}],images:img,showGridLines:false,data:[...encabezado(`Padres que deben ${mesSel}`),
          ["Sección","Padres","Deben","% que debe","Cuánto deben"].map((v,i)=>({value:v,fontWeight:"bold",backgroundColor:"#1B2A4A",textColor:"#FFFFFF",align:i?"right":"left"})),
          ...deudRep.secciones.map(x=>[{value:x.nombre},{value:x.padres,type:Number},{value:x.deudores,type:Number},{value:x.pct/100,type:Number,format:"0.0%",textColor:x.deudores?"#8E3131":undefined},{value:x.monto,type:Number,format:FMT_L,textColor:x.deudores?"#8E3131":undefined}]),
          [{value:"Toda la escuela",fontWeight:"bold",topBorderStyle:"thin"},{value:deudRep.total.padres,type:Number,fontWeight:"bold",topBorderStyle:"thin"},{value:deudRep.total.deudores,type:Number,fontWeight:"bold",topBorderStyle:"thin"},{value:deudRep.total.pct/100,type:Number,format:"0.0%",fontWeight:"bold",topBorderStyle:"thin"},{value:deudRep.total.monto,type:Number,format:FMT_L,fontWeight:"bold",topBorderStyle:"thin",textColor:deudRep.total.monto?"#8E3131":"#2A5E45"}],
          [],[{value:`Mensualidades de ${mesSel} ${anioSel} sin pagar, estado al ${hoyTxt}. Un padre con hijos en dos secciones cuenta en cada una, pero una sola vez en el total.`,textColor:"#5B6576",columnSpan:5},null,null,null,null]]}]:[])];
      const blob=await writeExcelFile(fuentesExcel(libro),{fontFamily:EXCEL_TEXTO,fontSize:10,features:[extraHoja]}).toBlob();
      const nombre=`Reportes ${mesSel} ${anioSel}.xlsx`;
      if(pdfListo)URL.revokeObjectURL(pdfListo.url);
      setPdfListo({url:URL.createObjectURL(blob),nombre,blob,tipo:"Excel"});
    }catch(e){showToast&&showToast("No se pudo crear el Excel: "+e.message,"error");}
    finally{setGenerandoXls(false);}
  };

  const tarjeta=(t,v,c,sub)=>(<div style={{...card,borderLeft:`3px solid ${c}`,margin:0}}><div style={{fontSize:11,color:"#555555",textTransform:"uppercase",letterSpacing:.4}}>{t}</div><div style={{fontSize:21,fontWeight:800,color:c}}>{v}</div>{sub&&<div style={{fontSize:11,color:"#888888"}}>{sub}</div>}</div>);

  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:8}}>
      <h3 style={{fontSize:16,fontWeight:700,color:"#000000",margin:0}}>📊 {vista==="sencilla"?"Resumen del mes":"Estado de resultados"} — {mesSel} {anioSel}</h3>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <select value={mesSel} onChange={e=>setMesSel(e.target.value)} style={{...input,width:160,cursor:"pointer"}}>
          {MESES.map(m=><option key={m} value={m}>{m}</option>)}
        </select>
        <select value={anioSel} onChange={e=>setAnioSel(Number(e.target.value))} style={{...input,width:100,cursor:"pointer"}}>{[ANIO_ACTUAL,ANIO_ACTUAL-1,ANIO_ACTUAL-2].map(y=><option key={y} value={y}>{y}</option>)}</select>
        <button onClick={descargarPDF} disabled={generando} style={{...btn("#000000"),opacity:generando?.7:1,cursor:generando?"wait":"pointer"}}><Download size={15}/>{generando?"Generando PDF…":"Descargar PDF"}</button>
        <button onClick={descargarExcel} disabled={generandoXls} style={{...btn("#15803D"),opacity:generandoXls?.7:1,cursor:generandoXls?"wait":"pointer"}}><Download size={15}/>{generandoXls?"Generando Excel…":"Descargar Excel"}</button>
        <button onClick={imprimir} style={btnO}><FileText size={15}/>Imprimir</button>
      </div>
    </div>

    {/* Vista sencilla o contable */}
    <div style={{...card,padding:"10px 14px",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
      <div role="tablist" style={{display:"inline-flex",border:"1px solid #CDD3DC",borderRadius:4,overflow:"hidden"}}>
        {[["sencilla","Vista sencilla"],["contable","Vista Excel"]].map(([k,t])=><button key={k} role="tab" className="vista-tab" aria-selected={vista===k} onClick={()=>cambiarVista(k)} style={{padding:"7px 14px",border:"none",borderRight:k==="sencilla"?"1px solid #CDD3DC":"none",background:vista===k?AZUL_MARCA:"#FFFFFF",color:vista===k?"#fff":"#344054",fontSize:13,fontWeight:600,fontFamily:"inherit",cursor:"pointer"}}>{t}</button>)}
      </div>
      <style>{`html[data-fondo="oscuro"] .vista-tab[aria-selected="true"]{background:#D9641E!important;color:#fff!important}`}</style>
      <span style={{fontSize:12,color:"#5B6576"}}>{vista==="sencilla"?"Explicado en palabras sencillas, sin términos contables.":"Como hoja de Excel: celdas, filas y columnas. Para contador o banco."}</span>
    </div>

    {vista==="sencilla"&&<div style={{...card,padding:"20px 22px"}}><style>{SEN_CSS}</style><div dangerouslySetInnerHTML={{__html:sencilloHTML(false)}}/></div>}

    {vista==="contable"&&<>
    {/* Elegir qué egresos desglosar */}
    <div style={{...card,padding:"12px 16px",display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
      <span style={{fontSize:12,fontWeight:700,color:"#000000",marginRight:4}}>Desglosar egresos:</span>
      {egresos.map(e=>{const on=desglose.includes(e.k);return(<button key={e.k} onClick={()=>toggleDesglose(e.k)} style={{display:"inline-flex",alignItems:"center",gap:5,padding:"5px 12px",borderRadius:20,fontSize:12,fontWeight:600,fontFamily:"inherit",cursor:"pointer",border:`1px solid ${on?"#000000":"#888888"}`,background:on?"#FFFFFF":"#F2F2F2",color:on?"#000000":"#555555"}}>{on?<Check size={12}/>:<Plus size={12}/>}{e.k==="salarios"?"Planilla":e.label.replace(" vendidos","")}</button>);})}
      <span style={{flex:1}}/>
      <button onClick={()=>{const n=desglose.length===egresos.length?[]:egresos.map(e=>e.k);setDesglose(n);try{localStorage.setItem("seeds_desglose",JSON.stringify(n));}catch(e){}}} style={{background:"none",border:"none",color:"#000000",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>{desglose.length===egresos.length?"Ninguno":"Todos"}</button>
    </div>

    {/* Resumen */}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:14,marginBottom:16}}>
      {tarjeta("Total ingresos",M(ingresoTotal),"#000000")}
      {tarjeta("Total egresos",M(totalEgresos),"#000000",`costo de ventas ${M(costoMateriales+costoGraduacion)} + gastos ${M(totGastos)}`)}
      {totPorPagar>0&&<div style={{...card,margin:0,borderLeft:"3px solid #000000",background:"#FFFFFF"}}><div style={{fontSize:11,color:"#000000",textTransform:"uppercase",letterSpacing:.4,fontWeight:700}}>⚠ Gastos pendientes</div><div style={{fontSize:21,fontWeight:800,color:"#000000"}}>{M(totPorPagar)}</div><div style={{fontSize:11,color:"#000000"}}>{porPagar.map(x=>x.label).join(", ")}</div></div>}
      {tarjeta(resultado>=0?"Utilidad neta":"Pérdida neta",resultado>=0?M(resultado):`(${M(Math.abs(resultado))})`,resultado>=0?"#15803D":"#B91C1C")}
      {tarjeta("Margen neto",margen,"#000000","de cada L 100 que entran")}
    </div>

    {/* Estado de resultados */}
    <div style={{...card,padding:"22px 24px"}}>
      <style>{EDO_CSS}</style>
      <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:22,flexWrap:"wrap",paddingBottom:16,marginBottom:16,borderBottom:"3px solid #000000"}}>
        <img src={LOGO_SEEDS} alt="Seeds English School" style={{width:130,height:130,objectFit:"contain",background:"#F2F2F2",borderRadius:16,padding:8,border:"1px solid #E5E5E5",boxShadow:"0 4px 14px rgba(15,23,42,.08)"}}/>
        <div style={{textAlign:"left"}}>
          <div style={{fontSize:22,fontWeight:800,color:"#000000"}}>Seeds English School</div>
          <div style={{fontSize:12,color:"#555555"}}>Jesús de Otoro, Intibucá, Honduras</div>
          <div style={{fontSize:15,fontWeight:800,color:"#000000",letterSpacing:.5,marginTop:6}}>ESTADO DE RESULTADOS</div>
          <div style={{fontSize:12,color:"#555555"}}>Del 1 al {new Date(anioSel,MESES.indexOf(mesSel)+1,0).getDate()} de {mesSel} de {anioSel} · Cifras en Lempiras</div>
        </div>
      </div>
      <style>{HOJA_CSS}</style>
      <div className="pestanas" role="tablist">{hojas.map(h=><button key={h.k} role="tab" aria-selected={hojaActiva.k===h.k} onClick={()=>setHojaSel(h.k)}>{h.t}</button>)}</div>
      <div style={{overflowX:"auto"}}><div className="hojaW" style={{minWidth:560,fontFamily:"'IBM Plex Sans',Arial,sans-serif"}} dangerouslySetInnerHTML={{__html:hojaActiva.sinExcel?hojaActiva.html:comoHoja(hojaActiva.html)}}/></div>
      <div style={{fontSize:11,color:"#5B6576",marginTop:8}}>El PDF y la impresión traen todas las hojas juntas. «Descargar Excel» crea un archivo con una hoja por pestaña, más un resumen.</div>
    </div>
    </>}

    {/* PDF listo: enlace de descarga */}
    {pdfListo&&<div onClick={cerrarPdf} style={{position:"fixed",inset:0,background:"rgba(15,23,42,.55)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20}}>
      <div onClick={e=>e.stopPropagation()} style={{background:"#F2F2F2",borderRadius:14,padding:24,width:"100%",maxWidth:400,textAlign:"center",boxShadow:"0 20px 50px rgba(0,0,0,.25)"}}>
        <div style={{fontSize:40,lineHeight:1}}>📄</div>
        <h3 style={{fontSize:17,fontWeight:800,color:"#000000",margin:"10px 0 4px"}}>Tu {pdfListo.tipo||"PDF"} está listo</h3>
        <p style={{fontSize:12,color:"#555555",margin:"0 0 18px",wordBreak:"break-word"}}>{pdfListo.nombre}</p>
        <a href={pdfListo.url} download={pdfListo.nombre} style={{...btn("#000000"),width:"100%",justifyContent:"center",textDecoration:"none",boxSizing:"border-box",padding:"12px 18px",fontSize:14}}><Download size={16}/>Guardar {pdfListo.tipo||"PDF"}</a>
        <div style={{display:"flex",gap:8,marginTop:10}}>
          {!pdfListo.tipo&&<a href={pdfListo.url} target="_blank" rel="noopener" style={{...btnO,flex:1,justifyContent:"center",textDecoration:"none"}}><Eye size={14}/>Abrir PDF</a>}
          {typeof navigator!=="undefined"&&navigator.canShare&&navigator.canShare({files:[new File([pdfListo.blob],pdfListo.nombre,{type:pdfListo.blob.type||"application/pdf"})]})&&<button onClick={()=>navigator.share({files:[new File([pdfListo.blob],pdfListo.nombre,{type:pdfListo.blob.type||"application/pdf"})],title:pdfListo.nombre}).catch(()=>{})} style={{...btnO,flex:1,justifyContent:"center"}}><Send size={14}/>Compartir</button>}
        </div>
        <button onClick={cerrarPdf} style={{marginTop:14,background:"none",border:"none",color:"#555555",fontSize:12,cursor:"pointer",fontFamily:"inherit"}}>Cerrar</button>
      </div>
    </div>}
  </div>);
}

// ── PDF para compartir (WhatsApp, correo…) ──
// Convierte un documento HTML completo en un archivo PDF (Blob) sin abrir la ventana de impresión.
async function htmlAPdf(html, nombre){
  const css=(html.match(/<style>([\s\S]*?)<\/style>/)||[])[1]||"";
  const cuerpo=(html.match(/<body>([\s\S]*)<\/body>/)||[])[1]||"";
  const cssLocal=css.replace(/@page[^}]*\}/,"").replace(/\*\{/g,".pdfroot,.pdfroot *{").replace(/(^|\s)body\{/,"$1.pdfroot{");
  const contenido=`<div class="pdfroot" style="width:100%;background:#fff"><style>${cssLocal}</style>${cuerpo}</div>`;
  const html2pdf=(await import("html2pdf.js")).default;
  await cargarFuentesInforme();
  const out=await html2pdf().set({
    margin:[10,10,12,10], filename:`${nombre}.pdf`, image:{type:"jpeg",quality:0.96},
    html2canvas:{scale:2,useCORS:true,backgroundColor:"#ffffff",scrollY:0},
    jsPDF:{unit:"mm",format:"letter",orientation:"portrait"},
    pagebreak:{mode:["css","legacy"],avoid:["tr",".sec",".k",".box",".head",".kpis",".tot",".firmas",".nota"]},
  }).from(contenido,"string").outputPdf("blob");
  const blob=out instanceof Blob?out:new Blob([out],{type:"application/pdf"});
  return {url:URL.createObjectURL(new Blob([blob],{type:"application/pdf"})),nombre:`${nombre}.pdf`,blob:new Blob([blob],{type:"application/pdf"})};
}
// Ventana "Tu PDF está listo": Guardar, Abrir y Enviar por WhatsApp
function PdfListoModal({pdf,onClose}){
  if(!pdf)return null;
  const archivo=typeof File!=="undefined"?new File([pdf.blob],pdf.nombre,{type:"application/pdf"}):null;
  const puedeCompartir=typeof navigator!=="undefined"&&navigator.canShare&&archivo&&navigator.canShare({files:[archivo]});
  const enviarWhatsApp=async()=>{
    if(puedeCompartir){try{await navigator.share({files:[archivo],title:pdf.nombre,text:pdf.nombre});return;}catch(e){if(e&&e.name==="AbortError")return;}}
    // Sin compartir nativo: se guarda el PDF y se abre WhatsApp para adjuntarlo
    const a=document.createElement("a");a.href=pdf.url;a.download=pdf.nombre;document.body.appendChild(a);a.click();a.remove();
    window.open(`https://wa.me/?text=${encodeURIComponent(`${pdf.nombre} (adjunto el PDF)`)}`,"_blank");
  };
  return(<div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(15,23,42,.55)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:20}}>
    <div onClick={e=>e.stopPropagation()} style={{background:"#fff",borderRadius:14,padding:24,width:"100%",maxWidth:400,textAlign:"center",boxShadow:"0 20px 50px rgba(0,0,0,.25)"}}>
      <div style={{fontSize:40,lineHeight:1}}>📄</div>
      <h3 style={{fontSize:17,fontWeight:800,color:"#1E293B",margin:"10px 0 4px"}}>Tu PDF está listo</h3>
      <p style={{fontSize:12,color:"#64748B",margin:"0 0 18px",wordBreak:"break-word"}}>{pdf.nombre}</p>
      <button onClick={enviarWhatsApp} style={{...btn("#15803D"),width:"100%",justifyContent:"center",padding:"12px 18px",fontSize:14}}><Send size={16}/>Enviar por WhatsApp</button>
      {!puedeCompartir&&<div style={{fontSize:11,color:"#64748B",marginTop:6}}>Se guarda el PDF y se abre WhatsApp: adjúntalo con el clip 📎.</div>}
      <div style={{display:"flex",gap:8,marginTop:10}}>
        <a href={pdf.url} download={pdf.nombre} style={{...btnO,flex:1,justifyContent:"center",textDecoration:"none"}}><Download size={14}/>Guardar</a>
        <a href={pdf.url} target="_blank" rel="noopener" style={{...btnO,flex:1,justifyContent:"center",textDecoration:"none"}}><Eye size={14}/>Abrir</a>
      </div>
      <button onClick={onClose} style={{marginTop:14,background:"none",border:"none",color:"#64748B",fontSize:12,cursor:"pointer",fontFamily:"inherit"}}>Cerrar</button>
    </div>
  </div>);
}

// ── COMPONENTES ──
// ── INGRESOS EXTRA / JUSTIFICADOS ──
function IngresosPage({data,loadData,showToast,sucursalActiva}){
  const mesActual=MESES[new Date().getMonth()];
  const[modal,setModal]=useState(false);
  const[fMes,setFMes]=useState("");
  const[vista,setVista]=useVista();
  const CATEGORIAS=["Donación","Evento","Inscripción","Servicio extra","Venta","Reembolso","Otro"];
  const nuevoForm=()=>({descripcion:"",monto:"",categoria:"Donación",fecha:new Date().toISOString().split("T")[0],mes_ingreso:mesActual,alumno_id:"",notas:""});
  const[form,setForm]=useState(nuevoForm());

  const lista=(data.otros_ingresos||[]).filter(i=>!fMes||i.mes_ingreso===fMes);
  const total=lista.reduce((s,i)=>s+(Number(i.monto)||0),0);

  const abrir=()=>{setForm(nuevoForm());setModal(true);};
  const guardar=async()=>{
    if(!form.descripcion.trim()){showToast("Ponle una descripción","error");return;}
    if(!(parseFloat(form.monto)>0)){showToast("Ingresa el monto","error");return;}
    try{
      const anio=parseInt(String(form.fecha).split("-")[0])||ANIO_ACTUAL;
      const row={id:uid(),descripcion:form.descripcion.trim(),monto:parseFloat(form.monto),categoria:form.categoria,fecha:form.fecha,fecha_pago:form.fecha,mes_ingreso:form.mes_ingreso,anio_correspondiente:anio,alumno_id:form.alumno_id||null,sucursal_id:sucursalActiva,notas:form.notas||""};
      await db.insert("otros_ingresos",row);
      await loadData();setModal(false);
      showToast(`✓ Ingreso registrado — suma a ${form.mes_ingreso}`);
    }catch(e){showToast("Error: "+e.message,"error");}
  };
  const eliminar=async(id)=>{if(!confirm("¿Eliminar este ingreso?"))return;try{await db.remove("otros_ingresos",id);await loadData();showToast("Eliminado","error");}catch(e){showToast("Error: "+e.message,"error");}};

  const catColor={ "Donación":"#059669","Evento":"#7C3AED","Inscripción":"#2563EB","Servicio extra":"#D97706","Venta":"#0891B2","Reembolso":"#DC2626","Otro":"#64748B" };

  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
      <div>
        <h3 style={{fontSize:16,fontWeight:700,color:"#1E293B",margin:0}}>💵 Ingresos extra</h3>
        <p style={{fontSize:12,color:"#64748B",margin:"2px 0 0"}}>Ingresos justificados fuera de mensualidades (donaciones, eventos, etc.). Suman a tus reportes.</p>
      </div>
      <button onClick={abrir} style={btn("#059669")}><Plus size={15}/>Nuevo ingreso</button>
    </div>

    <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",marginBottom:12}}>
      <select value={fMes} onChange={e=>setFMes(e.target.value)} style={{...input,width:160,cursor:"pointer"}}>
        <option value="">Todos los meses</option>
        {MESES.map(m=><option key={m} value={m}>{m}</option>)}
      </select>
      {fMes&&<button onClick={()=>setFMes("")} style={{...btnO,padding:"6px 12px",fontSize:12}}><X size={13}/>Limpiar</button>}
      <div style={{...card,margin:0,borderLeft:"3px solid #059669",padding:"8px 14px"}}>
        <span style={{fontSize:11,color:"#64748B"}}>Total{fMes?` ${fMes}`:""}: </span>
        <span style={{fontSize:18,fontWeight:800,color:"#059669"}}>L {total.toLocaleString()}</span>
      </div>
      <span style={{flex:1}}/><EstilosVistas/>
      <DescargasFinanzas showToast={showToast} titulo={`Ingresos extra${fMes?" "+fMes:""}`} hojas={()=>hojasIngresos({lista,nombreAlumno:(id)=>data.alumnos.find(a=>a.id===id)?.nombre||""})}/>
      <SelectorVista vista={vista} setVista={setVista}/>
    </div>

    {vista==="excel"&&<IngresosExcel lista={lista} nombreAlumno={(id)=>data.alumnos.find(a=>a.id===id)?.nombre||""}/>}
    {vista!=="excel"&&<div style={card}>
      {lista.length===0?<p style={{fontSize:13,color:"#94A3B8",textAlign:"center",padding:20}}>No hay ingresos extra{fMes?` en ${fMes}`:""}. Agrega el primero con "Nuevo ingreso".</p>:(
        <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
          <thead><tr style={{borderBottom:"2px solid #E2E8F0"}}>{["Fecha","Categoría","Descripción","Alumno/Padre","Mes","Monto",""].map(h=><th key={h} style={{textAlign:h==="Monto"?"right":"left",padding:"6px 8px",color:"#64748B",fontWeight:600,fontSize:11,whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
          <tbody>{[...lista].reverse().map(i=>{const al=i.alumno_id?data.alumnos.find(a=>a.id===i.alumno_id):null;const p=al?data.padres.find(pp=>pp.id===al.padre_id):null;return(<tr key={i.id} style={{borderBottom:"1px solid #F1F5F9"}}>
            <td style={{padding:"6px 8px"}}>{i.fecha}</td>
            <td style={{padding:"6px 8px"}}><span style={badge(catColor[i.categoria]||"#64748B")}>{i.categoria||"—"}</span></td>
            <td style={{padding:"6px 8px"}}>{i.descripcion}</td>
            <td style={{padding:"6px 8px",fontSize:11,color:"#64748B"}}>{al?al.nombre+(p?` (${p.nombre})`:""):"—"}</td>
            <td style={{padding:"6px 8px"}}>{i.mes_ingreso}</td>
            <td style={{padding:"6px 8px",textAlign:"right",fontWeight:700,color:"#059669"}}>L {Number(i.monto).toLocaleString()}</td>
            <td style={{padding:"6px 8px",textAlign:"center"}}><button onClick={()=>eliminar(i.id)} style={{background:"none",border:"none",cursor:"pointer",padding:2}}><Trash2 size={13} color="#EF4444"/></button></td>
          </tr>);})}</tbody>
        </table></div>
      )}
    </div>}

    {modal&&<Modal title="💵 Nuevo ingreso extra" onClose={()=>setModal(false)} onSave={guardar}>
      <Field label="Descripción *" value={form.descripcion} onChange={v=>setForm({...form,descripcion:v})} placeholder="Ej: Donación evento navideño"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <Field label="Monto (L) *" value={form.monto} onChange={v=>setForm({...form,monto:v})} type="number" placeholder="2000"/>
        <div style={{marginBottom:12}}><label style={label}>Categoría</label><select value={form.categoria} onChange={e=>setForm({...form,categoria:e.target.value})} style={{...input,cursor:"pointer"}}>{CATEGORIAS.map(c=><option key={c} value={c}>{c}</option>)}</select></div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <div style={{marginBottom:12}}><label style={label}>Fecha</label><input type="date" value={form.fecha} onChange={e=>setForm({...form,fecha:e.target.value})} style={input}/><div style={{fontSize:10,color:"#94A3B8",marginTop:2}}>Cuándo entró</div></div>
        <div style={{marginBottom:12}}><label style={label}>Mes al que suma</label><select value={form.mes_ingreso} onChange={e=>setForm({...form,mes_ingreso:e.target.value})} style={{...input,cursor:"pointer",borderColor:"#059669"}}>{MESES.map(m=><option key={m} value={m}>{m}</option>)}</select><div style={{fontSize:10,color:"#059669",marginTop:2}}>En qué mes cuenta</div></div>
      </div>
      <div style={{marginBottom:12}}><label style={label}>Alumno/Padre relacionado (opcional)</label>
        <select value={form.alumno_id} onChange={e=>setForm({...form,alumno_id:e.target.value})} style={{...input,cursor:"pointer"}}>
          <option value="">— Ninguno —</option>
          {[...data.alumnos].sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(a=>{const sec=data.secciones.find(s=>s.id===a.seccion_id);return<option key={a.id} value={a.id}>{a.nombre}{sec?` · ${sec.nombre}`:""}</option>;})}
        </select>
      </div>
      <Field label="Notas (opcional)" value={form.notas} onChange={v=>setForm({...form,notas:v})} multiline/>
    </Modal>}
  </div>);
}

// Marcas de "se está guardando" para botones sueltos (fuera de una ventana)
const PENDIENTES_EN_CURSO=new Set();
function Modal({title,onClose,onSave,children,wide}){
  // Evita guardar dos veces lo mismo (doble clic): mientras se guarda, el botón queda bloqueado
  const guardando=useRef(false);
  const [ocupado,setOcupado]=useState(false);
  const vivo=useRef(true);
  useEffect(()=>()=>{vivo.current=false;},[]);
  const alGuardar=async()=>{
    if(guardando.current||!onSave)return;
    guardando.current=true;setOcupado(true);
    try{await onSave();}
    finally{guardando.current=false;if(vivo.current)setOcupado(false);}
  };
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100,padding:20}}><div style={{background:"#fff",borderRadius:12,width:"100%",maxWidth:wide?640:440,maxHeight:"90vh",overflow:"auto"}}><div style={{padding:"16px 20px",borderBottom:"1px solid #E2E8F0",display:"flex",justifyContent:"space-between",alignItems:"center"}}><h3 style={{fontSize:15,fontWeight:700,margin:0,color:"#1E293B"}}>{title}</h3><button onClick={onClose} style={{background:"none",border:"none",cursor:"pointer",padding:4}}><X size={18} color="#64748B"/></button></div><div style={{padding:20}}>{children}</div><div style={{padding:"0 20px 16px",display:"flex",justifyContent:"flex-end",gap:10}}><button onClick={onClose} style={btnO}>Cancelar</button><button onClick={alGuardar} disabled={ocupado} style={{...btn(),opacity:ocupado?0.6:1,cursor:ocupado?"wait":"pointer"}}>{ocupado?"Guardando…":"Guardar"}</button></div></div></div>);
}
function Field({label:lbl,value,onChange,type="text",placeholder,multiline}){
  return(<div style={{marginBottom:12}}><label style={label}>{lbl}</label>{multiline?<textarea value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} rows={3} style={{...input,resize:"vertical"}}/>:<input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} style={input}/>}</div>);
}
