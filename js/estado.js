// Estado compartido de la app y cálculos de avance / cronograma.
export const S = {
  empresa: null, equipo: null,
  obras: [], avances: [], herramientas: [], trabajadores: [], asistencia: [], materiales: [], actas: [],
  fotos: {}, // obraId -> [fotos]
};
export const ctx = { db: null, render: () => {}, ruta: [] };

// ---------- utilidades ----------
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (n, dec = 2) => (Number.isFinite(n) ? n : 0).toLocaleString('es-CO', { maximumFractionDigits: dec });
export const pct = (x) => `${fmt((x || 0) * 100, 0)} %`;
export const pesos = (n) => '$' + Math.round(n || 0).toLocaleString('es-CO');
export const hoy = () => fechaISO(new Date());
export function fechaISO(d) { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
export const aFecha = (s) => new Date(s + 'T12:00:00');
export const sumarDias = (s, n) => { const d = aFecha(s); d.setDate(d.getDate() + n); return fechaISO(d); };
export const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 86400000);
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const fCorta = (s) => { if (!s) return '—'; const d = aFecha(s); return `${d.getDate()} ${MESES[d.getMonth()]}`; };
export const fLarga = (s) => { if (!s) return '—'; const d = aFecha(s); return `${d.getDate()} de ${MESES_L[d.getMonth()]} de ${d.getFullYear()}`; };
export const diaSemana = (s) => DIAS[aFecha(s).getDay()];
export const lunesDe = (s) => { const d = aFecha(s); const k = (d.getDay() + 6) % 7; return sumarDias(s, -k); };

// ---------- avance ----------
export const avancesDe = (obraId) => S.avances.filter((a) => a.obraId === obraId);
export function ejecutado(obraId, itemId, hasta = null, desde = null) {
  let t = 0;
  for (const a of S.avances) {
    if (a.obraId !== obraId || a.itemId !== itemId) continue;
    if (hasta && a.fecha > hasta) continue;
    if (desde && a.fecha < desde) continue;
    t += Number(a.cantidad) || 0;
  }
  return t;
}

// Peso de cada ítem: su valor si la cotización lo trae; si no, el valor del capítulo repartido
// entre sus ítems; si no hay valores, todos pesan igual.
export function pesos_(obra) {
  const items = obra.items || [];
  const out = {};
  if (items.some((i) => i.valor > 0)) { items.forEach((i) => out[i.id] = i.valor || 0); }
  else if ((obra.capitulos || []).some((c) => c.valor > 0)) {
    for (const c of obra.capitulos) {
      const del = items.filter((i) => i.cap === c.codigo);
      del.forEach((i) => out[i.id] = (c.valor || 0) / (del.length || 1));
    }
    items.forEach((i) => { if (out[i.id] === undefined) out[i.id] = 0; });
  } else items.forEach((i) => out[i.id] = 1);
  const tot = Object.values(out).reduce((a, b) => a + b, 0) || 1;
  for (const k in out) out[k] /= tot;
  return out;
}

export function fracProgramada(item, fecha) {
  if (!item.inicio || !item.fin) return 0;
  if (fecha < item.inicio) return 0;
  if (fecha >= item.fin) return 1;
  return (diasEntre(item.inicio, fecha) + 1) / (diasEntre(item.inicio, item.fin) + 1);
}
export const fracReal = (obra, item, fecha = null) => item.cant > 0 ? Math.min(1, ejecutado(obra.id, item.id, fecha) / item.cant) : 0;

