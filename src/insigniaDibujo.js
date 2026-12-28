// ════════════════════════════════════════════════════════════
// INSIGNIA DE AÑO COMPLETADO — dibujo de cada cuadro del mini video
//
// Todo sale de dibujarInsignia(ctx, t, datos, logo): dado el segundo t dibuja
// ese cuadro completo (vertical 1080×1920, tamaño de estado de WhatsApp).
// No usa azar ni reloj, así el mismo alumno da siempre el mismo video.
//
// datos: { nombre, anio, desde (0 = enero … 11 = diciembre: primer mes pagado), nivel ("" = no se menciona el nivel),
//          mitad (bool: va a la mitad de ese nivel y del año de estudio), escuela, lugar }
// ════════════════════════════════════════════════════════════
export const ANCHO = 1080, ALTO = 1920, FPS = 30, DURACION = 10.5;
const CORTE = 3.7;              // segundo en que entra la insignia del alumno
export const T_IMAGEN = 7.2;    // cuadro que se usa como imagen fija

const AZUL = "#0B1F5C", AZUL_CLARO = "#1D4FB8", NARANJA = "#FF6A0F", CREMA = "#FFF6EA", AMARILLO = "#FFC93C";
const MESES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const LETRA = 'Outfit, "Segoe UI", Arial, sans-serif';

const lim = (x) => Math.max(0, Math.min(1, x));
const suave = (x) => 1 - Math.pow(1 - lim(x), 3);
// Entra, se pasa un poquito y se acomoda
const rebote = (x) => { const p = lim(x); if (p === 0 || p === 1) return p; const c = 1.70158; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
const azar = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// Texto centrado que se achica hasta caber en el ancho dado
function texto(c, s, x, y, tam, peso, color, ancho = 920) {
  let t = tam;
  do { c.font = `${peso} ${t}px ${LETRA}`; t -= 2; } while (c.measureText(s).width > ancho && t > 24);
  c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText(s, x, y);
}
function conEscala(c, x, y, k, f, giro = 0) { if (k <= 0) return; c.save(); c.translate(x, y); c.rotate(giro); c.scale(k, k); f(); c.restore(); }
function subir(c, p, f, dist = 50) { if (p <= 0) return; c.save(); c.globalAlpha *= lim(p * 1.6); c.translate(0, (1 - suave(p)) * dist); f(); c.restore(); }
function check(c, x, y, r, color, grosor, p = 1) {
  const a = [x - r * 0.45, y + r * 0.02], b = [x - r * 0.1, y + r * 0.36], d = [x + r * 0.5, y - r * 0.34];
  const q = lim(p), mezcla = (m, n, k) => [m[0] + (n[0] - m[0]) * k, m[1] + (n[1] - m[1]) * k];
  if (q <= 0) return;
  c.strokeStyle = color; c.lineWidth = grosor; c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); c.moveTo(...a); c.lineTo(...mezcla(a, b, lim(q / 0.35))); if (q > 0.35) c.lineTo(...mezcla(b, d, (q - 0.35) / 0.65)); c.stroke();
}

// Confeti: dos cañones desde los lados y luego una lluvia suave
function confeti(c, t) {
  const colores = [NARANJA, AMARILLO, "#FFFFFF", "#4C8DFF", "#FF9A4D"];
  const pieza = (i, x, y, edad, alfa) => {
    const w = 16 + azar(i + 5) * 18, h = w * (0.45 + azar(i + 9) * 0.5);
    // Casi desaparece al pasar por el texto, para que el nombre siempre se lea
    const orilla = Math.max(90 - x, x - (ANCHO - 90), 1090 - y, y - 1790);
    c.save(); c.globalAlpha = alfa * (0.1 + 0.9 * lim(orilla / 70)); c.translate(x, y); c.rotate(azar(i + 2) * 6.28 + edad * (azar(i + 3) - 0.5) * 7);
    c.scale(1, Math.cos(edad * (4 + azar(i + 4) * 7) + i)); c.fillStyle = colores[i % colores.length];
    if (i % 4 === 0) { c.beginPath(); c.arc(0, 0, w * 0.45, 0, 7); c.fill(); } else c.fillRect(-w / 2, -h / 2, w, h);
    c.restore();
  };
  const e = t - CORTE - 0.15;
  if (e > 0) for (let i = 0; i < 170; i++) {
    const lado = i % 2 ? 1 : -1, v = 900 + azar(i) * 1500, ang = (0.95 + azar(i + 1) * 0.55);
    const freno = (1 - Math.exp(-1.7 * e)) / 1.7;               // aire
    const x = ANCHO / 2 + lado * (590 - Math.cos(ang) * v * freno) + Math.sin(e * 3 + i) * 18;
    const y = 1330 - Math.sin(ang) * v * 1.25 * freno + 175 * e * e * (0.6 + azar(i + 7) * 0.6);
    if (y < ALTO + 40) pieza(i, x, y, e, lim((5.2 - e) / 1.2));
  }
  const l = t - CORTE - 0.9;
  if (l > 0) for (let i = 200; i < 262; i++) {
    const vel = 190 + azar(i) * 210, y = -60 + (l * vel) - azar(i + 6) * 1500;
    if (y > -50) pieza(i, azar(i + 8) * ANCHO + Math.sin(l * 2 + i) * 40, y % (ALTO + 120), l, 0.9);
  }
}

