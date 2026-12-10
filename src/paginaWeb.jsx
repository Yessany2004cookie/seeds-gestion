// ════════════════════════════════════════════════════════════
// PÁGINA WEB — editar la página ORIGINAL de la escuela
//
// Marketing y administración ven su misma página web (la de siempre) y
// tocan cualquier texto, foto, enlace o bloque para cambiarlo ahí mismo:
// cambiar texto o foto, enlace, colores, ocultar, duplicar (por ejemplo
// un aviso) y, para un desarrollador, editar HTML, insertar HTML y CSS.
// La página no se copia ni se rehace: se guardan solo los CAMBIOS
// (web_contenido, clave "ediciones") y middleware.js los aplica sobre la
// página original al servirla en seeds-english-school.vercel.app.
// Vista previa: /web-original/<ruta> (la original sin cambios, mismo dominio).
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "./supabaseClient";
import { ExternalLink, Upload, History, Save, Undo2, ImageOff, Globe, Monitor, Smartphone, MousePointer2, Navigation, EyeOff, Copy, Trash2, Code2, Type, Image as ImageIcon, Link2, Palette, X, ListChecks } from "lucide-react";
import { APLICAR_JS, normalizarRuta } from "./webAplicar";
import "./resumenMes.css";
import "./desercion.css";
import "./marketing.css";
import "./inicioSoft.css";
import "./navegacion.css";
import "./paginaWeb.css";

