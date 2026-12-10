// Entrada de la página web pública (sitio.html). Lee el sitio de Supabase
// sin sesión (solo lectura). Con ?previa=1 la usa el editor como vista
// previa: recibe el borrador por postMessage y no lee la base de datos.
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { Sitio } from "./Sitio";
import { sitioInicial } from "./sitioDatos";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../supabaseConfig";

const q = new URLSearchParams(location.search);
const PREVIA = q.has("previa");
const rutaActual = () => q.get("p") ?? decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g, "").replace(/\.html$/, "").replace(/^sitio$/, "").replace(/^web(\/|$)/, ""));
const H = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };

async function leer() {
  const [s, a] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/web_contenido?clave=eq.sitio&select=datos`, { headers: H }).then((r) => r.json()).catch(() => null),
    fetch(`${SUPABASE_URL}/rest/v1/rpc/web_alumnos_activos`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: "{}" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  return { sitio: Array.isArray(s) && s[0]?.datos?.paginas ? s[0].datos : sitioInicial(), alumnos: typeof a === "number" ? a : null };
}

function Publica() {
  const [d, setD] = useState(null);
  const [ruta, setRuta] = useState(rutaActual());
  useEffect(() => { leer().then(setD); }, []);
  useEffect(() => { const f = () => setRuta(rutaActual()); window.addEventListener("popstate", f); return () => window.removeEventListener("popstate", f); }, []);
  if (!d) return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "Inter, sans-serif", color: "#94A3B8" }}>Cargando…</div>;
  return <Sitio sitio={d.sitio} alumnos={d.alumnos} ruta={ruta} />;
}

function Previa() {
  const [d, setD] = useState(null);
  useEffect(() => {
    const f = (e) => {
      if (e.origin !== location.origin || !e.data?.seedsWeb) return;
      setD(e.data);
      if (e.data.marcar) setTimeout(() => document.getElementById("s-" + e.data.marcar)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    };
    window.addEventListener("message", f);
    parent.postMessage({ seedsWebListo: true }, location.origin);
    return () => window.removeEventListener("message", f);
  }, []);
  if (!d) return null;
  return <Sitio sitio={d.sitio} alumnos={d.alumnos} ruta={d.ruta} marcar={d.marcar} onIr={(r) => parent.postMessage({ seedsWebIr: r }, location.origin)} />;
}

ReactDOM.createRoot(document.getElementById("sitio")).render(PREVIA ? <Previa /> : <Publica />);
