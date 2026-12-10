// ════════════════════════════════════════════════════════════
// PÁGINA WEB — constructor tipo Site123 / WordPress
//
// Marketing y administración arman la página pública de la escuela:
// páginas, secciones (bloques) que se agregan, mueven, ocultan o borran,
// colores, letras, fotos y textos, con VISTA PREVIA EN VIVO (computadora
// o teléfono). Pestaña Código para un desarrollador: el sitio completo
// en JSON, CSS propio y bloques de HTML.
// Todo el sitio se guarda en web_contenido (clave "sitio"); cada vez que
// se publica, la versión anterior queda en web_historial.
// La página pública es sitio.html (src/web/Sitio.jsx): la vista previa
// usa exactamente el mismo código.
// BD: supabase/pagina_web.sql
// ════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabase } from "./supabaseClient";
import { Plus, Trash2, ArrowUp, ArrowDown, ExternalLink, Upload, History, Eye, EyeOff, Save, Undo2, ImageOff, Globe, ChevronLeft, Copy, Monitor, Smartphone, Palette, FileText, Code2, Layers, Pencil, Home, LayoutGrid, Users, BarChart3, Cpu, AlignLeft, Images, HelpCircle, Phone, MousePointerClick } from "lucide-react";
import { TIPOS, LETRAS, bloqueNuevo, sitioInicial, nuevoId } from "./web/sitioDatos";
import "./resumenMes.css";
import "./desercion.css";
import "./marketing.css";
import "./inicioSoft.css";
import "./navegacion.css";
import "./paginaWeb.css";

