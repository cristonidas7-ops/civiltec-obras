// Herramientas: tablero con cuadros por obra; se arrastran de un cuadro a otro.
import { S, ctx, esc, hoy, fCorta, aviso, abrirModal, cerrarModal, confirmar, comprimirImagen, acciones, render } from './estado.js';
import { ICONOS, iconoHTML } from './iconos.js';
import { obrasActivas, obraPor, nombreCorto } from './obras.js';

const db = () => ctx.db;
const usuario = () => ctx.db.usuario().nombre;
let filtro = '';
const ESTADOS_H = { buena: 'Buena', regular: 'Regular', reparacion: 'En reparación', perdida: 'Perdida' };

const dibujo = (h) => h.foto ? `<img src="${h.foto}" alt="" draggable="false">` : iconoHTML(h.tipo);
function ficha(h) {
  return `<div class="herr ${h.estado && h.estado !== 'buena' ? 'estado-' + h.estado : ''}" data-herr="${h.id}" tabindex="0" title="${esc(h.nombre)}">
    <div class="herr-dib">${dibujo(h)}</div>
    <div class="herr-txt"><b>${esc(h.nombre)}</b>${h.codigo ? `<small>${esc(h.codigo)}</small>` : ''}</div></div>`;
}

export function vistaHerramientas() {
  const q = filtro.trim().toLowerCase();
  const visibles = S.herramientas.filter((h) => !q || [h.nombre, h.codigo, h.referencia, ICONOS[h.tipo]?.nombre].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  const cuadro = (id, titulo, sub, clase = '') => {
    const lista = visibles.filter((h) => (h.obraId || null) === id || (id === null && h.obraId && !obraPor(h.obraId)));
    return `<section class="cuadro ${clase}" data-destino="${id ?? ''}">
      <header><div><h3>${esc(titulo)}</h3><small>${esc(sub)}</small></div><span class="chip">${lista.length}</span></header>
      <div class="cuadro-fichas">${lista.map(ficha).join('') || '<p class="tenue suelta">Arrastra aquí</p>'}</div></section>`;
  };
  return `
  <div class="titulo-vista"><h1>Herramientas</h1><button class="btn primario" data-accion="nuevaHerr">＋ Herramienta</button></div>
  <div class="fila-form"><input type="search" id="buscaHerr" placeholder="🔎 Buscar por nombre o código" value="${esc(filtro)}"></div>
  <p class="ayuda">Mantén pulsada una herramienta y arrástrala al cuadro de la obra donde quedó. Tócala para ver sus datos o su historial.</p>
  <div class="tablero">
    ${cuadro(null, '🏠 Bodega', 'Sin obra asignada', 'bodega')}
    ${obrasActivas().map((o) => cuadro(o.id, nombreCorto(o), o.cliente || '')).join('')}
  </div>`;
}
document.addEventListener('input', (e) => { if (e.target.id === 'buscaHerr') { filtro = e.target.value; render(); } });

async function mover(h, destino) {
  if ((h.obraId || null) === destino) return;
  await db().set('herramientas/' + h.id, { obraId: destino, historial: [...(h.historial || []), { fecha: hoy(), de: h.obraId || null, a: destino, por: usuario() }] });
  aviso(`${h.nombre} → ${destino ? nombreCorto(obraPor(destino)) : 'Bodega'} ✓`);
}

// ---------- Arrastrar (dedo, lápiz o mouse) ----------
let drag = null;
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.herr'); if (!el || e.button > 0) return;
  const h = S.herramientas.find((x) => x.id === el.dataset.herr); if (!h) return;
  const t = { el, h, x0: e.clientX, y0: e.clientY, id: e.pointerId, tactil: e.pointerType !== 'mouse', activo: false, timer: null };
  drag = t;
  if (t.tactil) t.timer = setTimeout(() => { if (drag === t) empezar(t, e.clientX, e.clientY); }, 280);
});
function empezar(t, x, y) {
  t.activo = true;
  navigator.vibrate?.(25);
  const r = t.el.getBoundingClientRect();
  t.fantasma = t.el.cloneNode(true); t.fantasma.classList.add('fantasma');
  t.fantasma.style.width = r.width + 'px'; t.dx = x - r.left; t.dy = y - r.top;
  document.body.appendChild(t.fantasma); t.el.classList.add('arrastrando');
  moverFantasma(t, x, y);
}
function moverFantasma(t, x, y) {
  t.fantasma.style.transform = `translate(${x - t.dx}px, ${y - t.dy}px) rotate(-3deg)`;
  t.fantasma.style.visibility = 'hidden';
  const debajo = document.elementFromPoint(x, y)?.closest('.cuadro');
  t.fantasma.style.visibility = '';
  document.querySelectorAll('.cuadro.sobre').forEach((c) => c !== debajo && c.classList.remove('sobre'));
  debajo?.classList.add('sobre'); t.sobre = debajo;
  // Desplaza la pantalla si se acerca al borde.
  if (y < 70) window.scrollBy(0, -12); else if (y > innerHeight - 70) window.scrollBy(0, 12);
}
document.addEventListener('pointermove', (e) => {
  const t = drag; if (!t || e.pointerId !== t.id) return;
  const lejos = Math.hypot(e.clientX - t.x0, e.clientY - t.y0) > 8;
  if (!t.activo) {
    if (t.tactil) { if (lejos) { clearTimeout(t.timer); drag = null; } return; } // era desplazar la pantalla
    if (lejos) empezar(t, e.clientX, e.clientY); else return;
  }
  moverFantasma(t, e.clientX, e.clientY);
});
// Mientras se arrastra con el dedo, la pantalla no se desplaza.
document.addEventListener('touchmove', (e) => { if (drag?.activo) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.herr')) e.preventDefault(); });
function terminar(e, cancelado) {
  const t = drag; if (!t || e.pointerId !== t.id) return;
  clearTimeout(t.timer); drag = null;
  if (!t.activo) { if (!cancelado && Math.hypot(e.clientX - t.x0, e.clientY - t.y0) < 8) detalle(t.h); return; }
  t.fantasma.remove(); t.el.classList.remove('arrastrando');
  document.querySelectorAll('.cuadro.sobre').forEach((c) => c.classList.remove('sobre'));
  if (!cancelado && t.sobre) mover(t.h, t.sobre.dataset.destino || null);
}
document.addEventListener('pointerup', (e) => terminar(e, false));
document.addEventListener('pointercancel', (e) => { if (drag?.activo) return; terminar(e, true); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.classList?.contains('herr')) detalle(S.herramientas.find((x) => x.id === e.target.dataset.herr)); });

// ---------- Crear / editar ----------
acciones.nuevaHerr = () => formulario({ tipo: 'pulidora', estado: 'buena', obraId: null });
function formulario(h) {
  let tipo = h.tipo || 'otra', foto = h.foto || null;
  const c = abrirModal(`
    <h2>${h.id ? 'Editar herramienta' : 'Nueva herramienta'}</h2>
    <div class="campo"><span>Dibujo</span><div class="catalogo" id="catalogo">${Object.entries(ICONOS).map(([k, v]) => `<button type="button" data-tipo="${k}" title="${v.nombre}">${v.svg}<small>${v.nombre}</small></button>`).join('')}</div></div>
    <div class="campo"><span>Foto real (opcional, reemplaza el dibujo)</span>
      <div class="fila-form"><div class="herr-dib grande" id="vistaFoto"></div>
      <label class="btn">📷 Foto<input type="file" accept="image/*" capture="environment" hidden id="fotoHerr"></label>
      <button type="button" class="btn" id="quitarFoto">Usar dibujo</button></div></div>
    <form id="formHerr" class="rejilla-form">
      <label class="campo"><span>Nombre</span><input name="nombre" required value="${esc(h.nombre || '')}" placeholder="Ej: Pulidora DeWalt"></label>
      <label class="campo"><span>Código de inventario</span><input name="codigo" value="${esc(h.codigo || '')}" placeholder="Ej: HT-001"></label>
      <label class="campo"><span>Marca / referencia</span><input name="referencia" value="${esc(h.referencia || '')}"></label>
      <label class="campo"><span>Serial</span><input name="serial" value="${esc(h.serial || '')}"></label>
      <label class="campo"><span>Estado</span><select name="estado">${Object.entries(ESTADOS_H).map(([k, v]) => `<option value="${k}" ${h.estado === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      ${h.id ? '' : `<label class="campo"><span>¿Dónde está?</span><select name="obraId"><option value="">🏠 Bodega</option>${obrasActivas().map((o) => `<option value="${o.id}">${esc(nombreCorto(o))}</option>`).join('')}</select></label>`}
      <label class="campo ancho"><span>Notas</span><input name="notas" value="${esc(h.notas || '')}"></label>
    </form>
    <div class="fila-botones">${h.id ? '<button class="btn peligro" id="borrarHerr">Borrar</button>' : ''}<button class="btn" data-cerrar-btn>Cancelar</button><button class="btn primario" id="guardarHerr">Guardar</button></div>`, { ancho: 'ancha' });
  const nombreInp = c.querySelector('[name=nombre]');
  const pintar = () => {
    c.querySelectorAll('#catalogo button').forEach((b) => b.classList.toggle('activo', b.dataset.tipo === tipo));
    c.querySelector('#vistaFoto').innerHTML = foto ? `<img src="${foto}" alt="">` : ICONOS[tipo].svg;
  };
  c.querySelectorAll('#catalogo button').forEach((b) => b.onclick = () => {
    const antes = ICONOS[tipo].nombre; tipo = b.dataset.tipo;
    if (!nombreInp.value || nombreInp.value === antes) nombreInp.value = ICONOS[tipo].nombre;
    pintar();
  });
  c.querySelector('#fotoHerr').onchange = async (e) => { const f = e.target.files[0]; if (f) { foto = await comprimirImagen(f, 500, 0.75); pintar(); } };
  c.querySelector('#quitarFoto').onclick = () => { foto = null; pintar(); };
  if (!h.id && !nombreInp.value) nombreInp.value = ICONOS[tipo].nombre;
  pintar();
  c.querySelector('#guardarHerr').onclick = async () => {
    const f = c.querySelector('#formHerr'); if (!f.reportValidity()) return;
    const d = Object.fromEntries(new FormData(f));
    const datos = { ...d, tipo, foto };
    if (!h.id) { datos.obraId = d.obraId || null; datos.historial = [{ fecha: hoy(), de: null, a: datos.obraId, por: usuario(), nota: 'Creada' }]; datos.creada = new Date().toISOString(); }
    await db().set('herramientas/' + (h.id || db().nuevoId()), datos);
    cerrarModal(); aviso('Guardada ✓');
  };
  c.querySelector('#borrarHerr')?.addEventListener('click', async () => { if (await confirmar(`Borrar «${h.nombre}» del inventario.`)) { await db().del('herramientas/' + h.id); aviso('Borrada'); } });
}

function detalle(h) {
  if (!h) return;
  const lugar = (id) => id ? (obraPor(id) ? nombreCorto(obraPor(id)) : 'Obra borrada') : 'Bodega';
  const c = abrirModal(`
    <div class="herr-detalle"><div class="herr-dib grande">${dibujo(h)}</div>
      <div><h2>${esc(h.nombre)}</h2>
      <p>${h.codigo ? `Código <b>${esc(h.codigo)}</b> · ` : ''}${esc(h.referencia || '')}${h.serial ? ' · Serial ' + esc(h.serial) : ''}</p>
      <p>Estado: <b>${ESTADOS_H[h.estado] || 'Buena'}</b> · Está en: <b>${esc(lugar(h.obraId))}</b></p>${h.notas ? `<p class="tenue">${esc(h.notas)}</p>` : ''}</div></div>
    <h3>Mover a</h3>
    <div class="fila-botones izq">${[null, ...obrasActivas().map((o) => o.id)].filter((id) => id !== (h.obraId || null)).map((id) => `<button class="btn chico" data-mover="${id ?? ''}">${esc(lugar(id))}</button>`).join('')}</div>
    <h3>Historial</h3>
    <ul class="historial">${[...(h.historial || [])].reverse().map((x) => `<li><b>${fCorta(x.fecha)}</b> ${x.nota ? esc(x.nota) + ' en ' + esc(lugar(x.a)) : `${esc(lugar(x.de))} → ${esc(lugar(x.a))}`} <span class="tenue">· ${esc(x.por || '')}</span></li>`).join('') || '<li class="tenue">Sin movimientos</li>'}</ul>
    <div class="fila-botones"><button class="btn" id="editarHerr">✏️ Editar</button><button class="btn" data-cerrar-btn>Cerrar</button></div>`);
  c.querySelectorAll('[data-mover]').forEach((b) => b.onclick = () => { cerrarModal(); mover(h, b.dataset.mover || null); });
  c.querySelector('#editarHerr').onclick = () => formulario(h);
}
