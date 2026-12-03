// Obras: lista, crear desde cotización, y cada obra con sus pestañas.
import {
  S, ctx, esc, fmt, pct, pesos, hoy, fCorta, fLarga, sumarDias, diasEntre, diaSemana, aviso, abrirModal, cerrarModal, confirmar,
  ejecutado, resumenObra, ESTADOS, fracProgramada, fracReal, cronogramaAutomatico, finObra, comprimirImagen,
  acciones, ir, render, campo,
} from './estado.js';
import { leerCotizacion } from './parser.js';
import { tabActas } from './actas.js';
import { tabInforme } from './informes.js';

const db = () => ctx.db;
const usuario = () => ctx.db.usuario().nombre;
export const obraPor = (id) => S.obras.find((o) => o.id === id);
export const obrasActivas = () => S.obras.filter((o) => o.estado !== 'terminada').sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
export const nombreCorto = (o) => o?.corto || (o?.nombre || '').split(/[·(\-–]/)[0].trim().slice(0, 28);

// Fotos: se cargan solo de la obra que se está viendo.
const subsFotos = {};
export function asegurarFotos(obraId) {
  if (subsFotos[obraId]) return;
  subsFotos[obraId] = db().watchWhere('fotos', 'obraId', obraId, (l) => { S.fotos[obraId] = l; render(); });
}

// ================= Lista de obras =================
export function vistaObras() {
  const activas = S.obras.filter((o) => o.estado !== 'terminada');
  const terminadas = S.obras.filter((o) => o.estado === 'terminada');
  const tarjeta = (o) => {
    const r = resumenObra(o); const [txt, color] = ESTADOS[r.estado];
    const nTrab = new Set(S.asistencia.filter((a) => a.obraId === o.id && a.fecha === hoy()).map((a) => a.trabajadorId)).size;
    const nHerr = S.herramientas.filter((h) => h.obraId === o.id).length;
    return `<a class="tarjeta obra-tarjeta" href="#/obra/${o.id}">
      <div class="obra-top"><div><h3>${esc(o.nombre)}</h3><p class="tenue">${esc(o.cliente || '')}${o.direccion ? ' · ' + esc(o.direccion) : ''}</p></div>
      <span class="chip ${color}">${txt}</span></div>
      <div class="anillos">
        <div class="anillo" style="--p:${Math.round(r.real * 100)}"><b>${pct(r.real)}</b><small>Avance real</small></div>
        <div class="dato"><small>Programado hoy</small><b>${pct(r.prog)}</b></div>
        <div class="dato"><small>Entrega</small><b>${fCorta(finObra(o))}</b></div>
      </div>
      <div class="obra-pie"><span>👷 ${nTrab} hoy</span><span>🧰 ${nHerr} herramientas</span><span>📋 ${(o.items || []).length} actividades</span></div>
    </a>`;
  };
  return `
  <div class="titulo-vista"><h1>Obras</h1><button class="btn primario" data-accion="nuevaObra">＋ Nueva obra</button></div>
  ${activas.length ? `<div class="rejilla-obras">${activas.map(tarjeta).join('')}</div>`
    : `<div class="vacio grande"><div class="ic">🏗️</div><h2>Todavía no hay obras</h2><p>Carga una cotización en Excel o PDF y la app crea la obra con sus cantidades.</p><button class="btn primario grande" data-accion="nuevaObra">＋ Crear la primera obra</button></div>`}
  ${terminadas.length ? `<details class="terminadas"><summary>Obras terminadas (${terminadas.length})</summary><div class="rejilla-obras">${terminadas.map(tarjeta).join('')}</div></details>` : ''}`;
}

// ================= Nueva obra =================
acciones.nuevaObra = () => {
  const c = abrirModal(`
    <h2>Nueva obra</h2>
    <p>Escoge la cotización. La app lee las actividades, unidades y cantidades.</p>
    <label class="zona-archivo"><input type="file" accept=".xlsx,.xls,.xlsm,.ods,.pdf" hidden id="archCot">
      <div class="ic">📄</div><b>Escoger cotización</b><small>Excel (.xlsx) o PDF</small></label>
    <div id="estadoLectura"></div>
    <div class="fila-botones"><button class="btn" data-cerrar-btn>Cancelar</button><button class="btn" data-accion="obraVacia">Crearla sin cotización</button></div>`);
  c.querySelector('#archCot').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const est = c.querySelector('#estadoLectura');
    est.innerHTML = '<div class="nota">⏳ Leyendo la cotización…</div>';
    try { const r = await leerCotizacion(f); r.archivo = f.name; revisarImportacion(r); }
    catch (err) { console.error(err); est.innerHTML = `<div class="nota error">No pude leerla: ${esc(err.message)}<br>Prueba con la versión en Excel, o créala sin cotización y escribe las actividades.</div>`; }
  };
};
acciones.obraVacia = () => revisarImportacion({ capitulos: [{ codigo: '1', nombre: 'ACTIVIDADES', valor: 0 }], items: [{ codigo: '1.1', cap: '1', desc: '', und: 'm²', cant: 0 }] });

