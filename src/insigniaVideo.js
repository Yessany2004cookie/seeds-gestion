// ════════════════════════════════════════════════════════════
// INSIGNIA DE AÑO COMPLETADO — arma el MP4 en el mismo navegador
//
// Dibuja los cuadros (insigniaDibujo.js) y los guarda en H.264 + AAC, el
// formato que WhatsApp reproduce directo. No sube nada a ningún servidor.
// La música es propia (sin derechos de autor) y ya viene en AAC: se copia tal
// cual, así no depende de que el navegador sepa crear audio.
// ════════════════════════════════════════════════════════════
import { dibujarInsignia, ANCHO, ALTO, FPS, DURACION, T_IMAGEN } from "./insigniaDibujo";
import { LOGO_SEEDS } from "./logo";
import musicaUrl from "./insigniaMusica.m4a";

// 10 Mb/s: con menos, el confeti y los bordes salían dentados. Quedan unos 13 MB,
// bajo los 16 MB que WhatsApp ha usado como tope de video.
const VIDEO = { codec: "avc", bitrate: 10_000_000, latencyMode: "quality" };

async function cargarLogo(src) {
  const img = new Image(); img.src = src || LOGO_SEEDS; await img.decode();
  // Del logo oficial se usa la parte de arriba (niños y SEEDS), que se lee bien en pequeño
  return !src || src === LOGO_SEEDS
    ? { img, sx: 145, sy: 105, sw: 955, sh: 670 }
    : { img, sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight };
}
async function preparar(logoSrc) {
  await Promise.all(["500 60px Outfit", "600 60px Outfit"].map((f) => document.fonts.load(f, "¡Aáñ1").catch(() => null)));
  const canvas = document.createElement("canvas"); canvas.width = ANCHO; canvas.height = ALTO;
  return { canvas, ctx: canvas.getContext("2d", { alpha: false }), logo: await cargarLogo(logoSrc) };
}

// Imagen fija de la insignia (vista previa y respaldo si el navegador no puede crear video)
export async function crearImagenInsignia(datos, logoSrc) {
  const { canvas, ctx, logo } = await preparar(logoSrc);
  dibujarInsignia(ctx, T_IMAGEN, datos, logo);
  return new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo crear la imagen"))), "image/png"));
}

export async function puedeCrearVideo() {
  const { canEncodeVideo } = await import("mediabunny");
  return canEncodeVideo("avc", { width: ANCHO, height: ALTO, bitrate: VIDEO.bitrate }).catch(() => false);
}

// avance(0..1) para la barra; cancelado() corta el trabajo si se cerró la ventana
export async function crearVideoInsignia(datos, { logoSrc, avance = () => {}, cancelado = () => false } = {}) {
  const mb = await import("mediabunny");
  const { canvas, ctx, logo } = await preparar(logoSrc);
  const salida = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
  const video = new mb.CanvasSource(canvas, { ...VIDEO, keyFrameInterval: 2 });
  salida.addVideoTrack(video, { frameRate: FPS });

  const musica = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(await (await fetch(musicaUrl)).blob()) });
  const pista = await musica.getPrimaryAudioTrack();
  const audio = new mb.EncodedAudioPacketSource("aac");
  salida.addAudioTrack(audio);
  await salida.start();
  try {
    const meta = { decoderConfig: await pista.getDecoderConfig() };
    for await (const p of new mb.EncodedPacketSink(pista).packets()) if (p.timestamp >= 0) await audio.add(p, meta);
    audio.close();
    const total = Math.round(DURACION * FPS);
    for (let i = 0; i < total; i++) {
      if (cancelado()) { await salida.cancel(); return null; }
      dibujarInsignia(ctx, i / FPS, datos, logo);
      await video.add(i / FPS, 1 / FPS);
      if (i % 6 === 0) { avance(i / total); await new Promise((r) => setTimeout(r)); }
    }
    await salida.finalize();
  } catch (e) { await salida.cancel().catch(() => null); throw e; }
  avance(1);
  return new Blob([salida.target.buffer], { type: "video/mp4" });
}
