// Arranque, navegación, encabezado y Ajustes.
import { crearDB } from './db.js';
import { S, ctx, esc, aviso, cerrarModal, descargar, confirmar, acciones, empresa, logoPapel, campo } from './estado.js';
import { vistaObras, vistaObra } from './obras.js';
import { vistaHerramientas } from './herramientas.js';
import { vistaPersonal } from './personal.js';
import { vistaInformes } from './informes.js';

const SECCIONES = [
  ['obras', '🏗️', 'Obras'], ['herramientas', '🧰', 'Herramientas'], ['personal', '👷', 'Personal'],
  ['informes', '📊', 'Informes'], ['ajustes', '⚙️', 'Ajustes'],
];

let estadoSync = 'local', mensajeError = '';
function ponerEstado(e, msg = '') {
  estadoSync = e; mensajeError = msg;
  const el = document.getElementById('sync');
  if (el) pintarSync(el);
  if (e === 'error') aviso(msg, 'error');
}
function pintarSync(el) {
  const t = { local: ['📱', 'Solo este aparato'], ok: ['☁️', 'Sincronizado'], pendiente: ['⏳', 'Guardado, subiendo…'], error: ['⚠️', 'Error'] }[estadoSync] || ['', ''];
  el.innerHTML = `<span>${t[0]}</span><span class="sync-txt">${t[1]}</span>`;
  el.title = mensajeError || t[1];
}

// ---------- rutas ----------
function leerRuta() { return (location.hash.replace(/^#\/?/, '') || 'obras').split('/').map(decodeURIComponent); }

let pendiente = false;
function render() {
  if (pendiente) return; pendiente = true;
  setTimeout(() => { pendiente = false; pintar(); }, 0);
}
ctx.render = render;

function pintar() {
  const ruta = leerRuta(); ctx.ruta = ruta;
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('activo', a.dataset.nav === ruta[0]));
  const v = document.getElementById('vista');
  // Conserva el foco y la posición si el usuario está escribiendo.
  const act = document.activeElement; const idFoco = act && v.contains(act) ? act.id : null;
  const sel = idFoco && act.selectionStart != null ? [act.selectionStart, act.selectionEnd] : null;
  const valorFoco = idFoco ? act.value : null;
  let html = '';
  try {
    if (ruta[0] === 'obra' && ruta[1]) html = vistaObra(ruta[1], ruta[2] || 'avance');
    else if (ruta[0] === 'herramientas') html = vistaHerramientas();
    else if (ruta[0] === 'personal') html = vistaPersonal(ruta[1]);
    else if (ruta[0] === 'informes') html = vistaInformes();
    else if (ruta[0] === 'ajustes') html = vistaAjustes();
    else html = vistaObras();
  } catch (e) { console.error(e); html = `<div class="vacio">Algo falló al mostrar esta pantalla: ${esc(e.message)}</div>`; }
  if (typeof html === 'string') v.innerHTML = html;
  v.dispatchEvent(new CustomEvent('pintado'));
  if (idFoco) {
    const n = document.getElementById(idFoco);
    if (n) { if (valorFoco != null && n.value !== valorFoco) n.value = valorFoco; n.focus({ preventScroll: true }); if (sel) try { n.setSelectionRange(...sel); } catch (e) {} }
  }
}

// ---------- acciones con data-accion ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-accion]');
  if (!b) return;
  const f = acciones[b.dataset.accion];
  if (f) { e.preventDefault(); f(b, e); }
});
document.addEventListener('change', (e) => {
  const b = e.target.closest('[data-cambio]');
  if (!b) return;
  const f = acciones[b.dataset.cambio];
  if (f) f(b, e);
});

