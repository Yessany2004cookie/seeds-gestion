// Análisis con IA de las encuestas de satisfacción (función de Vercel).
// Lo usan administración y Marketing desde «Informe de las encuestas».
// Recibe las respuestas SIN nombres (cada familia va como F1, F2…; la
// pantalla pone el nombre de vuelta) y devuelve un análisis corto y concreto
// en JSON. La clave de Anthropic vive solo en ANTHROPIC_API_KEY de Vercel.
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from "../src/supabaseClient.js";

export const config = { maxDuration: 60 };

const MODELO = process.env.ANTHROPIC_MODEL_ENCUESTAS || "claude-opus-5-5";

const INSTRUCCIONES = `Analizas encuestas de satisfacción de padres de familia de Seeds English School, una escuela de inglés pequeña en Jesús de Otoro, Intibucá, Honduras. Quien lee es la dueña de la escuela y la encargada de marketing relacional; necesitan saber en dos minutos qué está mal, quién se puede ir y qué hacer.

Reglas:
- Básate SOLO en los DATOS. No inventes problemas, cifras ni citas. Si algo se basa en una sola respuesta, dilo ("1 familia").
- Las citas van con las palabras exactas del padre (puedes recortar, nunca cambiar). Usa solo los comentarios que muestran un problema o una petición; ignora "nada", "todo bien" y similares.
- Un comentario negativo es cualquier queja, petición de mejora o calificación baja (1 a 3 estrellas, 0 a 6 en recomendar). Las notas de 4 son aceptables pero mejorables; dilo solo si se repite.
- Posible desertor = familia que contestó "No" o "Aún no sé" a si inscribirá el próximo año. Para cada una explica por qué podría irse con lo que respondió; si no dio pistas, dilo ("no dejó comentarios") y sugiere preguntar.
- Cada alerta lleva una acción concreta, realistas para una escuela pequeña, con quién la hace (la maestra, administración o marketing) y para qué sección. Nada de frases genéricas como "mejorar la calidad".
- Varias maestras pueden compartir una sección: los padres califican la sección completa, no a una maestra. No culpes a una persona; habla de la sección.
- Pocas respuestas: si una sección tiene menos de 3, dilo en el resumen de esa sección.
- Español de Honduras, sencillo, frases cortas. Sin tecnicismos ni "NPS" sin explicar.
- Refiere a las familias SOLO por su código (F1, F2…), nunca inventes nombres.`;

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["en_pocas_palabras", "alertas", "lo_que_funciona"],
  properties: {
    en_pocas_palabras: { type: "string", description: "2 o 3 frases: cómo está la escuela y lo más urgente." },
    alertas: {
      type: "array",
      description: "Máximo 10 alertas, primero las urgentes. Una por cada posible desertor; las quejas o pedidos que se repiten van juntos en una sola alerta.",
      items: {
        type: "object", additionalProperties: false,
        required: ["nivel", "tipo", "seccion", "familias", "que_pasa", "cita", "que_hacer", "quien"],
        properties: {
          nivel: { type: "string", enum: ["urgente", "atencion"], description: "urgente: dijo que NO se inscribe, o una queja seria/repetida. atencion: el resto." },
          tipo: { type: "string", enum: ["Posible desertor", "Queja o pedido", "Calificación baja"] },
          seccion: { type: "string", description: "Sección, o «Toda la escuela»." },
          familias: { type: "array", items: { type: "string" }, description: "Códigos F# involucrados." },
          que_pasa: { type: "string", description: "1 frase concreta, con cuántas familias." },
          cita: { type: "string", description: "Palabras exactas de un padre que lo muestran, o cadena vacía si no hay." },
          que_hacer: { type: "string", description: "1 acción concreta y realista." },
          quien: { type: "string", enum: ["Maestra", "Administración", "Marketing"] },
        },
      },
    },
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
  const [a, m] = await Promise.all([comoUsuario.rpc("es_admin"), comoUsuario.rpc("es_marketing")]);
  if (a.data !== true && m.data !== true) return res.status(403).json({ error: "Solo administración y Marketing pueden usar el análisis." });

  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: "El análisis con IA aún no está configurado: falta la variable ANTHROPIC_API_KEY en Vercel." });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const datos = JSON.stringify(body.datos || {});
  if (datos.length < 20) return res.status(400).json({ error: "No hay respuestas para analizar." });
  if (datos.length > 150000) return res.status(400).json({ error: "Demasiadas respuestas para analizar de una vez." });

  const client = new Anthropic();
  try {
    // effort "low": el análisis debe terminar antes del límite de 60 s de Vercel
    const stream = client.messages.stream({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system: INSTRUCCIONES,
      messages: [{ role: "user", content: `DATOS DE LA ENCUESTA (JSON):\n${datos}\n\nHaz el análisis.` }],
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
    console.error("analisis-encuestas:", error);
    return res.status(500).json({ error: mensaje });
  }
}
