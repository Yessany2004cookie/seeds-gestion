// ════════════════════════════════════════════════════════════
// PÁGINA WEB — editar la página ORIGINAL de la escuela, al estilo SITE123
//
// Marketing y administración ven su misma página web (la de siempre),
// dividida en SECCIONES: cada sección se puede editar (textos, fotos,
// botones y colores en un panel), subir, bajar, duplicar, ocultar o
// borrar, y se pueden agregar secciones listas (testimonios, vivencias,
// aviso, preguntas…) con el mismo estilo de la página. Los textos también
// se escriben directamente sobre la página. En Diseño se cambian los
// colores de toda la página.
// El modo desarrollador (Código: HTML, CSS y todos los cambios en JSON)
// queda aparte: solo lo ve administración y la cuenta de Marketing a la
// que administración le dé permiso (perfiles.puede_codigo).
// La página no se copia ni se rehace: se guardan solo los CAMBIOS
// (web_contenido, clave "ediciones") y middleware.js los aplica sobre la
// página original al servirla en seeds-english-school.vercel.app.
// Vista previa: /web-original/<ruta> (la original sin cambios, mismo dominio).
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "./supabaseClient";
import { ExternalLink, Upload, History, Save, Undo2, ImageOff, Globe, Monitor, Smartphone, MousePointer2, Navigation, EyeOff, Eye, Copy, Trash2, Code2, Type, Image as ImageIcon, X, ListChecks, LayoutList, Palette, Plus, ArrowUp, ArrowDown, Pencil, ShieldCheck, Link2, Video, Maximize2, Minimize2, PanelRightClose, PanelRightOpen } from "lucide-react";
import { APLICAR_JS, SECCIONES_CSS, normalizarRuta } from "./webAplicar";
import { SECCIONES, nuevoId } from "./webSecciones";
import "./resumenMes.css";
import "./desercion.css";
import "./marketing.css";
import "./inicioSoft.css";
import "./navegacion.css";
import "./paginaWeb.css";
import { usePestana } from "./recordar.js";