// ---------- Ajustes ----------
function vistaAjustes() {
  const em = empresa();
  const u = ctx.db.usuario();
  const esFirebase = ctx.db.modo === 'firebase';
  const correos = S.equipo?.correos || [];
  return `
  <div class="titulo-vista"><h1>Ajustes</h1></div>
  <section class="tarjeta">
    <h2>Datos de la empresa</h2>
    <p class="ayuda">Salen en el encabezado de las actas y los informes.</p>
    <div class="logo-ajuste"><img src="${esc(logoPapel())}" alt="Logo"><div>
      <label class="btn">Cambiar logo<input type="file" accept="image/*" hidden data-cambio="logoEmpresa"></label>
      ${em.logo ? '<button class="btn" data-accion="logoOriginal">Volver al logo original</button>' : ''}</div></div>
    <form id="formEmpresa" class="rejilla-form">
      ${campo('nombre', 'Nombre de la empresa', em.nombre)}
      ${campo('nit', 'NIT', em.nit)}
      ${campo('descriptor', 'Descripción corta', em.descriptor)}
      ${campo('telefono', 'Teléfono', em.telefono)}
      ${campo('correo', 'Correo', em.correo)}
      ${campo('ciudad', 'Ciudad', em.ciudad)}
      ${campo('firmante', 'Quien firma por la empresa', em.firmante)}
      ${campo('cargo', 'Cargo de quien firma', em.cargo)}
      <div class="fila-botones ancho"><button class="btn primario" type="submit">Guardar datos</button></div>
    </form>
  </section>
  <section class="tarjeta">
    <h2>Equipo</h2>
    ${esFirebase ? `
      <p class="ayuda">Correos de Gmail que pueden entrar a la app (supervisores, residentes). Solo el administrador puede cambiar esta lista.</p>
      <ul class="lista-simple">${correos.map((c) => `<li><span>${esc(c)}</span><button class="btn chico" data-accion="quitarCorreo" data-c="${esc(c)}">Quitar</button></li>`).join('') || '<li class="tenue">Todavía no has agregado a nadie.</li>'}</ul>
      <form id="formCorreo" class="fila-form"><input type="email" name="correo" placeholder="correo@gmail.com" required><button class="btn primario">Agregar</button></form>
      <p class="tenue">Entraste con: <b>${esc(u.correo)}</b></p>
      <button class="btn" data-accion="salir">Cerrar sesión</button>`
    : `<div class="nota">📱 La app está en modo <b>solo este aparato</b>. Para usarla en varios aparatos y con tu equipo hay que conectar Firebase (te guío paso a paso, ver GUIA).</div>`}
  </section>
  <section class="tarjeta">
    <h2>Copia de seguridad</h2>
    <p class="ayuda">Descarga todo (obras, avances, fotos, actas…) en un archivo. Sirve también para pasar los datos de «solo este aparato» a la nube.</p>
    <div class="fila-botones"><button class="btn" data-accion="exportar">⬇️ Descargar copia</button>
    <label class="btn">⬆️ Cargar copia<input type="file" accept=".json" hidden data-cambio="importar"></label></div>
  </section>
  <section class="tarjeta">
    <h2>Instalar en la tablet o el celular</h2>
    <p class="ayuda">Abre esta página en Chrome → menú ⋮ → <b>Agregar a la pantalla principal</b> (o «Instalar app»). Queda con su icono como una app normal.</p>
    ${window.__instalar ? '<button class="btn primario" data-accion="instalar">📲 Instalar ahora</button>' : ''}
  </section>`;
}
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.id === 'formEmpresa') {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    await ctx.db.set('config/empresa', d); aviso('Datos guardados ✓');
  } else if (f.id === 'formCorreo') {
    e.preventDefault();
    const c = new FormData(f).get('correo').trim().toLowerCase();
    const lista = [...new Set([...(S.equipo?.correos || []), c])];
    await ctx.db.set('config/equipo', { correos: lista }); aviso('Agregado ✓');
  }
});
acciones.quitarCorreo = async (b) => {
  if (!await confirmar(`Quitar a ${b.dataset.c} del equipo. Ya no podrá entrar a la app.`, 'Sí, quitar')) return;
  await ctx.db.set('config/equipo', { correos: (S.equipo?.correos || []).filter((c) => c !== b.dataset.c) });
};
acciones.salir = () => ctx.db.salir();
acciones.instalar = async () => { const p = window.__instalar; if (!p) return; p.prompt(); await p.userChoice; window.__instalar = null; render(); };
acciones.logoOriginal = () => ctx.db.set('config/empresa', { logo: null });
acciones.logoEmpresa = async (inp) => {
  const f = inp.files[0]; if (!f) return;
  const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); });
  if (url.length > 700000) return aviso('Ese logo es muy pesado. Usa uno de menos de 500 KB.', 'error');
  await ctx.db.set('config/empresa', { logo: url }); aviso('Logo cambiado ✓');
};

