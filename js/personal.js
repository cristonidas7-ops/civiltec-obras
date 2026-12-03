// Personal: perfiles de trabajadores y la semana (qué día estuvo cada uno en qué obra).
import { S, ctx, esc, hoy, fCorta, sumarDias, diaSemana, lunesDe, aviso, abrirModal, cerrarModal, confirmar, comprimirImagen, acciones, render } from './estado.js';
import { obrasActivas, obraPor, nombreCorto } from './obras.js';

const db = () => ctx.db;
const usuario = () => ctx.db.usuario().nombre;
let semana = lunesDe(hoy());
const COLORES = ['#EDAE41', '#5B8DEF', '#4CB782', '#E7685A', '#9B6BDF', '#3BB3C3', '#D9822B', '#7D8A99'];
export const colorObra = (id) => { const i = S.obras.findIndex((o) => o.id === id); return COLORES[(i < 0 ? 0 : i) % COLORES.length]; };

export function vistaPersonal() {
  const trab = [...S.trabajadores].sort((a, b) => (a.activo === false) - (b.activo === false) || a.nombre.localeCompare(b.nombre));
  const activos = trab.filter((t) => t.activo !== false);
  const dias = Array.from({ length: 7 }, (_, k) => sumarDias(semana, k));
  const obras = obrasActivas();
  return `
  <div class="titulo-vista"><h1>Personal</h1><button class="btn primario" data-accion="nuevoTrab">＋ Trabajador</button></div>
  <section class="tarjeta">
    <div class="semana-nav"><button class="btn chico" data-accion="semana" data-d="-7">◀</button><h2>Semana del ${fCorta(semana)} al ${fCorta(sumarDias(semana, 6))}</h2><button class="btn chico" data-accion="semana" data-d="7">▶</button>
      ${semana !== lunesDe(hoy()) ? '<button class="btn chico" data-accion="semana" data-d="0">Hoy</button>' : ''}</div>
    <p class="ayuda">Toca una casilla para escoger en qué obra trabajó esa persona ese día.</p>
    <div class="leyenda">${obras.map((o) => `<span><i style="background:${colorObra(o.id)}"></i>${esc(nombreCorto(o))}</span>`).join('')}</div>
    ${activos.length ? `<div class="tabla-scroll"><table class="tabla semana grande"><thead><tr><th>Trabajador</th>${dias.map((d) => `<th class="${d === hoy() ? 'hoy' : ''}">${diaSemana(d)}<br><small>${fCorta(d)}</small></th>`).join('')}<th>Días</th></tr></thead><tbody>
      ${activos.map((t) => {
        let n = 0;
        return `<tr><td><b>${esc(t.nombre)}</b><br><small class="tenue">${esc(t.oficio || '')}</small></td>${dias.map((d) => {
          const a = S.asistencia.find((x) => x.id === `${d}_${t.id}`); const o = a && obraPor(a.obraId); if (a) n++;
          return `<td><button class="celda" data-accion="celdaAsis" data-t="${t.id}" data-f="${d}" ${o ? `style="background:${colorObra(o.id)}"` : ''}>${o ? esc(nombreCorto(o).slice(0, 10)) : a ? '?' : ''}</button></td>`;
        }).join('')}<td><b>${n}</b></td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="tenue">Crea los perfiles de tus trabajadores para marcar sus días.</p>'}
  </section>
  <section class="rejilla-personas">${trab.map((t) => `
    <button class="tarjeta persona-tarjeta ${t.activo === false ? 'inactivo' : ''}" data-accion="editarTrab" data-t="${t.id}">
      ${t.foto ? `<img src="${t.foto}" alt="">` : `<span class="avatar grande">${esc(t.nombre[0] || '?')}</span>`}
      <span><b>${esc(t.nombre)}</b><small>${esc(t.oficio || '')}${t.activo === false ? ' · inactivo' : ''}</small>
      <small class="tenue">${t.cedula ? 'C.C. ' + esc(t.cedula) : ''}${t.telefono ? ' · ' + esc(t.telefono) : ''}</small></span>
    </button>`).join('')}</section>`;
}
acciones.semana = (b) => { const d = Number(b.dataset.d); semana = d ? sumarDias(semana, d) : lunesDe(hoy()); render(); };

acciones.celdaAsis = (b) => {
  const t = S.trabajadores.find((x) => x.id === b.dataset.t); const f = b.dataset.f; const id = `${f}_${t.id}`;
  const a = S.asistencia.find((x) => x.id === id);
  const c = abrirModal(`<h3>${esc(t.nombre)} · ${diaSemana(f)} ${fCorta(f)}</h3>
    <div class="lista-opciones">${obrasActivas().map((o) => `<button class="btn ${a?.obraId === o.id ? 'primario' : ''}" data-o="${o.id}"><i class="punto" style="background:${colorObra(o.id)}"></i>${esc(nombreCorto(o))}</button>`).join('')}
    <button class="btn" data-o="">No trabajó</button></div>
    ${f === hoy() || f < hoy() ? '' : '<p class="tenue">Ese día todavía no ha llegado; queda como programación.</p>'}`);
  c.querySelectorAll('[data-o]').forEach((x) => x.onclick = async () => {
    cerrarModal();
    if (!x.dataset.o) await db().del('asistencia/' + id);
    else await db().set('asistencia/' + id, { fecha: f, trabajadorId: t.id, obraId: x.dataset.o, por: usuario() }, false);
  });
};

acciones.nuevoTrab = () => formulario({ activo: true });
acciones.editarTrab = (b) => formulario(S.trabajadores.find((x) => x.id === b.dataset.t));
function formulario(t) {
  let foto = t.foto || null;
  const dias = S.asistencia.filter((a) => a.trabajadorId === t.id);
  const porObra = {}; dias.forEach((a) => porObra[a.obraId] = (porObra[a.obraId] || 0) + 1);
  const c = abrirModal(`
    <h2>${t.id ? esc(t.nombre) : 'Nuevo trabajador'}</h2>
    <div class="fila-form"><div class="avatar-foto" id="vistaFotoT"></div><label class="btn">📷 Foto<input type="file" accept="image/*" hidden id="fotoT"></label></div>
    <form id="formTrab" class="rejilla-form">
      <label class="campo"><span>Nombre completo</span><input name="nombre" required value="${esc(t.nombre || '')}"></label>
      <label class="campo"><span>Cédula</span><input name="cedula" inputmode="numeric" value="${esc(t.cedula || '')}"></label>
      <label class="campo"><span>Oficio</span><input name="oficio" list="oficios" value="${esc(t.oficio || '')}" placeholder="Oficial, ayudante, pintor…"><datalist id="oficios">${['Maestro de obra', 'Oficial', 'Ayudante', 'Pintor', 'Enchapador', 'Drywallero', 'Electricista', 'Plomero', 'Soldador', 'Carpintero'].map((x) => `<option value="${x}">`).join('')}</datalist></label>
      <label class="campo"><span>Teléfono</span><input name="telefono" inputmode="tel" value="${esc(t.telefono || '')}"></label>
      <label class="campo"><span>EPS</span><input name="eps" value="${esc(t.eps || '')}"></label>
      <label class="campo"><span>ARL</span><input name="arl" value="${esc(t.arl || '')}"></label>
      <label class="campo"><span>Contacto de emergencia</span><input name="emergencia" value="${esc(t.emergencia || '')}"></label>
      <label class="campo"><span>Valor del día (opcional)</span><input name="jornal" type="number" inputmode="numeric" value="${esc(t.jornal || '')}"></label>
      <label class="campo check ancho"><input type="checkbox" name="activo" ${t.activo !== false ? 'checked' : ''}> <span>Activo (aparece para marcar días)</span></label>
    </form>
    ${t.id && dias.length ? `<h3>Días trabajados</h3><ul class="lista-simple">${Object.entries(porObra).map(([o, n]) => `<li><span>${esc(obraPor(o) ? nombreCorto(obraPor(o)) : 'Obra borrada')}</span><b>${n} días</b></li>`).join('')}</ul>` : ''}
    <div class="fila-botones">${t.id ? '<button class="btn peligro" id="borrarT">Borrar</button>' : ''}<button class="btn" data-cerrar-btn>Cancelar</button><button class="btn primario" id="guardarT">Guardar</button></div>`, { ancho: 'ancha' });
  const pintar = () => c.querySelector('#vistaFotoT').innerHTML = foto ? `<img src="${foto}" alt="">` : '<span class="avatar grande">👷</span>';
  pintar();
  c.querySelector('#fotoT').onchange = async (e) => { const f = e.target.files[0]; if (f) { foto = await comprimirImagen(f, 400, 0.75); pintar(); } };
  c.querySelector('#guardarT').onclick = async () => {
    const f = c.querySelector('#formTrab'); if (!f.reportValidity()) return;
    const d = Object.fromEntries(new FormData(f)); d.activo = !!d.activo; d.foto = foto; d.jornal = Number(d.jornal) || 0;
    await db().set('trabajadores/' + (t.id || db().nuevoId()), d); cerrarModal(); aviso('Guardado ✓');
  };
  c.querySelector('#borrarT')?.addEventListener('click', async () => {
    if (!await confirmar(`Borrar a ${t.nombre}. Si solo ya no trabaja contigo, mejor desmarca «Activo» y así no pierdes sus días registrados.`)) return;
    await db().del('trabajadores/' + t.id); aviso('Borrado');
  });
}