export const URL_PAGINA_WEB = "https://seeds-english-school.vercel.app/";
const URL_PREVIA = "/sitio.html?previa=1";
const fechaHora = (f) => (f ? new Date(f).toLocaleString("es-HN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const dos = (n) => String(n).padStart(2, "0");
const ICONOS = { Home, LayoutGrid, Users, BarChart3, Cpu, AlignLeft, Images, HelpCircle, Phone, MousePointerClick, Code2 };
const Icono = ({ n, size = 18 }) => { const I = ICONOS[n] || Layers; return <I size={size} />; };
const mover = (xs, i, d) => { const l = [...xs]; const j = i + d; if (j < 0 || j >= l.length) return xs; [l[i], l[j]] = [l[j], l[i]]; return l; };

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


// ── Un campo del formulario ──
function Campo({ c, datos, onCambio, carpeta, showToast }) {
  if (c.si && !c.si(datos)) return null;
  const v = datos[c.k];
  const id = `pw-${carpeta}-${c.k}`;
  if (c.t === "si") return <label className="pw-si"><input type="checkbox" checked={!!v} onChange={(e) => onCambio(c.k, e.target.checked)} />{c.label}</label>;
  return (
    <div className="pw-campo">
      <label htmlFor={id} className="pw-lab">{c.label}</label>
      {c.t === "parrafo" && <textarea id={id} className="pw-input" rows={3} value={v || ""} onChange={(e) => onCambio(c.k, e.target.value)} />}
      {c.t === "codigo" && <textarea id={id} className="pw-input pw-code" rows={10} spellCheck={false} value={v || ""} onChange={(e) => onCambio(c.k, e.target.value)} />}
      {(c.t === "texto" || c.t === "enlace") && <input id={id} className="pw-input" type="text" inputMode={c.t === "enlace" ? "url" : undefined} placeholder={c.ph || ""} value={v ?? ""} onChange={(e) => onCambio(c.k, e.target.value)} />}
      {c.t === "porcentaje" && <div className="pw-pct"><input id={id} type="range" min="0" max="100" step="5" value={v ?? 0} onChange={(e) => onCambio(c.k, Number(e.target.value))} /><b>{v ?? 0}%</b></div>}
      {c.t === "opcion" && <div className="pw-opc">{c.opciones.map(([val, et]) => <button type="button" key={val} className={String(v) === val ? "on" : ""} onClick={() => onCambio(c.k, val)}>{et}</button>)}</div>}
      {c.t === "foto" && <CampoFoto valor={v} carpeta={carpeta} showToast={showToast} onCambio={(u) => onCambio(c.k, u)} />}
    </div>
  );
}

function CampoColor({ label, valor, onCambio, vacio }) {
  return (
    <div className="pw-color">
      <input type="color" value={valor || "#ffffff"} onChange={(e) => onCambio(e.target.value)} aria-label={label} />
      <div><span className="pw-lab">{label}</span><input className="pw-input pw-hex" value={valor || ""} placeholder={vacio || "Automático"} onChange={(e) => onCambio(e.target.value)} /></div>
      {vacio && valor && <button type="button" className="dm-btn sec chico" onClick={() => onCambio("")}>Quitar</button>}
    </div>
  );
}

// ── Lista de elementos dentro de una sección (tarjetas, fotos, personas…) ──
function Elementos({ s, tipo, onCambio, showToast }) {
  const [abierto, setAbierto] = useState(-1);
  const items = s.items || [];
  const poner = (l) => onCambio("items", l);
  const nombre = (x) => x.titulo || x.nombre || x.pregunta || x.texto || "";
  return (
    <div className="pw-elems">
      <div className="pw-elems-cab"><b>Elementos ({items.length})</b><button type="button" className="dm-btn sec chico" onClick={() => { poner([...items, { ...tipo.item }]); setAbierto(items.length); }}><Plus size={14} />Agregar</button></div>
      {items.map((x, i) => { const oculto = x.visible === false; return (
        <div key={i} className={"pw-item" + (abierto === i ? " abierto" : "") + (oculto ? " oculto" : "")}>
          <div className="pw-item-cab">
            <button type="button" className="pw-item-t" onClick={() => setAbierto(abierto === i ? -1 : i)} aria-expanded={abierto === i}>
              {x.foto ? <img src={x.foto} alt="" /> : <span className="pw-mini"><ImageOff size={14} /></span>}
              <span className="pw-item-n">{nombre(x) || <em>Sin título</em>}{oculto && <small> · oculto</small>}</span>
            </button>
            <div className="pw-item-acc">
              <button type="button" title={oculto ? "Mostrar" : "Ocultar"} aria-label={oculto ? "Mostrar" : "Ocultar"} onClick={() => poner(items.map((y, j) => (j === i ? { ...y, visible: oculto } : y)))}>{oculto ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              <button type="button" title="Subir" aria-label="Subir" disabled={i === 0} onClick={() => { poner(mover(items, i, -1)); setAbierto(i - 1); }}><ArrowUp size={16} /></button>
              <button type="button" title="Bajar" aria-label="Bajar" disabled={i === items.length - 1} onClick={() => { poner(mover(items, i, 1)); setAbierto(i + 1); }}><ArrowDown size={16} /></button>
              <button type="button" title="Quitar" aria-label="Quitar" className="rojo" onClick={() => { if (confirm("¿Quitar este elemento?")) { poner(items.filter((_, j) => j !== i)); setAbierto(-1); } }}><Trash2 size={16} /></button>
            </div>
          </div>
          {abierto === i && <div className="pw-form">{tipo.itemCampos.map((c) => <Campo key={c.k} c={c} datos={x} carpeta={s.tipo} showToast={showToast} onCambio={(k, v) => poner(items.map((y, j) => (j === i ? { ...y, [k]: v } : y)))} />)}</div>}
        </div>
      ); })}
    </div>
  );
}

// ── Pestaña Secciones ──
function Secciones({ pagina, setPagina, sel, setSel, showToast }) {
  const [agregar, setAgregar] = useState(false);
  const secs = pagina.secciones;
  const poner = (l) => setPagina({ ...pagina, secciones: l });
  const s = secs.find((x) => x.id === sel);

  if (agregar) return (
    <div>
      <button type="button" className="pw-volver" onClick={() => setAgregar(false)}><ChevronLeft size={16} />Volver</button>
      <div className="nav-eyebrow" style={{ marginBottom: 12 }}><Plus size={14} />Agregar sección a «{pagina.titulo}»</div>
      <div className="nav-rejilla pw-tipos">
        {Object.entries(TIPOS).map(([k, t], i) => (
          <button key={k} type="button" className="nav-tarjeta" onClick={() => { const n = bloqueNuevo(k); poner([...secs, n]); setSel(n.id); setAgregar(false); }}>
            <span className="nav-linea" aria-hidden="true" />
            <span className="nav-cabeza"><span className="nav-num">{dos(i + 1)}</span><span className="nav-icono"><Icono n={t.icon} /></span></span>
            <span className="nav-nombre">{t.label}</span>
            <span className="nav-texto">{t.desc}</span>
            <span className="nav-entrar">Agregar<span className="nav-flecha">→</span></span>
          </button>
        ))}
      </div>
    </div>
  );

  if (s) {
    const tipo = TIPOS[s.tipo];
    const cambiar = (k, v) => poner(secs.map((x) => (x.id === s.id ? { ...x, [k]: v } : x)));
    return (
      <div>
        <button type="button" className="pw-volver" onClick={() => setSel("")}><ChevronLeft size={16} />Todas las secciones</button>
        <div className="pw-sec-cab"><span className="nav-icono"><Icono n={tipo.icon} /></span><div><div className="nav-eyebrow">{tipo.label}</div><b>{s.titulo || tipo.label}</b></div></div>
        <div className="pw-panel"><div className="pw-form">{tipo.campos.map((c) => <Campo key={c.k} c={c} datos={s} onCambio={cambiar} carpeta={s.tipo} showToast={showToast} />)}</div></div>
        {tipo.item && <Elementos s={s} tipo={tipo} onCambio={cambiar} showToast={showToast} />}
        <div className="pw-panel">
          <div className="pw-lab" style={{ marginBottom: 10, display: "flex", gap: 6, alignItems: "center" }}><Palette size={15} />Colores de esta sección</div>
          <div className="pw-form">
            <CampoColor label="Fondo" vacio="Del diseño general" valor={s.estilo?.fondo} onCambio={(v) => cambiar("estilo", { ...s.estilo, fondo: v })} />
            <CampoColor label="Letras" vacio="Del diseño general" valor={s.estilo?.texto} onCambio={(v) => cambiar("estilo", { ...s.estilo, texto: v })} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="pw-lista">
        {secs.map((x, i) => { const t = TIPOS[x.tipo] || {}; const oculto = x.visible === false; return (
          <div key={x.id} className={"pw-item pw-secitem" + (oculto ? " oculto" : "")}>
            <div className="pw-item-cab">
              <button type="button" className="pw-item-t" onClick={() => setSel(x.id)}>
                <span className="nav-num">{dos(i + 1)}</span>
                <span className="nav-icono pw-ic"><Icono n={t.icon} size={16} /></span>
                <span className="pw-item-n">{x.titulo || t.label}<small>{t.label}{oculto ? " · oculta" : ""}</small></span>
              </button>
              <div className="pw-item-acc">
                <button type="button" title="Editar" aria-label="Editar" onClick={() => setSel(x.id)}><Pencil size={16} /></button>
                <button type="button" title={oculto ? "Mostrar" : "Ocultar"} aria-label={oculto ? "Mostrar" : "Ocultar"} onClick={() => poner(secs.map((y) => (y.id === x.id ? { ...y, visible: oculto } : y)))}>{oculto ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                <button type="button" title="Subir" aria-label="Subir" disabled={i === 0} onClick={() => poner(mover(secs, i, -1))}><ArrowUp size={16} /></button>
                <button type="button" title="Bajar" aria-label="Bajar" disabled={i === secs.length - 1} onClick={() => poner(mover(secs, i, 1))}><ArrowDown size={16} /></button>
                <button type="button" title="Duplicar" aria-label="Duplicar" onClick={() => { const l = [...secs]; l.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(x)), id: nuevoId() }); poner(l); }}><Copy size={16} /></button>
                <button type="button" title="Borrar" aria-label="Borrar" className="rojo" onClick={() => { if (confirm(`¿Borrar la sección «${x.titulo || t.label}»?`)) poner(secs.filter((y) => y.id !== x.id)); }}><Trash2 size={16} /></button>
              </div>
            </div>
          </div>
        ); })}
      </div>
      <button type="button" className="dm-btn nar pw-agregar" onClick={() => setAgregar(true)}><Plus size={15} />Agregar sección</button>
    </div>
  );
}

// ── Pestaña Diseño (colores, letras, logo, contacto) ──
const PALETAS = [
  ["Seeds", { primario: "#D9641E", secundario: "#1B2A4A", fondo: "#FFFFFF", fondo2: "#F6F3EF", texto: "#1F2937" }],
  ["Bosque", { primario: "#2F7D4F", secundario: "#173A2A", fondo: "#FFFFFF", fondo2: "#EFF5F0", texto: "#1C2B22" }],
  ["Océano", { primario: "#1E7FD9", secundario: "#0F2A4A", fondo: "#FFFFFF", fondo2: "#EEF4FA", texto: "#1B2533" }],
  ["Uva", { primario: "#7C3AED", secundario: "#2A1B4A", fondo: "#FFFFFF", fondo2: "#F4F0FB", texto: "#231B33" }],
  ["Noche", { primario: "#F2A66E", secundario: "#111317", fondo: "#1E2125", fondo2: "#26292E", texto: "#E9EDEF" }],
];
function Diseno({ tema, setTema, showToast }) {
  const c = (k) => (v) => setTema({ ...tema, [k]: v });
  const campo = (k, label, ph) => <Campo c={{ k, label, t: "texto", ph }} datos={tema} carpeta="tema" showToast={showToast} onCambio={(kk, v) => setTema({ ...tema, [kk]: v })} />;
  return (
    <div className="pw-form">
      <div className="pw-panel">
        <div className="pw-lab" style={{ marginBottom: 10 }}>Combinaciones listas</div>
        <div className="pw-paletas">{PALETAS.map(([n, p]) => (
          <button type="button" key={n} onClick={() => setTema({ ...tema, ...p })} className={tema.primario === p.primario && tema.fondo === p.fondo ? "on" : ""}>
            <span>{[p.primario, p.secundario, p.fondo2].map((x) => <i key={x} style={{ background: x }} />)}</span>{n}
          </button>
        ))}</div>
      </div>
      <div className="pw-panel"><div className="pw-form">
        <CampoColor label="Color principal (botones)" valor={tema.primario} onCambio={c("primario")} />
        <CampoColor label="Color secundario (portada y pie)" valor={tema.secundario} onCambio={c("secundario")} />
        <CampoColor label="Fondo" valor={tema.fondo} onCambio={c("fondo")} />
        <CampoColor label="Fondo alterno de secciones" valor={tema.fondo2} onCambio={c("fondo2")} />
        <CampoColor label="Letras" valor={tema.texto} onCambio={c("texto")} />
      </div></div>
      <div className="pw-panel"><div className="pw-form">
        <div className="pw-campo"><label className="pw-lab">Letra de títulos</label><select className="pw-input" value={tema.letraTitulo} onChange={(e) => c("letraTitulo")(e.target.value)}>{LETRAS.map((l) => <option key={l}>{l}</option>)}</select></div>
        <div className="pw-campo"><label className="pw-lab">Letra de textos</label><select className="pw-input" value={tema.letraTexto} onChange={(e) => c("letraTexto")(e.target.value)}>{LETRAS.map((l) => <option key={l}>{l}</option>)}</select></div>
        <div className="pw-campo"><label className="pw-lab">Esquinas redondeadas</label><div className="pw-pct"><input type="range" min="0" max="28" value={tema.redondeo ?? 14} onChange={(e) => c("redondeo")(Number(e.target.value))} /><b>{tema.redondeo ?? 14}px</b></div></div>
      </div></div>
      <div className="pw-panel"><div className="pw-form">
        {campo("nombre", "Nombre de la escuela")}
        <Campo c={{ k: "logo", label: "Logo", t: "foto" }} datos={tema} carpeta="tema" showToast={showToast} onCambio={(k, v) => setTema({ ...tema, [k]: v })} />
        {campo("botonMenu", "Botón del menú (WhatsApp)", "Inscríbete")}
      </div></div>
      <div className="pw-panel"><div className="pw-lab" style={{ marginBottom: 10 }}>Contacto y redes (sale en Contacto, en el pie y en el botón de WhatsApp)</div><div className="pw-form">
        {campo("telefono", "Teléfono")}{campo("whatsapp", "WhatsApp (solo números, con 504)", "50489766542")}{campo("correo", "Correo")}{campo("direccion", "Dirección")}
        {campo("lat", "Mapa: latitud", "14.480496")}{campo("lng", "Mapa: longitud", "-87.9799")}
        {campo("facebook", "Facebook")}{campo("instagram", "Instagram")}{campo("tiktok", "TikTok")}
      </div></div>
    </div>
  );
}

// ── Pestaña Páginas ──
function Paginas({ sitio, setSitio, actual, setActual }) {
  const ps = sitio.paginas;
  const poner = (l) => setSitio({ ...sitio, paginas: l });
  const cambiar = (id, k, v) => poner(ps.map((p) => (p.id === id ? { ...p, [k]: v } : p)));
  const limpiar = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (
    <div className="pw-form">
      {ps.map((p, i) => (
        <div key={p.id} className={"pw-panel pw-pag" + (p.id === actual ? " on" : "")}>
          <div className="pw-pag-cab">
            <span className="nav-num">{dos(i + 1)}</span>
            <input className="pw-input" value={p.titulo} aria-label="Nombre de la página" onChange={(e) => cambiar(p.id, "titulo", e.target.value)} />
            <div className="pw-item-acc">
              <button type="button" title="Subir" aria-label="Subir" disabled={i === 0} onClick={() => poner(mover(ps, i, -1))}><ArrowUp size={16} /></button>
              <button type="button" title="Bajar" aria-label="Bajar" disabled={i === ps.length - 1} onClick={() => poner(mover(ps, i, 1))}><ArrowDown size={16} /></button>
              {i > 0 && <button type="button" title="Borrar página" aria-label="Borrar página" className="rojo" onClick={() => { if (confirm(`¿Borrar la página «${p.titulo}» con todas sus secciones?`)) { poner(ps.filter((x) => x.id !== p.id)); if (actual === p.id) setActual(ps[0].id); } }}><Trash2 size={16} /></button>}
            </div>
          </div>
          <div className="pw-pag-pie">
            <span className="pw-ruta">{URL_PAGINA_WEB.replace(/^https:\/\//, "")}{i === 0 ? "" : <input className="pw-input pw-hex" value={p.ruta} aria-label="Dirección" onChange={(e) => cambiar(p.id, "ruta", limpiar(e.target.value))} />}</span>
            <label className="pw-si"><input type="checkbox" checked={!!p.enMenu} onChange={(e) => cambiar(p.id, "enMenu", e.target.checked)} />En el menú</label>
            <button type="button" className="dm-btn sec chico" onClick={() => setActual(p.id)}><Pencil size={14} />Editar secciones</button>
          </div>
        </div>
      ))}
      <button type="button" className="dm-btn nar pw-agregar" onClick={() => { const n = { id: nuevoId(), titulo: "Página nueva", ruta: "pagina-" + (ps.length + 1), enMenu: true, secciones: [bloqueNuevo("portada")] }; poner([...ps, n]); setActual(n.id); }}><Plus size={15} />Agregar página</button>
      <p className="dm-nota">La primera página es la de inicio. Para enlazar una página desde un botón escriba su dirección con una barra, por ejemplo <b>/contacto</b>.</p>
    </div>
  );
}

// ── Pestaña Código (para un desarrollador) ──
function Codigo({ sitio, setSitio, showToast }) {
  const [json, setJson] = useState(() => JSON.stringify(sitio, null, 2));
  const [error, setError] = useState("");
  useEffect(() => { setJson(JSON.stringify(sitio, null, 2)); setError(""); }, [sitio]);
  const aplicar = () => {
    try {
      const d = JSON.parse(json);
      if (!d.tema || !Array.isArray(d.paginas) || !d.paginas.length) throw new Error("Debe tener «tema» y al menos una página en «paginas».");
      setSitio(d); setError(""); showToast("Código aplicado a la vista previa");
    } catch (e) { setError(e.message); }
  };
  return (
    <div className="pw-form">
      <div className="pw-panel">
        <div className="pw-lab" style={{ marginBottom: 6 }}>CSS propio (se aplica a toda la página)</div>
        <p className="dm-nota" style={{ margin: "0 0 8px" }}>Todo está dentro de <code>.sw</code>. Cada sección tiene <code>#s-&lt;id&gt;</code> y la clase <code>.sw-t-&lt;tipo&gt;</code>. Variables: <code>--sw-pri</code>, <code>--sw-sec</code>, <code>--sw-fondo</code>, <code>--sw-texto</code>.</p>
        <textarea className="pw-input pw-code" rows={8} spellCheck={false} value={sitio.tema.css || ""} onChange={(e) => setSitio({ ...sitio, tema: { ...sitio.tema, css: e.target.value } })} placeholder=".sw-portada h1 { text-transform: uppercase; }" />
      </div>
      <div className="pw-panel">
        <div className="pw-lab" style={{ marginBottom: 6 }}>Sitio completo (JSON)</div>
        <p className="dm-nota" style={{ margin: "0 0 8px" }}>Todas las páginas, secciones y el diseño. Cambie y toque <b>Aplicar código</b> para verlo en la vista previa. Para HTML libre agregue una sección de tipo «Código HTML».</p>
        <textarea className="pw-input pw-code pw-code-alto" spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} />
        {error && <div className="rm-frase rojo" style={{ marginTop: 8 }}>Hay un error en el código: {error}</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button type="button" className="dm-btn nar" onClick={aplicar}><Code2 size={15} />Aplicar código</button>
          <button type="button" className="dm-btn sec" onClick={() => { setJson(JSON.stringify(sitio, null, 2)); setError(""); }}><Undo2 size={15} />Deshacer cambios del código</button>
        </div>
      </div>
    </div>
  );
}

// ── Vista previa en vivo (la misma página pública dentro de un marco) ──
function VistaPrevia({ sitio, ruta, marcar, alumnos, onIr, ancho }) {
  const ref = useRef(null);
  const [listo, setListo] = useState(false);
  const enviar = useCallback(() => ref.current?.contentWindow?.postMessage({ seedsWeb: true, sitio, ruta, marcar, alumnos }, location.origin), [sitio, ruta, marcar, alumnos]);
  useEffect(() => {
    const f = (e) => { if (e.origin !== location.origin) return; if (e.data?.seedsWebListo) setListo(true); if (typeof e.data?.seedsWebIr === "string") onIr(e.data.seedsWebIr); };
    window.addEventListener("message", f); return () => window.removeEventListener("message", f);
  }, [onIr]);
  useEffect(() => { if (listo) enviar(); }, [listo, enviar]);
  return (
    <div className={"pw-marco " + ancho}>
      <div className="pw-marco-barra"><i /><i /><i /><span>{URL_PAGINA_WEB.replace(/^https:\/\//, "")}{ruta}</span></div>
      <iframe ref={ref} src={URL_PREVIA} title="Vista previa de la página web" onLoad={() => setTimeout(enviar, 50)} />
    </div>
  );
}

function useSitio() {
  const [fila, setFila] = useState(null); // null = cargando, false = falta activar en la BD
  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("web_contenido").select("*").eq("clave", "sitio").maybeSingle();
    if (error) { setFila(false); return; }
    setFila(data || { clave: "sitio", datos: null });
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  return { fila, cargar };
}

const PESTANAS = [
  { id: "secciones", label: "Secciones", icon: Layers },
  { id: "diseno", label: "Diseño", icon: Palette },
  { id: "paginas", label: "Páginas", icon: FileText },
  { id: "codigo", label: "Código", icon: Code2 },
];

export function PaginaWeb({ showToast }) {
  const { fila, cargar } = useSitio();
  const original = useMemo(() => (fila && fila.datos?.paginas ? fila.datos : fila ? sitioInicial() : null), [fila]);
  const [borrador, setBorrador] = useState(null);
  const [pest, setPest] = useState("secciones");
  const [paginaId, setPaginaId] = useState("");
  const [sel, setSel] = useState("");
  const [ancho, setAncho] = useState("pc");
  const [movilVer, setMovilVer] = useState(false);
  const [verHist, setVerHist] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [alumnos, setAlumnos] = useState(null);
  useEffect(() => { supabase.rpc("web_alumnos_activos").then(({ data }) => { if (typeof data === "number") setAlumnos(data); }); }, []);
  const sitio = borrador || original;
  const cambiado = !!borrador && !igual(borrador, original);
  useEffect(() => {
    if (!cambiado) return;
    const f = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f);
  }, [cambiado]);
  const onIr = useCallback((r) => { const p = sitio?.paginas.find((x) => (x.ruta || "") === r); if (p) { setPaginaId(p.id); setSel(""); } }, [sitio]);

  if (fila === null) return <p className="dm-nota">Cargando…</p>;
  if (fila === false) return <div className="rm dm"><div className="rm-cuerpo"><div className="rm-frase ambar">Falta activar la página web editable en la base de datos (archivo supabase/pagina_web.sql).</div></div></div>;

  const pagina = sitio.paginas.find((p) => p.id === paginaId) || sitio.paginas[0];
  const setSitio = (s) => setBorrador(s);
  const setPagina = (p) => setSitio({ ...sitio, paginas: sitio.paginas.map((x) => (x.id === p.id ? p : x)) });
  const guardar = async () => {
    setGuardando(true);
    const { error } = await supabase.from("web_contenido").upsert({ clave: "sitio", datos: sitio });
    setGuardando(false);
    if (error) { showToast("No se pudo publicar: " + error.message, "error"); return; }
    showToast("Publicado en la página web");
    setBorrador(null); cargar();
  };

  return (
    <div className={"pw nav-pagina pw-constructor" + (movilVer ? " ver-previa" : "")}>
      <header className="nav-encabezado pw-enc">
        <div>
          <div className="nav-eyebrow"><Globe size={14} />Página web · {sitio.paginas.length} páginas · {fila.updated_at ? `publicado ${fechaHora(fila.updated_at)}${fila.updated_por ? " por " + fila.updated_por : ""}` : "sin publicar todavía"}</div>
          <h2 className="nav-titulo">Constructor de la página web</h2>
        </div>
        <div className="pw-enc-b">
          <a className="dm-btn sec" href={URL_PAGINA_WEB} target="_blank" rel="noreferrer"><ExternalLink size={15} />Ver la página</a>
          <button type="button" className="dm-btn sec" onClick={() => setVerHist((v) => !v)}><History size={15} />Versiones</button>
          {cambiado && <button type="button" className="dm-btn sec" onClick={() => { if (confirm("¿Descartar todos los cambios sin publicar?")) setBorrador(null); }}><Undo2 size={15} />Descartar</button>}
          <button type="button" className="dm-btn nar" onClick={guardar} disabled={!cambiado || guardando}><Save size={15} />{guardando ? "Publicando…" : "Guardar y publicar"}</button>
        </div>
      </header>
      {cambiado && <div className="pw-aviso-barra">Tiene cambios sin publicar. La página real no cambia hasta que toque <b>Guardar y publicar</b>.</div>}
      {verHist && <Historial clave="sitio" onCerrar={() => setVerHist(false)} onElegir={(d) => { setSitio(d); setVerHist(false); showToast("Versión cargada en la vista previa. Toque Guardar y publicar para usarla."); }} />}

      <div className="pw-movil-sw" role="tablist">
        <button type="button" className={!movilVer ? "on" : ""} onClick={() => setMovilVer(false)}><Pencil size={15} />Editar</button>
        <button type="button" className={movilVer ? "on" : ""} onClick={() => setMovilVer(true)}><Eye size={15} />Vista previa</button>
      </div>

      <div className="pw-cuerpo">
        <div className="pw-lado">
          <div className="pw-pest" role="tablist">
            {PESTANAS.map(({ id, label, icon: I }) => <button type="button" key={id} role="tab" aria-selected={pest === id} className={pest === id ? "on" : ""} onClick={() => setPest(id)}><I size={15} />{label}</button>)}
          </div>
          {pest === "secciones" && <>
            <div className="pw-campo" style={{ marginBottom: 14 }}>
              <label className="pw-lab" htmlFor="pw-pagina">Página</label>
              <select id="pw-pagina" className="pw-input" value={pagina.id} onChange={(e) => { setPaginaId(e.target.value); setSel(""); }}>{sitio.paginas.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select>
            </div>
            <Secciones key={pagina.id} pagina={pagina} setPagina={setPagina} sel={sel} setSel={setSel} showToast={showToast} />
          </>}
          {pest === "diseno" && <Diseno tema={sitio.tema} setTema={(t) => setSitio({ ...sitio, tema: t })} showToast={showToast} />}
          {pest === "paginas" && <Paginas sitio={sitio} setSitio={setSitio} actual={pagina.id} setActual={(id) => { setPaginaId(id); setSel(""); setPest("secciones"); }} />}
          {pest === "codigo" && <Codigo sitio={sitio} setSitio={setSitio} showToast={showToast} />}
        </div>
        <div className="pw-previa">
          <div className="pw-previa-barra">
            <span className="nav-eyebrow"><Eye size={14} />Vista previa en vivo</span>
            <div className="pw-opc">
              <button type="button" className={ancho === "pc" ? "on" : ""} onClick={() => setAncho("pc")}><Monitor size={15} />Computadora</button>
              <button type="button" className={ancho === "tel" ? "on" : ""} onClick={() => setAncho("tel")}><Smartphone size={15} />Teléfono</button>
            </div>
          </div>
          <VistaPrevia sitio={sitio} ruta={pagina.ruta || ""} marcar={sel} alumnos={alumnos} onIr={onIr} ancho={ancho} />
        </div>
      </div>
    </div>
  );
}
