import { useCallback, useState } from "react";

// ════════════════════════════════════════════════════════════
//  Recordar dónde estaba la persona al recargar el navegador
//  - La pantalla abierta vive en el historial (history.state), que el
//    navegador conserva al recargar: se vuelve a abrir la misma pantalla y
//    el botón atrás sigue funcionando. Si ya no tiene permiso, cada
//    aplicación la cambia por Inicio.
//  - Las pestañas de adentro de cada pantalla se guardan en sessionStorage
//    (solo en esta pestaña del navegador; al cerrarla se olvidan).
// ════════════════════════════════════════════════════════════
export function paginaGuardada(clave, porDefecto) {
  try { const p = window.history.state?.[clave]; return typeof p === "string" && p ? p : porDefecto; } catch (e) { return porDefecto; }
}

const CLAVE_TAB = "seeds_pestana:";
const leer = (k) => { try { return sessionStorage.getItem(CLAVE_TAB + k); } catch (e) { return null; } };
const guardar = (k, v) => { try { if (typeof v === "string") sessionStorage.setItem(CLAVE_TAB + k, v); } catch (e) { /* sin almacenamiento */ } };

// Igual que useState, pero la pestaña elegida sobrevive a la recarga.
// validas (opcional): lista de pestañas posibles; si la guardada ya no está, usa la inicial.
export function usePestana(clave, inicial, validas) {
  const [valor, setValor] = useState(() => { const g = leer(clave); return g && (!validas || validas.includes(g)) ? g : inicial; });
  const cambiar = useCallback((v) => {
    setValor((prev) => { const n = typeof v === "function" ? v(prev) : v; guardar(clave, n); return n; });
  }, [clave]);
  return [valor, cambiar];
}