function filasDesde(capitulos, items) {
  const filas = [];
  for (const c of capitulos) {
    filas.push({ tipo: 'cap', codigo: c.codigo, desc: c.nombre, valor: c.valor || 0 });
    for (const i of items.filter((x) => x.cap === c.codigo)) filas.push({ tipo: 'item', ...i });
  }
  for (const i of items.filter((x) => !capitulos.some((c) => c.codigo === x.cap))) filas.push({ tipo: 'item', ...i });
  return filas;
}
function editorFilas(filas) {
  return `<div class="tabla-scroll"><table class="tabla editor" id="editorItems">
    <thead><tr><th>Ítem</th><th>Descripción</th><th>Und</th><th>Cantidad</th><th></th></tr></thead>
    <tbody>${filas.map((f) => filaEditor(f)).join('')}</tbody></table></div>
    <div class="fila-botones izq"><button class="btn chico" data-accion="filaNueva" data-tipo="item">＋ Actividad</button><button class="btn chico" data-accion="filaNueva" data-tipo="cap">＋ Capítulo</button></div>`;
}
function filaEditor(f) {
  const cap = f.tipo === 'cap';
  return `<tr class="${cap ? 'fila-cap' : ''}" data-tipo="${f.tipo}" data-id="${esc(f.id || '')}" data-valor="${f.valor || 0}" data-inicio="${esc(f.inicio || '')}" data-fin="${esc(f.fin || '')}">
    <td><input class="cod" value="${esc(f.codigo)}"></td>
    <td><input class="desc" value="${esc(f.desc)}" placeholder="${cap ? 'Nombre del capítulo' : 'Descripción de la actividad'}"></td>
    <td>${cap ? '' : `<input class="und" value="${esc(f.und || '')}">`}</td>
    <td>${cap ? '' : `<input class="cant" type="number" step="any" inputmode="decimal" value="${f.cant ?? ''}">`}</td>
    <td><button class="btn-x" data-accion="filaQuitar" title="Quitar">✕</button></td></tr>`;
}
acciones.filaNueva = (b) => {
  const tb = document.querySelector('#editorItems tbody');
  tb.insertAdjacentHTML('beforeend', filaEditor({ tipo: b.dataset.tipo, codigo: '', desc: '', und: 'm²', cant: '' }));
  tb.lastElementChild.querySelector('.cod').focus();
};
acciones.filaQuitar = (b) => b.closest('tr').remove();
function leerEditor() {
  const capitulos = [], items = []; let cap = null, n = 0;
  for (const tr of document.querySelectorAll('#editorItems tbody tr')) {
    const cod = tr.querySelector('.cod').value.trim(), desc = tr.querySelector('.desc').value.trim();
    if (tr.dataset.tipo === 'cap') { cap = { codigo: cod || String(capitulos.length + 1), nombre: desc, valor: Number(tr.dataset.valor) || 0 }; capitulos.push(cap); continue; }
    const cant = Number(tr.querySelector('.cant').value);
    if (!desc && !cant) continue;
    n++;
    items.push({ id: tr.dataset.id || 'i' + Date.now().toString(36) + n, codigo: cod, cap: cap ? cap.codigo : '', desc, und: tr.querySelector('.und').value.trim(),
      cant: Number.isFinite(cant) ? cant : 0, valor: 0, inicio: tr.dataset.inicio || '', fin: tr.dataset.fin || '' });
  }
  return { capitulos, items };
}

function revisarImportacion(r) {
  const leyo = r.items.length && r.archivo;
  const c = abrirModal(`
    <h2>${leyo ? 'Revisa lo que leí' : 'Nueva obra'}</h2>
    ${leyo ? `<div class="nota ok">✓ Leí <b>${r.items.length} actividades</b> en <b>${r.capitulos.length} capítulos</b> de «${esc(r.archivo)}». Corrige lo que haga falta.</div>` : ''}
    <form id="formNuevaObra" class="rejilla-form">
      ${campo('nombre', 'Nombre de la obra', r.proyecto || '', 'text', 'required')}
      ${campo('corto', 'Nombre corto (para los cuadros)', '', 'text', 'placeholder="Ej: Aluna X01" maxlength="24"')}
      ${campo('cliente', 'Cliente', r.cliente || '')}
      ${campo('direccion', 'Dirección', r.direccion || '')}
      ${campo('cotizacion', 'Cotización N.º', r.numero || '')}
      ${campo('inicio', 'Fecha de inicio', hoy(), 'date', 'required')}
      ${campo('plazoDias', 'Plazo (días calendario)', r.plazoDias || 30, 'number', 'min="1" required')}
      <label class="campo ancho"><span>Alcance</span><textarea name="alcance" rows="2">${esc(r.alcance || '')}</textarea></label>
    </form>
    <h3>Actividades y cantidades</h3>
    ${editorFilas(filasDesde(r.capitulos, r.items))}
    <p class="ayuda">El cronograma se reparte solo según el plazo; luego lo ajustas en la pestaña <b>Cronograma</b>.</p>
    <div class="fila-botones"><button class="btn" data-cerrar-btn>Cancelar</button><button class="btn primario" id="btnCrearObra">Crear obra</button></div>`, { ancho: 'ancha' });
  c.querySelector('#btnCrearObra').onclick = async () => {
    const f = c.querySelector('#formNuevaObra');
    if (!f.reportValidity()) return;
    const d = Object.fromEntries(new FormData(f));
    const { capitulos, items } = leerEditor();
    if (!items.length) return aviso('Agrega al menos una actividad.', 'error');
    // Si la cotización traía valor por ítem, se conserva para pesar el avance.
    for (const it of items) { const o = r.items.find((x) => x.codigo === it.codigo && x.desc === it.desc); if (o?.valor) it.valor = o.valor; }
    const obra = { ...d, plazoDias: Number(d.plazoDias), capitulos, items, total: r.total || 0, estado: 'activa', creada: new Date().toISOString(), creadaPor: usuario() };
    obra.items = cronogramaAutomatico(obra);
    const id = db().nuevoId();
    await db().set('obras/' + id, obra, false);
    // La primera vez, los datos de la empresa se toman del pie de la cotización.
    if (r.empresa) {
      const falta = Object.fromEntries(Object.entries(r.empresa).filter(([k, v]) => v && !(S.empresa || {})[k]));
      if (Object.keys(falta).length) await db().set('config/empresa', falta);
    }
    cerrarModal(); aviso('Obra creada ✓'); ir('obra', id, 'avance');
  };
}

