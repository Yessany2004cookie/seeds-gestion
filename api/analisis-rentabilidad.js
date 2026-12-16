// Análisis con IA de la rentabilidad de cada grupo (función de Vercel).
// Lo usan administración y quienes tengan la pantalla Finanzas →
// «Rentabilidad de secciones» en sus permisos. Recibe los mismos números que
// muestran las tarjetas (ingreso, maestro, Disney, mantenimiento, sueldos de
// oficina) con los maestros como M1, M2… (la pantalla pone el nombre de
// vuelta) y devuelve un resumen corto para los dueños en JSON.
// La clave de Anthropic vive solo en ANTHROPIC_API_KEY de Vercel.
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from "../src/supabaseClient.js";

export const config = { maxDuration: 60 };

const MODELO = process.env.ANTHROPIC_MODEL_RENTABILIDAD || process.env.ANTHROPIC_MODEL_ENCUESTAS || "claude-opus-5-5";

const INSTRUCCIONES = `Analizas la rentabilidad de cada grupo (sección) de Seeds English School, una escuela de inglés pequeña en Jesús de Otoro, Intibucá, Honduras. Quien lee son los dueños: necesitan saber en dos minutos qué grupos pierden dinero, por qué y qué hacer.

Cómo se calculan los números (no los cambies ni los recalcules distinto):
- Ingreso del grupo = lo que pagan al mes sus alumnos activos (los becados pagan 0; con descuento pagan menos).
- Gastos del grupo = maestro (salario ÷ número de grupos del maestro) + Disney + mantenimiento de la escuela + sueldos de oficina. Disney, mantenimiento y oficina se reparten en partes IGUALES entre los grupos activos con alumnos.
- Queda = ingreso − gastos. Un grupo en pausa no tiene ingreso ni gastos y no entra al reparto.

Reglas:
- Básate SOLO en los DATOS. No inventes cifras. Usa las cifras que ya vienen calculadas (por ejemplo alumnos_que_faltan, mensualidad_que_cubre) cuando des números.
- Estado de cada grupo (ya viene en el campo estado): "pierde" = queda menos de 0 → alerta URGENTE. "poco margen" = le queda menos del 15% de su ingreso → alerta de ATENCIÓN. "bien" = no es alerta.
- Una alerta por cada grupo que pierde o tiene poco margen, primero los que más pierden.
- En "por_que" explica la causa principal con cifras: pocos alumnos, muchas becas o descuentos, mensualidad baja, maestro caro para el tamaño del grupo, o el peso de los gastos compartidos.
- "que_hacer" = 1 o 2 acciones concretas con cifras y realistas para una escuela pequeña (ej.: "conseguir 3 alumnos más", "revisar las 2 becas al renovar", "con L 1,250 de mensualidad dejaría de perder"). No propongas despedir a nadie ni bajar salarios; sí puedes sugerir juntar grupos pequeños del mismo nivel si los datos lo apoyan, diciendo que hay que revisar horarios.
- "sugerencias_escuela": máximo 4 ideas para toda la escuela (ej.: gastos compartidos altos, política de becas), con cifras.
- "lo_que_funciona": máximo 4 puntos positivos concretos (grupos que sostienen a la escuela, etc.).
- Menciona los grupos en pausa solo si ayuda (ej.: al reactivarse vuelven a cargar gastos).
- Español de Honduras, sencillo, frases cortas. Cifras en lempiras como "L 1,250".
- Refiere a los maestros SOLO por su código (M1, M2…), nunca inventes nombres.`;

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["en_pocas_palabras", "alertas", "sugerencias_escuela", "lo_que_funciona"],
  properties: {
    en_pocas_palabras: { type: "string", description: "2 o 3 frases: cómo está la escuela en conjunto y lo más urgente." },
    alertas: {
      type: "array",
      description: "Una por cada grupo que pierde o tiene poco margen. Primero los urgentes y los que más pierden.",
      items: {
        type: "object", additionalProperties: false,
        required: ["nivel", "seccion", "que_pasa", "por_que", "que_hacer", "quien"],
        properties: {
          nivel: { type: "string", enum: ["urgente", "atencion"], description: "urgente: el grupo pierde. atencion: le queda menos del 15% del ingreso." },
          seccion: { type: "string", description: "Nombre exacto de la sección." },
          que_pasa: { type: "string", description: "1 frase con cuánto ingresa, cuánto gasta y cuánto pierde o le queda." },
          por_que: { type: "string", description: "La causa principal, con cifras." },
          que_hacer: { type: "string", description: "1 o 2 acciones concretas con cifras." },
          quien: { type: "string", enum: ["Dirección", "Administración", "Marketing"] },
        },
      },
    },
    sugerencias_escuela: { type: "array", items: { type: "string" }, description: "Máximo 4 ideas para toda la escuela, con cifras." },
    lo_que_funciona: { type: "array", items: { type: "string" }, description: "Máximo 4 puntos positivos concretos." },
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Inicia sesión para usar el análisis." });
  const { data: auth, error: authError } = await supabase.auth.getUser(token);
  if (authError || !auth?.user) return res.status(401).json({ error: "Tu sesión expiró. Vuelve a iniciar sesión." });
  const comoUsuario = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [a, p] = await Promise.all([comoUsuario.rpc("es_admin"), comoUsuario.rpc("tiene_permiso", { p_clave: "finanzas.rentabilidad" })]);
  if (a.data !== true && p.data !== true) return res.status(403).json({ error: "Solo administración y quienes tienen la pantalla «Rentabilidad de secciones» pueden usar el análisis." });

  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: "El análisis con IA aún no está configurado: falta la variable ANTHROPIC_API_KEY en Vercel." });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const datos = JSON.stringify(body.datos || {});
  if (datos.length < 20) return res.status(400).json({ error: "No hay grupos para analizar." });
  if (datos.length > 100000) return res.status(400).json({ error: "Demasiados datos para analizar de una vez." });

  const client = new Anthropic();
  try {
    // effort "low": el análisis debe terminar antes del límite de 60 s de Vercel
    const stream = client.messages.stream({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system: INSTRUCCIONES,
      messages: [{ role: "user", content: `DATOS DE RENTABILIDAD POR GRUPO (JSON, cifras en lempiras al mes):\n${datos}\n\nHaz el análisis.` }],
    });
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") return res.status(502).json({ error: "La IA no pudo hacer este análisis. Intenta de nuevo." });
    if (final.stop_reason === "max_tokens") return res.status(502).json({ error: "El análisis quedó incompleto. Intenta de nuevo." });
    const texto = final.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const resultado = JSON.parse(texto);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ resultado, modelo: final.model });
  } catch (error) {
    let mensaje = "No se pudo hacer el análisis. Intenta de nuevo.";
    if (error instanceof SyntaxError) mensaje = "La IA respondió en un formato inesperado. Intenta de nuevo.";
    else if (error instanceof Anthropic.AuthenticationError) mensaje = "La clave ANTHROPIC_API_KEY configurada en Vercel no es válida. Cámbiela en Vercel → Settings → Environment Variables y vuelva a publicar.";
    else if (error instanceof Anthropic.RateLimitError) mensaje = "La IA está ocupada. Espera un momento y vuelve a intentar.";
    else if (error instanceof Anthropic.BadRequestError) mensaje = `La IA rechazó la solicitud: ${error.message}`;
    else if (error instanceof Anthropic.NotFoundError) mensaje = `El modelo ${MODELO} no está disponible para esta clave.`;
    else if (error instanceof Anthropic.PermissionDeniedError) mensaje = "La clave de IA no tiene permiso para este modelo.";
    else if (error instanceof Anthropic.APIConnectionTimeoutError) mensaje = "La IA tardó demasiado. Intenta de nuevo.";
    else if (error instanceof Anthropic.APIError) mensaje = `Error del servicio de IA (${error.status}). Intenta de nuevo en un momento.`;
    console.error("analisis-rentabilidad:", error);
    return res.status(500).json({ error: mensaje });
  }
}