export function resumenObra(obra, fecha = hoy()) {
  const w = pesos_(obra);
  let real = 0, prog = 0;
  for (const i of obra.items || []) { real += w[i.id] * fracReal(obra, i, fecha); prog += w[i.id] * fracProgramada(i, fecha); }
  const cumplimiento = prog > 0 ? real / prog : null;
  let estado = 'sin-iniciar';
  if (real >= 0.999) estado = 'terminada';
  else if (prog === 0) estado = real > 0 ? 'adelantada' : 'sin-iniciar';
  else if (real >= prog - 0.03) estado = real > prog + 0.03 ? 'adelantada' : 'al-dia';
  else estado = real >= prog - 0.10 ? 'leve' : 'atrasada';
  return { real, prog, cumplimiento, estado, pesos: w };
}
export const ESTADOS = {
  'sin-iniciar': ['Sin iniciar', 'gris'], 'al-dia': ['Al día', 'verde'], adelantada: ['Adelantada', 'verde'],
  leve: ['Leve atraso', 'ambar'], atrasada: ['Atrasada', 'rojo'], terminada: ['Terminada', 'verde'],
};

// Reparte el plazo entre capítulos (en orden, según su peso) y pone fechas a cada ítem.
export function cronogramaAutomatico(obra) {
  const w = pesos_(obra);
  const caps = obra.capitulos?.length ? obra.capitulos : [{ codigo: '_' }];
  const plazo = Math.max(1, Number(obra.plazoDias) || 30);
  const pesoCap = caps.map((c) => (obra.items || []).filter((i) => i.cap === c.codigo || c.codigo === '_').reduce((a, i) => a + (w[i.id] || 0), 0));
  let cursor = 0; const items = obra.items.map((i) => ({ ...i }));
  caps.forEach((c, k) => {
    let dur = Math.max(1, Math.round(plazo * pesoCap[k]));
    if (k === caps.length - 1) dur = Math.max(1, plazo - cursor);
    if (cursor + dur > plazo) dur = Math.max(1, plazo - cursor);
    const ini = sumarDias(obra.inicio, Math.min(cursor, plazo - 1));
    const fin = sumarDias(ini, dur - 1);
    items.forEach((i) => { if (i.cap === c.codigo || c.codigo === '_') { i.inicio = ini; i.fin = fin; } });
    cursor += dur;
  });
  return items;
}

export const finObra = (obra) => (obra.items || []).reduce((m, i) => (i.fin && i.fin > m ? i.fin : m), obra.inicio || hoy());

// ---------- fotos ----------
export function comprimirImagen(archivo, max = 1400, calidad = 0.72) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', calidad));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No pude abrir esa imagen.')); };
    img.src = url;
  });
}

// Empareja fotos de antes y después por actividad y zona.
export function paresAntesDespues(fotos) {
  const grupos = {};
  for (const f of fotos) {
    const k = (f.itemId || '') + '|' + (f.zona || '').trim().toLowerCase();
    (grupos[k] ||= []).push(f);
  }
  const pares = [];
  for (const k in grupos) {
    const g = grupos[k].sort((a, b) => (a.fecha + (a.creado || '')).localeCompare(b.fecha + (b.creado || '')));
    const antes = g.filter((f) => f.momento === 'antes');
    const despues = g.filter((f) => f.momento === 'despues');
    const durante = g.filter((f) => f.momento === 'durante');
    if (!antes.length && !despues.length) continue;
    const n = Math.max(antes.length, despues.length);
    for (let i = 0; i < n; i++) pares.push({ clave: k + '|' + i, itemId: g[0].itemId, zona: g[0].zona, antes: antes[i] || null, despues: despues[i] || null, durante });
  }
  return pares;
}

