// ════════════════════════════════════════════════════════════
// COBROS → INSIGNIA DE AÑO COMPLETADO
//
// Lista a quienes terminaron el año sin deber y arma, con un clic, el mini
// video de felicitación para mandarlo al padre por WhatsApp. No toca los
// cobros ni los pagos: solo los lee. No guarda nada en la base de datos; qué
// se envió queda anotado en este navegador.
// ════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Award, Download, Image as ImagenIcono, Send, Phone, Volume2, VolumeX, X } from "lucide-react";
import { useMarca } from "./marca";
import { estadoDelAnio, insigniaDeAlumno, mensajeInsignia, nivelDe, soloNombres, tipoInicial, MESES, PRIMER_ANIO } from "./insigniaReglas";
import { crearImagenInsignia, crearVideoInsignia, puedeCrearVideo } from "./insigniaVideo";
import { linkWhatsApp } from "./desercion";
import "./resumenMes.css";
import "./desercion.css";
import "./marketing.css";
import "./insignias.css";

const LUGAR = "Jesús de Otoro, Intibucá";
const GUARDADO = "seeds_insignias_enviadas";
const leerEnviadas = () => { try { return JSON.parse(localStorage.getItem(GUARDADO)) || {}; } catch { return {}; } };
const anotarEnviada = (anio, id) => { const n = { ...leerEnviadas(), [`${anio}:${id}`]: new Date().toISOString() }; try { localStorage.setItem(GUARDADO, JSON.stringify(n)); } catch { /* sin espacio */ } return n; };
const fechaCorta = (f) => new Date(f).toLocaleDateString("es-HN", { day: "numeric", month: "short" });
const enLista = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
const esTelefono = () => window.matchMedia("(pointer: coarse)").matches;
const bajar = (url, nombre) => { const a = document.createElement("a"); a.href = url; a.download = nombre; a.click(); };

export function InsigniasPage({ data, showToast, abrirWhatsApp }) {
  const hoy = new Date();
  // En enero y febrero todavía se están mandando las del año que terminó
  const [anio, setAnio] = useState(Math.max(PRIMER_ANIO, hoy.getMonth() < 2 ? hoy.getFullYear() - 1 : hoy.getFullYear()));
  const [abierto, setAbierto] = useState(null);
  const [enviadas, setEnviadas] = useState(leerEnviadas);
  const { listos, soloDiciembre, becados } = useMemo(() => estadoDelAnio(data, anio), [data, anio]);
  const anios = []; for (let y = hoy.getFullYear(); y >= PRIMER_ANIO; y--) anios.push(y);
  const clave = (id) => `${anio}:${id}`;
  const marcar = (id) => setEnviadas(anotarEnviada(anio, id));

  return (
    <div className="mk">
      <div className="rm dm">
        <div className="rm-cab">
          <div><div className="rm-eti">Insignia de año completado</div><div className="rm-tit">{listos.length} {listos.length === 1 ? "alumno terminó" : "alumnos terminaron"} el {anio} sin deber</div></div>
          <select value={anio} onChange={(e) => setAnio(Number(e.target.value))} aria-label="Año">{anios.map((y) => <option key={y}>{y}</option>)}</select>
        </div>
        <div className="rm-cuerpo">
          <p className="dm-nota" style={{ marginTop: 0, marginBottom: 12 }}>Toque <b>Crear y enviar</b> para armar el mini video con el nombre del alumno y mandarlo al padre por WhatsApp. Un alumno aparece aquí cuando diciembre está pagado y no debe ningún mes del año.</p>
          <div className="dm-tabla-env">
            <table className="dm-tabla ins-tabla" data-tarjetas="no">
              <thead><tr><th>Alumno</th><th>Padre / encargado</th><th>Insignia</th><th></th></tr></thead>
              <tbody>
                {listos.map((f) => { const en = enviadas[clave(f.alumno.id)]; return (
                  <tr key={f.alumno.id}>
                    <td><b>{f.alumno.nombre}</b><div className="dm-sub">{f.seccion || "Sin sección"}</div></td>
                    <td>{f.padre?.nombre || "—"}<div className="dm-sub">{f.padre?.telefono || "Sin teléfono"}</div></td>
                    <td>{en ? <span className="mk-ok">Enviada {fechaCorta(en)}</span> : <span className="dm-pend">Por enviar</span>}</td>
                    <td className="mk-acc"><button className={"dm-btn chico " + (en ? "sec" : "nar")} onClick={() => setAbierto(f)}><Award size={14} />{en ? "Enviar otra vez" : "Crear y enviar"}</button></td>
                  </tr>
                ); })}
                {!listos.length && <tr><td colSpan={4} className="dm-sub">Todavía nadie tiene el {anio} completo. Aparecerán al confirmar el pago de diciembre.</td></tr>}
              </tbody>
            </table>
          </div>
          {soloDiciembre.length > 0 && <details className="ins-falta">
            <summary>A {soloDiciembre.length} {soloDiciembre.length === 1 ? "alumno solo le falta" : "alumnos solo les falta"} diciembre</summary>
            <ul>{soloDiciembre.map((f) => <li key={f.alumno.id}><b>{f.alumno.nombre}</b> <span>{f.seccion || "Sin sección"} · {f.sinCobro ? "aún sin cobro de diciembre" : "diciembre pendiente de pago"}</span></li>)}</ul>
          </details>}
          {becados > 0 && <p className="dm-nota">{becados === 1 ? "Hay 1 alumno becado que no aparece" : `Hay ${becados} alumnos becados que no aparecen`} porque la beca no lleva mensualidad.</p>}
        </div>
      </div>
      {abierto && <VentanaInsignia key={abierto.alumno.id} fila={abierto} anio={anio} showToast={showToast} abrirWhatsApp={abrirWhatsApp} onEnviada={() => marcar(abierto.alumno.id)} onCerrar={() => setAbierto(null)} />}
    </div>
  );
}