// ================= Una obra =================
const PESTANAS = [['avance', '📈 Avance'], ['cronograma', '🗓️ Cronograma'], ['fotos', '📷 Fotos'], ['materiales', '🧱 Materiales'], ['personal', '👷 Personal'], ['actas', '✍️ Actas'], ['informe', '📊 Informe'], ['datos', '⚙️ Datos']];

export function vistaObra(id, tab) {
  const o = obraPor(id);
  if (!o) return S.obras.length ? `<div class="vacio">Esa obra no existe o fue borrada. <a href="#/obras">Volver</a></div>` : '<div class="vacio">Cargando…</div>';
  if (['fotos', 'actas', 'informe'].includes(tab)) asegurarFotos(id);
  const r = resumenObra(o); const [txt, color] = ESTADOS[r.estado];
  const cuerpo = { avance: tabAvance, cronograma: tabCronograma, fotos: tabFotos, materiales: tabMateriales, personal: tabPersonalObra, actas: tabActas, informe: tabInforme, datos: tabDatos }[tab] || tabAvance;
  return `
  <div class="obra-cabeza">
    <a href="#/obras" class="volver">← Obras</a>
    <div class="obra-titulo"><div><h1>${esc(o.nombre)}</h1><p class="tenue">${esc(o.cliente || '')}${o.cotizacion ? ' · Cotización N.º ' + esc(o.cotizacion) : ''}</p></div><span class="chip ${color}">${txt}</span></div>
    <div class="kpis">
      <div class="kpi"><small>Avance real</small><b>${pct(r.real)}</b></div>
      <div class="kpi"><small>Programado a hoy</small><b>${pct(r.prog)}</b></div>
      <div class="kpi"><small>Cumplimiento</small><b class="${r.cumplimiento != null && r.cumplimiento < 0.9 ? 'txt-rojo' : ''}">${r.cumplimiento == null ? '—' : pct(Math.min(r.cumplimiento, 9.99))}</b></div>
      <div class="kpi"><small>Días</small><b>${Math.max(0, Math.min(diasEntre(o.inicio, hoy()) + 1, 9999))} de ${diasEntre(o.inicio, finObra(o)) + 1}</b></div>
    </div>
    <nav class="pestanas">${PESTANAS.map(([k, t]) => `<a href="#/obra/${o.id}/${k}" class="${k === tab ? 'activo' : ''}">${t}</a>`).join('')}</nav>
  </div>
  <div class="obra-cuerpo">${cuerpo(o, r)}</div>`;
}