// ---------- ventanas ----------
export function abrirModal(html, { ancho = '' } = {}) {
  const m = document.getElementById('modal');
  m.innerHTML = `<div class="modal-fondo" data-cerrar></div><div class="modal-caja ${ancho}" role="dialog">${html}</div>`;
  m.classList.add('abierto');
  m.querySelector('.modal-fondo').onclick = cerrarModal;
  m.querySelectorAll('[data-cerrar-btn]').forEach((b) => b.onclick = cerrarModal);
  const primero = m.querySelector('input[autofocus],select[autofocus]'); if (primero) setTimeout(() => primero.focus(), 50);
  return m.querySelector('.modal-caja');
}
export function cerrarModal() { const m = document.getElementById('modal'); m.classList.remove('abierto'); m.innerHTML = ''; }
export function aviso(texto, tipo = '') {
  const t = document.createElement('div'); t.className = 'aviso ' + tipo; t.textContent = texto;
  document.body.appendChild(t); setTimeout(() => t.classList.add('ver'), 10);
  setTimeout(() => { t.classList.remove('ver'); setTimeout(() => t.remove(), 300); }, 2600);
}
export function confirmar(texto, boton = 'Sí, borrar') {
  return new Promise((ok) => {
    const c = abrirModal(`<h3>¿Seguro?</h3><p>${esc(texto)}</p><div class="fila-botones"><button class="btn" data-no>Cancelar</button><button class="btn peligro" data-si>${esc(boton)}</button></div>`);
    c.querySelector('[data-no]').onclick = () => { cerrarModal(); ok(false); };
    c.querySelector('[data-si]').onclick = () => { cerrarModal(); ok(true); };
  });
}

// Panel de firma con el dedo, lápiz o mouse.
export function panelFirma(canvas) {
  const ctx2 = canvas.getContext('2d');
  const ajustar = () => {
    const r = canvas.getBoundingClientRect(); const k = window.devicePixelRatio || 1;
    canvas.width = r.width * k; canvas.height = r.height * k; ctx2.scale(k, k);
    ctx2.lineWidth = 2.4; ctx2.lineCap = 'round'; ctx2.lineJoin = 'round'; ctx2.strokeStyle = '#1B2A4A';
  };
  ajustar();
  let dibujando = false, vacio = true, ult = null;
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => { dibujando = true; vacio = false; ult = pos(e); canvas.setPointerCapture(e.pointerId); ctx2.beginPath(); ctx2.arc(ult[0], ult[1], 1, 0, 7); ctx2.fill(); });
  canvas.addEventListener('pointermove', (e) => { if (!dibujando) return; const p = pos(e); ctx2.beginPath(); ctx2.moveTo(...ult); ctx2.lineTo(...p); ctx2.stroke(); ult = p; });
  const fin = () => { dibujando = false; };
  canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin);
  return {
    limpiar() { ctx2.clearRect(0, 0, canvas.width, canvas.height); vacio = true; },
    vacio: () => vacio,
    imagen() { return canvas.toDataURL('image/png'); },
  };
}

export function descargar(nombre, contenido, tipo = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function imprimir(html, titulo = 'Documento') {
  const z = document.getElementById('impresion');
  z.innerHTML = html;
  const anterior = document.title; document.title = titulo;
  document.body.classList.add('imprimiendo');
  const imgs = [...z.querySelectorAll('img')].filter((i) => !i.complete);
  Promise.all(imgs.map((i) => new Promise((ok) => { i.onload = i.onerror = ok; }))).then(() => {
    setTimeout(() => {
      const limpiar = () => { document.body.classList.remove('imprimiendo'); document.title = anterior; };
      window.addEventListener('afterprint', limpiar, { once: true });
      window.print();
    }, 150);
  });
}

// ---------- piezas compartidas entre pantallas ----------
export const acciones = {};
export function ir(...partes) { location.hash = '#/' + partes.map(encodeURIComponent).join('/'); }
const EMPRESA_INICIAL = {
  nombre: 'CIVILTEC', descriptor: 'Mantenimiento locativo | Obra civil | Remodelación',
  nit: '', telefono: '', correo: '', ciudad: 'Manizales', firmante: '', cargo: 'Contratista', logo: null,
};
export const empresa = () => ({ ...EMPRESA_INICIAL, ...Object.fromEntries(Object.entries(S.empresa || {}).filter(([, v]) => v !== '' && v != null)) });
export const logoPapel = () => empresa().logo || 'img/logo-oscuro.png';
export function campo(nombre, etiqueta, valor = '', tipo = 'text', extra = '') {
  return `<label class="campo"><span>${esc(etiqueta)}</span><input type="${tipo}" name="${nombre}" value="${esc(valor ?? '')}" ${extra}></label>`;
}
export const render = () => ctx.render();
