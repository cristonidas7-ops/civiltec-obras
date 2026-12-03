// Actas de entrega: cantidades ejecutadas, fotos antes/después y firmas.
import {
  S, ctx, esc, fmt, pct, hoy, fLarga, fCorta, aviso, abrirModal, cerrarModal, confirmar, ejecutado, paresAntesDespues,
  panelFirma, imprimir, acciones, empresa, logoPapel, campo,
} from './estado.js';
import { obraPor } from './obras.js';

const db = () => ctx.db;
const usuario = () => ctx.db.usuario().nombre;
const actasDe = (obraId) => S.actas.filter((a) => a.obraId === obraId).sort((a, b) => (a.numero || 0) - (b.numero || 0));

export function tabActas(o) {
  const lista = actasDe(o.id);
  return `
  <div class="fila-botones izq"><button class="btn primario" data-accion="nuevaActa">＋ Nueva acta de entrega</button></div>
  <p class="ayuda">El acta toma las cantidades ejecutadas, pone las fotos de antes y después lado a lado y se firma aquí mismo con el dedo. Luego la imprimes o la guardas en PDF.</p>
  ${lista.length ? `<div class="lista-actas">${lista.map((a) => {
    const firmada = a.firmas?.empresa && a.firmas?.cliente;
    return `<div class="tarjeta acta-fila">
      <div><h3>Acta N.º ${a.numero} · ${a.tipo === 'final' ? 'Entrega final' : 'Entrega parcial'}</h3>
      <p class="tenue">${fLarga(a.fecha)} · ${a.items.length} actividades · ${a.fotos?.length || 0} pares de fotos</p></div>
      <span class="chip ${firmada ? 'verde' : 'ambar'}">${firmada ? 'Firmada' : 'Falta firmar'}</span>
      <div class="fila-botones izq">
        <button class="btn primario chico" data-accion="firmarActa" data-id="${a.id}">✍️ ${firmada ? 'Ver firmas' : 'Firmar'}</button>
        <button class="btn chico" data-accion="imprimirActa" data-id="${a.id}">🖨️ Imprimir / PDF</button>
        <button class="btn chico" data-accion="borrarActa" data-id="${a.id}">🗑️</button>
      </div></div>`;
  }).join('')}</div>` : '<div class="vacio"><div class="ic">✍️</div>Todavía no hay actas de esta obra.</div>'}`;
}

acciones.nuevaActa = () => {
  const o = obraPor(ctx.ruta[1]);
  const fotos = S.fotos[o.id] || [];
  const pares = paresAntesDespues(fotos);
  const anterior = actasDe(o.id).at(-1);
  const nomItem = (id) => { const i = o.items.find((x) => x.id === id); return i ? `${i.codigo} ${i.desc}` : 'General'; };
  const c = abrirModal(`
    <h2>Nueva acta de entrega</h2>
    <form id="formActa" class="rejilla-form">
      <div class="campo"><span>Tipo</span><div class="segmentos" id="tipoActa"><button type="button" data-t="parcial" class="activo">Parcial</button><button type="button" data-t="final">Final</button></div></div>
      ${campo('fecha', 'Fecha', hoy(), 'date', 'required')}
      ${campo('recibeNombre', 'Recibe por el cliente (nombre)', anterior?.recibe?.nombre || o.contactoCliente || '', 'text', 'required')}
      ${campo('recibeDoc', 'Cédula de quien recibe', anterior?.recibe?.doc || '')}
      ${campo('recibeCargo', 'Cargo de quien recibe', anterior?.recibe?.cargo || '')}
      <label class="campo ancho"><span>Observaciones</span><textarea name="observaciones" rows="3" placeholder="Pendientes, garantías, aclaraciones…"></textarea></label>
    </form>
    <h3>Actividades que se entregan</h3>
    <p class="ayuda">Se marcan las que tienen avance. La cantidad es lo ejecutado a la fecha; puedes corregirla.</p>
    <div class="tabla-scroll"><table class="tabla" id="itemsActa"><thead><tr><th></th><th>Actividad</th><th>Contratado</th><th>Entregado</th></tr></thead><tbody>
      ${o.items.map((i) => { const ej = ejecutado(o.id, i.id); return `<tr data-id="${i.id}"><td><input type="checkbox" ${ej > 0 ? 'checked' : ''}></td><td><b>${esc(i.codigo)}</b> ${esc(i.desc)}</td><td>${fmt(i.cant)} ${esc(i.und)}</td><td><input type="number" step="any" inputmode="decimal" value="${Math.round(ej * 100) / 100}" class="corto"> ${esc(i.und)}</td></tr>`; }).join('')}
    </tbody></table></div>
    <h3>Fotos antes y después</h3>
    ${pares.length ? `<div class="pares">${pares.map((p) => `<label class="par"><input type="checkbox" value="${esc(p.clave)}" ${p.antes && p.despues ? 'checked' : ''}>
      <div class="par-fotos">${p.antes ? `<img src="${p.antes.data}" alt="">` : '<div class="sin">sin foto de antes</div>'}${p.despues ? `<img src="${p.despues.data}" alt="">` : '<div class="sin">sin foto de después</div>'}</div>
      <small>${esc(nomItem(p.itemId))}${p.zona ? ' · ' + esc(p.zona) : ''}</small></label>`).join('')}</div>`
    : '<p class="tenue">No hay fotos marcadas como antes/después. Puedes subirlas en la pestaña 📷 Fotos y luego crear el acta.</p>'}
    <div class="fila-botones"><button class="btn" data-cerrar-btn>Cancelar</button><button class="btn primario" id="crearActa">Crear acta y pasar a firmas</button></div>`, { ancho: 'ancha' });
  let tipo = 'parcial';
  c.querySelectorAll('#tipoActa button').forEach((b) => b.onclick = () => { tipo = b.dataset.t; c.querySelectorAll('#tipoActa button').forEach((x) => x.classList.toggle('activo', x === b)); });
  c.querySelector('#crearActa').onclick = async () => {
    const f = c.querySelector('#formActa'); if (!f.reportValidity()) return;
    const d = Object.fromEntries(new FormData(f));
    const items = [...c.querySelectorAll('#itemsActa tbody tr')].filter((tr) => tr.querySelector('[type=checkbox]').checked).map((tr) => {
      const i = o.items.find((x) => x.id === tr.dataset.id);
      return { itemId: i.id, codigo: i.codigo, desc: i.desc, und: i.und, contratado: i.cant, entregado: Number(tr.querySelector('[type=number]').value) || 0 };
    });
    if (!items.length) return aviso('Marca al menos una actividad.', 'error');
    const elegidos = new Set([...c.querySelectorAll('.pares input:checked')].map((x) => x.value));
    const fotosActa = pares.filter((p) => elegidos.has(p.clave)).map((p) => ({ antes: p.antes?.id || null, despues: p.despues?.id || null, itemId: p.itemId || '', zona: p.zona || '' }));
    const id = db().nuevoId();
    const numero = (actasDe(o.id).reduce((m, a) => Math.max(m, a.numero || 0), 0)) + 1;
    await db().set('actas/' + id, { obraId: o.id, numero, tipo, fecha: d.fecha, recibe: { nombre: d.recibeNombre, doc: d.recibeDoc, cargo: d.recibeCargo },
      observaciones: d.observaciones, items, fotos: fotosActa, firmas: { empresa: null, cliente: null }, creada: new Date().toISOString(), por: usuario() }, false);
    cerrarModal(); aviso(`Acta N.º ${numero} creada ✓`);
    setTimeout(() => firmar(id), 300);
  };
};