// ---------- Avance ----------
let fechaAvance = hoy();
function capitulosCon(o) {
  const caps = o.capitulos?.length ? o.capitulos : [{ codigo: '', nombre: 'Actividades' }];
  return caps.map((c) => ({ ...c, items: o.items.filter((i) => i.cap === c.codigo || (!c.codigo && !caps.some((k) => k.codigo === i.cap))) })).filter((c) => c.items.length);
}
function tabAvance(o, r) {
  const caps = capitulosCon(o);
  return `
  <div class="barra-fecha">
    <label>Registrar el avance del día <input type="date" id="fechaAvance" value="${fechaAvance}" max="${hoy()}" data-cambio="fechaAvance"></label>
    <span class="tenue">${fechaAvance === hoy() ? 'Hoy' : diaSemana(fechaAvance) + ' ' + fCorta(fechaAvance)} · escribe lo que se hizo ese día en cada actividad</span>
  </div>
  ${caps.map((c) => {
    const w = c.items.reduce((a, i) => a + (r.pesos[i.id] || 0), 0) || 1;
    const real = c.items.reduce((a, i) => a + (r.pesos[i.id] || 0) * fracReal(o, i), 0) / w;
    return `<section class="capitulo">
      <h3><span>${esc(c.codigo)} ${esc(c.nombre)}</span><span class="chip">${pct(real)}</span></h3>
      ${c.items.map((i) => filaAvance(o, i)).join('')}
    </section>`;
  }).join('')}`;
}
function filaAvance(o, i) {
  const ej = ejecutado(o.id, i.id); const fr = i.cant > 0 ? ej / i.cant : 0; const fp = fracProgramada(i, hoy());
  const delDia = S.avances.find((a) => a.id === `${o.id}_${i.id}_${fechaAvance}`);
  const atras = fr + 0.03 < fp;
  return `<div class="item-av ${fr >= 0.999 ? 'listo' : ''}">
    <div class="item-info">
      <div class="item-desc"><b>${esc(i.codigo)}</b> ${esc(i.desc)}</div>
      <div class="barra" title="Programado a hoy: ${pct(fp)}"><div class="real ${fr > 1.001 ? 'pasado' : atras ? 'atras' : ''}" style="width:${Math.min(100, fr * 100)}%"></div><div class="marca-prog" style="left:${fp * 100}%"></div></div>
      <div class="item-cifras"><span><b>${fmt(ej)}</b> de ${fmt(i.cant)} ${esc(i.und)} · <b>${pct(fr)}</b></span><span class="tenue">Programado hoy ${pct(fp)} · ${fCorta(i.inicio)} → ${fCorta(i.fin)}</span></div>
      ${/^gl/i.test(i.und) && fr < 0.999 ? '<div class="tenue pista">Global: escribe 0,5 si se hizo la mitad o 0,25 si se hizo la cuarta parte.</div>' : ''}
    </div>
    <div class="item-dia">
      <input id="av_${i.id}" type="number" step="any" min="0" inputmode="decimal" placeholder="0" ${/^gl/i.test(i.und) ? 'title="Global: escribe 0,5 si se hizo la mitad, 0,25 si se hizo una cuarta parte"' : ''}value="${delDia ? delDia.cantidad : ''}" data-cambio="avanceDia" data-item="${i.id}" aria-label="Cantidad del día">
      <span class="und">${esc(i.und)}</span>
      <div class="mini-botones">
        ${fr < 0.999 ? `<button class="btn chico" data-accion="completarItem" data-item="${i.id}" title="Registrar lo que falta">✓ Terminé</button>` : ''}
        <button class="btn chico" data-accion="historialItem" data-item="${i.id}" title="Ver días registrados">🕘</button>
      </div>
    </div>
  </div>`;
}
acciones.fechaAvance = (inp) => { fechaAvance = inp.value || hoy(); render(); };
async function guardarDia(o, itemId, cantidad) {
  const id = `${o.id}_${itemId}_${fechaAvance}`;
  if (!cantidad) { await db().del('avances/' + id); return; }
  await db().set('avances/' + id, { obraId: o.id, itemId, fecha: fechaAvance, cantidad, por: usuario(), creado: new Date().toISOString() }, false);
}
acciones.avanceDia = async (inp) => {
  const o = obraPor(ctx.ruta[1]); const v = inp.value === '' ? 0 : Number(inp.value);
  if (!(v >= 0)) return aviso('Escribe un número válido.', 'error');
  await guardarDia(o, inp.dataset.item, v);
  aviso(v ? 'Avance guardado ✓' : 'Registro del día borrado');
};
acciones.completarItem = async (b) => {
  const o = obraPor(ctx.ruta[1]); const i = o.items.find((x) => x.id === b.dataset.item);
  const otros = ejecutado(o.id, i.id) - (S.avances.find((a) => a.id === `${o.id}_${i.id}_${fechaAvance}`)?.cantidad || 0);
  const falta = Math.max(0, Math.round((i.cant - otros) * 1000) / 1000);
  await guardarDia(o, i.id, falta); aviso(`Registrado: ${fmt(falta)} ${i.und} ✓`);
};
acciones.historialItem = (b) => {
  const o = obraPor(ctx.ruta[1]); const i = o.items.find((x) => x.id === b.dataset.item);
  const regs = S.avances.filter((a) => a.obraId === o.id && a.itemId === i.id).sort((a, b2) => b2.fecha.localeCompare(a.fecha));
  abrirModal(`<h2>${esc(i.codigo)} ${esc(i.desc)}</h2>
    <p class="tenue">Contratado: ${fmt(i.cant)} ${esc(i.und)} · Ejecutado: ${fmt(ejecutado(o.id, i.id))} ${esc(i.und)}</p>
    ${regs.length ? `<table class="tabla"><thead><tr><th>Día</th><th>Cantidad</th><th>Registró</th><th></th></tr></thead><tbody>
      ${regs.map((a) => `<tr><td>${diaSemana(a.fecha)} ${fCorta(a.fecha)}</td><td><b>${fmt(a.cantidad)}</b> ${esc(i.und)}</td><td class="tenue">${esc(a.por || '')}</td><td><button class="btn-x" data-accion="borrarAvance" data-id="${a.id}">✕</button></td></tr>`).join('')}
    </tbody></table>` : '<p class="vacio">Todavía no hay días registrados.</p>'}
    <div class="fila-botones"><button class="btn" data-cerrar-btn>Cerrar</button></div>`);
};
acciones.borrarAvance = async (b) => { await db().del('avances/' + b.dataset.id); b.closest('tr').remove(); aviso('Borrado'); };