const COLECCIONES = ['obras', 'avances', 'herramientas', 'trabajadores', 'asistencia', 'materiales', 'actas'];
acciones.exportar = async () => {
  aviso('Preparando la copia…');
  const out = { version: 1, fecha: new Date().toISOString(), config: { empresa: S.empresa, equipo: S.equipo }, fotos: [] };
  for (const c of COLECCIONES) out[c] = S[c];
  for (const o of S.obras) out.fotos.push(...await ctx.db.getWhere('fotos', 'obraId', o.id));
  descargar(`copia-civiltec-obras-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out));
};
acciones.importar = async (inp) => {
  const f = inp.files[0]; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch (e) { return aviso('Ese archivo no es una copia válida.', 'error'); }
  if (!await confirmar(`Cargar la copia del ${String(d.fecha).slice(0, 10)}: ${d.obras?.length || 0} obras y ${d.fotos?.length || 0} fotos. Lo que tenga el mismo código se reemplaza.`, 'Sí, cargar')) return;
  aviso('Cargando… no cierres la app');
  if (d.config?.empresa) await ctx.db.set('config/empresa', d.config.empresa);
  for (const c of [...COLECCIONES, 'fotos']) for (const x of d[c] || []) { const { id, ...resto } = x; await ctx.db.set(`${c}/${id}`, resto, false); }
  aviso('Copia cargada ✓');
};

// ---------- arranque ----------
function marco() {
  document.getElementById('app').innerHTML = `
  <header class="cabecera">
    <a href="#/obras" class="marca"><img src="img/logo-claro.png" alt="CIVILTEC"><span>Obras</span></a>
    <div id="sync" class="sync"></div>
  </header>
  <nav class="menu">${SECCIONES.map(([k, ic, t]) => `<a href="#/${k}" data-nav="${k}"><span class="ic">${ic}</span><span>${t}</span></a>`).join('')}</nav>
  <main id="vista"></main>`;
  pintarSync(document.getElementById('sync'));
}

function pantallaEntrar(msg = '') {
  document.getElementById('app').innerHTML = `
  <div class="entrar">
    <img src="img/logo-claro.png" alt="CIVILTEC">
    <h1>Control de obras</h1>
    <p>Entra con tu cuenta de Google para ver las obras de la empresa.</p>
    ${msg ? `<div class="nota error">${esc(msg)}</div>` : ''}
    <button class="btn primario grande" id="btnEntrar">Entrar con Google</button>
  </div>`;
  document.getElementById('btnEntrar').onclick = async () => {
    try { await ctx.db.entrar(); } catch (e) { pantallaEntrar('No se pudo entrar: ' + e.message); }
  };
}

const desuscribir = [];
function escuchar() {
  desuscribir.splice(0).forEach((f) => f && f());
  const db = ctx.db;
  desuscribir.push(db.watchDoc('config/empresa', (d) => { S.empresa = d; render(); }));
  desuscribir.push(db.watchDoc('config/equipo', (d) => { S.equipo = d; render(); }));
  for (const c of COLECCIONES) desuscribir.push(db.watchCol(c, (l) => { S[c] = l; render(); }));
}

async function iniciar() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__instalar = e; });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  try { ctx.db = await crearDB(ponerEstado); }
  catch (e) { document.getElementById('app').innerHTML = `<div class="entrar"><h1>No se pudo abrir</h1><p>${esc(e.message)}</p><p>Revisa el internet y vuelve a abrir.</p></div>`; return; }
  window.addEventListener('hashchange', () => { cerrarModal(); render(); window.scrollTo(0, 0); });
  if (ctx.db.modo === 'local') { estadoSync = 'local'; marco(); escuchar(); render(); return; }
  ctx.db.au.onAuthStateChanged(ctx.db.auth, (u) => {
    if (!u) { desuscribir.splice(0).forEach((f) => f && f()); pantallaEntrar(); return; }
    estadoSync = 'pendiente'; marco(); escuchar(); render();
  });
}
iniciar();