acciones.firmarActa = (b) => firmar(b.dataset.id);
function firmar(id) {
  const a = S.actas.find((x) => x.id === id); if (!a) return;
  const em = empresa();
  const caja = (k, titulo, nombre) => `<div class="firma-caja"><h4>${titulo}</h4>
    ${a.firmas?.[k] ? `<img src="${a.firmas[k]}" alt="Firma"><p>${esc(nombre)}</p><button class="btn chico" data-rehacer="${k}">Volver a firmar</button>`
      : `<canvas data-pad="${k}"></canvas><p>${esc(nombre)}</p><div class="fila-botones"><button class="btn chico" data-limpiar="${k}">Borrar</button><button class="btn primario chico" data-guardar="${k}">Guardar firma</button></div>`}</div>`;
  const c = abrirModal(`<h2>Firmas · Acta N.º ${a.numero}</h2>
    <p class="ayuda">Firma con el dedo o con el lápiz de la tablet dentro del recuadro.</p>
    <div class="firmas">${caja('empresa', 'Entrega: ' + esc(em.nombre), em.firmante || usuario())}${caja('cliente', 'Recibe: cliente', a.recibe?.nombre || '')}</div>
    <div class="fila-botones"><button class="btn" data-cerrar-btn>Cerrar</button><button class="btn primario" id="imprimirDesdeFirma">🖨️ Imprimir / PDF</button></div>`, { ancho: 'ancha' });
  const pads = {};
  c.querySelectorAll('[data-pad]').forEach((cv) => pads[cv.dataset.pad] = panelFirma(cv));
  c.querySelectorAll('[data-limpiar]').forEach((b) => b.onclick = () => pads[b.dataset.limpiar].limpiar());
  c.querySelectorAll('[data-guardar]').forEach((b) => b.onclick = async () => {
    const k = b.dataset.guardar; if (pads[k].vacio()) return aviso('Primero firma en el recuadro.', 'error');
    await db().set('actas/' + a.id, { firmas: { ...(a.firmas || {}), [k]: pads[k].imagen() }, [`firmadoEl_${k}`]: new Date().toISOString() });
    aviso('Firma guardada ✓'); setTimeout(() => firmar(a.id), 150);
  });
  c.querySelectorAll('[data-rehacer]').forEach((b) => b.onclick = async () => {
    await db().set('actas/' + a.id, { firmas: { ...(a.firmas || {}), [b.dataset.rehacer]: null } }); setTimeout(() => firmar(a.id), 150);
  });
  c.querySelector('#imprimirDesdeFirma').onclick = () => imprimirActa(a.id);
}