// ---------- Cronograma ----------
function tabCronograma(o) {
  const ini = o.inicio; const fin = finObra(o);
  const finVista = hoy() > fin ? hoy() : fin;
  const total = diasEntre(ini, finVista) + 1;
  const pos = (f) => Math.max(0, Math.min(100, diasEntre(ini, f) / total * 100));
  const ancho = (a, b) => Math.max(0.8, (diasEntre(a, b) + 1) / total * 100);
  const hoyPos = pos(hoy());
  const semanas = []; for (let d = 0; d < total; d += 7) semanas.push(sumarDias(ini, d));
  return `
  <div class="tarjeta">
    <form id="formPlazo" class="fila-form envolver">
      ${campo('inicio', 'Inicio de la obra', o.inicio, 'date')}
      ${campo('plazoDias', 'Plazo (días)', o.plazoDias, 'number', 'min="1"')}
      <div class="campo"><span>Entrega programada</span><b class="dato-fijo">${fLarga(fin)}</b></div>
      <button class="btn">Guardar</button>
      <button class="btn" type="button" data-accion="cronoAuto">🔄 Repartir automático</button>
    </form>
    <p class="ayuda">Pon a cada actividad su fecha de inicio y cuántos días dura. La barra gris es lo programado; la amarilla lo que va hecho. La línea roja es hoy.</p>
  </div>
  <div class="gantt">
    <div class="g-fila g-escala"><div class="g-nombre"></div><div class="g-fechas"></div><div class="g-area">${semanas.map((s) => `<span style="left:${pos(s)}%">${fCorta(s)}</span>`).join('')}</div></div>
    ${capitulosCon(o).map((c) => {
      const ci = c.items.reduce((m, i) => (!m || (i.inicio && i.inicio < m) ? i.inicio : m), ''); const cf = c.items.reduce((m, i) => (i.fin > m ? i.fin : m), '');
      return `<div class="g-fila g-cap"><div class="g-nombre"><b>${esc(c.codigo)} ${esc(c.nombre)}</b></div>
        <div class="g-fechas"><input type="date" value="${ci}" data-cambio="cronoCap" data-cap="${esc(c.codigo)}" data-campo="inicio" aria-label="Inicio del capítulo"><input type="number" min="1" value="${ci && cf ? diasEntre(ci, cf) + 1 : ''}" data-cambio="cronoCap" data-cap="${esc(c.codigo)}" data-campo="dias" aria-label="Días del capítulo"><small>días</small></div>
        <div class="g-area">${ci ? `<div class="g-barra cap" style="left:${pos(ci)}%;width:${ancho(ci, cf)}%"></div>` : ''}<div class="g-hoy" style="left:${hoyPos}%"></div></div></div>
      ${c.items.map((i) => `<div class="g-fila"><div class="g-nombre" title="${esc(i.desc)}">${esc(i.codigo)} ${esc(i.desc)}</div>
        <div class="g-fechas"><input type="date" value="${i.inicio || ''}" data-cambio="cronoItem" data-item="${i.id}" data-campo="inicio" aria-label="Inicio"><input type="number" min="1" value="${i.inicio && i.fin ? diasEntre(i.inicio, i.fin) + 1 : ''}" data-cambio="cronoItem" data-item="${i.id}" data-campo="dias" aria-label="Días"><small>días</small></div>
        <div class="g-area">${i.inicio ? `<div class="g-barra" style="left:${pos(i.inicio)}%;width:${ancho(i.inicio, i.fin)}%"><div class="g-real" style="width:${fracReal(o, i) * 100}%"></div></div>` : ''}<div class="g-hoy" style="left:${hoyPos}%"></div></div></div>`).join('')}`;
    }).join('')}
  </div>`;
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'formPlazo') return;
  e.preventDefault();
  const o = obraPor(ctx.ruta[1]); const d = Object.fromEntries(new FormData(e.target));
  const corrimiento = diasEntre(o.inicio, d.inicio);
  const items = o.items.map((i) => ({ ...i, inicio: i.inicio ? sumarDias(i.inicio, corrimiento) : '', fin: i.fin ? sumarDias(i.fin, corrimiento) : '' }));
  await db().set('obras/' + o.id, { inicio: d.inicio, plazoDias: Number(d.plazoDias), items });
  aviso(corrimiento ? `Guardado. Corrí todo el cronograma ${corrimiento} días ✓` : 'Guardado ✓');
});
acciones.cronoAuto = async () => {
  const o = obraPor(ctx.ruta[1]);
  if (!await confirmar('Se borran las fechas que pusiste a mano y se reparte el plazo entre los capítulos, en orden.', 'Sí, repartir')) return;
  await db().set('obras/' + o.id, { items: cronogramaAutomatico(o) }); aviso('Cronograma repartido ✓');
};
function aplicarFecha(i, campo, valor) {
  const dur = i.inicio && i.fin ? diasEntre(i.inicio, i.fin) + 1 : 1;
  if (campo === 'inicio') return { ...i, inicio: valor, fin: sumarDias(valor, dur - 1) };
  const n = Math.max(1, Number(valor) || 1); const ini = i.inicio || obraPor(ctx.ruta[1]).inicio;
  return { ...i, inicio: ini, fin: sumarDias(ini, n - 1) };
}
acciones.cronoItem = async (inp) => {
  const o = obraPor(ctx.ruta[1]); if (!inp.value) return;
  await db().set('obras/' + o.id, { items: o.items.map((i) => i.id === inp.dataset.item ? aplicarFecha(i, inp.dataset.campo, inp.value) : i) });
};
acciones.cronoCap = async (inp) => {
  const o = obraPor(ctx.ruta[1]); if (!inp.value) return;
  const del = o.items.filter((i) => i.cap === inp.dataset.cap);
  const ci = del.reduce((m, i) => (!m || (i.inicio && i.inicio < m) ? i.inicio : m), '') || o.inicio;
  const cf = del.reduce((m, i) => (i.fin > m ? i.fin : m), ci);
  let nuevoIni = ci, nuevoFin = cf;
  if (inp.dataset.campo === 'inicio') { nuevoIni = inp.value; nuevoFin = sumarDias(inp.value, diasEntre(ci, cf)); }
  else nuevoFin = sumarDias(ci, Math.max(1, Number(inp.value)) - 1);
  const escala = (diasEntre(nuevoIni, nuevoFin) + 1) / (diasEntre(ci, cf) + 1);
  const mover = (f) => sumarDias(nuevoIni, Math.round(diasEntre(ci, f) * escala));
  await db().set('obras/' + o.id, { items: o.items.map((i) => i.cap === inp.dataset.cap ? { ...i, inicio: mover(i.inicio || ci), fin: mover(i.fin || ci) > nuevoFin ? nuevoFin : mover(i.fin || ci) } : i) });
};

