// ════════════════════════════════════════════════════════════
// PÁGINA WEB PÚBLICA — dibuja el sitio a partir del documento guardado
// (ver sitioDatos.js). La usa la página real (sitioMain.jsx) y la vista
// previa del editor, para que se vean exactamente igual.
// ════════════════════════════════════════════════════════════
import { useState, useEffect } from "react";
import { Phone, Mail, MapPin, Menu, X, ChevronDown, Facebook, Instagram, MessageCircle } from "lucide-react";
import "./sitio.css";

const esInterno = (u) => typeof u === "string" && u.startsWith("/");
const rutaDe = (u) => u.replace(/^\/+/, "").split(/[?#]/)[0];

function Enlace({ href, onIr, className, children, style }) {
  if (!href) return null;
  if (esInterno(href)) {
    const r = rutaDe(href);
    const base = /^\/web(\/|$)/.test(location.pathname) ? "/web" : "";
    const url = onIr ? "#" : (location.pathname.endsWith(".html") ? `?p=${r}` : `${base}/${r}`);
    return <a className={className} style={style} href={url} onClick={onIr ? (e) => { e.preventDefault(); onIr(r); } : undefined}>{children}</a>;
  }
  return <a className={className} style={style} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{children}</a>;
}

function TikTok({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9a7.3 7.3 0 0 0 4.3 1.4V7.3a4.3 4.3 0 0 1-3.2-1.5z" /></svg>;
}

function Redes({ t }) {
  return (
    <div className="sw-redes">
      {t.facebook && <a href={t.facebook} target="_blank" rel="noreferrer" aria-label="Facebook"><Facebook size={18} /></a>}
      {t.instagram && <a href={t.instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={18} /></a>}
      {t.tiktok && <a href={t.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok"><TikTok /></a>}
      {t.whatsapp && <a href={`https://wa.me/${t.whatsapp}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={18} /></a>}
    </div>
  );
}

const Cab = ({ s }) => (s.titulo || s.descripcion) ? (
  <header className="sw-cab">
    {s.eti && <div className="sw-eti">{s.eti}</div>}
    {s.titulo && <h2>{s.titulo}</h2>}
    {s.descripcion && <p>{s.descripcion}</p>}
  </header>
) : null;

const visibles = (xs) => (xs || []).filter((x) => x.visible !== false);
const parrafos = (t) => String(t || "").split(/\n{1,}/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>);

function Bloque({ s, sitio, alumnos, onIr }) {
  const t = sitio.tema;
  switch (s.tipo) {
    case "portada": return (
      <div className={"sw-portada" + (s.foto ? " con-foto" : "")} style={s.foto ? { backgroundImage: `linear-gradient(90deg, rgba(15,20,35,.78), rgba(15,20,35,.35)), url("${s.foto}")` } : undefined}>
        <div className="sw-cont">
          {s.eti && <div className="sw-eti">{s.eti}</div>}
          <h1>{s.titulo}</h1>
          {s.descripcion && <p className="sw-portada-p">{s.descripcion}</p>}
          <div className="sw-botones">
            <Enlace className="sw-btn" href={s.enlace} onIr={onIr}>{s.boton}</Enlace>
            {s.boton2 && <Enlace className="sw-btn sw-btn-2" href={s.enlace2} onIr={onIr}>{s.boton2}</Enlace>}
          </div>
        </div>
      </div>
    );
    case "tarjetas": return (
      <div className="sw-cont"><Cab s={s} />
        <div className="sw-rejilla" style={{ "--cols": s.columnas || 3 }}>
          {visibles(s.items).map((x, i) => (
            <article key={i} className="sw-tarjeta">
              {x.foto && <img src={x.foto} alt="" loading="lazy" />}
              <div className="sw-tarjeta-c">
                {x.eti && <span className="sw-chip">{x.eti}</span>}
                <h3>{x.titulo}</h3>
                {x.texto && <p>{x.texto}</p>}
                {x.boton && <Enlace className="sw-link" href={x.enlace} onIr={onIr}>{x.boton} →</Enlace>}
              </div>
            </article>
          ))}
        </div>
      </div>
    );
    case "equipo": return (
      <div className="sw-cont"><Cab s={s} />
        <div className="sw-equipo">
          {visibles(s.items).map((x, i) => (
            <div key={i} className="sw-persona">
              <div className="sw-foto-r">{x.foto ? <img src={x.foto} alt={x.nombre} loading="lazy" /> : <span>{(x.nombre || "?").replace(/^(Mister|Miss|Mr\.|Ing\.|Lic\.)\s*/i, "").slice(0, 1)}</span>}</div>
              <b>{x.nombre}</b><span>{x.cargo}</span>
            </div>
          ))}
        </div>
      </div>
    );
    case "cifras": return (
      <div className="sw-cont"><Cab s={s} />
        <div className="sw-cifras">
          {visibles(s.items).map((x, i) => (
            <div key={i} className="sw-cifra"><b>{x.auto && alumnos != null ? alumnos : x.numero}</b><span>{x.texto}</span></div>
          ))}
        </div>
      </div>
    );
    case "progreso": return (
      <div className={"sw-cont sw-dos" + (s.foto ? "" : " sin-foto")}>
        <div>
          <Cab s={s} />
          <div className="sw-barra" role="progressbar" aria-valuenow={s.avance || 0} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${s.avance || 0}%` }} /></div>
          <div className="sw-barra-l">{s.avance || 0}% completado</div>
          {s.boton && <Enlace className="sw-btn" href={s.enlace} onIr={onIr} style={{ marginTop: 20 }}>{s.boton}</Enlace>}
        </div>
        {s.foto && <img className="sw-img" src={s.foto} alt="" loading="lazy" />}
      </div>
    );
    case "texto": return (
      <div className={"sw-cont sw-dos" + (s.lado === "izq" ? " izq" : "") + (s.foto ? "" : " sin-foto")}>
        <div className="sw-texto">
          {s.eti && <div className="sw-eti">{s.eti}</div>}
          {s.titulo && <h2>{s.titulo}</h2>}
          {parrafos(s.descripcion)}
          {s.boton && <Enlace className="sw-btn" href={s.enlace} onIr={onIr}>{s.boton}</Enlace>}
        </div>
        {s.foto && <img className="sw-img" src={s.foto} alt="" loading="lazy" />}
      </div>
    );
    case "galeria": { const fotos = visibles(s.items).filter((x) => x.foto); return (
      <div className="sw-cont"><Cab s={s} />
        {fotos.length ? <div className="sw-galeria">{fotos.map((x, i) => <figure key={i}><img src={x.foto} alt={x.texto || ""} loading="lazy" />{x.texto && <figcaption>{x.texto}</figcaption>}</figure>)}</div>
          : <p className="sw-vacio">Pronto subiremos fotos.</p>}
      </div>
    ); }
    case "preguntas": return (
      <div className="sw-cont sw-angosto"><Cab s={s} />
        <div className="sw-faq">{visibles(s.items).map((x, i) => <details key={i}><summary>{x.pregunta}<ChevronDown size={18} /></summary><div>{parrafos(x.respuesta)}</div></details>)}</div>
      </div>
    );
    case "contacto": return (
      <div className="sw-cont"><Cab s={s} />
        <div className={"sw-contacto" + (s.mapa ? "" : " sin-mapa")}>
          <div className="sw-datos">
            {t.telefono && <a href={`tel:${(t.telefono || "").replace(/[^\d+]/g, "")}`}><Phone size={18} />{t.telefono}</a>}
            {t.whatsapp && <a href={`https://wa.me/${t.whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle size={18} />WhatsApp</a>}
            {t.correo && <a href={`mailto:${t.correo}`}><Mail size={18} />{t.correo}</a>}
            {t.direccion && <span><MapPin size={18} />{t.direccion}</span>}
            <Redes t={t} />
          </div>
          {s.mapa && t.lat && t.lng && <iframe className="sw-mapa" title="Mapa" loading="lazy" src={`https://maps.google.com/maps?q=${t.lat},${t.lng}&z=16&output=embed`} />}
        </div>
      </div>
    );
    case "boton": return (
      <div className="sw-cont sw-cta"><Cab s={s} />{s.boton && <Enlace className="sw-btn" href={s.enlace} onIr={onIr}>{s.boton}</Enlace>}</div>
    );
    case "html": return <div className="sw-html" dangerouslySetInnerHTML={{ __html: s.codigo || "" }} />;
    default: return null;
  }
}

// Carga las letras elegidas (Google Fonts) una sola vez por combinación
function useLetras(t) {
  useEffect(() => {
    const fams = [...new Set([t.letraTitulo, t.letraTexto].filter(Boolean))];
    if (!fams.length) return;
    const href = `https://fonts.googleapis.com/css2?${fams.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;600;700;800`).join("&")}&display=swap`;
    let l = document.getElementById("sw-letras");
    if (!l) { l = document.createElement("link"); l.id = "sw-letras"; l.rel = "stylesheet"; document.head.appendChild(l); }
    if (l.href !== href) l.href = href;
  }, [t.letraTitulo, t.letraTexto]);
}

export function Sitio({ sitio, ruta = "", alumnos = null, onIr, marcar }) {
  const t = sitio.tema || {};
  const [menu, setMenu] = useState(false);
  useLetras(t);
  const pagina = sitio.paginas.find((p) => (p.ruta || "") === (ruta || "")) || sitio.paginas[0];
  useEffect(() => { if (!onIr && pagina) document.title = `${pagina.titulo} · ${t.nombre || ""}`; }, [pagina, t.nombre, onIr]);
  const ir = onIr ? (r) => { setMenu(false); onIr(r); } : undefined;
  const vars = {
    "--sw-pri": t.primario, "--sw-sec": t.secundario, "--sw-fondo": t.fondo, "--sw-fondo2": t.fondo2, "--sw-texto": t.texto,
    "--sw-letra-t": `"${t.letraTitulo || "Manrope"}", sans-serif`, "--sw-letra": `"${t.letraTexto || "Inter"}", sans-serif`, "--sw-r": `${t.redondeo ?? 14}px`,
  };
  const menuItems = sitio.paginas.filter((p) => p.enMenu);
  return (
    <div className="sw" style={vars}>
      {t.css && <style>{t.css}</style>}
      <nav className="sw-nav">
        <div className="sw-cont sw-nav-in">
          <Enlace className="sw-logo" href="/" onIr={ir}>{t.logo && <img src={t.logo} alt="" />}<span>{t.nombre}</span></Enlace>
          <button className="sw-hamb" onClick={() => setMenu(!menu)} aria-label="Menú">{menu ? <X size={24} /> : <Menu size={24} />}</button>
          <div className={"sw-menu" + (menu ? " abierto" : "")}>
            {menuItems.map((p) => <Enlace key={p.id} className={"sw-menu-i" + (p === pagina ? " on" : "")} href={"/" + (p.ruta || "")} onIr={ir}>{p.titulo}</Enlace>)}
            {t.botonMenu && t.whatsapp && <a className="sw-btn sw-btn-chico" href={`https://wa.me/${t.whatsapp}`} target="_blank" rel="noreferrer">{t.botonMenu}</a>}
          </div>
        </div>
      </nav>
      <main>
        {(pagina?.secciones || []).filter((s) => s.visible !== false).map((s, i) => (
          <section key={s.id} id={"s-" + s.id} className={`sw-sec sw-t-${s.tipo}${i % 2 ? " par" : ""}${marcar === s.id ? " sw-marcado" : ""}`}
            style={{ ...(s.estilo?.fondo ? { background: s.estilo.fondo } : {}), ...(s.estilo?.texto ? { "--sw-texto": s.estilo.texto, color: s.estilo.texto } : {}) }}>
            <Bloque s={s} sitio={sitio} alumnos={alumnos} onIr={ir} />
          </section>
        ))}
      </main>
      <footer className="sw-pie">
        <div className="sw-cont sw-pie-in">
          <div><b>{t.nombre}</b>{t.direccion && <p>{t.direccion}</p>}{t.telefono && <p>{t.telefono}{t.correo ? " · " + t.correo : ""}</p>}</div>
          <div className="sw-pie-menu">{menuItems.map((p) => <Enlace key={p.id} href={"/" + (p.ruta || "")} onIr={ir}>{p.titulo}</Enlace>)}</div>
          <Redes t={t} />
        </div>
        <div className="sw-cont sw-copy">© {new Date().getFullYear()} {t.nombre}</div>
      </footer>
      {t.whatsapp && <a className="sw-wa" href={`https://wa.me/${t.whatsapp}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={26} /></a>}
    </div>
  );
}