export const URL_PAGINA_WEB = "https://seeds-english-school.vercel.app/";
const HOST_PUBLICO = "seeds-english-school.vercel.app";
const fechaHora = (f) => (f ? new Date(f).toLocaleString("es-HN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// La misma función que aplica los cambios en la página pública
let fnAplicar = null;
const seedsAplicar = (doc, lista) => { if (!fnAplicar) fnAplicar = new Function("doc", "lista", APLICAR_JS + "\nseedsAplicar(doc, lista);"); fnAplicar(doc, lista); };
const VACIO = { paginas: {}, css: "", html: "" };
const NOMBRES = { "/": "Inicio", "/conocenos/": "Conócenos", "/programas/": "Programas", "/programas/presencial/": "Programas · Inglés presencial", "/programas/online/": "Programas · Seeds Online", "/programas/tech/": "Programas · Seeds Tech", "/docentes/": "Docentes", "/galeria/": "Galería", "/preguntas-frecuentes/": "Preguntas frecuentes" };
const NOMBRE_TIPO = { texto: "Texto", html: "Contenido (HTML)", img: "Foto", fondo: "Foto de fondo", enlace: "Enlace", ocultar: "Oculto", duplicar: "Duplicado", despues: "HTML agregado", color: "Color de letra", colorFondo: "Color de fondo" };

// Selector CSS estable para un elemento de la página
function selectorDe(el) {
  const doc = el.ownerDocument;
  const partes = [];
  while (el && el.nodeType === 1 && el !== doc.body && el !== doc.documentElement) {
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

// ── Panel del elemento que se tocó ──
function PanelElemento({ info, cambios, poner, quitarDe, cerrar, showToast, avanzado }) {
  const { el, sel } = info;
  const actual = (tipo) => cambios.find((c) => c.sel === sel && c.tipo === tipo);
  const esImg = el.tagName === "IMG";
  const fondo = !esImg ? fondoDe(el) : "";
  const hoja = el.children.length === 0;
  const a = el.closest("a");
  const selA = a ? selectorDe(a) : "";
  const [texto, setTexto] = useState(() => (hoja ? el.textContent : el.innerHTML).trim());
  useEffect(() => { setTexto((hoja ? el.textContent : el.innerHTML).trim()); }, [el, hoja]);
  const vista = el.ownerDocument.defaultView;
  const st = vista.getComputedStyle(el);
  const nombre = esImg ? "Foto" : fondo && !el.textContent.trim() ? "Foto de fondo" : hoja ? "Texto" : "Bloque";
  return (
    <div className="pw-panel pw-elpanel">
      <div className="pw-elpanel-cab">
        <div><div className="nav-eyebrow">{esImg ? <ImageIcon size={14} /> : <Type size={14} />}{nombre} · &lt;{el.tagName.toLowerCase()}&gt;</div></div>
        <button type="button" className="pw-x" onClick={cerrar} aria-label="Cerrar"><X size={18} /></button>
      </div>
      <div className="pw-form">
        {esImg && <div className="pw-campo"><span className="pw-lab">Foto</span><CampoFoto valor={actual("img")?.valor || el.getAttribute("src")} carpeta="pagina" showToast={showToast} onCambio={(u) => u && poner({ sel, tipo: "img", valor: u })} /></div>}
        {!esImg && fondo && <div className="pw-campo"><span className="pw-lab">Foto de fondo</span><CampoFoto valor={actual("fondo")?.valor || fondo} carpeta="pagina" showToast={showToast} onCambio={(u) => u && poner({ sel, tipo: "fondo", valor: u })} /></div>}
        {!esImg && (hoja || avanzado) && el.textContent.trim() !== "" && (
          <div className="pw-campo">
            <label className="pw-lab" htmlFor="pw-txt">{hoja ? "Texto" : "Contenido (HTML)"}</label>
            <textarea id="pw-txt" className={"pw-input" + (hoja ? "" : " pw-code")} rows={hoja ? 4 : 8} value={texto} onChange={(e) => { setTexto(e.target.value); poner({ sel, tipo: hoja ? "texto" : "html", valor: e.target.value }); }} />
          </div>
        )}
        {!esImg && !hoja && !avanzado && el.textContent.trim() !== "" && <p className="dm-nota" style={{ margin: 0 }}>Este bloque tiene varias partes. Toque directamente el texto que quiere cambiar.</p>}
        {a && <div className="pw-campo"><label className="pw-lab" htmlFor="pw-href">Enlace (a dónde lleva al tocarlo)</label><input id="pw-href" className="pw-input" defaultValue={actual("enlace")?.valor || a.getAttribute("href") || ""} key={selA} onChange={(e) => poner({ sel: selA, tipo: "enlace", valor: e.target.value })} /></div>}
        {!esImg && <div className="pw-colores">
          <label><span className="pw-lab">Color de letra</span><input type="color" value={actual("color")?.valor || aHex(st.color) || "#000000"} onChange={(e) => poner({ sel, tipo: "color", valor: e.target.value })} /></label>
          <label><span className="pw-lab">Color de fondo</span><input type="color" value={actual("colorFondo")?.valor || aHex(st.backgroundColor) || "#ffffff"} onChange={(e) => poner({ sel, tipo: "colorFondo", valor: e.target.value })} /></label>
        </div>}
        <div className="pw-acciones">
          <button type="button" className="dm-btn sec" onClick={() => { poner({ sel, tipo: "ocultar", valor: "" }); cerrar(); }}><EyeOff size={15} />Ocultar</button>
          <button type="button" className="dm-btn sec" onClick={() => { poner({ sel, tipo: "duplicar", valor: "" }, true); showToast("Duplicado: toque la copia para cambiarla"); cerrar(); }}><Copy size={15} />Duplicar</button>
          {cambios.some((c) => c.sel === sel || c.sel === selA) && <button type="button" className="dm-btn sec" onClick={() => { quitarDe(sel, selA); cerrar(); }}><Undo2 size={15} />Volver al original</button>}
        </div>
        {avanzado && <InsertarHtml onInsertar={(v) => { poner({ sel, tipo: "despues", valor: v }, true); cerrar(); }} />}
        <SubirNivel el={el} onElegir={info.elegir} />
      </div>
    </div>
  );
}

function InsertarHtml({ onInsertar }) {
  const [v, setV] = useState("");
  return (
    <div className="pw-campo">
      <label className="pw-lab" htmlFor="pw-ins">Agregar HTML debajo de este elemento</label>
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
      <span className="pw-lab">Elegir el bloque completo</span>
      <div className="pw-niveles">{padres.map((x, i) => <button type="button" key={i} onClick={() => onElegir(x)}>{i === 0 ? "Contenedor" : `Bloque ${i + 1}`}<small>&lt;{x.tagName.toLowerCase()}{x.className && typeof x.className === "string" ? "." + x.className.trim().split(/\s+/)[0] : ""}&gt;</small></button>)}</div>
    </div>
  );
}

// ── Pestaña Código ──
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

export function PaginaWeb({ showToast }) {
  const { fila, cargar } = useEdiciones();
  const original = fila && fila.datos ? { ...VACIO, ...fila.datos } : VACIO;
  const [borrador, setBorrador] = useState(null);
  const datos = borrador || original;
  const cambiado = !!borrador && !igual(borrador, original);
  const [ruta, setRuta] = useState("/");
  const [modo, setModo] = useState("editar");
  const [ancho, setAncho] = useState("pc");
  const [pest, setPest] = useState("cambios");
  const [sel, setSel] = useState(null);
  const [paginas, setPaginas] = useState(Object.entries(NOMBRES).map(([r, n]) => ({ ruta: r, nombre: n })));
  const [verHist, setVerHist] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [movilVer, setMovilVer] = useState(true);
  const [carga, setCarga] = useState(0);
  const marco = useRef(null);
  const estado = useRef({});
  const cambios = datos.paginas[ruta] || [];
  estado.current = { modo, datos, ruta };

  useEffect(() => {
    if (!cambiado) return;
    const f = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f);
  }, [cambiado]);

  const setDatos = (d) => setBorrador(d);
  const ponerLista = (l) => setDatos({ ...datos, paginas: { ...datos.paginas, [ruta]: l } });
  // Guarda un cambio: si ya hay uno igual (mismo elemento y tipo) lo reemplaza
  const poner = (c, nuevo) => {
    const doc = marco.current?.contentDocument;
    const l = [...cambios];
    const i = nuevo ? -1 : l.findIndex((x) => x.sel === c.sel && x.tipo === c.tipo);
    if (i >= 0) l[i] = c; else l.push(c);
    ponerLista(l);
    if (doc) { if (nuevo || c.tipo === "ocultar") recargar(); else seedsAplicar(doc, [c]); }
  };
  const recargar = () => setCarga((n) => n + 1);
  const quitarDe = (s1, s2) => { ponerLista(cambios.filter((x) => x.sel !== s1 && x.sel !== s2)); recargar(); };

  // Conecta el editor a la página dentro del marco
  const alCargar = () => {
    const win = marco.current?.contentWindow; const doc = marco.current?.contentDocument;
    if (!doc || !doc.body) return;
    try { seedsAplicar(doc, estado.current.datos.paginas[estado.current.ruta] || []); } catch { /* selector viejo */ }
    if (estado.current.datos.css) { const s = doc.createElement("style"); s.textContent = estado.current.datos.css; doc.head.appendChild(s); }
    const s = doc.createElement("style");
    s.textContent = `.seeds-hover{outline:2px dashed #D9641E!important;outline-offset:2px!important;cursor:pointer!important}.seeds-sel{outline:3px solid #D9641E!important;outline-offset:2px!important}[data-seeds-oculto]{display:block!important;opacity:.25!important;outline:2px dashed #A33A3A!important}`;
    doc.head.appendChild(s);
    // Páginas del menú
    const vistas = new Map(Object.entries(NOMBRES));
    doc.querySelectorAll("a[href]").forEach((a) => {
      try { const u = new URL(a.getAttribute("href"), "https://" + HOST_PUBLICO + "/"); if (u.host !== HOST_PUBLICO || /\.[a-z0-9]{2,5}$/i.test(u.pathname) || u.pathname.startsWith("/wp-")) return; const r = normalizarRuta(u.pathname); const t = a.textContent.trim().replace(/\s+/g, " "); if (t && t.length < 40 && !vistas.has(r)) vistas.set(r, t); } catch { /* enlace raro */ }
    });
    setPaginas([...vistas].map(([r, n]) => ({ ruta: r, nombre: n })));
    let ant = null;
    doc.addEventListener("mouseover", (e) => { if (estado.current.modo !== "editar") return; ant?.classList.remove("seeds-hover"); ant = e.target; ant.classList?.add("seeds-hover"); }, true);
    doc.addEventListener("click", (e) => {
      const a = e.target.closest?.("a[href]");
      if (estado.current.modo === "navegar") {
        if (!a) return;
        try { const u = new URL(a.getAttribute("href"), "https://" + HOST_PUBLICO + "/"); if (u.host === HOST_PUBLICO && !u.pathname.startsWith("/wp-")) { e.preventDefault(); if (u.pathname !== win.location.pathname.replace("/web-original", "") || !u.hash) irA(normalizarRuta(u.pathname)); else win.location.hash = u.hash; } else { e.preventDefault(); window.open(u.href, "_blank"); } } catch { /* nada */ }
        return;
      }
      e.preventDefault(); e.stopPropagation();
      elegir(e.target);
    }, true);
  };
  const elegir = (el) => {
    const doc = marco.current?.contentDocument; if (!doc) return;
    doc.querySelectorAll(".seeds-sel").forEach((x) => x.classList.remove("seeds-sel"));
    el.classList.remove("seeds-hover"); el.classList.add("seeds-sel");
    setSel({ el, sel: selectorDe(el), elegir }); setPest("cambios"); setMovilVer(false);
  };
  const irA = (r) => { setRuta(r); setSel(null); recargar(); };

  if (fila === null) return <p className="dm-nota">Cargando…</p>;
  if (fila === false) return <div className="rm dm"><div className="rm-cuerpo"><div className="rm-frase ambar">Falta activar la página web editable en la base de datos (archivo supabase/pagina_web.sql).</div></div></div>;

  const guardar = async () => {
    setGuardando(true);
    const { error } = await supabase.from("web_contenido").upsert({ clave: "ediciones", datos });
    setGuardando(false);
    if (error) { showToast("No se pudo publicar: " + error.message, "error"); return; }
    showToast("Publicado en la página web"); setBorrador(null); cargar();
  };
  const total = Object.values(datos.paginas).reduce((s, l) => s + l.length, 0);
  const nombreDe = (r) => paginas.find((p) => p.ruta === r)?.nombre || r;

  return (
    <div className={"pw nav-pagina pw-constructor" + (movilVer ? " ver-previa" : "")}>
      <header className="nav-encabezado pw-enc">
        <div>
          <div className="nav-eyebrow"><Globe size={14} />Página web · {total} {total === 1 ? "cambio" : "cambios"} · {fila.updated_at ? `publicado ${fechaHora(fila.updated_at)}${fila.updated_por ? " por " + fila.updated_por : ""}` : "sin cambios publicados"}</div>
          <h2 className="nav-titulo">Editar la página web</h2>
          <p className="nav-intro">Es su misma página. Toque cualquier texto, foto o enlace para cambiarlo. Nada sale en la página real hasta tocar <b>Guardar y publicar</b>.</p>
        </div>
        <div className="pw-enc-b">
          <a className="dm-btn sec" href={URL_PAGINA_WEB} target="_blank" rel="noreferrer"><ExternalLink size={15} />Ver la página</a>
          <button type="button" className="dm-btn sec" onClick={() => setVerHist((v) => !v)}><History size={15} />Versiones</button>
          {cambiado && <button type="button" className="dm-btn sec" onClick={() => { if (confirm("¿Descartar los cambios sin publicar?")) { setBorrador(null); setSel(null); recargar(); } }}><Undo2 size={15} />Descartar</button>}
          <button type="button" className="dm-btn nar" onClick={guardar} disabled={!cambiado || guardando}><Save size={15} />{guardando ? "Publicando…" : "Guardar y publicar"}</button>
        </div>
      </header>
      {cambiado && <div className="pw-aviso-barra">Tiene cambios sin publicar. La página real no cambia hasta que toque <b>Guardar y publicar</b>.</div>}
      {verHist && <Historial clave="ediciones" onCerrar={() => setVerHist(false)} onElegir={(d) => { setDatos({ ...VACIO, ...d }); setVerHist(false); setSel(null); recargar(); showToast("Versión cargada. Toque Guardar y publicar para usarla."); }} />}

      <div className="pw-barra">
        <div className="pw-campo pw-barra-pag">
          <select className="pw-input" aria-label="Página" value={ruta} onChange={(e) => irA(e.target.value)}>{paginas.map((p) => <option key={p.ruta} value={p.ruta}>{p.nombre}{(datos.paginas[p.ruta] || []).length ? ` (${datos.paginas[p.ruta].length})` : ""}</option>)}</select>
        </div>
        <div className="pw-opc" role="tablist" aria-label="Modo">
          <button type="button" className={modo === "editar" ? "on" : ""} onClick={() => setModo("editar")}><MousePointer2 size={15} />Tocar para editar</button>
          <button type="button" className={modo === "navegar" ? "on" : ""} onClick={() => { setModo("navegar"); setSel(null); }}><Navigation size={15} />Navegar</button>
        </div>
        <div className="pw-opc pw-solo-pc">
          <button type="button" className={ancho === "pc" ? "on" : ""} onClick={() => setAncho("pc")}><Monitor size={15} />Computadora</button>
          <button type="button" className={ancho === "tel" ? "on" : ""} onClick={() => setAncho("tel")}><Smartphone size={15} />Teléfono</button>
        </div>
      </div>

      <div className="pw-movil-sw" role="tablist">
        <button type="button" className={movilVer ? "on" : ""} onClick={() => setMovilVer(true)}><MousePointer2 size={15} />Página</button>
        <button type="button" className={!movilVer ? "on" : ""} onClick={() => setMovilVer(false)}><ListChecks size={15} />{sel ? "Editar" : `Cambios (${cambios.length})`}</button>
      </div>

      <div className="pw-cuerpo pw-cuerpo-ed">
        <div className="pw-previa">
          <div className={"pw-marco " + ancho}>
            <div className="pw-marco-barra"><i /><i /><i /><span>{HOST_PUBLICO}{ruta}</span></div>
            <iframe key={carga + ruta} ref={marco} src={"/web-original" + ruta} title="Su página web" onLoad={alCargar} />
          </div>
        </div>
        <div className="pw-lado">
          {sel ? <PanelElemento key={sel.sel} info={sel} cambios={cambios} poner={poner} quitarDe={quitarDe} cerrar={() => { sel.el.classList.remove("seeds-sel"); setSel(null); }} showToast={showToast} avanzado={pest === "codigo"} /> : <>
            <div className="pw-pest pw-pest-2" role="tablist">
              <button type="button" className={pest === "cambios" ? "on" : ""} onClick={() => setPest("cambios")}><ListChecks size={15} />Cambios</button>
              <button type="button" className={pest === "codigo" ? "on" : ""} onClick={() => setPest("codigo")}><Code2 size={15} />Código</button>
            </div>
            {pest === "cambios" && <div className="pw-panel">
              <div className="pw-lab" style={{ marginBottom: 8 }}>Cambios en «{nombreDe(ruta)}»</div>
              {cambios.length === 0 ? <p className="dm-nota" style={{ margin: 0 }}>Todavía no hay cambios en esta página. Toque cualquier texto o foto de la página para cambiarlo. Con <b>Navegar</b> puede abrir otras páginas desde el menú.</p> : (
                <ul className="pw-cambios">{cambios.map((c, i) => (
                  <li key={i}>
                    <span><b>{NOMBRE_TIPO[c.tipo] || c.tipo}</b>{["texto", "enlace"].includes(c.tipo) ? <em>{String(c.valor).slice(0, 70)}</em> : c.tipo === "img" || c.tipo === "fondo" ? <img src={c.valor} alt="" /> : null}</span>
                    <button type="button" title="Quitar este cambio" aria-label="Quitar este cambio" onClick={() => { ponerLista(cambios.filter((_, j) => j !== i)); recargar(); }}><Trash2 size={16} /></button>
                  </li>
                ))}</ul>
              )}
            </div>}
            {pest === "codigo" && <><p className="dm-nota" style={{ margin: 0 }}>Modo desarrollador: al tocar un elemento también puede editar su HTML o insertar HTML debajo.</p><Codigo datos={datos} setDatos={(d) => { setDatos(d); recargar(); }} showToast={showToast} /></>}
          </>}
        </div>
      </div>
    </div>
  );
}
