// Informe de avance a gerencia: por obra o general, con curva S, actividades, personal, materiales y herramientas.
import {
  S, ctx, esc, fmt, pct, pesos, hoy, fLarga, fCorta, sumarDias, diasEntre, lunesDe, ejecutado, resumenObra, ESTADOS,
  fracProgramada, fracReal, finObra, imprimir, acciones, render,
} from './estado.js';
import { obraPor, obrasActivas, nombreCorto } from './obras.js';
import { cabeceraDoc, pieDoc } from './actas.js';

let periodo = { desde: lunesDe(hoy()), hasta: hoy(), tipo: 'semana' };
let notas = '';

function selectorPeriodo(idObra = '') {
  return `<div class="tarjeta"><div class="fila-form envolver">
    <div class="segmentos">${[['semana', 'Esta semana'], ['mes', 'Este mes'], ['todo', 'Desde el inicio'], ['otro', 'Otras fechas']].map(([k, t]) => `<button type="button" data-accion="periodo" data-p="${k}" class="${periodo.tipo === k ? 'activo' : ''}">${t}</button>`).join('')}</div>
    <label class="campo"><span>Desde</span><input type="date" value="${periodo.desde}" data-cambio="periodoFecha" data-k="desde"></label>
    <label class="campo"><span>Hasta</span><input type="date" value="${periodo.hasta}" data-cambio="periodoFecha" data-k="hasta"></label>
  </div>
  <label class="campo"><span>Comentarios para gerencia (opcional)</span><textarea id="notasInforme" rows="2" placeholder="Novedades, lluvias, pendientes del cliente…">${esc(notas)}</textarea></label>
  <div class="fila-botones izq"><button class="btn primario" data-accion="imprimirInforme" data-obra="${idObra}">🖨️ Imprimir / guardar PDF</button></div></div>`;
}
acciones.periodo = (b) => {
  const t = b.dataset.p; periodo.tipo = t;
  if (t === 'semana') { periodo.desde = lunesDe(hoy()); periodo.hasta = hoy(); }
  if (t === 'mes') { periodo.desde = hoy().slice(0, 8) + '01'; periodo.hasta = hoy(); }
  if (t === 'todo') { const id = ctx.ruta[0] === 'obra' ? ctx.ruta[1] : null; const ini = (id ? [obraPor(id)] : obrasActivas()).map((o) => o.inicio).sort()[0]; periodo.desde = ini || hoy(); periodo.hasta = hoy(); }
  render();
};
acciones.periodoFecha = (inp) => { periodo[inp.dataset.k] = inp.value; periodo.tipo = 'otro'; if (periodo.desde > periodo.hasta) periodo.hasta = periodo.desde; render(); };
document.addEventListener('input', (e) => { if (e.target.id === 'notasInforme') notas = e.target.value; });

export function tabInforme(o) {
  return selectorPeriodo(o.id) + `<div class="papel doc">${seccionObra(o, periodo.desde, periodo.hasta, true)}</div>`;
}
export function vistaInformes() {
  const obras = obrasActivas();
  return `<div class="titulo-vista"><h1>Informe a gerencia</h1></div>
  ${selectorPeriodo('')}
  ${obras.length ? `<div class="papel doc">${resumenGeneral(obras, periodo.desde, periodo.hasta)}${obras.map((o) => seccionObra(o, periodo.desde, periodo.hasta, false)).join('')}</div>` : '<div class="vacio">No hay obras activas.</div>'}`;
}
acciones.imprimirInforme = (b) => {
  const { desde, hasta } = periodo;
  const rango = `${fLarga(desde)} – ${fLarga(hasta)}`;
  let cuerpo, titulo;
  if (b.dataset.obra) { const o = obraPor(b.dataset.obra); cuerpo = seccionObra(o, desde, hasta, true); titulo = `Informe ${nombreCorto(o)} ${hasta}`; }
  else { const obras = obrasActivas(); cuerpo = resumenGeneral(obras, desde, hasta) + obras.map((o) => seccionObra(o, desde, hasta, false)).join(''); titulo = `Informe general ${hasta}`; }
  imprimir(`<div class="doc">${cabeceraDoc(b.dataset.obra ? 'INFORME DE AVANCE' : 'INFORME A GERENCIA', '', rango)}${notas ? `<div class="doc-nota"><b>Comentarios:</b> ${esc(notas).replace(/\n/g, '<br>')}</div>` : ''}${cuerpo}${pieDoc()}</div>`, titulo);
};

const corto = (t) => t.length <= 48 ? t : t.slice(0, 48).replace(/[\s,;:–-]+\S*$/, '') + '…';

