// ════════════════════════════════════════════════════════════
//  MAESTROS: ventana para editar (o crear) un maestro.
//  Cambia nombre, teléfono, email, salario y qué secciones da.
//  El salario y las secciones guardadas aquí son los mismos que usan
//  la planilla del Resumen del mes y el detalle de cada sección
//  (el salario se reparte entre los grupos del maestro).
// ════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from "react";
import { X, Check, Edit, Trash2, Users, DollarSign, BookOpen } from "lucide-react";
import "./maestroEditar.css";

const num = (v) => Number(v) || 0;
const lps = (v) => `L ${Math.round(num(v)).toLocaleString("en-US")}`;

export function BotonEditarMaestro({ onClick }) {
  return <button type="button" className="me-editar" onClick={onClick} title="Cambiar nombre, salario o secciones"><Edit size={13} />Editar</button>;
}

export function VentanaMaestro({ maestro, secciones, maestros, onGuardar, onEliminar, onCerrar }) {
  const nuevo = !maestro;
  const [f, setF] = useState(() => ({
    nombre: maestro?.nombre || "", telefono: maestro?.telefono || "", email: maestro?.email || "",
    salario: maestro?.salario ? String(maestro.salario) : "", secciones_ids: maestro?.secciones_ids || [],
  }));
  const [verCerradas, setVerCerradas] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const guardando = useRef(false);
  useEffect(() => {
    const esc = (e) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);

  const tiene = (id) => f.secciones_ids.includes(id);
  const tog = (id) => setF({ ...f, secciones_ids: tiene(id) ? f.secciones_ids.filter((x) => x !== id) : [...f.secciones_ids, id] });
  // Quién más da cada sección (para que se vea si se comparte)
  const otros = (id) => (maestros || []).filter((m) => m.id !== maestro?.id && (m.secciones_ids || []).includes(id)).map((m) => String(m.nombre || "").trim().split(/\s+/).find((p) => !/^(mr|mrs|ms|miss|teacher|prof|lic)\.?$/i.test(p)) || m.nombre);

  const abiertas = secciones.filter((s) => s.activa !== false);
  const cerradas = secciones.filter((s) => s.activa === false);
  const cerradasMarcadas = cerradas.filter((s) => tiene(s.id));
  const listaCerradas = verCerradas ? cerradas : cerradasMarcadas;

  const grupos = f.secciones_ids.length;
  const salario = num(f.salario);
  const antes = num(maestro?.salario);

  const guardar = async () => {
    if (guardando.current) return;
    if (!f.nombre.trim()) return;
    guardando.current = true; setOcupado(true);
    try { await onGuardar({ nombre: f.nombre.trim(), telefono: f.telefono.trim(), email: f.email.trim(), secciones_ids: f.secciones_ids, salario }); }
    finally { guardando.current = false; setOcupado(false); }
  };

  const chip = (s) => {
    const o = otros(s.id);
    return (
      <button key={s.id} type="button" className={`me-chip${tiene(s.id) ? " si" : ""}`} onClick={() => tog(s.id)} aria-pressed={tiene(s.id)}>
        {tiene(s.id) && <Check size={13} />}{s.nombre}{o.length > 0 && <small>· también {o.join(", ")}</small>}
      </button>
    );
  };

  return (
    <div className="me-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="me-ventana" role="dialog" aria-modal="true" aria-label={nuevo ? "Nuevo maestro" : "Editar maestro"}>
        <div className="me-cab">
          <div><h3>{nuevo ? "Nuevo maestro" : "Editar maestro"}</h3>{!nuevo && <p>{maestro.nombre}</p>}</div>
          <button type="button" className="me-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={17} /></button>
        </div>
        <div className="me-cuerpo">
          <div className="me-bloque">
            <h4><Users size={15} />Datos</h4>
            <div className="me-rejilla">
              <div className="me-campo me-ancho"><label>Nombre *</label><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} autoFocus={nuevo} /></div>
              <div className="me-campo"><label>Teléfono</label><input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} inputMode="tel" /></div>
              <div className="me-campo"><label>Email</label><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
            </div>
          </div>

          <div className="me-bloque">
            <h4><DollarSign size={15} />Salario mensual</h4>
            <div className="me-campo"><label>Lempiras al mes</label><input className="me-cifra" type="number" min="0" value={f.salario} onChange={(e) => setF({ ...f, salario: e.target.value })} placeholder="Ej: 3000" /></div>
            {!nuevo && salario !== antes && <div className="me-cambio">Antes: <span className="me-cifra">{lps(antes)}</span> → ahora: <span className="me-cifra">{lps(salario)}</span></div>}
            <div className="me-nota">
              {grupos > 1 && salario > 0 ? <>En el detalle de cada sección se reparte entre sus <b>{grupos} grupos</b>: <b className="me-cifra">{lps(salario / grupos)}</b> por grupo. </> : null}
              Este salario es el que suma en la planilla del Resumen del mes.
            </div>
          </div>

          <div className="me-bloque">
            <h4><BookOpen size={15} />Secciones que da {grupos > 0 && <span className="me-nota" style={{ margin: 0 }}>({grupos} marcada{grupos === 1 ? "" : "s"})</span>}</h4>
            <div className="me-nota" style={{ marginTop: 0, marginBottom: 8 }}>Toca una sección para agregarla o quitarla.</div>
            {abiertas.length === 0 && cerradas.length === 0 && <div className="me-nota">Crea secciones primero.</div>}
            <div className="me-chips">{abiertas.map(chip)}</div>
            {listaCerradas.length > 0 && <><div className="me-sub">Secciones cerradas</div><div className="me-chips">{listaCerradas.map(chip)}</div></>}
            {cerradas.length > cerradasMarcadas.length && <button type="button" className="me-ver-mas" onClick={() => setVerCerradas(!verCerradas)}>{verCerradas ? "Ocultar secciones cerradas" : "Ver secciones cerradas"}</button>}
          </div>
        </div>
        <div className="me-pie">
          {!nuevo && onEliminar && <button type="button" className="me-btn me-btn-borrar" onClick={onEliminar}><Trash2 size={14} />Eliminar maestro</button>}
          <div className="me-pie-der">
            <button type="button" className="me-btn me-btn-gris" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="me-btn me-btn-naranja" onClick={guardar} disabled={ocupado || !f.nombre.trim()}>{ocupado ? "Guardando…" : "Guardar cambios"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