// Rayos que giran despacio detrás de la insignia
function rayos(c, x, y, giro, alfa) {
  c.save(); c.translate(x, y); c.rotate(giro); c.globalAlpha = alfa; c.fillStyle = "#FFFFFF";
  for (let i = 0; i < 14; i++) { c.rotate((Math.PI * 2) / 14); c.beginPath(); c.moveTo(0, 0); c.lineTo(-120, -1700); c.lineTo(120, -1700); c.fill(); }
  c.restore();
}

function logoEn(c, logo, x, y, ancho) {
  if (!logo) return;
  const { img, sx, sy, sw, sh } = logo; const k = Math.min(ancho / sw, ancho / sh);
  c.save(); c.globalCompositeOperation = "multiply"; c.drawImage(img, sx, sy, sw, sh, x - (sw * k) / 2, y - (sh * k) / 2, sw * k, sh * k); c.restore();
}

// Medalla: roseta naranja, centro blanco con el logo y cinta con el texto
function medalla(c, logo, cinta, t, mitad) {
  c.fillStyle = "#D94F00";
  [[-1, 0.3], [1, -0.3]].forEach(([l, g]) => { c.save(); c.translate(l * 120, 230); c.rotate(g); c.beginPath(); c.moveTo(-75, 0); c.lineTo(75, 0); c.lineTo(75, 250); c.lineTo(0, 195); c.lineTo(-75, 250); c.fill(); c.restore(); });
  c.save(); c.rotate(t * 0.12); c.fillStyle = NARANJA; c.beginPath();
  const n = 20; for (let i = 0; i <= n * 12; i++) { const a = (i / (n * 12)) * Math.PI * 2, r = 345 + 17 * Math.cos(a * n); c[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
  c.fill(); c.restore();
  c.fillStyle = mitad ? "#C24A00" : AMARILLO; c.beginPath(); c.arc(0, 0, mitad ? 314 : 306, 0, 7); c.fill();
  // A medio camino: el aro amarillo se llena solo hasta la mitad
  if (mitad) { c.strokeStyle = AMARILLO; c.lineWidth = 26; c.lineCap = "butt"; c.beginPath(); c.arc(0, 0, 301, -Math.PI / 2, -Math.PI / 2 + Math.PI * suave((t - 0.5) / 1.1) + 0.001); c.stroke(); }
  c.fillStyle = "#FFFFFF"; c.beginPath(); c.arc(0, 0, 290, 0, 7); c.fill();
  logoEn(c, logo, 0, -28, 400);
  // Cinta al frente
  c.fillStyle = "#081642"; c.beginPath(); c.moveTo(-395, 205); c.lineTo(-300, 205); c.lineTo(-300, 315); c.lineTo(-395, 315); c.lineTo(-355, 260); c.fill();
  c.beginPath(); c.moveTo(395, 205); c.lineTo(300, 205); c.lineTo(300, 315); c.lineTo(395, 315); c.lineTo(355, 260); c.fill();
  c.fillStyle = AZUL_CLARO; c.fillRect(-335, 180, 670, 112);
  texto(c, cinta, 0, 256, 58, 600, "#FFFFFF", 610);
}

// Primera parte: felicitación a la familia
function escenaFamilia(c, t, d, logo) {
  c.fillStyle = CREMA; c.fillRect(0, 0, ANCHO, ALTO);
  logoEn(c, logo, 540, 345, 340);
  texto(c, "¡Felicidades,", 540, 660, 118, 600, AZUL);
  texto(c, "familia!", 540, 785, 118, 600, NARANJA);
  // Un círculo por mes, desde el primero que pagó hasta diciembre; a cada uno le cae su check
  const meses = MESES.slice(d.desde), n = meses.length;
  const cols = n <= 3 ? n : n === 5 || n === 6 || n === 9 ? 3 : 4, filas = Math.ceil(n / cols);
  const k = filas < 3 && cols < 4 ? 1.3 : 1;                    // con pocos meses, círculos más grandes
  meses.forEach((m, i) => {
    const fila = Math.floor(i / cols), enFila = fila === filas - 1 ? n - fila * cols : cols;
    const x = 540 + (i % cols - (enFila - 1) / 2) * 220 * k, y = 1165 + (fila - (filas - 1) / 2) * 205 * k, p = (t - 0.35 - i * (1.45 / Math.max(n, 6))) / 0.3;
    c.save(); c.translate(x, y); c.scale(k, k);
    c.fillStyle = "#F3E3CD"; c.beginPath(); c.arc(0, 0, 82, 0, 7); c.fill();
    if (p <= 0) texto(c, m, 0, 14, 42, 600, "#B59A78");
    conEscala(c, 0, 0, rebote(p), () => {
      c.fillStyle = NARANJA; c.beginPath(); c.arc(0, 0, 86, 0, 7); c.fill();
      check(c, 0, -20, 52, "#FFFFFF", 13); texto(c, m, 0, 56, 36, 600, "#FFFFFF");
    });
    c.restore();
  });
  subir(c, (t - 2.0) / 0.4, () => {
    // «Pagaron la mitad» solo si pagan desde julio o antes; quien entró después está al día, pero no pagó medio año
    const l = d.mitad ? (d.desde <= 6 ? ["Ya pagaron la mitad", "del año de estudio."] : ["Van al día a la mitad", "del año de estudio."])
      : [d.desde === 0 ? "Completaron las 12 mensualidades" : "Completaron todas sus mensualidades", `del año ${d.anio}.`];
    texto(c, l[0], 540, 1575, 62, 600, AZUL, 940);
    texto(c, `${l[1]} ¡Gracias por su confianza!`, 540, 1650, 50, 500, "#6B4A2B", 940);
  });
}

// Segunda parte: insignia con el nombre del alumno
function escenaAlumno(c, t, d, logo) {
  const e = t - CORTE;
  const f = c.createRadialGradient(540, 620, 80, 540, 800, 1250); f.addColorStop(0, "#2456C4"); f.addColorStop(1, AZUL);
  c.fillStyle = f; c.fillRect(0, 0, ANCHO, ALTO);
  rayos(c, 540, 600, t * 0.1, 0.07);
  confeti(c, t);
  conEscala(c, 540, 600, rebote((e - 0.05) / 0.6) * (1 + 0.012 * Math.sin(e * 3)), () => medalla(c, logo, d.mitad ? "MITAD DEL NIVEL" : d.nivel ? "NIVEL COMPLETADO" : `AÑO ${d.anio} COMPLETO`, e, d.mitad), Math.sin(e * 1.6) * 0.025);
  subir(c, (e - 0.55) / 0.4, () => texto(c, "¡Felicidades,", 540, 1180, 78, 500, AMARILLO));
  conEscala(c, 540, 1285, 0.6 + 0.4 * rebote((e - 0.75) / 0.45), () => { c.globalAlpha = lim((e - 0.75) / 0.2); texto(c, `${d.nombre}!`, 0, 40, 150, 600, "#FFFFFF", 960); });
  subir(c, (e - 1.35) / 0.4, () => {
    texto(c, d.mitad ? `Cursaste la mitad de ${d.nivel}` : d.nivel ? `Completaste ${d.nivel}` : `Completaste tu año ${d.anio} de inglés`, 540, 1435, 66, 600, "#FFFFFF", 940);
  });
  subir(c, (e - 2.1) / 0.4, () => {
    texto(c, d.mitad ? "¡Vamos por la otra mitad" : d.nivel ? "¡Vamos por el siguiente nivel" : "¡Vamos por más inglés", 540, 1530, 52, 500, "#D6E2FF", 940);
    texto(c, "y por tu futuro!", 540, 1592, 52, 500, "#D6E2FF", 940);
  });
  subir(c, (e - 2.7) / 0.4, () => {
    texto(c, d.escuela, 540, 1712, 46, 600, "#FFFFFF", 900);
    if (d.lugar) texto(c, d.lugar, 540, 1762, 34, 500, "#AFC3F5", 900);
  });
}

export function dibujarInsignia(c, t, datos, logo) {
  c.save();
  const entra = (t - CORTE + 0.35) / 0.55;
  if (entra < 1) escenaFamilia(c, t, datos, logo);
  if (entra > 0) {
    // Círculo que se abre desde el centro y descubre la insignia
    if (entra < 1) {
      const r = Math.pow(lim(entra), 2) * 1500;
      c.fillStyle = NARANJA; c.beginPath(); c.arc(540, 620, r * 1.18 + 30, 0, 7); c.fill();
      c.beginPath(); c.arc(540, 620, r, 0, 7); c.clip();
    }
    escenaAlumno(c, t, datos, logo);
  }
  c.restore();
}
