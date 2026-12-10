// ════════════════════════════════════════════════════════════
// PÁGINA WEB (editor tipo WordPress)
//
// Marketing y administración cambian aquí el contenido de la página
// pública de la escuela: portada, avisos, programas, Seeds Tech, cifras,
// niveles, docentes, galería y contacto. Se guarda en Supabase
// (tabla web_contenido, una fila por sección) y la página pública lo lee
// al abrirse, así que los cambios salen al instante.
// Fotos: carpeta "web" de Storage (se achican antes de subir).
// Cada vez que se guarda, la versión anterior queda en web_historial
// para poder volver atrás.
// BD: supabase/pagina_web.sql
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabaseClient";
import { Plus, Trash2, ArrowUp, ArrowDown, ExternalLink, Upload, History, Eye, EyeOff, Save, Undo2, ImageOff, Globe, Home, Megaphone, LayoutGrid, Cpu, BarChart3, Layers, Users, Images, Phone, ChevronLeft } from "lucide-react";
import "./resumenMes.css";
import "./desercion.css";
import "./marketing.css";
import "./inicioSoft.css";
import "./navegacion.css";
import "./paginaWeb.css";

export const URL_PAGINA_WEB = "https://seeds-english-school.vercel.app/";

// Qué se puede editar en cada sección.
// t: texto (una línea) · parrafo · foto · numero · enlace · si (sí/no) · porcentaje
const SECCIONES = [
  { clave: "portada", icon: Home, label: "Portada", ayuda: "Lo primero que se ve al abrir la página.", campos: [
    { k: "titulo", label: "Título grande", t: "texto" },
    { k: "texto", label: "Texto debajo del título", t: "parrafo" },
    { k: "boton", label: "Texto del botón de WhatsApp", t: "texto" },
    { k: "foto", label: "Foto de fondo", t: "foto" },
  ] },
  { clave: "avisos", icon: Megaphone, label: "Avisos y noticias", ayuda: "Inscripciones, cursos, eventos. Oculte un aviso sin borrarlo con el ojo.", lista: true, nuevo: { titulo: "", texto: "", foto: "", enlace: "", visible: true }, titulo: (x) => x.titulo, campos: [
    { k: "titulo", label: "Título", t: "texto" },
    { k: "texto", label: "Texto", t: "parrafo" },
    { k: "foto", label: "Foto (opcional)", t: "foto" },
    { k: "enlace", label: "Enlace del botón (opcional)", t: "enlace", ph: "https://…" },
  ] },
  { clave: "programas", icon: LayoutGrid, label: "Programas", ayuda: "Las tarjetas de Inglés presencial, Online, Tech y Vacacionales.", lista: true, nuevo: { titulo: "", texto: "", foto: "" }, titulo: (x) => x.titulo, campos: [
    { k: "titulo", label: "Nombre del programa", t: "texto" },
    { k: "texto", label: "Descripción", t: "parrafo" },
    { k: "foto", label: "Foto", t: "foto" },
  ] },
  { clave: "tech", icon: Cpu, label: "Seeds Tech", ayuda: "Texto y barra de avance del proyecto.", campos: [
    { k: "texto", label: "Descripción", t: "parrafo" },
    { k: "avance", label: "Avance del proyecto", t: "porcentaje" },
  ] },
  { clave: "cifras", icon: BarChart3, label: "Cifras", ayuda: "Los números grandes de la página.", campos: [
    { k: "alumnos_auto", label: "Alumnos activos: tomar el número del sistema (se actualiza solo)", t: "si" },
    { k: "alumnos", label: "Alumnos activos (si no es automático)", t: "numero", si: (d) => !d.alumnos_auto },
    { k: "niveles", label: "Niveles de inglés", t: "numero" },
    { k: "equipo", label: "Integrantes del equipo", t: "numero" },
  ] },
  { clave: "niveles", icon: Layers, label: "Niveles", ayuda: "Big English, Top Notch, Summit…", lista: true, nuevo: { nombre: "", texto: "" }, titulo: (x) => x.nombre, campos: [
    { k: "nombre", label: "Nivel", t: "texto" },
    { k: "texto", label: "Descripción", t: "parrafo" },
  ] },
  { clave: "docentes", icon: Users, label: "Equipo docente", ayuda: "Foto, nombre y cargo de cada integrante.", lista: true, nuevo: { nombre: "", cargo: "", foto: "" }, titulo: (x) => x.nombre, campos: [
    { k: "foto", label: "Foto", t: "foto" },
    { k: "nombre", label: "Nombre", t: "texto" },
    { k: "cargo", label: "Cargo", t: "texto" },
  ] },
  { clave: "galeria", icon: Images, label: "Galería", ayuda: "Fotos de clases y actividades.", lista: true, nuevo: { foto: "", texto: "" }, titulo: (x) => x.texto, campos: [
    { k: "foto", label: "Foto", t: "foto" },
    { k: "texto", label: "Descripción (opcional)", t: "texto" },
  ] },
  { clave: "contacto", icon: Phone, label: "Contacto y redes", ayuda: "Aparece arriba, en Contacto y al pie de la página.", campos: [
    { k: "telefono", label: "Teléfono (como se muestra)", t: "texto" },
    { k: "whatsapp", label: "WhatsApp (solo números, con 504)", t: "texto", ph: "50489766542" },
    { k: "correo", label: "Correo", t: "texto" },
    { k: "direccion", label: "Dirección", t: "parrafo" },
    { k: "facebook", label: "Facebook", t: "enlace" },
    { k: "instagram", label: "Instagram", t: "enlace" },
    { k: "tiktok", label: "TikTok", t: "enlace" },
  ] },
];