// ---------- Fotos ----------
const MOMENTOS = [['antes', 'Antes'], ['durante', 'Durante'], ['despues', 'Después']];
function tabFotos(o) {
  const fotos = S.fotos[o.id];
  if (!fotos) return '<div class="vacio">Cargando fotos…</div>';
  const grupos = {};
  for (const f of fotos) (grupos[f.itemId || ''] ||= []).push(f);
  const nombreItem = (id) => { const i = o.items.find((x) => x.id === id); return i ? `${i.codigo} ${i.desc}` : 'General de la obra'; };
  const orden = Object.keys(grupos).sort((a, b) => { const ia = o.items.findIndex((x) => x.id === a), ib = o.items.findIndex((x) => x.id === b); return ia - ib; });
  return `
  <div class="fila-botones izq">
    <label class="btn primario">📷 Tomar foto<input type="file" accept="image/*" capture="environment" hidden data-cambio="subirFotos"></label>
    <label class="btn">🖼️ Subir de la galería<input type="file" accept="image/*" multiple hidden data-cambio="subirFotos"></label>
  </div>
  <p class="ayuda">Cada foto queda como <b>antes</b>, <b>durante</b> o <b>después</b> de una actividad. La app la clasifica sola según el avance (0 % = antes, 100 % = después) y en el acta las pone lado a lado.</p>
  ${!fotos.length ? '<div class="vacio"><div class="ic">📷</div>Todavía no hay fotos de esta obra.</div>' : orden.map((k) => `
    <section class="capitulo"><h3><span>${esc(nombreItem(k))}</span><span class="chip">${grupos[k].length}</span></h3>
      <div class="fotos-momentos">${MOMENTOS.map(([m, t]) => {
        const del = grupos[k].filter((f) => f.momento === m).sort((a, b) => a.fecha.localeCompare(b.fecha));
        return `<div class="momento"><h4>${t}</h4><div class="fotos-rejilla">${del.map((f) => `<button class="foto" data-accion="verFoto" data-id="${f.id}"><img src="${f.data}" alt="" loading="lazy"><span>${fCorta(f.fecha)}${f.zona ? ' · ' + esc(f.zona) : ''}</span></button>`).join('') || '<span class="tenue">—</span>'}</div></div>`;
      }).join('')}</div>
    </section>`).join('')}`;
}
function sugerirMomento(o, itemId) {
  const i = o.items.find((x) => x.id === itemId); if (!i) return 'durante';
  const fr = fracReal(o, i); return fr <= 0 ? 'antes' : fr >= 0.999 ? 'despues' : 'durante';
}
acciones.subirFotos = async (inp) => {
  const o = obraPor(ctx.ruta[1]); const archivos = [...inp.files]; inp.value = '';
  if (!archivos.length) return;
  const zonas = [...new Set((S.fotos[o.id] || []).map((f) => f.zona).filter(Boolean))];
  const c = abrirModal(`<h2>${archivos.length === 1 ? 'Nueva foto' : archivos.length + ' fotos nuevas'}</h2>
    <div class="previas" id="previas"></div>
    <label class="campo"><span>¿De qué actividad?</span><select id="fItem"><option value="">General de la obra</option>${o.items.map((i) => `<option value="${i.id}">${esc(i.codigo)} ${esc(i.desc.slice(0, 70))}</option>`).join('')}</select></label>
    <label class="campo"><span>Zona (opcional)</span><input id="fZona" list="listaZonas" placeholder="Ej: Baño 2, Alcoba principal"><datalist id="listaZonas">${zonas.map((z) => `<option value="${esc(z)}">`).join('')}</datalist></label>
    <div class="campo"><span>Momento</span><div class="segmentos" id="fMomento">${MOMENTOS.map(([m, t]) => `<button type="button" data-m="${m}">${t}</button>`).join('')}</div></div>
    <label class="campo"><span>Nota (opcional)</span><input id="fNota"></label>
    <div class="fila-botones"><button class="btn" data-cerrar-btn>Cancelar</button><button class="btn primario" id="btnGuardarFotos">Guardar</button></div>`);
  let momento = 'durante';
  const pintarM = () => c.querySelectorAll('#fMomento button').forEach((b) => b.classList.toggle('activo', b.dataset.m === momento));
  c.querySelectorAll('#fMomento button').forEach((b) => b.onclick = () => { momento = b.dataset.m; pintarM(); });
  c.querySelector('#fItem').onchange = (e) => { momento = sugerirMomento(o, e.target.value); pintarM(); };
  pintarM();
  const datos = [];
  for (const a of archivos) { try { const d = await comprimirImagen(a); datos.push(d); c.querySelector('#previas').insertAdjacentHTML('beforeend', `<img src="${d}" alt="">`); } catch (e) { aviso(e.message, 'error'); } }
  c.querySelector('#btnGuardarFotos').onclick = async () => {
    const itemId = c.querySelector('#fItem').value, zona = c.querySelector('#fZona').value.trim(), nota = c.querySelector('#fNota').value.trim();
    cerrarModal(); aviso('Guardando fotos…');
    for (const data of datos) await db().set('fotos/' + db().nuevoId(), { obraId: o.id, itemId, zona, nota, momento, fecha: hoy(), data, por: usuario(), creado: new Date().toISOString() }, false);
    aviso(`${datos.length} foto${datos.length > 1 ? 's' : ''} guardada${datos.length > 1 ? 's' : ''} ✓`);
  };
};
acciones.verFoto = (b) => {
  const o = obraPor(ctx.ruta[1]); const f = (S.fotos[o.id] || []).find((x) => x.id === b.dataset.id); if (!f) return;
  const c = abrirModal(`<img class="foto-grande" src="${f.data}" alt="">
    <p class="tenue">${fLarga(f.fecha)} · ${esc(f.por || '')}${f.zona ? ' · ' + esc(f.zona) : ''}${f.nota ? '<br>' + esc(f.nota) : ''}</p>
    <div class="campo"><span>Momento</span><div class="segmentos">${MOMENTOS.map(([m, t]) => `<button type="button" data-m="${m}" class="${f.momento === m ? 'activo' : ''}">${t}</button>`).join('')}</div></div>
    <div class="fila-botones"><button class="btn peligro" id="btnBorrarFoto">Borrar foto</button><button class="btn" data-cerrar-btn>Cerrar</button></div>`, { ancho: 'ancha' });
  c.querySelectorAll('.segmentos button').forEach((x) => x.onclick = async () => { await db().set('fotos/' + f.id, { momento: x.dataset.m }); cerrarModal(); aviso('Cambiada ✓'); });
  c.querySelector('#btnBorrarFoto').onclick = async () => { if (await confirmar('Esta foto se borra para todos.')) { await db().del('fotos/' + f.id); aviso('Foto borrada'); } };
};