export const URL_PAGINA_WEB = "https://seeds-english-school.vercel.app/";
const HOST_PUBLICO = "seeds-english-school.vercel.app";
const fechaHora = (f) => (f ? new Date(f).toLocaleString("es-HN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const dos = (n) => String(n).padStart(2, "0");
// La misma función que aplica los cambios en la página pública
let fnAplicar = null;
const correr = (doc, lista, tema) => { if (!fnAplicar) fnAplicar = new Function("doc", "lista", "tema", APLICAR_JS + "\nif(lista)seedsAplicar(doc, lista);if(tema)seedsTema(doc, tema);"); fnAplicar(doc, lista, tema); };
const seedsAplicar = (doc, lista) => correr(doc, lista, null);
const VACIO = { paginas: {}, css: "", html: "", tema: null };
const NOMBRES = { "/": "Inicio", "/conocenos/": "Conócenos", "/programas/": "Programas", "/programas/presencial/": "Programas · Inglés presencial", "/programas/online/": "Programas · Seeds Online", "/programas/tech/": "Programas · Seeds Tech", "/docentes/": "Docentes", "/galeria/": "Galería", "/preguntas-frecuentes/": "Preguntas frecuentes" };
const NOMBRE_TIPO = { texto: "Texto", html: "Texto con formato", img: "Foto", fondo: "Foto de fondo", enlace: "Enlace", ocultar: "Oculto", duplicar: "Copia de sección", despues: "Sección nueva", antes: "Sección nueva", mover: "Sección movida", quitar: "Sección borrada", color: "Color de letra", colorFondo: "Color de fondo" };
const NOMBRES_ID = { niveles: "Niveles", docentes: "Docentes", galeria: "Galería", contacto: "Contacto" };
const COLORES_BASE = { naranja: "#f45a06", azul: "#0a2463" };
const PALETAS = [
  { n: "Original", naranja: "#f45a06", azul: "#0a2463" },
  { n: "Verde", naranja: "#2e9e4f", azul: "#12372a" },
  { n: "Morado", naranja: "#8b3fd1", azul: "#2a1650" },
  { n: "Rojo", naranja: "#d6332b", azul: "#3a0f14" },
  { n: "Celeste", naranja: "#0e8fd6", azul: "#0b2b4a" },
  { n: "Rosado", naranja: "#e0457b", azul: "#3b1730" },
];
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Selector CSS estable para un elemento de la página
function selectorDe(el) {
  const doc = el.ownerDocument;
  const partes = [];
  while (el && el.nodeType === 1 && el !== doc.body && el !== doc.documentElement) {
    const ds = el.getAttribute("data-seeds");
    if (ds && doc.querySelectorAll(`[data-seeds="${CSS.escape(ds)}"]`).length === 1) { partes.unshift(`[data-seeds="${CSS.escape(ds)}"]`); break; }
    if (el.id && !/^\d/.test(el.id) && doc.querySelectorAll("#" + CSS.escape(el.id)).length === 1) { partes.unshift("#" + CSS.escape(el.id)); break; }
    const did = el.getAttribute("data-id");
    if (did && doc.querySelectorAll(`[data-id="${CSS.escape(did)}"]`).length === 1) { partes.unshift(`[data-id="${CSS.escape(did)}"]`); break; }
    const tag = el.tagName.toLowerCase();
    let n = 1, h = el;
    while ((h = h.previousElementSibling)) if (h.tagName === el.tagName) n++;
    partes.unshift(`${tag}:nth-of-type(${n})`);
    el = el.parentElement;
  }
  if (partes.length && !/^[#[]/.test(partes[0])) partes.unshift("body");
  return partes.join(" > ");
}
const fondoDe = (el) => { const m = (el.ownerDocument.defaultView.getComputedStyle(el).backgroundImage || "").match(/url\(["']?([^"')]+)/); return m ? m[1] : ""; };
const aHex = (c) => { const m = (c || "").match(/[\d.]+/g); if (!m || m.length < 3 || (m.length > 3 && Number(m[3]) === 0)) return ""; return "#" + m.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join(""); };
const tieneTexto = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
const visible = (el) => el.getClientRects().length > 0;
// Texto del elemento con saltos de línea (los <br> pasan a \n)
const textoDe = (el) => { const c = el.cloneNode(true); c.querySelectorAll("br").forEach((b) => b.replaceWith("\n")); return c.textContent.replace(/[ \t]+\n/g, "\n").trim(); };
// Cambio de texto: sin formato → "texto"; con saltos o partes → "html" con el texto escapado
const cambioTexto = (el, sel, v) => (el.children.length === 0 && !v.includes("\n") ? { sel, tipo: "texto", valor: v } : { sel, tipo: "html", valor: esc(v).replace(/\n/g, "<br>") });
const htmlLimpio = (el) => { const c = el.cloneNode(true); [c, ...c.querySelectorAll("*")].forEach((x) => { x.classList?.remove("seeds-hover", "seeds-sel"); if (x.getAttribute?.("class") === "") x.removeAttribute("class"); }); c.removeAttribute?.("contenteditable"); return c.innerHTML; };
const youtube = (u) => { const m = String(u).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{6,})/); return m ? `https://www.youtube.com/embed/${m[1]}` : u; };

// Secciones de la página: los bloques grandes dentro del contenido
function listaSecciones(doc) {
  const raiz = doc.querySelector("main") || doc.body;
  const todos = [...raiz.querySelectorAll(".e-parent, .seeds-sec, .elementor-top-section")];
  return todos.filter((el) => !todos.some((o) => o !== el && o.contains(el)));
}
function nombreSeccion(el, i) {
  const n = el.getAttribute("data-seeds-nombre");
  if (n) return n;
  if (el.id && NOMBRES_ID[el.id]) return NOMBRES_ID[el.id];
  const lineas = (x) => (x.innerText || x.textContent || "").split(/\n+/).map((t) => t.trim().replace(/\s+/g, " ")).filter((t) => t.length > 6 && !/^[\d\s.,%+]+$/.test(t));
  const hs = [...el.querySelectorAll("h1,h2,h3,h4")].map(lineas).find((l) => l.length);
  const t = (hs || lineas(el))[0] || "";
  return t ? (t.length > 38 ? t.slice(0, 38) + "…" : t) : `Sección ${i + 1}`;
}
const etiquetaTexto = (el) => {
  const t = el.tagName;
  if (t === "SUMMARY") return "Pregunta";
  if (el.closest("a,button")) return "Botón";
  if (/^H[12]$/.test(t)) return "Título";
  if (/^H[3-6]$/.test(t)) return "Subtítulo";
  if (t === "LI") return "Punto de lista";
  if (t === "SMALL" || el.classList.contains("ss-eti") || (el.textContent.trim().length < 26 && /uppercase/.test(el.ownerDocument.defaultView.getComputedStyle(el).textTransform))) return "Etiqueta";
  return "Texto";
};

async function achicar(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const img = await createImageBitmap(file);
    const e = Math.min(1, 1600 / Math.max(img.width, img.height));
    if (e === 1 && file.size < 600000) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, file.type === "image/png" ? "image/png" : "image/jpeg", 0.85));
    return blob || file;
  } catch { return file; }
}

function CampoFoto({ valor, onCambio, carpeta, showToast, chico }) {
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
    <div className={"pw-foto" + (chico ? " chico" : "")}>
      <div className="pw-foto-v">{valor ? <img src={valor} alt="" /> : <ImageOff size={22} />}</div>
      <div className="pw-foto-b">
        <label className="dm-btn sec"><Upload size={15} />{subiendo ? "Subiendo…" : valor ? "Cambiar foto" : "Subir foto"}
          <input type="file" accept="image/*" onChange={subir} disabled={subiendo} hidden />
        </label>
      </div>
    </div>
  );
}

function Historial({ clave, onElegir, onCerrar }) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    supabase.from("web_historial").select("*").eq("clave", clave).order("id", { ascending: false }).limit(30).then(({ data }) => setLista(data || []));
  }, [clave]);
  return (
    <div className="pw-hist">
      <div className="pw-hist-cab"><b>Versiones anteriores</b><button className="dm-btn sec chico" onClick={onCerrar}>Cerrar</button></div>
      {lista === null ? <p className="dm-nota">Cargando…</p> : lista.length === 0 ? <p className="dm-nota">Todavía no hay versiones anteriores.</p> : (
        <ul>
          {lista.map((h) => (
            <li key={h.id}><span>{fechaHora(h.guardado_en)}<em>{h.guardado_por || ""}</em></span><button className="dm-btn sec chico" onClick={() => onElegir(h.datos)}>Usar esta</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function useEdiciones() {
  const [fila, setFila] = useState(null); // null = cargando, false = falta activar en la BD
  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("web_contenido").select("*").eq("clave", "ediciones").maybeSingle();
    if (error) { setFila(false); return; }
    setFila(data || { clave: "ediciones", datos: null });
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  return { fila, cargar };
}

// Quién puede usar el modo desarrollador: administración siempre; Marketing
// solo si administración le dio permiso (perfiles.puede_codigo).
function usePermisos() {
  const [p, setP] = useState({ listo: false, esAdmin: false, puedeCodigo: false });
  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u?.user?.id;
      if (!uid) { if (vivo) setP({ listo: true, esAdmin: false, puedeCodigo: false }); return; }
      const { data: perfil, error } = await supabase.from("perfiles").select("*").eq("user_id", uid).maybeSingle();
      const esAdmin = !!error || !perfil || perfil.rol === "admin";
      if (vivo) setP({ listo: true, esAdmin, puedeCodigo: esAdmin || perfil?.puede_codigo === true });
    })();
    return () => { vivo = false; };
  }, []);
  return p;
}

// ── Administración: a qué cuenta de Marketing le da el modo código ──
function PermisosCodigo({ showToast, onCerrar }) {
  const [lista, setLista] = useState(null);
  const [falta, setFalta] = useState(false);
  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("perfiles").select("*").eq("rol", "marketing");
    if (error) { setLista([]); return; }
    const ids = (data || []).map((x) => x.maestro_id).filter(Boolean);
    const { data: ms } = ids.length ? await supabase.from("maestros").select("id,nombre").in("id", ids) : { data: [] };
    setFalta((data || []).some((x) => !("puede_codigo" in x)));
    setLista((data || []).map((x) => ({ ...x, nombre: (ms || []).find((m) => m.id === x.maestro_id)?.nombre || x.email || "Cuenta de Marketing" })));
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const cambiar = async (x, v) => {
    const { error } = await supabase.from("perfiles").update({ puede_codigo: v }).eq("user_id", x.user_id);
    if (error) { showToast("No se pudo cambiar el permiso: " + error.message, "error"); return; }
    showToast(v ? "Ahora puede usar el modo código" : "Se le quitó el modo código"); cargar();
  };
  return (
    <div className="pw-hist pw-permisos">
      <div className="pw-hist-cab"><b><ShieldCheck size={16} /> Quién puede usar el modo código</b><button className="dm-btn sec chico" onClick={onCerrar}>Cerrar</button></div>
      <p className="dm-nota" style={{ margin: "0 0 10px" }}>El modo código (HTML y CSS) es solo para un desarrollador. Una persona de Marketing sin este permiso edita la página tocando textos, fotos y secciones. Administración siempre lo tiene.</p>
      {falta && <div className="rm-frase ambar" style={{ marginBottom: 10 }}>Falta activar este permiso en la base de datos (archivo supabase/pagina_web_codigo.sql).</div>}
      {lista === null ? <p className="dm-nota">Cargando…</p> : lista.length === 0 ? <p className="dm-nota">No hay cuentas de Marketing todavía.</p> : (
        <ul>{lista.map((x) => (
          <li key={x.user_id}><span>{x.nombre}<em>{x.email || ""}</em></span>
            <label className="pw-si"><input type="checkbox" checked={!!x.puede_codigo} disabled={falta} onChange={(e) => cambiar(x, e.target.checked)} />Desarrollador</label></li>
        ))}</ul>
      )}
    </div>
  );
}

// ── Biblioteca de secciones (como SITE123: elegir y agregar) ──
const PREVIA_HEAD = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bitter:wght@600;700&family=Inter:wght@400;600&family=Poppins:wght@500;600;700&display=swap"><style>body{margin:0;background:#e9eef8;padding:6px 0;overflow:hidden}${SECCIONES_CSS}</style>`;
function Biblioteca({ onElegir, onCerrar }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && onCerrar(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [onCerrar]);
  return (
    <div className="pw-modal" role="dialog" aria-modal="true" aria-label="Agregar sección" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="pw-modal-caja nav-pagina">
        <header className="nav-encabezado pw-enc">
          <div>
            <div className="nav-eyebrow"><Plus size={14} />Agregar sección · {SECCIONES.length} listas</div>
            <h2 className="nav-titulo">¿Qué sección quiere agregar?</h2>
            <p className="nav-intro">Elija una. Sale con el mismo estilo de su página y luego cambia los textos y fotos tocándolos.</p>
          </div>
          <button type="button" className="pw-x" onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button>
        </header>
        <div className="nav-rejilla pw-biblio">
          {SECCIONES.map((s, i) => (
            <button key={s.tipo} type="button" className="nav-tarjeta" onClick={() => onElegir(s)}>
              <span className="nav-linea" aria-hidden="true" />
              <span className="pw-biblio-previa" aria-hidden="true"><iframe title={s.nombre} tabIndex={-1} srcDoc={`<!doctype html><html><head>${PREVIA_HEAD}</head><body>${s.html("previa")}</body></html>`} loading="lazy" /></span>
              <span className="nav-cabeza">
                <span className="nav-num" aria-hidden="true">{dos(i + 1)}</span>
                <span className="nav-icono" aria-hidden="true">{s.icono}</span>
              </span>
              <span className="nav-nombre">{s.nombre}</span>
              <span className="nav-texto">{s.texto}</span>
              <span className="nav-entrar">Agregar<span className="nav-flecha" aria-hidden="true">→</span></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Panel de una sección: todo lo que tiene, en formularios ──
function PanelSeccion({ s, doc, cambios, poner, acciones, cerrar, showToast, rev }) {
  const el = s.el;
  const [verTodo, setVerTodo] = useState(false);
  if (!el.isConnected) return null;
  const textos = [...el.querySelectorAll("*")].filter((x) => !["SCRIPT", "STYLE", "NOSCRIPT", "OPTION", "TEXTAREA"].includes(x.tagName) && !x.closest("svg") && tieneTexto(x) && visible(x) && /[\p{L}\d]/u.test(x.textContent));
  const fotos = [...el.querySelectorAll("img")].filter((x) => visible(x) && x.getAttribute("src"));
  const fondos = [el, ...el.querySelectorAll("div,section")].filter((x) => fondoDe(x) && visible(x)).slice(0, 6);
  const enlaces = [...el.querySelectorAll("a[href]")].filter((a) => visible(a) && a.textContent.trim()).slice(0, 12);
  const videos = [...el.querySelectorAll("iframe")];
  const titulos = [...el.querySelectorAll("h1,h2,h3,h4,h5,h6")];
  const st = doc.defaultView.getComputedStyle(el);
  const valorDe = (sel, tipo) => cambios.filter((c) => c.sel === sel && c.tipo === tipo).pop()?.valor;
  const limite = verTodo ? textos.length : 14;
  const nueva = !!el.getAttribute("data-seeds");
  return (
    <div className="pw-panel pw-elpanel pw-secpanel" data-rev={rev}>
      <div className="pw-elpanel-cab">
        <div><div className="nav-eyebrow"><LayoutList size={14} />Sección {dos(s.i + 1)}{nueva ? " · nueva" : ""}</div><b className="pw-secpanel-n">{s.nombre}</b></div>
        <button type="button" className="pw-x" onClick={cerrar} aria-label="Cerrar"><X size={18} /></button>
      </div>
      <div className="pw-secbar">
        <button type="button" onClick={() => acciones.subir(s)} disabled={s.i === 0} title="Subir"><ArrowUp size={16} />Subir</button>
        <button type="button" onClick={() => acciones.bajar(s)} disabled={s.ultima} title="Bajar"><ArrowDown size={16} />Bajar</button>
        <button type="button" onClick={() => acciones.duplicar(s)} title="Duplicar"><Copy size={16} />Duplicar</button>
        <button type="button" onClick={() => acciones.ocultar(s)} title={s.oculta ? "Mostrar" : "Ocultar"}>{s.oculta ? <Eye size={16} /> : <EyeOff size={16} />}{s.oculta ? "Mostrar" : "Ocultar"}</button>
        <button type="button" className="rojo" onClick={() => acciones.borrar(s)} title="Borrar"><Trash2 size={16} />Borrar</button>
      </div>
      <p className="dm-nota" style={{ margin: "0 0 4px" }}>Cambie aquí lo que quiera o toque el texto directamente en la página para escribir ahí.</p>
      <div className="pw-form">
        {textos.length > 0 && <div className="pw-grupo"><div className="pw-grupo-t"><Type size={15} />Textos</div>
          {textos.slice(0, limite).map((x) => { const sel = selectorDe(x); return (
            <CampoTexto key={sel} el={x} sel={sel} etiqueta={etiquetaTexto(x)} poner={poner} />
          ); })}
          {textos.length > limite && <button type="button" className="dm-btn sec chico" onClick={() => setVerTodo(true)}>Ver los {textos.length - limite} textos que faltan</button>}
        </div>}
        {(fotos.length > 0 || fondos.length > 0) && <div className="pw-grupo"><div className="pw-grupo-t"><ImageIcon size={15} />Fotos</div>
          <div className="pw-fotos">
            {fotos.slice(0, 18).map((x) => { const sel = selectorDe(x); return <CampoFoto key={sel} chico valor={valorDe(sel, "img") || x.currentSrc || x.getAttribute("src")} carpeta="pagina" showToast={showToast} onCambio={(u) => u && poner({ sel, tipo: "img", valor: u })} />; })}
            {fondos.map((x) => { const sel = selectorDe(x); return <div key={"f" + sel} className="pw-fondo-et"><CampoFoto chico valor={valorDe(sel, "fondo") || fondoDe(x)} carpeta="pagina" showToast={showToast} onCambio={(u) => u && poner({ sel, tipo: "fondo", valor: u })} /><small>Foto de fondo</small></div>; })}
          </div>
        </div>}
        {videos.length > 0 && <div className="pw-grupo"><div className="pw-grupo-t"><Video size={15} />Video</div>
          {videos.map((x) => { const sel = selectorDe(x); return <input key={sel} className="pw-input" placeholder="Pegue el enlace de YouTube" defaultValue={x.getAttribute("src")?.replace(/\/embed\/$/, "/embed/") || ""} onChange={(e) => poner({ sel, tipo: "img", valor: youtube(e.target.value) })} />; })}
        </div>}
        {enlaces.length > 0 && <div className="pw-grupo"><div className="pw-grupo-t"><Link2 size={15} />Botones y enlaces: a dónde llevan</div>
          {enlaces.map((a) => { const sel = selectorDe(a); return <label key={sel} className="pw-campo"><span className="pw-lab-s">{a.textContent.trim().replace(/\s+/g, " ").slice(0, 40)}</span><input className="pw-input" defaultValue={valorDe(sel, "enlace") || a.getAttribute("href") || ""} onChange={(e) => poner({ sel, tipo: "enlace", valor: e.target.value })} /></label>; })}
        </div>}
        <div className="pw-grupo"><div className="pw-grupo-t"><Palette size={15} />Colores de la sección</div>
          <div className="pw-colores">
            <label><span className="pw-lab-s">Fondo</span><input type="color" value={valorDe(s.sel, "colorFondo") || aHex(st.backgroundColor) || "#ffffff"} onChange={(e) => poner({ sel: s.sel, tipo: "colorFondo", valor: e.target.value })} /></label>
            {titulos.length > 0 && <label><span className="pw-lab-s">Títulos</span><input type="color" value={valorDe(selectorDe(titulos[0]), "color") || aHex(doc.defaultView.getComputedStyle(titulos[0]).color) || "#0a2463"} onChange={(e) => poner(titulos.map((t) => ({ sel: selectorDe(t), tipo: "color", valor: e.target.value })))} /></label>}
          </div>
          <div className="pw-campo"><span className="pw-lab-s">Foto de fondo de toda la sección</span><CampoFoto chico valor={valorDe(s.sel, "fondo") || fondoDe(el)} carpeta="pagina" showToast={showToast} onCambio={(u) => u && poner({ sel: s.sel, tipo: "fondo", valor: u })} /></div>
        </div>
        <div className="pw-acciones">
          <button type="button" className="dm-btn nar" onClick={() => acciones.agregar(s)}><Plus size={15} />Agregar sección debajo</button>
          <button type="button" className="dm-btn sec" onClick={() => acciones.original(s)}><Undo2 size={15} />Volver al original</button>
        </div>
      </div>
    </div>
  );
}

function CampoTexto({ el, sel, etiqueta, poner }) {
  const [v, setV] = useState(() => textoDe(el));
  useEffect(() => { const f = () => setV(textoDe(el)); el.addEventListener("input", f); return () => el.removeEventListener("input", f); }, [el]);
  const largo = v.length > 60 || v.includes("\n");
  return (
    <label className="pw-campo"><span className="pw-lab-s">{etiqueta}</span>
      {largo ? <textarea className="pw-input" rows={Math.min(6, Math.ceil(v.length / 42) + 1)} value={v} onChange={(e) => { setV(e.target.value); poner(cambioTexto(el, sel, e.target.value)); }} />
        : <input className="pw-input" value={v} onChange={(e) => { setV(e.target.value); poner(cambioTexto(el, sel, e.target.value)); }} />}
    </label>
  );
}

// ── Panel del elemento que se tocó ──
function PanelElemento({ info, cambios, poner, quitarDe, cerrar, showToast, dev, alSeccion }) {
  const { el, sel } = info;
  const actual = (tipo) => cambios.filter((c) => c.sel === sel && c.tipo === tipo).pop();
  const esImg = el.tagName === "IMG";
  const esVideo = el.tagName === "IFRAME";
  const fondo = !esImg ? fondoDe(el) : "";
  const conTexto = !esImg && tieneTexto(el);
  const a = el.closest("a");
  const selA = a ? selectorDe(a) : "";
  const [texto, setTexto] = useState(() => textoDe(el));
  const [html, setHtml] = useState(() => htmlLimpio(el));
  useEffect(() => { const f = () => { setTexto(textoDe(el)); setHtml(htmlLimpio(el)); }; el.addEventListener("input", f); return () => el.removeEventListener("input", f); }, [el]);
  const st = el.ownerDocument.defaultView.getComputedStyle(el);
  const nombre = esImg ? "Foto" : esVideo ? "Video" : fondo && !el.textContent.trim() ? "Foto de fondo" : conTexto ? etiquetaTexto(el) : "Bloque";
  return (
    <div className="pw-panel pw-elpanel">
      <div className="pw-elpanel-cab">
        <div><div className="nav-eyebrow">{esImg ? <ImageIcon size={14} /> : <Type size={14} />}{nombre}{dev ? ` · <${el.tagName.toLowerCase()}>` : ""}</div></div>
        <button type="button" className="pw-x" onClick={cerrar} aria-label="Cerrar"><X size={18} /></button>
      </div>
      <div className="pw-form">
        {esImg && <div className="pw-campo"><span className="pw-lab">Foto</span><CampoFoto valor={actual("img")?.valor || el.currentSrc || el.getAttribute("src")} carpeta="pagina" showToast={showToast} onCambio={(u) => u && poner({ sel, tipo: "img", valor: u })} /></div>}
        {esVideo && <div className="pw-campo"><span className="pw-lab">Enlace del video (YouTube)</span><input className="pw-input" defaultValue={el.getAttribute("src") || ""} onChange={(e) => poner({ sel, tipo: "img", valor: youtube(e.target.value) })} /></div>}
        {!esImg && fondo && <div className="pw-campo"><span className="pw-lab">Foto de fondo</span><CampoFoto valor={actual("fondo")?.valor || fondo} carpeta="pagina" showToast={showToast} onCambio={(u) => u && poner({ sel, tipo: "fondo", valor: u })} /></div>}
        {conTexto && (
          <div className="pw-campo">
            <label className="pw-lab" htmlFor="pw-txt">Texto</label>
            <textarea id="pw-txt" className="pw-input" rows={4} value={texto} onChange={(e) => { setTexto(e.target.value); poner(cambioTexto(el, sel, e.target.value)); }} />
            <span className="dm-nota" style={{ margin: 0 }}>También puede escribir directamente sobre la página.</span>
          </div>
        )}
        {dev && !esImg && !esVideo && (
          <div className="pw-campo">
            <label className="pw-lab" htmlFor="pw-html"><Code2 size={13} /> HTML de este elemento</label>
            <textarea id="pw-html" className="pw-input pw-code" rows={7} value={html} onChange={(e) => { setHtml(e.target.value); poner({ sel, tipo: "html", valor: e.target.value }); }} />
          </div>
        )}
        {!conTexto && !esImg && !esVideo && !fondo && !dev && <p className="dm-nota" style={{ margin: 0 }}>Este bloque tiene varias partes. Toque directamente el texto o la foto que quiere cambiar, o edite toda la sección.</p>}
        {a && <div className="pw-campo"><label className="pw-lab" htmlFor="pw-href">Enlace (a dónde lleva al tocarlo)</label><input id="pw-href" className="pw-input" defaultValue={cambios.filter((c) => c.sel === selA && c.tipo === "enlace").pop()?.valor || a.getAttribute("href") || ""} key={selA} onChange={(e) => poner({ sel: selA, tipo: "enlace", valor: e.target.value })} /></div>}
        {!esImg && !esVideo && <div className="pw-colores">
          <label><span className="pw-lab">Color de letra</span><input type="color" value={actual("color")?.valor || aHex(st.color) || "#000000"} onChange={(e) => poner({ sel, tipo: "color", valor: e.target.value })} /></label>
          <label><span className="pw-lab">Color de fondo</span><input type="color" value={actual("colorFondo")?.valor || aHex(st.backgroundColor) || "#ffffff"} onChange={(e) => poner({ sel, tipo: "colorFondo", valor: e.target.value })} /></label>
        </div>}
        <div className="pw-acciones">
          {alSeccion && <button type="button" className="dm-btn nar" onClick={alSeccion}><LayoutList size={15} />Editar toda la sección</button>}
          <button type="button" className="dm-btn sec" onClick={() => { poner({ sel, tipo: "ocultar", valor: "" }); cerrar(); }}><EyeOff size={15} />Ocultar</button>
          <button type="button" className="dm-btn sec" onClick={() => { poner({ sel, tipo: "duplicar", valor: nuevoId() }, true); showToast("Duplicado: toque la copia para cambiarla"); cerrar(); }}><Copy size={15} />Duplicar</button>
          {cambios.some((c) => c.sel === sel || c.sel === selA) && <button type="button" className="dm-btn sec" onClick={() => { quitarDe(sel, selA); cerrar(); }}><Undo2 size={15} />Volver al original</button>}
        </div>
        {dev && <InsertarHtml onInsertar={(v) => { poner({ sel, tipo: "despues", valor: v }, true); cerrar(); }} />}
        <SubirNivel el={el} onElegir={info.elegir} />
      </div>
    </div>
  );
}

function InsertarHtml({ onInsertar }) {
  const [v, setV] = useState("");
  return (
    <div className="pw-campo">
      <label className="pw-lab" htmlFor="pw-ins"><Code2 size={13} /> Agregar HTML debajo de este elemento</label>
      <textarea id="pw-ins" className="pw-input pw-code" rows={5} value={v} onChange={(e) => setV(e.target.value)} placeholder={'<section style="padding:40px;text-align:center">Nuevo</section>'} />
      <button type="button" className="dm-btn sec" disabled={!v.trim()} onClick={() => onInsertar(v)}><Code2 size={15} />Insertar</button>
    </div>
  );
}

// Para elegir el bloque que contiene al elemento (por ejemplo, toda la tarjeta de un aviso)
function SubirNivel({ el, onElegir }) {
  const padres = [];
  let p = el.parentElement;
  while (p && p.tagName !== "BODY" && padres.length < 4) { padres.push(p); p = p.parentElement; }
  if (!padres.length) return null;
  return (
    <div className="pw-campo">
      <span className="pw-lab">Elegir lo que está alrededor</span>
      <div className="pw-niveles">{padres.map((x, i) => <button type="button" key={i} onClick={() => onElegir(x)}>{i === 0 ? "Lo que lo contiene" : `${i + 1} niveles arriba`}</button>)}</div>
    </div>
  );
}

// ── Diseño: colores de toda la página ──
function Diseno({ tema, setTema }) {
  const t = { ...COLORES_BASE, ...(tema || {}) };
  const campo = (k, nombre, texto) => (
    <div className="pw-color">
      <input type="color" value={t[k]} onChange={(e) => setTema({ ...t, [k]: e.target.value })} aria-label={nombre} />
      <div><span className="pw-lab">{nombre}</span><span className="dm-nota" style={{ margin: 0 }}>{texto}</span></div>
    </div>
  );
  return (
    <div className="pw-panel pw-form">
      <div className="pw-lab">Colores de toda la página</div>
      <p className="dm-nota" style={{ margin: 0 }}>Cambia el color en todos los botones, títulos y detalles a la vez. Las fotos no cambian.</p>
      <div className="pw-paletas">{PALETAS.map((p) => (
        <button key={p.n} type="button" className={t.naranja === p.naranja && t.azul === p.azul ? "on" : ""} onClick={() => setTema(p.n === "Original" ? null : { naranja: p.naranja, azul: p.azul })}>
          <span><i style={{ background: p.naranja }} /><i style={{ background: p.azul }} /></span>{p.n}
        </button>
      ))}</div>
      {campo("naranja", "Color principal", "Botones, etiquetas y detalles (hoy naranja).")}
      {campo("azul", "Color de títulos", "Títulos y fondos oscuros (hoy azul marino).")}
      {tema && <button type="button" className="dm-btn sec" onClick={() => setTema(null)}><Undo2 size={15} />Volver a los colores originales</button>}
    </div>
  );
}

// ── Modo desarrollador: Código ──
function Codigo({ datos, setDatos, showToast }) {
  const [json, setJson] = useState(() => JSON.stringify(datos.paginas, null, 2));
  const [error, setError] = useState("");
  useEffect(() => { setJson(JSON.stringify(datos.paginas, null, 2)); setError(""); }, [datos.paginas]);
  return (
    <div className="pw-form">
      <div className="pw-panel">
        <div className="pw-lab">CSS propio (se agrega a toda la página)</div>
        <textarea className="pw-input pw-code" rows={8} spellCheck={false} value={datos.css || ""} onChange={(e) => setDatos({ ...datos, css: e.target.value })} placeholder="h1 { letter-spacing: 1px; }" />
      </div>
      <div className="pw-panel">
        <div className="pw-lab">HTML al final de la página</div>
        <textarea className="pw-input pw-code" rows={5} spellCheck={false} value={datos.html || ""} onChange={(e) => setDatos({ ...datos, html: e.target.value })} placeholder="<!-- por ejemplo un aviso flotante o un código de seguimiento -->" />
      </div>
      <div className="pw-panel">
        <div className="pw-lab">Todos los cambios (JSON por página)</div>
        <p className="dm-nota" style={{ margin: "4px 0 8px" }}>Cada cambio: <code>sel</code> (selector CSS), <code>tipo</code> ({Object.keys(NOMBRE_TIPO).join(", ")}) y <code>valor</code>. Se aplican en orden.</p>
        <textarea className="pw-input pw-code pw-code-alto" spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} />
        {error && <div className="rm-frase rojo" style={{ marginTop: 8 }}>Hay un error en el código: {error}</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button type="button" className="dm-btn nar" onClick={() => { try { const p = JSON.parse(json); if (typeof p !== "object" || Array.isArray(p)) throw new Error("Debe ser un objeto { \"/ruta/\": [cambios] }"); setDatos({ ...datos, paginas: p }); setError(""); showToast("Código aplicado a la vista previa"); } catch (e) { setError(e.message); } }}><Code2 size={15} />Aplicar código</button>
          <button type="button" className="dm-btn sec" onClick={() => { setJson(JSON.stringify(datos.paginas, null, 2)); setError(""); }}><Undo2 size={15} />Deshacer cambios del código</button>
        </div>
      </div>
    </div>
  );
}

const BARRA_CSS = `.seeds-hover{outline:2px dashed #D9641E!important;outline-offset:2px!important;cursor:text!important}
.seeds-sel{outline:3px solid #D9641E!important;outline-offset:2px!important}
[contenteditable=true]{outline:3px solid #D9641E!important;background:rgba(255,255,255,.35)!important;cursor:text!important}
[data-seeds-oculto]{display:block!important;opacity:.28!important;outline:2px dashed #A33A3A!important}
.seeds-secsel{box-shadow:0 0 0 3px #D9641E!important}
.seeds-tb,.seeds-mas{position:absolute;z-index:2147483000;font:600 13px/1 Inter,Arial,sans-serif!important;display:none}
.seeds-tb{gap:2px;padding:4px;background:#1E2125;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.3)}
.seeds-tb b{color:#F0A46A;font-weight:700;padding:0 10px 0 8px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;align-self:center}
.seeds-tb button,.seeds-mas{border:0;cursor:pointer;font:inherit!important;letter-spacing:0!important;text-transform:none!important}
.seeds-tb button{background:transparent;color:#fff;padding:8px 10px;border-radius:7px;min-height:32px}
.seeds-tb button:hover{background:#D9641E}
.seeds-tb button:disabled{opacity:.35;background:transparent;cursor:default}
.seeds-mas{left:50%;transform:translate(-50%,-50%);background:#D9641E;color:#fff;padding:10px 18px;border-radius:999px;box-shadow:0 6px 18px rgba(217,100,30,.45)}
.seeds-mas:hover{background:#B9521A}`;

export function PaginaWeb({ showToast }) {
  const { fila, cargar } = useEdiciones();
  const perm = usePermisos();
  const original = fila && fila.datos ? { ...VACIO, ...fila.datos } : VACIO;
  const [borrador, setBorrador] = useState(null);
  const datos = borrador || original;
  const cambiado = !!borrador && !igual(borrador, original);
  const [ruta, setRuta] = useState("/");
  const [modo, setModo] = useState("editar");
  const [ancho, setAncho] = useState("pc");
  const [pest, setPest] = usePestana("pagina_web", "secciones");
  const [dev, setDev] = useState(false);
  const [sel, setSel] = useState(null);
  const [secSel, setSecSel] = useState(null);
  const [secciones, setSecciones] = useState([]);
  const [biblio, setBiblio] = useState(null);
  const [paginas, setPaginas] = useState(Object.entries(NOMBRES).map(([r, n]) => ({ ruta: r, nombre: n })));
  const [verHist, setVerHist] = useState(false);
  const [verPermisos, setVerPermisos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [movilVer, setMovilVer] = useState(true);
  const [grande, setGrande] = useState(false);
  const [sinPanel, setSinPanel] = useState(false);
  const [carga, setCarga] = useState(0);
  const [rev, setRev] = useState(0);
  const marco = useRef(null);
  const estado = useRef({});
  const temaT = useRef(null);
  const cambios = datos.paginas[ruta] || [];
  const verCodigo = dev && perm.puedeCodigo;

  useEffect(() => {
    if (!cambiado) return;
    const f = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f);
  }, [cambiado]);

  // Pantalla completa: el editor tapa el menú y las barras del sistema
  useEffect(() => {
    if (!grande) { setSinPanel(false); return; }
    const antes = document.body.style.overflow; document.body.style.overflow = "hidden";
    const f = (e) => { if (e.key === "Escape" && !biblio) setGrande(false); };
    window.addEventListener("keydown", f);
    return () => { document.body.style.overflow = antes; window.removeEventListener("keydown", f); };
  }, [grande, biblio]);
  useEffect(() => { if (sel || secSel) setSinPanel(false); }, [sel, secSel]);

  const setDatos = (d) => { estado.current.datos = d; setBorrador(d); };
  const ponerLista = (l) => { const d = estado.current.datos; setDatos({ ...d, paginas: { ...d.paginas, [estado.current.ruta]: l } }); };
  const recargar = () => setCarga((n) => n + 1);
  const docDe = () => marco.current?.contentDocument;
  // Guarda uno o varios cambios. Si ya hay uno igual (mismo elemento y tipo) lo reemplaza;
  // "nuevo" (duplicar, mover, secciones nuevas) siempre se agrega al final.
  const poner = (cs, nuevo) => {
    const lista = Array.isArray(cs) ? cs : [cs];
    const l = [...(estado.current.datos.paginas[estado.current.ruta] || [])];
    lista.forEach((c) => {
      const par = c.tipo === "texto" ? "html" : c.tipo === "html" ? "texto" : null;
      if (par) { const j = l.findIndex((x) => x.sel === c.sel && x.tipo === par); if (j >= 0) l.splice(j, 1); }
      const i = nuevo ? -1 : l.findIndex((x) => x.sel === c.sel && x.tipo === c.tipo);
      if (i >= 0) l[i] = c; else l.push(c);
    });
    ponerLista(l);
    const doc = docDe();
    if (doc) { if (lista.some((c) => c.tipo === "ocultar" && !nuevo)) recargar(); else { const ed = doc.querySelector("[contenteditable=true]"); const soloEse = ed && lista.length === 1 && lista[0].sel === selectorDe(ed); if (!soloEse) seedsAplicar(doc, lista); if (lista.some((c) => ["mover", "duplicar", "despues", "antes", "ocultar"].includes(c.tipo))) refrescar(); } }
  };
  const quitarDe = (s1, s2) => { ponerLista(cambios.filter((x) => x.sel !== s1 && x.sel !== s2)); recargar(); };
  const refrescar = () => {
    const doc = docDe(); if (!doc?.body) return;
    const l = listaSecciones(doc);
    setSecciones(l.map((el, i) => ({ el, i, sel: selectorDe(el), nombre: nombreSeccion(el, i), oculta: el.hasAttribute("data-seeds-oculto"), nueva: !!el.getAttribute("data-seeds"), ultima: i === l.length - 1 })));
    setRev((n) => n + 1);
  };

  // ── Acciones sobre secciones ──
  const secDe = (el) => { const doc = docDe(); const l = listaSecciones(doc); const i = l.indexOf(el); return i < 0 ? null : { el, i, sel: selectorDe(el), nombre: nombreSeccion(el, i), oculta: el.hasAttribute("data-seeds-oculto"), ultima: i === l.length - 1, lista: l }; };
  const acciones = {
    subir: (s) => { const x = secDe(s.el); if (!x || x.i === 0) return; poner({ sel: x.sel, tipo: "mover", valor: { donde: "antes", ref: selectorDe(x.lista[x.i - 1]) } }, true); },
    bajar: (s) => { const x = secDe(s.el); if (!x || x.ultima) return; poner({ sel: x.sel, tipo: "mover", valor: { donde: "despues", ref: selectorDe(x.lista[x.i + 1]) } }, true); },
    duplicar: (s) => { const x = secDe(s.el); if (!x) return; const id = nuevoId(); poner({ sel: x.sel, tipo: "duplicar", valor: id }, true); const k = docDe().querySelector(`[data-seeds="${id}"]`); if (k) { abrirSeccion(k); showToast("Sección duplicada: la copia quedó debajo"); } },
    ocultar: (s) => {
      const x = secDe(s.el); if (!x) return;
      if (x.oculta) { ponerLista((estado.current.datos.paginas[estado.current.ruta] || []).filter((c) => !(c.sel === x.sel && c.tipo === "ocultar"))); setSecSel(null); recargar(); }
      else { poner({ sel: x.sel, tipo: "ocultar", valor: "" }, true); s.el.setAttribute("data-seeds-oculto", "1"); refrescar(); }
    },
    borrar: (s) => {
      const x = secDe(s.el); if (!x) return;
      const id = s.el.getAttribute("data-seeds");
      if (id) {
        if (!confirm(`¿Borrar la sección «${x.nombre}»?`)) return;
        const marca = `"${id}"`;
        const l = estado.current.datos.paginas[estado.current.ruta] || [];
        const crea = (c) => (["despues", "antes"].includes(c.tipo) && String(c.valor).includes(`data-seeds=${marca}`)) || (c.tipo === "duplicar" && c.valor === id);
        // Otras secciones nuevas pueden estar "colgadas" de esta (se agregaron debajo de ella o se movieron junto a ella)
        const depende = (c) => !crea(c) && ((["despues", "antes", "duplicar"].includes(c.tipo) && c.sel.includes(marca)) || (c.tipo === "mover" && c.valor?.ref?.includes(marca)));
        if (!l.some(depende)) ponerLista(l.filter((c) => !(crea(c) || c.sel.includes(marca))));
        else ponerLista([...l.filter((c) => !(c.sel.includes(marca) && !depende(c) && c.tipo !== "mover")), { sel: `[data-seeds=${marca}]`, tipo: "quitar", valor: "" }]);
      } else {
        if (!confirm(`«${x.nombre}» es parte de su página original: se va a ocultar (no se pierde, la puede volver a mostrar). ¿Seguir?`)) return;
        poner({ sel: x.sel, tipo: "ocultar", valor: "" }, true);
      }
      setSecSel(null); recargar();
    },
    agregar: (s) => setBiblio(s ? { ref: secDe(s.el)?.sel, donde: "despues" } : { ref: null, donde: "despues" }),
    original: (s) => {
      const doc = docDe(); const l = estado.current.datos.paginas[estado.current.ruta] || [];
      const x = secDe(s.el); if (!x) return;
      const dentro = (c) => { if (c.sel === x.sel) return !["duplicar", "despues", "antes"].includes(c.tipo); try { const e = doc.querySelector(c.sel); return !!e && s.el.contains(e) && e !== s.el; } catch { return false; } };
      ponerLista(l.filter((c) => !dentro(c))); setSecSel(null); recargar(); showToast("La sección volvió a como era");
    },
  };
  const agregarSeccion = (tpl) => {
    const doc = docDe(); const l = listaSecciones(doc);
    const id = nuevoId();
    let ref = biblio?.ref; const donde = "despues";
    if (!ref) { if (!l.length) { showToast("No se encontró dónde agregar la sección", "error"); return; } ref = selectorDe(l[l.length - 1]); }
    poner({ sel: ref, tipo: donde, valor: tpl.html(id) }, true);
    setBiblio(null);
    const nuevo = doc.querySelector(`[data-seeds="${id}"]`);
    if (nuevo) { abrirSeccion(nuevo); showToast(`Sección «${tpl.nombre}» agregada. Cambie sus textos y fotos.`); }
  };
  const abrirSeccion = (el, sinScroll) => {
    const doc = docDe(); if (!doc) return;
    doc.querySelectorAll(".seeds-secsel,.seeds-sel").forEach((x) => x.classList.remove("seeds-secsel", "seeds-sel"));
    const x = secDe(el); if (!x) return;
    el.classList.add("seeds-secsel");
    if (!sinScroll) { const w = doc.defaultView; w.scrollTo({ top: el.getBoundingClientRect().top + w.scrollY - 150, behavior: "smooth" }); }
    setSel(null); setSecSel(x); setMovilVer(false); refrescar();
  };
  estado.current = { ...estado.current, modo, datos, ruta, acciones, abrirSeccion, poner };

  // Conecta el editor a la página dentro del marco
  const alCargar = () => {
    const win = marco.current?.contentWindow; const doc = marco.current?.contentDocument;
    if (!doc || !doc.body) return;
    const { datos: d, ruta: r } = estado.current;
    const s0 = doc.createElement("style"); s0.textContent = SECCIONES_CSS; doc.head.appendChild(s0);
    try { correr(doc, d.paginas[r] || [], d.tema); } catch { /* selector viejo */ }
    if (d.css) { const s = doc.createElement("style"); s.textContent = d.css; doc.head.appendChild(s); }
    const s = doc.createElement("style"); s.textContent = BARRA_CSS; doc.head.appendChild(s);
    // Páginas del menú
    const vistas = new Map(Object.entries(NOMBRES));
    doc.querySelectorAll("a[href]").forEach((a) => {
      try { const u = new URL(a.getAttribute("href"), "https://" + HOST_PUBLICO + "/"); if (u.host !== HOST_PUBLICO || /\.[a-z0-9]{2,5}$/i.test(u.pathname) || u.pathname.startsWith("/wp-")) return; const rr = normalizarRuta(u.pathname); const t = a.textContent.trim().replace(/\s+/g, " "); if (t && t.length < 40 && !vistas.has(rr)) vistas.set(rr, t); } catch { /* enlace raro */ }
    });
    setPaginas([...vistas].map(([rr, n]) => ({ ruta: rr, nombre: n })));
    // Barra de la sección (aparece al pasar por encima, como en SITE123)
    const tb = doc.createElement("div"); tb.className = "seeds-tb";
    tb.innerHTML = `<b></b><button data-a="editar">✎ Editar sección</button><button data-a="subir" title="Subir">↑</button><button data-a="bajar" title="Bajar">↓</button><button data-a="duplicar">Duplicar</button><button data-a="ocultar">Ocultar</button>`;
    const mas = doc.createElement("button"); mas.className = "seeds-mas"; mas.textContent = "+ Agregar sección aquí";
    doc.body.appendChild(tb); doc.body.appendChild(mas);
    let secAct = null, ant = null;
    const ponerBarra = (sec) => {
      secAct = sec;
      if (!sec || estado.current.modo !== "editar") { tb.style.display = "none"; mas.style.display = "none"; return; }
      const rc = sec.getBoundingClientRect(); const sy = win.scrollY, sx = win.scrollX;
      const l = listaSecciones(doc); const i = l.indexOf(sec);
      tb.querySelector("b").textContent = nombreSeccion(sec, i);
      tb.querySelector('[data-a="subir"]').disabled = i <= 0;
      tb.querySelector('[data-a="bajar"]').disabled = i === l.length - 1;
      tb.querySelector('[data-a="ocultar"]').textContent = sec.hasAttribute("data-seeds-oculto") ? "Mostrar" : "Ocultar";
      tb.style.display = "flex"; tb.style.top = Math.max(sy + 8, rc.top + sy + 8) + "px"; tb.style.left = Math.max(8, rc.left + sx + 8) + "px";
      mas.style.display = "block"; mas.style.top = rc.bottom + sy + "px";
    };
    doc.addEventListener("mouseover", (e) => {
      if (estado.current.modo !== "editar") return;
      if (e.target.closest?.(".seeds-tb,.seeds-mas")) return;
      const sec = listaSecciones(doc).find((x) => x.contains(e.target)) || null;
      if (sec !== secAct) ponerBarra(sec);
      ant?.classList.remove("seeds-hover"); ant = e.target; if (ant !== doc.body && !ant.isContentEditable) ant.classList?.add("seeds-hover");
    }, true);
    win.addEventListener("scroll", () => secAct && ponerBarra(secAct), { passive: true });
    const accion = (a) => {
      const A = estado.current.acciones; const sec = secAct; if (!sec) return;
      const s2 = { el: sec };
      if (a === "editar") estado.current.abrirSeccion(sec, true);
      else if (a === "agregar") A.agregar(s2);
      else A[a](s2);
      setTimeout(() => secAct && ponerBarra(secAct), 30);
    };
    tb.addEventListener("click", (e) => { const b = e.target.closest("button"); e.preventDefault(); e.stopPropagation(); if (b && !b.disabled) accion(b.dataset.a); });
    mas.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); accion("agregar"); });
    // Escribir sobre la página
    doc.addEventListener("input", (e) => {
      const ed = e.target.closest?.("[contenteditable=true]"); if (!ed) return;
      const sel = selectorDe(ed);
      estado.current.poner(ed.children.length === 0 ? { sel, tipo: "texto", valor: ed.textContent } : { sel, tipo: "html", valor: htmlLimpio(ed) });
    }, true);
    doc.addEventListener("keydown", (e) => { const ed = e.target.closest?.("[contenteditable=true]"); if (ed && e.key === "Enter" && /^(H\d|A|BUTTON|SPAN|SUMMARY)$/.test(ed.tagName)) e.preventDefault(); if (ed && e.key === "Escape") ed.blur(); }, true);
    doc.addEventListener("focusout", (e) => { if (e.target.isContentEditable) e.target.removeAttribute("contenteditable"); }, true);
    doc.addEventListener("click", (e) => {
      if (e.target.closest?.(".seeds-tb,.seeds-mas")) return;
      const a = e.target.closest?.("a[href]");
      if (estado.current.modo === "navegar") {
        if (!a) return;
        try { const u = new URL(a.getAttribute("href"), "https://" + HOST_PUBLICO + "/"); if (u.host === HOST_PUBLICO && !u.pathname.startsWith("/wp-")) { e.preventDefault(); if (u.pathname !== win.location.pathname.replace("/web-original", "") || !u.hash) irA(normalizarRuta(u.pathname)); else win.location.hash = u.hash; } else { e.preventDefault(); window.open(u.href, "_blank"); } } catch { /* nada */ }
        return;
      }
      if (e.target.isContentEditable) return;
      e.preventDefault(); e.stopPropagation();
      elegir(e.target);
    }, true);
    refrescar();
  };
  const elegir = (el) => {
    const doc = docDe(); if (!doc) return;
    doc.querySelectorAll(".seeds-sel,.seeds-secsel").forEach((x) => x.classList.remove("seeds-sel", "seeds-secsel"));
    el.classList.remove("seeds-hover"); el.classList.add("seeds-sel");
    if (tieneTexto(el) && el.tagName !== "BODY") { el.setAttribute("contenteditable", "true"); el.focus(); }
    setSecSel(null); setSel({ el, sel: selectorDe(el), elegir }); setMovilVer(false);
  };
  const irA = (r) => { estado.current.ruta = r; setRuta(r); setSel(null); setSecSel(null); recargar(); };
  const setTema = (t) => { setDatos({ ...estado.current.datos, tema: t }); clearTimeout(temaT.current); temaT.current = setTimeout(recargar, 350); };

  if (fila === null || !perm.listo) return <p className="dm-nota">Cargando…</p>;
  if (fila === false) return <div className="rm dm"><div className="rm-cuerpo"><div className="rm-frase ambar">Falta activar la página web editable en la base de datos (archivo supabase/pagina_web.sql).</div></div></div>;

  const guardar = async () => {
    setGuardando(true);
    const { error } = await supabase.from("web_contenido").upsert({ clave: "ediciones", datos });
    setGuardando(false);
    if (error) { showToast("No se pudo publicar: " + error.message, "error"); return; }
    showToast("Publicado en la página web"); setBorrador(null); cargar();
  };
  const total = Object.values(datos.paginas).reduce((s, l) => s + l.length, 0) + (datos.tema ? 1 : 0);
  const nombreDe = (r) => paginas.find((p) => p.ruta === r)?.nombre || r;
  const secElegida = secSel && secSel.el.isConnected ? (secciones.find((x) => x.el === secSel.el) || secSel) : null;
  const pestanas = [["secciones", LayoutList, "Secciones"], ["diseno", Palette, "Diseño"], ["cambios", ListChecks, "Cambios"], ...(verCodigo ? [["codigo", Code2, "Código"]] : [])];

  return (
    <div className={"pw nav-pagina pw-constructor" + (movilVer ? " ver-previa" : "") + (verCodigo ? " pw-dev" : "") + (grande ? " pw-grande" : "") + (grande && sinPanel ? " pw-sin-panel" : "")}>
      <header className="nav-encabezado pw-enc">
        <div>
          <div className="nav-eyebrow"><Globe size={14} />Página web · {total} {total === 1 ? "cambio" : "cambios"} · {fila.updated_at ? `publicado ${fechaHora(fila.updated_at)}${fila.updated_por ? " por " + fila.updated_por : ""}` : "sin cambios publicados"}</div>
          <h2 className="nav-titulo">Editar la página web</h2>
          <p className="nav-intro">Es su misma página, dividida en secciones. Pase el mouse por una sección para editarla, moverla o agregar otra debajo; toque un texto para escribir ahí mismo. Nada sale en la página real hasta tocar <b>Guardar y publicar</b>.</p>
        </div>
        <div className="pw-enc-b">
          <a className="dm-btn sec" href={URL_PAGINA_WEB} target="_blank" rel="noreferrer"><ExternalLink size={15} />Ver la página</a>
          <button type="button" className="dm-btn sec" onClick={() => setVerHist((v) => !v)}><History size={15} />Versiones</button>
          {perm.esAdmin && <button type="button" className="dm-btn sec" onClick={() => setVerPermisos((v) => !v)}><ShieldCheck size={15} />Permisos</button>}
          {perm.puedeCodigo && <button type="button" className={"dm-btn sec pw-btn-dev" + (dev ? " on" : "")} onClick={() => { setDev((v) => !v); if (dev && pest === "codigo") setPest("secciones"); }} aria-pressed={dev}><Code2 size={15} />{dev ? "Salir del modo desarrollador" : "Modo desarrollador"}</button>}
          {cambiado && <button type="button" className="dm-btn sec" onClick={() => { if (confirm("¿Descartar los cambios sin publicar?")) { setBorrador(null); estado.current.datos = original; setSel(null); setSecSel(null); recargar(); } }}><Undo2 size={15} />Descartar</button>}
          <button type="button" className="dm-btn nar" onClick={guardar} disabled={!cambiado || guardando}><Save size={15} />{guardando ? "Publicando…" : "Guardar y publicar"}</button>
        </div>
      </header>
      {cambiado && <div className="pw-aviso-barra">Tiene cambios sin publicar. La página real no cambia hasta que toque <b>Guardar y publicar</b>.</div>}
      {verCodigo && <div className="pw-aviso-barra pw-aviso-dev"><Code2 size={14} /> <b>Modo desarrollador</b>: puede editar el HTML de cada elemento, insertar HTML y cambiar el CSS y el código de todos los cambios.</div>}
      {verPermisos && perm.esAdmin && <PermisosCodigo showToast={showToast} onCerrar={() => setVerPermisos(false)} />}
      {verHist && <Historial clave="ediciones" onCerrar={() => setVerHist(false)} onElegir={(d) => { setDatos({ ...VACIO, ...d }); setVerHist(false); setSel(null); setSecSel(null); recargar(); showToast("Versión cargada. Toque Guardar y publicar para usarla."); }} />}

      <div className="pw-barra">
        <div className="pw-campo pw-barra-pag">
          <select className="pw-input" aria-label="Página" value={ruta} onChange={(e) => irA(e.target.value)}>{paginas.map((p) => <option key={p.ruta} value={p.ruta}>{p.nombre}{(datos.paginas[p.ruta] || []).length ? ` (${datos.paginas[p.ruta].length})` : ""}</option>)}</select>
        </div>
        <div className="pw-opc" role="tablist" aria-label="Modo">
          <button type="button" className={modo === "editar" ? "on" : ""} onClick={() => setModo("editar")}><MousePointer2 size={15} />Editar</button>
          <button type="button" className={modo === "navegar" ? "on" : ""} onClick={() => { setModo("navegar"); setSel(null); setSecSel(null); recargar(); }}><Navigation size={15} />Navegar</button>
        </div>
        <div className="pw-opc pw-solo-pc">
          <button type="button" className={ancho === "pc" ? "on" : ""} onClick={() => setAncho("pc")}><Monitor size={15} />Computadora</button>
          <button type="button" className={ancho === "tel" ? "on" : ""} onClick={() => setAncho("tel")}><Smartphone size={15} />Teléfono</button>
        </div>
        <div className="pw-barra-der">
          {grande && <button type="button" className="dm-btn sec pw-solo-pc" onClick={() => setSinPanel((v) => !v)} aria-pressed={sinPanel}>{sinPanel ? <PanelRightOpen size={15} /> : <PanelRightClose size={15} />}{sinPanel ? "Mostrar panel" : "Ocultar panel"}</button>}
          {grande && <button type="button" className="dm-btn nar" onClick={guardar} disabled={!cambiado || guardando}><Save size={15} />{guardando ? "Publicando…" : <><span className="pw-largo">Guardar y publicar</span><span className="pw-corto">Publicar</span></>}</button>}
          <button type="button" className={"dm-btn sec pw-btn-grande" + (grande ? " on" : "")} onClick={() => setGrande((v) => !v)} aria-pressed={grande} title={grande ? "Volver al tamaño normal (Esc)" : "Usar toda la pantalla para editar"}>{grande ? <Minimize2 size={15} /> : <Maximize2 size={15} />}{grande ? <><span className="pw-largo">Salir de pantalla completa</span><span className="pw-corto">Salir</span></> : "Pantalla completa"}</button>
        </div>
      </div>

      <div className="pw-movil-sw" role="tablist">
        <button type="button" className={movilVer ? "on" : ""} onClick={() => setMovilVer(true)}><MousePointer2 size={15} />Página</button>
        <button type="button" className={!movilVer ? "on" : ""} onClick={() => setMovilVer(false)}><LayoutList size={15} />{sel || secElegida ? "Editar" : "Secciones"}</button>
      </div>

      <div className="pw-cuerpo pw-cuerpo-ed">
        <div className="pw-previa">
          <div className={"pw-marco " + ancho}>
            <div className="pw-marco-barra"><i /><i /><i /><span>{HOST_PUBLICO}{ruta}</span></div>
            <iframe key={carga + ruta} ref={marco} src={"/web-original" + ruta} title="Su página web" onLoad={alCargar} />
          </div>
        </div>
        <div className="pw-lado">
          {sel ? <PanelElemento key={sel.sel} info={sel} cambios={cambios} poner={poner} quitarDe={quitarDe} cerrar={() => { sel.el.classList.remove("seeds-sel"); sel.el.removeAttribute("contenteditable"); setSel(null); }} showToast={showToast} dev={verCodigo} alSeccion={(() => { const sec = listaSecciones(docDe()).find((x) => x.contains(sel.el)); return sec ? () => abrirSeccion(sec) : null; })()} />
            : secElegida ? <PanelSeccion key={secElegida.sel} s={secElegida} doc={docDe()} rev={rev} cambios={cambios} poner={poner} acciones={acciones} cerrar={() => { secElegida.el.classList.remove("seeds-secsel"); setSecSel(null); }} showToast={showToast} />
            : <>
              <div className={"pw-pest" + (pestanas.length === 3 ? " pw-pest-3" : "")} role="tablist">
                {pestanas.map(([id, I, n]) => <button key={id} type="button" role="tab" aria-selected={pest === id} className={pest === id ? "on" : ""} onClick={() => setPest(id)}><I size={15} />{n}</button>)}
              </div>
              {pest === "secciones" && <div className="pw-panel">
                <div className="pw-lab" style={{ marginBottom: 4 }}>Secciones de «{nombreDe(ruta)}»</div>
                <p className="dm-nota" style={{ margin: "0 0 12px" }}>Toque una para editarla. Con las flechas cambia el orden.</p>
                <div className="pw-lista">{secciones.map((s) => (
                  <div key={s.sel + s.i} className={"pw-item pw-secitem" + (s.oculta ? " oculto" : "")}>
                    <div className="pw-item-cab">
                      <button type="button" className="pw-item-t" onClick={() => abrirSeccion(s.el)}>
                        <span className="pw-mini pw-ic">{dos(s.i + 1)}</span>
                        <span className="pw-item-n"><span>{s.nombre}</span><small>{s.oculta ? "Oculta" : s.nueva ? "Agregada por usted" : "De su página"}</small></span>
                      </button>
                      <div className="pw-item-acc">
                        <button type="button" title="Subir" aria-label="Subir" disabled={s.i === 0} onClick={() => acciones.subir(s)}><ArrowUp size={15} /></button>
                        <button type="button" title="Bajar" aria-label="Bajar" disabled={s.ultima} onClick={() => acciones.bajar(s)}><ArrowDown size={15} /></button>
                        <button type="button" title={s.oculta ? "Mostrar" : "Ocultar"} aria-label={s.oculta ? "Mostrar" : "Ocultar"} onClick={() => acciones.ocultar(s)}>{s.oculta ? <Eye size={15} /> : <EyeOff size={15} />}</button>
                        <button type="button" title="Editar" aria-label="Editar" onClick={() => abrirSeccion(s.el)}><Pencil size={15} /></button>
                      </div>
                    </div>
                  </div>
                ))}</div>
                <button type="button" className="dm-btn nar pw-agregar" onClick={() => acciones.agregar(null)}><Plus size={16} />Agregar sección</button>
              </div>}
              {pest === "diseno" && <Diseno tema={datos.tema} setTema={setTema} />}
              {pest === "cambios" && <div className="pw-panel">
                <div className="pw-lab" style={{ marginBottom: 8 }}>Cambios en «{nombreDe(ruta)}»</div>
                {cambios.length === 0 ? <p className="dm-nota" style={{ margin: 0 }}>Todavía no hay cambios en esta página.</p> : (
                  <ul className="pw-cambios">{cambios.map((c, i) => (
                    <li key={i}>
                      <span><b>{NOMBRE_TIPO[c.tipo] || c.tipo}</b>{["texto", "enlace"].includes(c.tipo) ? <em>{String(c.valor).slice(0, 70)}</em> : ["despues", "antes"].includes(c.tipo) ? <em>{(String(c.valor).match(/data-seeds-nombre="([^"]+)"/) || [, "HTML"])[1]}</em> : c.tipo === "img" || c.tipo === "fondo" ? <img src={c.valor} alt="" /> : null}</span>
                      <button type="button" title="Quitar este cambio" aria-label="Quitar este cambio" onClick={() => { ponerLista(cambios.filter((_, j) => j !== i)); recargar(); }}><Trash2 size={16} /></button>
                    </li>
                  ))}</ul>
                )}
              </div>}
              {pest === "codigo" && verCodigo && <Codigo datos={datos} setDatos={(d) => { setDatos(d); recargar(); }} showToast={showToast} />}
            </>}
        </div>
      </div>
      {biblio && <Biblioteca onElegir={agregarSeccion} onCerrar={() => setBiblio(null)} />}
    </div>
  );
}