const fechaHora = (f) => (f ? new Date(f).toLocaleString("es-HN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Achica la foto (máx. 1600 px, JPG) para que la página cargue rápido
async function achicar(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const img = await createImageBitmap(file);
    const esc = Math.min(1, 1600 / Math.max(img.width, img.height));
    if (esc === 1 && file.size < 600000) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, file.type === "image/png" ? "image/png" : "image/jpeg", 0.85));
    return blob || file;
  } catch { return file; }
}

function CampoFoto({ valor, onCambio, carpeta, showToast }) {
  const [subiendo, setSubiendo] = useState(false);
  const subir = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    setSubiendo(true);
    const blob = await achicar(f);
    const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : blob.type === "image/gif" ? "gif" : "jpg";
    const ruta = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await supabase.storage.from("web").upload(ruta, blob, { contentType: blob.type || "image/jpeg", cacheControl: "31536000" });
    setSubiendo(false);
    if (error) { showToast("No se pudo subir la foto: " + error.message, "error"); return; }
    onCambio(supabase.storage.from("web").getPublicUrl(ruta).data.publicUrl);
  };
  return (
    <div className="pw-foto">
      <div className="pw-foto-v">{valor ? <img src={valor} alt="" /> : <ImageOff size={22} />}</div>
      <div className="pw-foto-b">
        <label className="dm-btn sec"><Upload size={15} />{subiendo ? "Subiendo…" : valor ? "Cambiar foto" : "Subir foto"}
          <input type="file" accept="image/*" onChange={subir} disabled={subiendo} hidden />
        </label>
        {valor && <button type="button" className="dm-btn sec" onClick={() => onCambio("")}>Quitar</button>}
      </div>
    </div>
  );
}

function Campo({ c, datos, onCambio, carpeta, showToast }) {
  if (c.si && !c.si(datos)) return null;
  const v = datos[c.k];
  const id = `pw-${carpeta}-${c.k}`;
  if (c.t === "si") return (
    <label className="pw-si"><input type="checkbox" checked={!!v} onChange={(e) => onCambio(c.k, e.target.checked)} />{c.label}</label>
  );
  return (
    <div className="pw-campo">
      <label htmlFor={id} className="pw-lab">{c.label}</label>
      {c.t === "parrafo" && <textarea id={id} className="pw-input" rows={3} value={v || ""} onChange={(e) => onCambio(c.k, e.target.value)} />}
      {(c.t === "texto" || c.t === "enlace") && <input id={id} className="pw-input" type={c.t === "enlace" ? "url" : "text"} placeholder={c.ph || ""} value={v || ""} onChange={(e) => onCambio(c.k, e.target.value)} />}
      {c.t === "numero" && <input id={id} className="pw-input pw-num" type="number" min="0" value={v ?? ""} onChange={(e) => onCambio(c.k, e.target.value === "" ? "" : Number(e.target.value))} />}
      {c.t === "porcentaje" && <div className="pw-pct"><input id={id} type="range" min="0" max="100" step="5" value={v ?? 0} onChange={(e) => onCambio(c.k, Number(e.target.value))} /><b>{v ?? 0}%</b></div>}
      {c.t === "foto" && <CampoFoto valor={v} carpeta={carpeta} showToast={showToast} onCambio={(u) => onCambio(c.k, u)} />}
    </div>
  );
}

function useContenidoWeb() {
  const [filas, setFilas] = useState(null); // null = cargando, false = falta activar en la BD
  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("web_contenido").select("*");
    if (error) { setFilas(false); return; }
    setFilas(Object.fromEntries((data || []).map((f) => [f.clave, f])));
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  return { filas, cargar };
}