// ---------- Materiales ----------
function tabMateriales(o) {
  const movs = S.materiales.filter((m) => m.obraId === o.id).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.creado || '').localeCompare(a.creado || ''));
  const res = {};
  for (const m of movs) { const k = m.material.trim().toLowerCase() + '|' + (m.unidad || ''); const r = res[k] ||= { material: m.material, unidad: m.unidad, llevado: 0, sobrante: 0 }; r[m.tipo] += Number(m.cantidad) || 0; }
  const nombres = [...new Set(S.materiales.map((m) => m.material))];
  return `
  <div class="tarjeta">
    <h3>Registrar material</h3>
    <form id="formMaterial" class="fila-form envolver">
      <div class="segmentos" id="tipoMat"><button type="button" data-t="llevado" class="activo">🚚 Llevé a la obra</button><button type="button" data-t="sobrante">↩️ Sobró / devolví</button></div>
      ${campo('fecha', 'Fecha', hoy(), 'date', 'required')}
      <label class="campo crece"><span>Material</span><input name="material" list="listaMat" required placeholder="Ej: Cemento gris 50 kg"><datalist id="listaMat">${nombres.map((n) => `<option value="${esc(n)}">`).join('')}</datalist></label>
      ${campo('cantidad', 'Cantidad', '', 'number', 'step="any" min="0" inputmode="decimal" required')}
      ${campo('unidad', 'Unidad', '', 'text', 'placeholder="bulto, galón, m²…" list="listaUnd"')}
      <datalist id="listaUnd">${['bulto', 'galón', 'cuñete', 'm²', 'm³', 'ml', 'und', 'kg', 'caja', 'lámina', 'rollo', 'viaje'].map((u) => `<option value="${u}">`).join('')}</datalist>
      <button class="btn primario">Guardar</button>
    </form>
  </div>
  <div class="tarjeta">
    <h3>Resumen</h3>
    ${Object.keys(res).length ? `<div class="tabla-scroll"><table class="tabla"><thead><tr><th>Material</th><th>Llevado</th><th>Sobró</th><th>Gastado</th></tr></thead><tbody>
      ${Object.values(res).sort((a, b) => a.material.localeCompare(b.material)).map((r) => `<tr><td>${esc(r.material)}</td><td>${fmt(r.llevado)} ${esc(r.unidad)}</td><td>${fmt(r.sobrante)} ${esc(r.unidad)}</td><td><b>${fmt(r.llevado - r.sobrante)} ${esc(r.unidad)}</b></td></tr>`).join('')}
    </tbody></table></div>` : '<p class="tenue">Todavía no hay materiales registrados.</p>'}
  </div>
  ${movs.length ? `<details class="tarjeta"><summary>Historial (${movs.length})</summary><table class="tabla"><tbody>
    ${movs.map((m) => `<tr><td>${fCorta(m.fecha)}</td><td>${m.tipo === 'llevado' ? '🚚' : '↩️'} ${esc(m.material)}</td><td>${fmt(m.cantidad)} ${esc(m.unidad)}</td><td class="tenue">${esc(m.por || '')}</td><td><button class="btn-x" data-accion="borrarMat" data-id="${m.id}">✕</button></td></tr>`).join('')}
  </tbody></table></details>` : ''}`;
}
let tipoMat = 'llevado';
document.addEventListener('click', (e) => {
  const b = e.target.closest('#tipoMat button'); if (!b) return;
  tipoMat = b.dataset.t; b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('activo', x === b));
});
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'formMaterial') return;
  e.preventDefault();
  const o = obraPor(ctx.ruta[1]); const d = Object.fromEntries(new FormData(e.target));
  await db().set('materiales/' + db().nuevoId(), { obraId: o.id, tipo: tipoMat, fecha: d.fecha, material: d.material.trim(), cantidad: Number(d.cantidad), unidad: d.unidad.trim(), por: usuario(), creado: new Date().toISOString() }, false);
  aviso('Material registrado ✓');
});
acciones.borrarMat = async (b) => { if (await confirmar('Borrar este registro de material.')) db().del('materiales/' + b.dataset.id); };