acciones.imprimirActa = (b) => imprimirActa(b.dataset.id);
acciones.borrarActa = async (b) => { if (await confirmar('Borrar esta acta con sus firmas.')) db().del('actas/' + b.dataset.id); };

export function cabeceraDoc(titulo, numero, fecha) {
  return `<div class="doc-cabeza"><img src="${esc(empresa().logo || 'img/logo-claro.png')}" alt=""><div><h1>${esc(titulo)}</h1>${numero ? `<b>${esc(numero)}</b>` : ''}<span>${esc(fecha)}</span></div></div>`;
}
export function pieDoc() {
  const em = empresa();
  return `<div class="doc-pie">${esc(em.nombre)} · ${esc(em.descriptor)}${em.telefono ? ' · Tel. ' + esc(em.telefono) : ''}${em.correo ? ' · ' + esc(em.correo) : ''}</div>`;
}

function imprimirActa(id) {
  const a = S.actas.find((x) => x.id === id); const o = obraPor(a.obraId); const em = empresa();
  const fotos = Object.fromEntries((S.fotos[o.id] || []).map((f) => [f.id, f]));
  const nomItem = (itemId) => { const i = o.items.find((x) => x.id === itemId); return i ? `${i.codigo} ${i.desc}` : 'General'; };
  const html = `<div class="doc">
    ${cabeceraDoc('ACTA DE ENTREGA', `N.º ${a.numero} · ${a.tipo === 'final' ? 'Final' : 'Parcial'}`, fLarga(a.fecha))}
    <div class="doc-datos">
      <p><b>Obra:</b> ${esc(o.nombre)}</p><p><b>Cliente:</b> ${esc(o.cliente || '')}</p>
      ${o.direccion ? `<p><b>Dirección:</b> ${esc(o.direccion)}</p>` : ''}${o.cotizacion ? `<p><b>Cotización:</b> N.º ${esc(o.cotizacion)}</p>` : ''}
      <p class="doc-texto">En la fecha, ${esc(em.nombre)} entrega a ${esc(a.recibe?.nombre || 'el cliente')}${a.recibe?.cargo ? ', ' + esc(a.recibe.cargo) : ''}, las actividades que se relacionan a continuación, ejecutadas según la cotización${o.cotizacion ? ' N.º ' + esc(o.cotizacion) : ''}.${a.tipo === 'final' ? ' Con esta acta se hace la entrega final de la obra.' : ''}</p>
    </div>
    <table class="doc-tabla"><thead><tr><th>Ítem</th><th>Descripción</th><th>Und</th><th>Contratado</th><th>Entregado</th><th>%</th></tr></thead><tbody>
      ${a.items.map((i) => `<tr><td>${esc(i.codigo)}</td><td>${esc(i.desc)}</td><td>${esc(i.und)}</td><td class="num">${fmt(i.contratado)}</td><td class="num"><b>${fmt(i.entregado)}</b></td><td class="num">${pct(i.contratado ? i.entregado / i.contratado : 0)}</td></tr>`).join('')}
    </tbody></table>
    ${a.observaciones ? `<h2 class="doc-sub">Observaciones</h2><p class="doc-texto">${esc(a.observaciones).replace(/\n/g, '<br>')}</p>` : ''}
    ${a.fotos?.length ? `<h2 class="doc-sub">Registro fotográfico</h2><div class="doc-pares">${a.fotos.map((p) => `
      <div class="doc-par"><div class="doc-par-tit">${esc(nomItem(p.itemId))}${p.zona ? ' · ' + esc(p.zona) : ''}</div>
        <div class="doc-par-fotos"><figure>${fotos[p.antes] ? `<img src="${fotos[p.antes].data}" alt="">` : '<div class="sin"></div>'}<figcaption>ANTES${fotos[p.antes] ? ' · ' + fCorta(fotos[p.antes].fecha) : ''}</figcaption></figure>
        <figure>${fotos[p.despues] ? `<img src="${fotos[p.despues].data}" alt="">` : '<div class="sin"></div>'}<figcaption>DESPUÉS${fotos[p.despues] ? ' · ' + fCorta(fotos[p.despues].fecha) : ''}</figcaption></figure></div></div>`).join('')}</div>` : ''}
    <div class="doc-firmas">
      <div>${a.firmas?.empresa ? `<img src="${a.firmas.empresa}" alt="">` : '<div class="linea-vacia"></div>'}<p><b>${esc(em.firmante || '')}</b><br>${esc(em.cargo)} · ${esc(em.nombre)}${em.nit ? '<br>NIT ' + esc(em.nit) : ''}</p><small>ENTREGA</small></div>
      <div>${a.firmas?.cliente ? `<img src="${a.firmas.cliente}" alt="">` : '<div class="linea-vacia"></div>'}<p><b>${esc(a.recibe?.nombre || '')}</b>${a.recibe?.doc ? '<br>C.C. ' + esc(a.recibe.doc) : ''}${a.recibe?.cargo ? '<br>' + esc(a.recibe.cargo) : ''}</p><small>RECIBE</small></div>
    </div>
    ${pieDoc()}
  </div>`;
  imprimir(html, `Acta ${a.numero} - ${o.nombre}`);
}