function Historial({ clave, onElegir, onCerrar }) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    supabase.from("web_historial").select("*").eq("clave", clave).order("id", { ascending: false }).limit(30).then(({ data }) => setLista(data || []));
  }, [clave]);
  return (
    <div className="pw-hist">
      <div className="pw-hist-cab"><b>Versiones anteriores</b><button className="dm-btn sec chico" onClick={onCerrar}>Cerrar</button></div>
      {lista === null ? <p className="dm-nota">Cargando…</p> : lista.length === 0 ? <p className="dm-nota">Todavía no hay versiones anteriores de esta sección.</p> : (
        <ul>
          {lista.map((h) => (
            <li key={h.id}><span>{fechaHora(h.guardado_en)}<em>{h.guardado_por || ""}</em></span><button className="dm-btn sec chico" onClick={() => onElegir(h.datos)}>Usar esta</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

const dos = (n) => String(n).padStart(2, "0");

export function PaginaWeb({ showToast }) {
  const { filas, cargar } = useContenidoWeb();
  const [clave, setClave] = useState(""); // "" = tarjetas de secciones
  const [borrador, setBorrador] = useState({});
  const [abierto, setAbierto] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [verHist, setVerHist] = useState(false);
  const vacio = (s) => (s.lista ? { lista: [] } : {});
  const pendientes = SECCIONES.filter((s) => borrador[s.clave] !== undefined && !igual(borrador[s.clave], filas?.[s.clave]?.datos || vacio(s)));

  // Avisar si se va a cerrar la página con cambios sin guardar
  useEffect(() => {
    if (!pendientes.length) return;
    const f = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f);
  }, [pendientes.length]);

  if (filas === null) return <p className="dm-nota">Cargando…</p>;
  if (filas === false) return <div className="rm dm"><div className="rm-cuerpo"><div className="rm-frase ambar">Falta activar la página web editable en la base de datos (archivo supabase/pagina_web.sql).</div></div></div>;

  const elegirSec = (c) => { setClave(c); setAbierto(0); setVerHist(false); window.scrollTo?.(0, 0); };

  // ── Tarjetas: una por sección de la página ──
  if (!clave) return (
    <div className="pw nav-pagina">
      <header className="nav-encabezado pw-enc">
        <div>
          <div className="nav-eyebrow"><Globe size={14} />Página web · {SECCIONES.length} secciones</div>
          <h2 className="nav-titulo">Página web de la escuela</h2>
          <p className="nav-intro">Cambie textos, fotos, avisos y docentes de la página pública. Toque una tarjeta, edite y toque <b>Guardar y publicar</b>: el cambio sale en la página al instante.</p>
        </div>
        <a className="dm-btn sec pw-ver" href={URL_PAGINA_WEB} target="_blank" rel="noreferrer"><ExternalLink size={15} />Ver la página</a>
      </header>
      <div className="nav-rejilla">
        {SECCIONES.map((s, i) => { const Icon = s.icon; const f = filas[s.clave]; const pend = pendientes.some((p) => p.clave === s.clave); const n = s.lista ? (f?.datos?.lista || []).length : null; return (
          <button key={s.clave} type="button" className="nav-tarjeta" onClick={() => elegirSec(s.clave)}>
            <span className="nav-linea" aria-hidden="true" />
            <span className="nav-cabeza"><span className="nav-num" aria-hidden="true">{dos(i + 1)}</span><span className="nav-icono" aria-hidden="true"><Icon size={18} /></span></span>
            <span className="nav-nombre">{s.label}</span>
            <span className="nav-texto">{s.ayuda}</span>
            <span className="pw-estado">{pend ? <b>Cambios sin guardar</b> : f ? `${n !== null ? n + (n === 1 ? " elemento · " : " elementos · ") : ""}editado ${fechaHora(f.updated_at)}` : "Sin contenido todavía"}</span>
            <span className="nav-entrar">Entrar<span className="nav-flecha" aria-hidden="true">→</span></span>
          </button>
        ); })}
      </div>
    </div>
  );

  const idx = SECCIONES.findIndex((s) => s.clave === clave);
  const sec = SECCIONES[idx];
  const SIcon = sec.icon;
  const original = filas[clave]?.datos || vacio(sec);
  const datos = borrador[clave] ?? original;
  const cambiado = borrador[clave] !== undefined && !igual(borrador[clave], original);
  const poner = (d) => setBorrador((b) => ({ ...b, [clave]: d }));
  const cambiar = (k, v) => poner({ ...datos, [k]: v });
  const lista = datos.lista || [];
  const cambiarItem = (i, k, v) => poner({ ...datos, lista: lista.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const mover = (i, d) => { const l = [...lista]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; poner({ ...datos, lista: l }); setAbierto(j); };
  const quitar = (i) => { if (!confirm("¿Quitar este elemento de la página?")) return; poner({ ...datos, lista: lista.filter((_, j) => j !== i) }); setAbierto(-1); };
  const agregar = () => { poner({ ...datos, lista: [{ ...sec.nuevo }, ...lista] }); setAbierto(0); };
  const guardar = async () => {
    setGuardando(true);
    const { error } = await supabase.from("web_contenido").upsert({ clave, datos });
    setGuardando(false);
    if (error) { showToast("No se pudo guardar: " + error.message, "error"); return; }
    showToast(`${sec.label}: publicado en la página web`);
    setBorrador((b) => { const n = { ...b }; delete n[clave]; return n; });
    cargar();
  };
  const descartar = () => { if (confirm("¿Descartar los cambios sin guardar de esta sección?")) setBorrador((b) => { const n = { ...b }; delete n[clave]; return n; }); };

  return (
    <div className="pw nav-pagina">
      <button type="button" className="pw-volver" onClick={() => setClave("")}><ChevronLeft size={16} />Todas las secciones</button>
      <header className="nav-encabezado pw-enc">
        <div>
          <div className="nav-eyebrow"><SIcon size={14} />Sección {dos(idx + 1)} · {filas[clave] ? `editado ${fechaHora(filas[clave].updated_at)}${filas[clave].updated_por ? " por " + filas[clave].updated_por : ""}` : "sin contenido todavía"}</div>
          <h2 className="nav-titulo">{sec.label}</h2>
          <p className="nav-intro">{sec.ayuda}</p>
        </div>
        <div className="pw-enc-b">
          <button className="dm-btn sec" onClick={() => setVerHist((v) => !v)}><History size={15} />Versiones anteriores</button>
          {sec.lista && <button className="dm-btn nar" onClick={agregar}><Plus size={15} />Agregar</button>}
        </div>
      </header>

      {verHist && <Historial clave={clave} onCerrar={() => setVerHist(false)} onElegir={(d) => { poner(d); setVerHist(false); showToast("Versión cargada. Toque Guardar y publicar para usarla."); }} />}

      {!sec.lista && <div className="pw-panel"><div className="pw-form">{sec.campos.map((c) => <Campo key={c.k} c={c} datos={datos} onCambio={cambiar} carpeta={clave} showToast={showToast} />)}</div></div>}

      {sec.lista && (lista.length === 0 ? <div className="pw-panel"><p className="dm-nota" style={{ margin: 0 }}>Todavía no hay nada aquí. Toque <b>Agregar</b>.</p></div> : (
        <div className="pw-items">
          {lista.map((x, i) => { const oculto = x.visible === false; const foto = x.foto; return (
            <div key={i} className={"pw-item" + (abierto === i ? " abierto" : "") + (oculto ? " oculto" : "")}>
              <div className="pw-item-cab">
                <button className="pw-item-t" onClick={() => setAbierto(abierto === i ? -1 : i)} aria-expanded={abierto === i}>
                  <span className="nav-num">{dos(i + 1)}</span>
                  {foto ? <img src={foto} alt="" /> : <span className="pw-mini"><ImageOff size={14} /></span>}
                  <span className="pw-item-n">{sec.titulo(x) || <em>Sin título</em>}{oculto && <small> · oculto</small>}</span>
                </button>
                <div className="pw-item-acc">
                  {"visible" in sec.nuevo && <button title={oculto ? "Mostrar en la página" : "Ocultar de la página"} aria-label={oculto ? "Mostrar" : "Ocultar"} onClick={() => cambiarItem(i, "visible", oculto)}>{oculto ? <EyeOff size={16} /> : <Eye size={16} />}</button>}
                  <button title="Subir" aria-label="Subir" onClick={() => mover(i, -1)} disabled={i === 0}><ArrowUp size={16} /></button>
                  <button title="Bajar" aria-label="Bajar" onClick={() => mover(i, 1)} disabled={i === lista.length - 1}><ArrowDown size={16} /></button>
                  <button title="Quitar" aria-label="Quitar" className="rojo" onClick={() => quitar(i)}><Trash2 size={16} /></button>
                </div>
              </div>
              {abierto === i && <div className="pw-form">{sec.campos.map((c) => <Campo key={c.k} c={c} datos={x} onCambio={(k, v) => cambiarItem(i, k, v)} carpeta={clave} showToast={showToast} />)}</div>}
            </div>
          ); })}
        </div>
      ))}

      <div className="pw-guardar">
        {cambiado && <span className="pw-aviso">Hay cambios sin guardar</span>}
        {cambiado && <button className="dm-btn sec" onClick={descartar}><Undo2 size={15} />Descartar</button>}
        <button className="dm-btn nar" onClick={guardar} disabled={!cambiado || guardando}><Save size={15} />{guardando ? "Guardando…" : "Guardar y publicar"}</button>
      </div>
    </div>
  );
}
