// ════════════════════════════════════════════════════════════
// Cambios a la página web original (lo comparten middleware.js, que los
// aplica en la página pública, y el editor src/paginaWeb.jsx).
// Cada cambio: { sel: selector CSS, tipo, valor, nota }. Se aplican en orden.
// ════════════════════════════════════════════════════════════
export const normalizarRuta = (p) => { let r = (p || '/').split(/[?#]/)[0]; if (!r.startsWith('/')) r = '/' + r; if (!r.endsWith('/') && !/\.[a-z0-9]{2,5}$/i.test(r)) r += '/'; return r; };

export const APLICAR_JS = `function seedsAplicar(doc,lista){for(var i=0;i<lista.length;i++){var c=lista[i],el;try{el=doc.querySelector(c.sel);}catch(e){el=null;}if(!el)continue;
if(c.tipo==='texto'){el.textContent=c.valor;}
else if(c.tipo==='html'){el.innerHTML=c.valor;}
else if(c.tipo==='img'){el.setAttribute('src',c.valor);el.removeAttribute('srcset');el.removeAttribute('sizes');['data-lazyload','data-src','data-lazy-src','data-bg'].forEach(function(a){if(el.hasAttribute(a))el.setAttribute(a,c.valor);});}
else if(c.tipo==='fondo'){el.style.backgroundImage='url("'+c.valor+'")';}
else if(c.tipo==='enlace'){el.setAttribute('href',c.valor);}
else if(c.tipo==='ocultar'){el.style.setProperty('display','none','important');el.setAttribute('data-seeds-oculto','1');}
else if(c.tipo==='duplicar'){var k=el.cloneNode(true);k.removeAttribute('id');el.parentNode.insertBefore(k,el.nextSibling);}
else if(c.tipo==='despues'){el.insertAdjacentHTML('afterend',c.valor);}
else if(c.tipo==='color'){el.style.setProperty('color',c.valor,'important');}
else if(c.tipo==='colorFondo'){el.style.setProperty('background-color',c.valor,'important');}}}`;


// Para el editor: la misma función, lista para usar
export const seedsAplicar = new Function('doc', 'lista', APLICAR_JS + '\nseedsAplicar(doc, lista);');
