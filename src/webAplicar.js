// ════════════════════════════════════════════════════════════
// Cambios a la página web original (lo comparten middleware.js, que los
// aplica en la página pública, y el editor src/paginaWeb.jsx).
// Cada cambio: { sel: selector CSS, tipo, valor }. Se aplican en orden.
// OJO: este archivo lo importa el middleware (Edge de Vercel): aquí no se
// puede usar new Function ni eval.
//
// Tipos: texto, html, img (también video/iframe), fondo, enlace, ocultar,
// duplicar (valor = id de la copia), despues / antes (HTML de una sección
// nueva), mover (valor = { donde: "antes"|"despues", ref: selector }),
// quitar (borra una sección agregada de la que dependen otras), color, colorFondo.
// Además "tema" (colores de toda la página) y las secciones nuevas usan
// SECCIONES_CSS, que va siempre en la página.
// ════════════════════════════════════════════════════════════
export const normalizarRuta = (p) => { let r = (p || '/').split(/[?#]/)[0]; if (!r.startsWith('/')) r = '/' + r; if (!r.endsWith('/') && !/\.[a-z0-9]{2,5}$/i.test(r)) r += '/'; return r; };

export const APLICAR_JS = `function seedsAplicar(doc,lista){for(var i=0;i<lista.length;i++){var c=lista[i],el;try{el=doc.querySelector(c.sel);}catch(e){el=null;}if(!el)continue;
if(c.tipo==='texto'){el.textContent=c.valor;}
else if(c.tipo==='html'){el.innerHTML=c.valor;}
else if(c.tipo==='img'){el.setAttribute('src',c.valor);el.removeAttribute('srcset');el.removeAttribute('sizes');['data-lazyload','data-src','data-lazy-src','data-bg'].forEach(function(a){if(el.hasAttribute(a))el.setAttribute(a,c.valor);});}
else if(c.tipo==='fondo'){el.style.setProperty('background-image','url("'+c.valor+'")','important');el.style.setProperty('background-size','cover');el.style.setProperty('background-position','center');}
else if(c.tipo==='enlace'){el.setAttribute('href',c.valor);}
else if(c.tipo==='ocultar'){el.style.setProperty('display','none','important');el.setAttribute('data-seeds-oculto','1');}
else if(c.tipo==='duplicar'){var k=el.cloneNode(true);k.removeAttribute('id');k.removeAttribute('data-seeds-oculto');k.style.removeProperty('display');if(c.valor){k.setAttribute('data-seeds',c.valor);[k].concat([].slice.call(k.querySelectorAll('[data-id]'))).forEach(function(e){if(e.hasAttribute('data-id'))e.setAttribute('data-id',e.getAttribute('data-id')+'-'+c.valor);});}el.parentNode.insertBefore(k,el.nextSibling);}
else if(c.tipo==='despues'){el.insertAdjacentHTML('afterend',c.valor);}
else if(c.tipo==='antes'){el.insertAdjacentHTML('beforebegin',c.valor);}
else if(c.tipo==='mover'){var r=null;try{r=doc.querySelector(c.valor.ref);}catch(e){}if(r&&r!==el&&!el.contains(r)){r.parentNode.insertBefore(el,c.valor.donde==='antes'?r:r.nextSibling);}}
else if(c.tipo==='quitar'){el.parentNode.removeChild(el);}
else if(c.tipo==='color'){el.style.setProperty('color',c.valor,'important');}
else if(c.tipo==='colorFondo'){el.style.setProperty('background-color',c.valor,'important');el.style.setProperty('background-image','none','important');}}}
function seedsTema(doc,t){if(!t)return;var fam=[];
function hx(h){h=h.replace('#','');return[parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)];}
function hsl(r,g,b){r/=255;g/=255;b/=255;var M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,h=0,s=0;if(M!==m){var d=M-m;s=l>.5?d/(2-M-m):d/(M+m);h=M===r?(g-b)/d+(g<b?6:0):M===g?(b-r)/d+2:(r-g)/d+4;h*=60;}return[h,s,l];}
function rgb(h,s,l){function f(n){var k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));}return[f(0),f(8),f(4)];}
[['naranja','#f45a06'],['azul','#0a2463']].forEach(function(p){if(t[p[0]]&&t[p[0]].toLowerCase()!==p[1]){var b=hsl.apply(null,hx(p[1])),n=hsl.apply(null,hx(t[p[0]]));fam.push({b:b,n:n});}});
if(!fam.length)return;
function mapa(r,g,b,a){var c=hsl(r,g,b);for(var i=0;i<fam.length;i++){var f=fam[i],dh=Math.abs(c[0]-f.b[0]);dh=Math.min(dh,360-dh);if(dh<14&&c[1]>.45&&Math.abs(c[2]-f.b[2])<.3){var l=Math.max(0,Math.min(1,f.n[2]*(c[2]/f.b[2]))),x=rgb(f.n[0],Math.min(1,f.n[1]*(c[1]/f.b[1])),l);return(a?'rgba(':'rgb(')+x.join(',')+(a||'')+')';}}return null;}
function cambia(txt){return txt.replace(/rgba?\\(\\s*(\\d+),\\s*(\\d+),\\s*(\\d+)(\\s*,\\s*[\\d.]+)?\\s*\\)/g,function(all,r,g,b,a){return mapa(+r,+g,+b,a)||all;}).replace(/#([0-9a-f]{6}|[0-9a-f]{3})\\b/gi,function(all,h){if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];var v=hx(h);return mapa(v[0],v[1],v[2])||all;});}
function estilo(s){for(var j=0;j<s.length;j++){var p=s[j],v=s.getPropertyValue(p);if(v&&(v.indexOf('rgb')>=0||v.indexOf('#')>=0)){try{var nv=cambia(v);if(nv!==v)s.setProperty(p,nv,s.getPropertyPriority(p));}catch(e){}}}}
function reglas(rs){for(var i=0;i<rs.length;i++){var r=rs[i];try{if(r.style)estilo(r.style);if(r.cssRules)reglas(r.cssRules);}catch(e){}}}
for(var i=0;i<doc.styleSheets.length;i++){var sh=doc.styleSheets[i];if(sh.ownerNode&&sh.ownerNode.id==='seeds-tema-no')continue;try{reglas(sh.cssRules);}catch(e){}}
var els=doc.querySelectorAll('[style]');for(var k=0;k<els.length;k++)estilo(els[k].style);
try{new doc.defaultView.MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var t=ms[i].target;if(t.style)estilo(t.style);}}).observe(doc.documentElement,{subtree:true,attributes:true,attributeFilter:['style']});}catch(e){}
try{new doc.defaultView.MutationObserver(function(){for(var i=0;i<doc.styleSheets.length;i++){var sh=doc.styleSheets[i];if(sh.__seeds)continue;sh.__seeds=1;try{reglas(sh.cssRules);}catch(e){}}}).observe(doc.head,{childList:true});}catch(e){}
for(var z=0;z<doc.styleSheets.length;z++)doc.styleSheets[z].__seeds=1;}`;

// Estilo de las secciones nuevas: el mismo de la página (vidrio suave,
// azul marino #0A2463, naranja #F45A06, títulos Bitter, texto Inter/Poppins).
export const SECCIONES_CSS = `.seeds-sec{box-sizing:border-box;width:100%;max-width:1180px;margin:56px auto;padding:0 20px;font-family:Inter,Poppins,sans-serif;color:#3d4660}
.seeds-sec *{box-sizing:border-box}
.seeds-sec .ss-caja{background:rgba(255,255,255,.6);border:1px solid rgba(255,255,255,.85);border-radius:22px;box-shadow:0 12px 34px rgba(10,36,99,.08);padding:44px 40px;backdrop-filter:blur(8px)}
.seeds-sec .ss-cab{text-align:center;max-width:720px;margin:0 auto 32px}
.seeds-sec .ss-eti{display:inline-block;font:700 11.5px Poppins,Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#f45a06;margin:0 0 10px}
.seeds-sec .ss-tit{font:700 clamp(26px,3.2vw,38px)/1.15 Bitter,Maitree,serif;color:#0a2463;margin:0 0 12px}
.seeds-sec .ss-txt{font:400 16px/1.65 Inter,sans-serif;color:#3d4660;margin:0}
.seeds-sec .ss-btns{display:flex;gap:12px;flex-wrap:wrap;margin-top:22px}
.seeds-sec .ss-cab .ss-btns{justify-content:center}
.seeds-sec .ss-btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 24px;border-radius:999px;font:600 14.5px Poppins,Inter,sans-serif;text-decoration:none;background:#fff;color:#b23e00;border:1px solid rgba(244,90,6,.25);box-shadow:0 6px 16px rgba(10,36,99,.08)}
.seeds-sec .ss-btn.ss-pri{background:linear-gradient(180deg,#f8782f,#f45a06);color:#fff;border-color:transparent;box-shadow:0 8px 20px rgba(244,90,6,.35)}
.seeds-sec .ss-grid{display:grid;gap:22px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.seeds-sec .ss-tarjeta{background:rgba(255,255,255,.75);border:1px solid rgba(255,255,255,.9);border-radius:18px;box-shadow:0 10px 26px rgba(10,36,99,.08);padding:26px;display:flex;flex-direction:column;gap:12px}
.seeds-sec .ss-tarjeta h3,.seeds-sec .ss-h3{font:700 19px/1.3 Bitter,Maitree,serif;color:#0a2463;margin:0}
.seeds-sec .ss-tarjeta p{font:400 15px/1.6 Inter,sans-serif;color:#3d4660;margin:0}
.seeds-sec .ss-cita{font-size:44px;line-height:1;color:#f45a06;font-family:Bitter,serif;height:26px}
.seeds-sec .ss-persona{display:flex;align-items:center;gap:12px;margin-top:auto}
.seeds-sec .ss-persona img{width:52px;height:52px;border-radius:50%;object-fit:cover;border:3px solid #fff;box-shadow:0 4px 12px rgba(10,36,99,.15)}
.seeds-sec .ss-persona b{display:block;font:600 15px Poppins,sans-serif;color:#0a2463}
.seeds-sec .ss-persona small{display:block;font:400 13px Inter,sans-serif;color:#6b7388}
.seeds-sec .ss-foto{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:14px;display:block}
.seeds-sec .ss-vivencia{padding:0;overflow:hidden;gap:0}
.seeds-sec .ss-vivencia .ss-foto{border-radius:0}
.seeds-sec .ss-vivencia div{padding:18px 22px 22px;display:grid;gap:8px}
.seeds-sec .ss-dos{display:grid;grid-template-columns:1fr 1fr;gap:44px;align-items:center}
.seeds-sec .ss-dos .ss-foto{aspect-ratio:5/4;border-radius:20px;box-shadow:0 16px 36px rgba(10,36,99,.16)}
.seeds-sec .ss-banda{border-radius:24px;padding:54px 40px;text-align:center;background:linear-gradient(135deg,#0a2463,#173a8a);background-size:cover;background-position:center;color:#fff;box-shadow:0 18px 40px rgba(10,36,99,.25)}
.seeds-sec .ss-banda .ss-tit{color:#fff}.seeds-sec .ss-banda .ss-txt{color:rgba(255,255,255,.88)}.seeds-sec .ss-banda .ss-eti{color:#ffb07c}
.seeds-sec .ss-banda .ss-btns{justify-content:center}
.seeds-sec .ss-num{font:700 42px/1 Bitter,serif;color:#f45a06}
.seeds-sec .ss-cifras .ss-tarjeta{align-items:center;text-align:center}
.seeds-sec .ss-preg{display:grid;gap:12px;max-width:820px;margin:0 auto}
.seeds-sec details{background:rgba(255,255,255,.75);border:1px solid rgba(255,255,255,.9);border-radius:14px;box-shadow:0 8px 20px rgba(10,36,99,.06);padding:4px 22px}
.seeds-sec summary{cursor:pointer;font:600 16px Poppins,sans-serif;color:#0a2463;padding:16px 0;list-style:none}
.seeds-sec summary::after{content:'+';float:right;color:#f45a06;font-size:20px;line-height:1}
.seeds-sec details[open] summary::after{content:'–'}
.seeds-sec details p{margin:0 0 18px;font:400 15px/1.6 Inter,sans-serif}
.seeds-sec .ss-galeria{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
.seeds-sec .ss-galeria img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:14px;display:block;box-shadow:0 8px 20px rgba(10,36,99,.1)}
.seeds-sec .ss-video{position:relative;aspect-ratio:16/9;border-radius:20px;overflow:hidden;box-shadow:0 16px 36px rgba(10,36,99,.16);max-width:900px;margin:0 auto}
.seeds-sec .ss-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.seeds-sec .ss-equipo img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:14px}
.seeds-sec .ss-equipo .ss-tarjeta{padding:14px 14px 18px;text-align:center}
.seeds-sec .ss-equipo small{font:700 11px Poppins,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#f45a06}
.seeds-sec .ss-aviso{display:flex;gap:22px;align-items:center;border-left:6px solid #f45a06}
.seeds-sec .ss-aviso .ss-ico{flex-shrink:0;width:64px;height:64px;border-radius:18px;display:grid;place-items:center;background:rgba(244,90,6,.12);font-size:30px}
.seeds-sec .ss-contacto{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.seeds-sec .ss-contacto .ss-tarjeta{gap:6px}
.seeds-sec .ss-contacto small{font:700 11px Poppins,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#f45a06}
.seeds-sec .ss-contacto a{color:#0a2463;font:600 16px Poppins,sans-serif;text-decoration:none}
@media (max-width:767px){.seeds-sec{margin:36px auto;padding:0 14px}.seeds-sec .ss-caja{padding:28px 20px}.seeds-sec .ss-dos{grid-template-columns:1fr;gap:24px}.seeds-sec .ss-banda{padding:38px 22px}.seeds-sec .ss-aviso{flex-direction:column;text-align:center}.seeds-sec .ss-btn{width:100%}}`;
