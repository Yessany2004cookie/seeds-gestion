// ════════════════════════════════════════════════════════════
// Vercel Routing Middleware — PÁGINA WEB DE LA ESCUELA
//
// 1. seeds-english-school.vercel.app muestra la página web ORIGINAL
//    (proyecto seeds-web-anterior) tal cual, con los cambios que Marketing
//    o administración hicieron desde el sistema (Marketing → Página web).
//    Los cambios se guardan en Supabase (web_contenido, clave "ediciones")
//    y se aplican en el navegador antes de que arranque el slider.
// 2. En el dominio del sistema, /web-original/... muestra la misma página
//    SIN cambios para el editor (vista previa donde se toca y se edita), y
//    se sirven también sus archivos (/wp-content, /wp-includes…).
// Todo lo demás del sistema no pasa por aquí.
// ════════════════════════════════════════════════════════════
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './src/supabaseConfig.js';
import { APLICAR_JS, SECCIONES_CSS, normalizarRuta } from './src/webAplicar.js';

export const config = { matcher: '/:path*' };

const DOMINIO_PUBLICO = 'seeds-english-school.vercel.app';
const WEB_ORIGINAL = 'https://seeds-web-anterior.vercel.app';
const ARCHIVOS_WP = /^\/(wp-content|wp-includes|wp-json|wp-admin)\//;

async function ediciones() {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/web_contenido?clave=eq.ediciones&select=datos`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }, cache: 'no-store',
    });
    const d = await r.json();
    return (Array.isArray(d) && d[0]?.datos) || null;
  } catch { return null; }
}


// Código que corre en la página: aplica los cambios en orden al cargar el
// documento (antes que jQuery y el slider), luego muestra la página.
function scriptAplicar(datos, ruta) {
  const lista = (datos.paginas && datos.paginas[ruta]) || [];
  const css = datos.css || '';
  const html = datos.html || '';
  const tema = datos.tema || null;
  const json = JSON.stringify({ lista, css, html, tema }).replace(/</g, '\\u003c');
  return `<style id="seeds-secciones">${SECCIONES_CSS}</style><script id="seeds-ediciones">(function(){var D=${json};
${APLICAR_JS}
function mostrar(){document.documentElement.style.visibility='';}
if(D.css){var st=document.createElement('style');st.id='seeds-css';st.textContent=D.css;document.head.appendChild(st);}
if(D.lista.length||D.tema){document.documentElement.style.visibility='hidden';setTimeout(mostrar,2500);}
document.addEventListener('DOMContentLoaded',function(){try{seedsAplicar(document,D.lista);if(D.html){var d=document.createElement('div');d.id='seeds-html';d.innerHTML=D.html;document.body.appendChild(d);}}catch(e){console.warn('seeds',e);}if(!D.tema)mostrar();});
if(D.tema){window.addEventListener('load',function(){try{seedsTema(document,D.tema);}catch(e){console.warn('seeds',e);}mostrar();});}
})();</script>`;
}

async function proxy(request, ruta, conCambios) {
  const url = new URL(request.url);
  let r;
  try {
    r = await fetch(WEB_ORIGINAL + ruta + url.search, {
      method: request.method,
      headers: { accept: request.headers.get('accept') || '*/*', 'user-agent': request.headers.get('user-agent') || '' },
      redirect: 'manual',
    });
  } catch {
    return Response.redirect(WEB_ORIGINAL + ruta + url.search, 307);
  }
  const h = new Headers(r.headers);
  ['content-encoding', 'content-length', 'transfer-encoding', 'connection'].forEach((k) => h.delete(k));
  const loc = h.get('location');
  if (loc) h.set('location', loc.replace(WEB_ORIGINAL, conCambios ? `https://${DOMINIO_PUBLICO}` : '/web-original'));
  const tipo = h.get('content-type') || '';
  if (!tipo.includes('text/html')) return new Response(r.body, { status: r.status, headers: h });
  let html = await r.text();
  if (conCambios) {
    const datos = await ediciones();
    if (datos) html = html.replace(/<head([^>]*)>/i, (m) => m + scriptAplicar(datos, normalizarRuta(ruta)));
    h.set('cache-control', 'public, max-age=0, must-revalidate');
  } else {
    h.set('cache-control', 'no-store');
    h.delete('x-frame-options');
    h.delete('content-security-policy');
  }
  return new Response(html, { status: r.status, headers: h });
}

export default async function middleware(request) {
  const url = new URL(request.url);
  if (url.hostname === DOMINIO_PUBLICO) return proxy(request, url.pathname, true);
  if (url.pathname === '/web-original' || url.pathname.startsWith('/web-original/')) return proxy(request, url.pathname.slice('/web-original'.length) || '/', false);
  if (ARCHIVOS_WP.test(url.pathname)) return proxy(request, url.pathname, false);
  // el sistema sigue igual
}