// ---------- datos ----------
function datosPersonal(obraId, desde, hasta) {
  const regs = S.asistencia.filter((a) => a.obraId === obraId && a.fecha >= desde && a.fecha <= hasta);
  const por = {};
  for (const a of regs) (por[a.trabajadorId] ||= []).push(a.fecha);
  const dias = new Set(regs.map((a) => a.fecha)).size;
  const lista = Object.entries(por).map(([id, f]) => { const t = S.trabajadores.find((x) => x.id === id); return { nombre: t?.nombre || '(borrado)', oficio: t?.oficio || '', dias: f.length, costo: (t?.jornal || 0) * f.length }; }).sort((a, b) => b.dias - a.dias);
  return { lista, jornales: regs.length, diasConGente: dias, promedio: dias ? regs.length / dias : 0, costo: lista.reduce((a, x) => a + x.costo, 0), personas: lista.length };
}
function datosMateriales(obraId, hasta) {
  const res = {};
  for (const m of S.materiales.filter((x) => x.obraId === obraId && x.fecha <= hasta)) {
    const k = m.material.trim().toLowerCase() + '|' + (m.unidad || ''); const r = res[k] ||= { material: m.material, unidad: m.unidad, llevado: 0, sobrante: 0 };
    r[m.tipo] += Number(m.cantidad) || 0;
  }
  return Object.values(res).sort((a, b) => a.material.localeCompare(b.material));
}

function curvaS(o, hasta) {
  const ini = o.inicio; const fin = [finObra(o), hasta].sort().at(-1);
  const n = diasEntre(ini, fin) + 1; if (n < 2) return '';
  const W = 640, H = 200, L = 36, B = 22, T = 10, R = 10;
  const x = (k) => L + k / (n - 1) * (W - L - R); const y = (v) => T + (1 - v) * (H - T - B);
  const w = resumenObra(o).pesos;
  const paso = Math.max(1, Math.floor(n / 60));
  const prog = [], real = [];
  for (let k = 0; k < n; k += paso) {
    const d = sumarDias(ini, k);
    prog.push([x(k), y(o.items.reduce((a, i) => a + w[i.id] * fracProgramada(i, d), 0))]);
    if (d <= hasta && d <= hoy()) real.push([x(k), y(o.items.reduce((a, i) => a + w[i.id] * fracReal(o, i, d), 0))]);
  }
  const kh = diasEntre(ini, [hasta, hoy()].sort()[0]);
  if (kh >= 0 && kh < n && real.length && real.at(-1)[0] !== x(kh)) real.push([x(kh), y(o.items.reduce((a, i) => a + w[i.id] * fracReal(o, i, hasta), 0))]);
  const linea = (p) => p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
  const marcas = [0, 0.25, 0.5, 0.75, 1];
  const fechas = [0, Math.floor((n - 1) / 2), n - 1];
  return `<svg class="curva" viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva de avance programado contra real">
    ${marcas.map((m) => `<line x1="${L}" x2="${W - R}" y1="${y(m)}" y2="${y(m)}" class="cg"/><text x="${L - 5}" y="${y(m) + 3}" text-anchor="end" class="ct">${m * 100}%</text>`).join('')}
    ${fechas.map((k) => `<text x="${x(k)}" y="${H - 6}" text-anchor="${k === 0 ? 'start' : k === n - 1 ? 'end' : 'middle'}" class="ct">${fCorta(sumarDias(ini, k))}</text>`).join('')}
    <path d="${linea(prog)}" class="cp"/>${real.length ? `<path d="${linea(real)}" class="cr"/><circle cx="${real.at(-1)[0]}" cy="${real.at(-1)[1]}" r="4" class="crp"/>` : ''}
  </svg><div class="curva-ley"><span><i class="lp"></i>Programado</span><span><i class="lr"></i>Real</span></div>`;
}

function resumenGeneral(obras, desde, hasta) {
  let jorn = 0;
  const filas = obras.map((o) => {
    const r = resumenObra(o, hasta); const r0 = resumenObra(o, sumarDias(desde, -1));
    const p = datosPersonal(o.id, desde, hasta); jorn += p.jornales;
    return `<tr><td><b>${esc(nombreCorto(o))}</b><br><small>${esc(o.cliente || '')}</small></td><td class="num">${pct(r.real)}</td><td class="num">${pct(r.prog)}</td><td class="num">${r.cumplimiento == null ? '—' : pct(r.cumplimiento)}</td><td class="num">+${pct(Math.max(0, r.real - r0.real))}</td><td class="num">${p.personas}</td><td class="num">${p.jornales}</td><td><span class="chip ${ESTADOS[r.estado][1]}">${ESTADOS[r.estado][0]}</span></td></tr>`;
  });
  const personasTotal = new Set(S.asistencia.filter((a) => a.fecha >= desde && a.fecha <= hasta && obras.some((o) => o.id === a.obraId)).map((a) => a.trabajadorId)).size;
  return `<section class="doc-seccion">
    <h2 class="doc-sub">Resumen general</h2>
    <div class="doc-kpis"><div><small>Obras activas</small><b>${obras.length}</b></div><div><small>Trabajadores en el período</small><b>${personasTotal}</b></div><div><small>Jornales (días-hombre)</small><b>${jorn}</b></div></div>
    <table class="doc-tabla"><thead><tr><th>Obra</th><th>Real</th><th>Programado</th><th>Cumplimiento</th><th>Avance del período</th><th>Personas</th><th>Jornales</th><th>Estado</th></tr></thead><tbody>${filas.join('')}</tbody></table>
  </section>`;
}