// Cobros → Historial: fila debajo de diciembre. Sale el botón cuando diciembre dice «Pagado» y no
// debe ningún otro mes; si no, dice por qué. Historial también muestra «Pagado» cuando no hay cobro
// anotado: ahí deja hacerla, pero pide confirmar que el pago sí se recibió.
export function FilaInsignia({ data, alumno, anio, showToast, abrirWhatsApp }) {
  const [abierta, setAbierta] = useState(false);
  const [enviadas, setEnviadas] = useState(leerEnviadas);
  const f = useMemo(() => insigniaDeAlumno(data, alumno, anio), [data, alumno, anio]);
  if (anio < PRIMER_ANIO || !f.termino) return null;
  const en = enviadas[`${anio}:${alumno.id}`];
  const motivo = alumno.estado !== "activo" ? "No disponible: el alumno está de baja."
    : alumno.beca === true ? "No disponible: el alumno es becado y no paga mensualidad."
      : f.deben.length ? `Se habilita cuando esté al día. Debe ${enLista(f.deben.map((m) => m.toLowerCase()))}.` : "";
  return (
    <tr className="ins-hist">
      <td colSpan={4}>
        <div>
          <Award size={18} />
          <span><b>Insignia del {anio}</b>{motivo || (f.sinCobro ? "Diciembre no tiene cobro ni pago anotado. Confirme que lo pagó antes de enviarla." : en ? `Enviada ${fechaCorta(en)}` : "Terminó el año sin deber.")}</span>
          {!motivo && <button className={"dm-btn chico " + (en ? "sec" : "nar")} onClick={() => setAbierta(true)}>{en ? "Enviar otra vez" : "Hacer insignia"}</button>}
        </div>
        {abierta && createPortal(<VentanaInsignia fila={f} anio={anio} showToast={showToast} abrirWhatsApp={abrirWhatsApp} onEnviada={() => setEnviadas(anotarEnviada(anio, alumno.id))} onCerrar={() => setAbierta(false)} />, document.body)}
      </td>
    </tr>
  );
}

