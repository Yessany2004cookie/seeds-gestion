// Vercel Routing Middleware.
// El dominio público de la escuela (seeds-english-school.vercel.app) muestra
// la página web original (proyecto seeds-web-anterior), idéntica a como estaba.
// Cualquier otro dominio (el sistema seeds-gestion) sigue igual.
export const config = { matcher: '/:path*' };

const DOMINIO_PUBLICO = 'seeds-english-school.vercel.app';
const WEB_ORIGINAL = 'https://seeds-web-anterior.vercel.app';

export default async function middleware(request) {
  const url = new URL(request.url);
  if (url.hostname !== DOMINIO_PUBLICO) return; // el sistema sigue igual
  let r;
  try {
    r = await fetch(WEB_ORIGINAL + url.pathname + url.search, {
    method: request.method,
    headers: { accept: request.headers.get('accept') || '*/*', 'user-agent': request.headers.get('user-agent') || '' },
    redirect: 'manual',
  });
  } catch {
    // Si algo falla, al menos se manda a la web original
    return Response.redirect(WEB_ORIGINAL + url.pathname + url.search, 307);
  }
  const h = new Headers(r.headers);
  ['content-encoding', 'content-length', 'transfer-encoding', 'connection'].forEach((k) => h.delete(k));
  const loc = h.get('location');
  if (loc) h.set('location', loc.replace(WEB_ORIGINAL, `https://${DOMINIO_PUBLICO}`));
  return new Response(r.body, { status: r.status, headers: h });
}