function seccionObra(o, desde, hasta, sola) {
  const r = resumenObra(o, hasta); const r0 = resumenObra(o, sumarDias(desde, -1));
  const p = datosPersonal(o.id, desde, hasta); const mats = datosMateriales(o.id, hasta);
  const herr = S.herramientas.filter((h) => h.obraId === o.id);
  const fin = finObra(o);
  const [estTxt, estColor] = ESTADOS[r.estado];
  const atrasadas = o.items.filter((i) => fracReal(o, i, hasta) + 0.03 < fracProgramada(i, hasta));
  return `<section class="doc-seccion ${sola ? '' : 'salto'}">
    <h2 class="doc-obra">${esc(o.nombre)} <span class="chip ${estColor}">${estTxt}</span></h2>
    <p class="doc-meta">${esc(o.cliente || '')}${o.cotizacion ? ' · Cotización N.º ' + esc(o.cotizacion) : ''} · Inicio ${fLarga(o.inicio)} · Entrega programada ${fLarga(fin)} · Corte ${fLarga(hasta)}</p>
    <div class="doc-kpis">
      <div><small>Avance real</small><b>${pct(r.real)}</b></div>
      <div><small>Programado</small><b>${pct(r.prog)}</b></div>
      <div><small>Cumplimiento del cronograma</small><b>${r.cumplimiento == null ? '—' : pct(r.cumplimiento)}</b></div>
      <div><small>Avanzó en el período</small><b>+${pct(Math.max(0, r.real - r0.real))}</b></div>
    </div>
    ${curvaS(o, hasta)}
    ${atrasadas.length ? `<p class="doc-alerta">⚠️ Actividades atrasadas: ${atrasadas.map((i) => esc(i.codigo + ' ' + corto(i.desc))).join(' · ')}.</p>` : ''}
    <h3 class="doc-sub3">Avance por actividad</h3>
    <table class="doc-tabla chica"><thead><tr><th>Ítem</th><th>Actividad</th><th>Und</th><th>Contratado</th><th>En el período</th><th>Acumulado</th><th>% real</th><th>% prog.</th></tr></thead><tbody>
      ${o.items.map((i) => { const fr = fracReal(o, i, hasta), fp = fracProgramada(i, hasta); return `<tr class="${fr + 0.03 < fp ? 'atras' : ''}"><td>${esc(i.codigo)}</td><td>${esc(i.desc)}</td><td>${esc(i.und)}</td><td class="num">${fmt(i.cant)}</td><td class="num">${fmt(ejecutado(o.id, i.id, hasta, desde))}</td><td class="num">${fmt(ejecutado(o.id, i.id, hasta))}</td><td class="num"><b>${pct(fr)}</b></td><td class="num">${pct(fp)}</td></tr>`; }).join('')}
    </tbody></table>
    <div class="doc-dos">
      <div><h3 class="doc-sub3">Personal en el período</h3>
        <p class="doc-meta">${p.personas} persona${p.personas === 1 ? '' : 's'} · ${p.jornales} jornales · ${p.diasConGente} días con gente · promedio ${fmt(p.promedio, 1)} por día${p.costo ? ' · mano de obra ' + pesos(p.costo) : ''}</p>
        ${p.lista.length ? `<table class="doc-tabla chica"><thead><tr><th>Trabajador</th><th>Oficio</th><th>Días</th></tr></thead><tbody>${p.lista.map((t) => `<tr><td>${esc(t.nombre)}</td><td>${esc(t.oficio)}</td><td class="num">${t.dias}</td></tr>`).join('')}</tbody></table>` : '<p class="doc-meta">Sin días registrados.</p>'}</div>
      <div><h3 class="doc-sub3">Materiales (acumulado)</h3>
        ${mats.length ? `<table class="doc-tabla chica"><thead><tr><th>Material</th><th>Llevado</th><th>Sobró</th><th>Gastado</th></tr></thead><tbody>${mats.map((m) => `<tr><td>${esc(m.material)}</td><td class="num">${fmt(m.llevado)} ${esc(m.unidad)}</td><td class="num">${fmt(m.sobrante)}</td><td class="num"><b>${fmt(m.llevado - m.sobrante)}</b></td></tr>`).join('')}</tbody></table>` : '<p class="doc-meta">Sin materiales registrados.</p>'}
        <h3 class="doc-sub3">Herramientas en la obra hoy</h3>
        <p class="doc-meta">${herr.length ? herr.map((h) => esc(h.nombre) + (h.codigo ? ` (${esc(h.codigo)})` : '')).join(', ') : 'Ninguna.'}</p></div>
    </div>
  </section>`;
}