function VentanaInsignia({ fila, anio, showToast, abrirWhatsApp, onEnviada, onCerrar }) {
  const marca = useMarca();
  const escuela = "Seeds English School";
  const nivelSec = nivelDe(fila.seccion);
  const [nombre, setNombre] = useState(soloNombres(fila.alumno.nombre));
  const [tipo, setTipo] = useState(tipoInicial(nivelSec, anio)); // "anio" | "nivel" | "mitad"
  const [desde, setDesde] = useState(fila.desde); // primer mes que sale con check
  const [avance, setAvance] = useState(0);
  const [listo, setListo] = useState(null);  // { archivo, url, video }
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);
  const [sonido, setSonido] = useState(false);
  const [paso, setPaso] = useState("");      // en computadora, con qué se abrió el chat: "video" | "imagen" | "sin-copiar"
  const turno = useRef(0);
  const nivel = tipo === "anio" ? "" : nivelSec, mitad = tipo === "mitad";
  const limpio = nombre.trim();
  const logoSrc = marca.logoSrc;
  const texto = mensajeInsignia({ padre: fila.padre?.nombre, nombre: limpio, anio, desde, nivel, mitad, escuela });
  const tel = fila.padre?.telefono;

  // El video se arma solo al abrir y otra vez si cambia un dato (espera a que deje de escribir)
  useEffect(() => {
    const mio = ++turno.current; const cancelado = () => turno.current !== mio;
    setListo(null); setFallo(false); setAvance(0); setPaso("");
    if (!limpio) return () => { turno.current++; };
    const datos = { nombre: limpio, anio, desde, nivel, mitad, escuela, lugar: LUGAR };
    const espera = setTimeout(async () => {
      try {
        let blob = null;
        const video = await puedeCrearVideo();
        if (video) blob = await crearVideoInsignia(datos, { logoSrc, cancelado, avance: (a) => !cancelado() && setAvance(a) });
        else if (!cancelado()) blob = await crearImagenInsignia(datos, logoSrc);
        if (cancelado() || !blob) return;
        const archivo = new File([blob], `Insignia ${anio} - ${limpio}.${video ? "mp4" : "png"}`, { type: blob.type });
        setListo({ archivo, url: URL.createObjectURL(blob), video });
      } catch (e) { console.error(e); if (!cancelado()) setFallo(true); }
    }, 600);
    return () => { clearTimeout(espera); turno.current++; };
  }, [limpio, anio, desde, nivel, mitad, logoSrc, intento]);
  useEffect(() => () => { if (listo) URL.revokeObjectURL(listo.url); }, [listo]);
  useEffect(() => { const f = (e) => e.key === "Escape" && onCerrar(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [onCerrar]);

  const comparte = listo && navigator.canShare && navigator.canShare({ files: [listo.archivo] });
  const compartir = async () => {
    // En computadora WhatsApp puede no recibir el texto junto con el archivo: el mensaje queda copiado para pegarlo.
    // Va sin await: esperar aquí gastaría el permiso del clic que necesita share().
    if (!enTelefono) { navigator.clipboard?.writeText(texto).catch(() => null); setPaso("compartir"); }
    try { await navigator.share({ files: [listo.archivo], text: texto }); onEnviada(); }
    catch (e) { if (e?.name !== "AbortError") showToast("No se pudo compartir. Descárguelo y adjúntelo en WhatsApp.", "error"); }
  };
  const chat = () => { bajar(listo.url, listo.archivo.name); abrirWhatsApp(tel, texto); setPaso("video"); onEnviada(); };
  // Los navegadores solo dejan copiar imágenes (PNG), no videos: por eso Ctrl+V directo va con la imagen.
  // La promesa se pasa entera a ClipboardItem para no perder el permiso del clic.
  const chatImagen = async () => {
    const png = crearImagenInsignia({ nombre: limpio, anio, desde, nivel, mitad, escuela, lugar: LUGAR }, logoSrc);
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]); }
    catch (e) { console.error(e); setPaso("sin-copiar"); return; }
    if (tel) { abrirWhatsApp(tel, texto); onEnviada(); }
    setPaso("imagen");
  };
  const enTelefono = esTelefono();
  const cosa = listo && !listo.video ? "imagen" : "video";

  return (
    <div className="dm-velo" onClick={onCerrar}>
      <div className="dm-ventana ins-ventana" role="dialog" aria-modal="true" aria-label="Insignia de año completado" onClick={(e) => e.stopPropagation()}>
        <div className="dm-v-cab"><h3>Insignia de {fila.alumno.nombre}</h3><button onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button></div>
        <div className="ins-cols">
          <div className="ins-vista">
            {listo ? (listo.video ? <><video src={listo.url} playsInline autoPlay muted={!sonido} loop /><button className="ins-sonido" onClick={() => setSonido(!sonido)}>{sonido ? <Volume2 size={15} /> : <VolumeX size={15} />}{sonido ? "Quitar música" : "Oír música"}</button></> : <img src={listo.url} alt={`Insignia de ${limpio}`} />)
              : fallo ? <div className="ins-carga"><p>No se pudo crear el video en este navegador.</p><button className="dm-btn sec chico" onClick={() => setIntento((n) => n + 1)}>Intentar otra vez</button></div>
                : <div className="ins-carga"><Award size={34} /><p>{limpio ? "Armando el video…" : "Escriba el nombre"}</p><div className="ins-barra"><i style={{ width: `${Math.round(avance * 100)}%` }} /></div></div>}
          </div>
          <div className="ins-datos">
            <label className="mk-lab" htmlFor="ins-nombre">Nombre que sale en el video</label>
            <input id="ins-nombre" className="ins-campo" value={nombre} maxLength={32} onChange={(e) => setNombre(e.target.value)} />
            <label className="mk-lab" htmlFor="ins-tipo">Qué felicita</label>
            <select id="ins-tipo" className="ins-campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="anio">Completó su año {anio} de inglés</option>
              {nivelSec && <option value="nivel">Completó el nivel {nivelSec}</option>}
              {nivelSec && <option value="mitad">Va a la mitad de {nivelSec}</option>}
            </select>
            <label className="mk-lab" htmlFor="ins-desde">Meses con check: desde</label>
            <select id="ins-desde" className="ins-campo" value={desde} onChange={(e) => setDesde(Number(e.target.value))}>{MESES.map((m, i) => <option key={m} value={i}>{i === 11 ? "Solo diciembre" : `${m} a diciembre${i === 0 ? " (las 12)" : ""}`}</option>)}</select>
            <p className="dm-nota ins-nota">{fila.pagados >= 12 ? "Los 12 pagos están en el sistema." : !fila.pagados ? `No hay pagos del ${anio} en el sistema. Elija desde qué mes pagó.` : `En el sistema el primer mes del ${anio} es ${MESES[fila.desde].toLowerCase()}. Si pagó desde antes, cámbielo.`}</p>
            <div className="mk-lab">Mensaje para {fila.padre?.nombre || "el padre"}</div>
            <div className="dm-msg ins-msg">{texto}</div>
            {listo && !listo.video && <div className="rm-frase ambar ins-aviso">Este navegador no puede crear videos, por eso salió como imagen. Con Chrome o Edge actualizado sale el video.</div>}
            {paso === "compartir" && <div className="rm-frase verde ins-aviso"><div>En la ventana de compartir elija <b>WhatsApp</b> y busque a {fila.padre?.nombre || "el padre"}{tel ? ` (${tel})` : ""}. El mensaje quedó copiado: péguelo con <b>Ctrl+V</b>. Si WhatsApp no sale en esa ventana, use «Descargar y abrir chat».</div></div>}
            {paso === "video" && <div className="rm-frase verde ins-aviso"><div>El {cosa} quedó en Descargas y el chat ya está abierto. Para pegarlo:<ol className="ins-pasos"><li>Abra la carpeta <b>Descargas</b> y toque una vez «{listo?.archivo.name}».</li><li>Presione <b>Ctrl+C</b>.</li><li>En el chat presione <b>Ctrl+V</b> y dele Enviar.</li></ol></div></div>}
            {paso === "imagen" && <div className="rm-frase verde ins-aviso">Imagen copiada (sin movimiento ni música). En el chat{tel ? "" : " del padre"} presione Ctrl+V y dele Enviar.</div>}
            {paso === "sin-copiar" && <div className="rm-frase ambar ins-aviso">Este navegador no dejó copiar la imagen. Use el video.</div>}
            {!tel && !enTelefono && <div className="rm-frase ambar ins-aviso">Este padre no tiene teléfono guardado. Descargue el {cosa} y envíelo usted.</div>}
            <div className="dm-acciones">
              {(enTelefono ? !listo || comparte : comparte) && <button className="dm-btn wa" disabled={!listo} onClick={compartir}><Send size={15} />{enTelefono ? "Enviar por WhatsApp" : "Enviar sin descargar"}</button>}
              {!(enTelefono && (!listo || comparte)) && tel && <button className={"dm-btn " + (comparte ? "sec" : "wa")} disabled={!listo} onClick={chat}><Phone size={15} />Descargar y abrir chat</button>}
              <button className="dm-btn sec" disabled={!listo} onClick={() => bajar(listo.url, listo.archivo.name)}><Download size={15} />Descargar</button>
              {!enTelefono && <button className="dm-btn sec" disabled={!listo} onClick={chatImagen}><ImagenIcono size={15} />Copiar como imagen{tel ? " y abrir chat" : ""}</button>}
            </div>
            <p className="dm-nota">{enTelefono ? "Al tocar Enviar, elija WhatsApp y luego el contacto del padre." : <>{comparte && "«Enviar sin descargar» abre la ventana de compartir de su computadora. "}El navegador no permite copiar videos con Ctrl+C, solo imágenes.{paso && tel && <> ¿No se abrió? <a href={linkWhatsApp(tel, texto)} target="_blank" rel="noreferrer">Abrir WhatsApp Web</a></>}</>}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