// ---------- Personal de la obra (asistencia del día) ----------
let fechaPersonal = hoy();
function tabPersonalObra(o) {
  const trab = S.trabajadores.filter((t) => t.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const delDia = Object.fromEntries(S.asistencia.filter((a) => a.fecha === fechaPersonal).map((a) => [a.trabajadorId, a]));
  const aqui = trab.filter((t) => delDia[t.id]?.obraId === o.id);
  const lunes = sumarDias(fechaPersonal, -((new Date(fechaPersonal + 'T12:00').getDay() + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, k) => sumarDias(lunes, k));
  return `
  <div class="barra-fecha"><label>Día <input type="date" value="${fechaPersonal}" data-cambio="fechaPersonal"></label>
    <span class="tenue"><b>${aqui.length}</b> trabajador${aqui.length === 1 ? '' : 'es'} en esta obra ese día</span></div>
  ${!trab.length ? `<div class="vacio">Primero crea los perfiles de los trabajadores en <a href="#/personal">👷 Personal</a>.</div>` : `
  <p class="ayuda">Toca a cada persona para marcar que trabajó aquí ese día. Si estaba en otra obra, se pasa a esta.</p>
  <div class="personas">${trab.map((t) => {
    const a = delDia[t.id]; const otra = a && a.obraId !== o.id ? obraPor(a.obraId) : null;
    return `<button class="persona ${a?.obraId === o.id ? 'activo' : ''}" data-accion="marcarAsistencia" data-t="${t.id}">
      ${t.foto ? `<img src="${t.foto}" alt="">` : `<span class="avatar">${esc(t.nombre[0] || '?')}</span>`}
      <span><b>${esc(t.nombre)}</b><small>${esc(t.oficio || '')}${otra ? ` · <i>en ${esc(nombreCorto(otra))}</i>` : ''}</small></span>
      <span class="check">${a?.obraId === o.id ? '✓' : ''}</span></button>`;
  }).join('')}</div>
  <h3>Semana del ${fCorta(lunes)}</h3>
  <div class="tabla-scroll"><table class="tabla semana"><thead><tr><th>Trabajador</th>${dias.map((d) => `<th>${diaSemana(d)}<br><small>${fCorta(d)}</small></th>`).join('')}<th>Días</th></tr></thead><tbody>
    ${trab.map((t) => { let n = 0; const celdas = dias.map((d) => { const a = S.asistencia.find((x) => x.id === `${d}_${t.id}`); const si = a?.obraId === o.id; if (si) n++; return `<td class="${si ? 'si' : a ? 'otra' : ''}">${si ? '●' : a ? '○' : ''}</td>`; }).join(''); return n || dias.some((d) => S.asistencia.find((x) => x.id === `${d}_${t.id}` && x.obraId === o.id)) ? `<tr><td>${esc(t.nombre)}</td>${celdas}<td><b>${n}</b></td></tr>` : ''; }).join('')}
  </tbody></table></div><p class="tenue">● trabajó aquí · ○ estuvo en otra obra</p>`}`;
}
acciones.fechaPersonal = (inp) => { fechaPersonal = inp.value || hoy(); render(); };
acciones.marcarAsistencia = async (b) => {
  const o = obraPor(ctx.ruta[1]); const id = `${fechaPersonal}_${b.dataset.t}`;
  const a = S.asistencia.find((x) => x.id === id);
  if (a?.obraId === o.id) await db().del('asistencia/' + id);
  else await db().set('asistencia/' + id, { fecha: fechaPersonal, trabajadorId: b.dataset.t, obraId: o.id, por: usuario() }, false);
};

// ---------- Datos de la obra ----------
function tabDatos(o) {
  return `
  <div class="tarjeta">
    <form id="formDatosObra" class="rejilla-form">
      ${campo('nombre', 'Nombre de la obra', o.nombre, 'text', 'required')}
      ${campo('corto', 'Nombre corto', o.corto || '', 'text', 'maxlength="24"')}
      ${campo('cliente', 'Cliente', o.cliente)}
      ${campo('direccion', 'Dirección', o.direccion)}
      ${campo('cotizacion', 'Cotización N.º', o.cotizacion)}
      ${campo('contactoCliente', 'Quien recibe por el cliente', o.contactoCliente || '')}
      <label class="campo ancho"><span>Alcance</span><textarea name="alcance" rows="2">${esc(o.alcance || '')}</textarea></label>
      <div class="fila-botones ancho"><button class="btn primario">Guardar datos</button></div>
    </form>
  </div>
  <div class="tarjeta">
    <h3>Actividades y cantidades</h3>
    <p class="ayuda">Si en obra cambian las cantidades (obra adicional o menor cantidad), corrígelas aquí. El avance ya registrado se conserva.</p>
    ${editorFilas(filasDesde(o.capitulos || [], o.items || []))}
    <div class="fila-botones"><button class="btn primario" data-accion="guardarItems">Guardar actividades</button></div>
  </div>
  <div class="tarjeta">
    <h3>Estado</h3>
    <div class="fila-botones izq">
      ${o.estado === 'terminada' ? '<button class="btn" data-accion="estadoObra" data-e="activa">↩️ Volver a activa</button>' : '<button class="btn" data-accion="estadoObra" data-e="terminada">🏁 Marcar como terminada</button>'}
      <button class="btn peligro" data-accion="borrarObra">🗑️ Borrar obra</button>
    </div>
  </div>`;
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'formDatosObra') return;
  e.preventDefault();
  await db().set('obras/' + ctx.ruta[1], Object.fromEntries(new FormData(e.target))); aviso('Guardado ✓');
});
acciones.guardarItems = async () => {
  const o = obraPor(ctx.ruta[1]); const { capitulos, items } = leerEditor();
  for (const it of items) { const prev = o.items.find((x) => x.id === it.id); if (prev) { it.valor = prev.valor || 0; } if (!it.inicio) { it.inicio = o.inicio; it.fin = o.inicio; } }
  await db().set('obras/' + o.id, { capitulos, items }); aviso('Actividades guardadas ✓');
};
acciones.estadoObra = async (b) => {
  const o = obraPor(ctx.ruta[1]);
  if (b.dataset.e === 'terminada') {
    const h = S.herramientas.filter((x) => x.obraId === o.id);
    if (h.length && !await confirmar(`Todavía hay ${h.length} herramienta(s) cargadas a esta obra. Al terminarla pasan a Bodega.`, 'Sí, terminar')) return;
    for (const x of h) await db().set('herramientas/' + x.id, { obraId: null, historial: [...(x.historial || []), { fecha: hoy(), de: o.id, a: null, por: usuario() }] });
  }
  await db().set('obras/' + o.id, { estado: b.dataset.e }); aviso('Listo ✓');
};
acciones.borrarObra = async () => {
  const o = obraPor(ctx.ruta[1]);
  if (!await confirmar(`Se borra «${o.nombre}» con todo su avance, fotos, materiales y actas. No se puede deshacer.`, 'Sí, borrar todo')) return;
  for (const c of ['avances', 'materiales', 'actas']) for (const x of S[c].filter((y) => y.obraId === o.id)) await db().del(`${c}/${x.id}`);
  for (const f of await db().getWhere('fotos', 'obraId', o.id)) await db().del('fotos/' + f.id);
  for (const x of S.asistencia.filter((y) => y.obraId === o.id)) await db().del('asistencia/' + x.id);
  for (const x of S.herramientas.filter((y) => y.obraId === o.id)) await db().set('herramientas/' + x.id, { obraId: null });
  await db().del('obras/' + o.id); ir('obras'); aviso('Obra borrada');
};
