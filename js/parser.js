// Lectura de cotizaciones en Excel o PDF.
// Busca la fila de títulos (Ítem · Descripción · Und · Cantidad), los capítulos (1, 2, 3…),
// los ítems (1.1, 2.3…), los valores por capítulo y los datos de encabezado (cliente, proyecto…).

const XLSX_URL = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
const PDF_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
const PDF_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const RE_COD = /^\d+(\.\d+)*$/;
const RE_FIN = /^(valores|total|costo directo|subtotal|resumen|condiciones)\b/;

export function numero(v) {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').replace(/[$\s]/g, '');
  if (!s) return NaN;
  if (s.includes('.') && s.includes(',')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (s.includes(',')) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3}){2,}$/.test(s) || /^\d{1,3}\.\d{3}$/.test(s) && s.length > 5) {
    s = s.replace(/\./g, '');
  }
  return Number(s);
}
const dinero = (v) => { const s = String(v ?? '').replace(/[$\s]/g, ''); if (typeof v === 'number') return v; return Number(s.replace(/\./g, '').replace(',', '.')); };

function unidad(u) {
  const s = String(u ?? '').trim();
  const n = norm(s);
  if (['m2', 'mt2', 'm²'].includes(n) || s === 'm²') return 'm²';
  if (['m3', 'mt3', 'm³'].includes(n) || s === 'm³') return 'm³';
  return s;
}

// Datos del encabezado a partir de líneas de texto sueltas.
function encabezado(lineas) {
  const out = {};
  const buscar = (re) => { for (const l of lineas) { const m = l.match(re); if (m) return m[1].trim(); } return ''; };
  out.cliente = buscar(/^cliente:\s*(.+)$/i);
  out.direccion = buscar(/^direcci[oó]n:\s*(.+)$/i);
  out.proyecto = buscar(/^proyecto:\s*(.+)$/i);
  out.numero = buscar(/^n\.?\s*[º°o]?\s*(\d+)\s*$/i) || buscar(/cotizaci[oó]n\s*n\.?\s*[º°o]?\s*(\d+)/i);
  out.fecha = buscar(/^fecha:\s*(.+)$/i);
  // Datos de la empresa que van al pie de la cotización (para llenar Ajustes la primera vez).
  const todo = lineas.join('\n');
  const iNit = lineas.findIndex((l) => /\bNIT\b/i.test(l));
  out.empresa = {
    nit: (todo.match(/NIT\.?\s*:?\s*([\d.\-]{6,})/i) || [])[1] || '',
    telefono: ((todo.match(/Tel(?:éfono|\.)?\s*:?\s*([\d\s]{7,})/i) || [])[1] || '').trim(),
    correo: (todo.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [])[0] || '',
    firmante: iNit > 0 && /^[A-Za-zÁÉÍÓÚÑáéíóúñ.\s]{6,60}$/.test(lineas[iNit - 1]) ? lineas[iNit - 1].trim() : '',
  };
  const plazo = buscar(/tiempo de entrega:\s*(\d+)\s*d[ií]as/i);
  out.plazoDias = plazo ? Number(plazo) : 0;
  const i = lineas.findIndex((l) => /^alcance:/i.test(l));
  if (i >= 0) {
    const partes = [lineas[i].replace(/^alcance:\s*/i, '')];
    for (let j = i + 1; j < lineas.length && j < i + 6; j++) {
      if (lineas[j] === '§' || /^(item|ítem)\b/i.test(lineas[j]) ||/^\d+\s/.test(lineas[j]) || /:/.test(lineas[j].slice(0, 20))) break;
      partes.push(lineas[j]);
    }
    out.alcance = partes.join(' ').replace(/\s+/g, ' ').trim();
  }
  return out;
}

// Convierte filas ya ordenadas [{cod, desc, und, cant, valor}] en capítulos e ítems.
function armar(filas) {
  const capitulos = []; const items = [];
  let cap = null;
  for (const f of filas) {
    const cod = String(f.cod ?? '').trim();
    if (!RE_COD.test(cod)) continue;
    const cant = numero(f.cant);
    const esItem = cod.includes('.') && !Number.isNaN(cant);
    if (!esItem) {
      cap = { codigo: cod, nombre: String(f.desc ?? '').trim(), valor: 0 };
      capitulos.push(cap);
    } else {
      items.push({ codigo: cod, cap: cap ? cap.codigo : cod.split('.')[0], desc: String(f.desc ?? '').trim(), und: unidad(f.und), cant, valor: Number(f.valor) || 0 });
    }
  }
  return { capitulos, items };
}

// ---------------- Excel ----------------
export async function leerExcel(archivo) {
  const XLSX = await import(XLSX_URL);
  const wb = XLSX.read(await archivo.arrayBuffer());
  let mejor = null;
  for (const nombre of wb.SheetNames) {
    const filas = XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, raw: true, defval: '' });
    const r = leerFilas(filas);
    if (r && (!mejor || r.items.length > mejor.items.length)) mejor = { ...r, hoja: nombre };
  }
  if (!mejor) throw new Error('No encontré la fila de títulos (Ítem, Descripción, Und, Cantidad) en ninguna hoja.');
  return mejor;
}

function leerFilas(filas) {
  let h = -1, c = {};
  for (let i = 0; i < Math.min(filas.length, 60); i++) {
    const f = filas[i].map(norm);
    const d = f.findIndex((x) => x.startsWith('descrip'));
    const q = f.findIndex((x) => x.startsWith('cant'));
    if (d >= 0 && q >= 0) {
      h = i;
      c = { cod: f.findIndex((x) => x === 'item' || x === 'it' || x === 'no' || x === 'n°'), desc: d, cant: q,
        und: f.findIndex((x) => x.startsWith('und') || x.startsWith('unid') || x === 'un'),
        vu: f.findIndex((x) => x.startsWith('valor unit') || x === 'v/r unitario' || x === 'vr unitario'),
        vt: f.findIndex((x) => x.startsWith('valor total') || x === 'vr total' || x === 'total') };
      if (c.cod < 0) c.cod = Math.max(0, d - 1);
      break;
    }
  }
  if (h < 0) return null;
  const textoArriba = filas.slice(0, h).flat().map((x) => String(x).trim()).filter(Boolean);
  const filasItems = []; let fin = filas.length;
  for (let i = h + 1; i < filas.length; i++) {
    const f = filas[i];
    const cod = String(f[c.cod] ?? '').trim(), desc = String(f[c.desc] ?? '').trim();
    if (RE_FIN.test(norm(cod)) || RE_FIN.test(norm(desc))) { fin = i; break; }
    let valor = c.vt >= 0 ? Number(f[c.vt]) || 0 : 0;
    if (!valor && c.vu >= 0) valor = (Number(f[c.vu]) || 0) * (numero(f[c.cant]) || 0);
    filasItems.push({ cod, desc, und: c.und >= 0 ? f[c.und] : '', cant: f[c.cant], valor });
  }
  const { capitulos, items } = armar(filasItems);
  if (!items.length) return null;
  // Valores por capítulo (sección VALORES) y total.
  const resto = filas.slice(fin);
  let total = 0;
  for (const f of resto) {
    const celdas = f.map((x) => String(x).trim()).filter(Boolean);
    if (!celdas.length) continue;
    const num = [...f].reverse().find((x) => typeof x === 'number' || /^\$?[\d.,]+$/.test(String(x).trim()) && String(x).trim().length > 3);
    if (/^total$/i.test(celdas[0]) && num !== undefined) { total = dinero(num); continue; }
    const cap = capitulos.find((k) => k.codigo === celdas[0]);
    if (cap && num !== undefined && celdas.length >= 3) cap.valor = dinero(num);
  }
  const textoAbajo = resto.flat().map((x) => String(x).trim()).filter(Boolean);
  return { ...encabezado([...textoArriba, '§', ...textoAbajo]), capitulos, items, total };
}

// ---------------- PDF ----------------
export async function leerPDF(archivo) {
  const pdfjs = await import(PDF_URL);
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) }).promise;
  const paginas = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pg = await doc.getPage(p);
    const tc = await pg.getTextContent();
    paginas.push(tc.items.filter((t) => t.str && t.str.trim()).map((t) => ({ s: t.str.trim(), x: t.transform[4], y: t.transform[5], w: t.width })));
  }
  // Líneas de texto (para encabezado y valores): fichas con la misma altura, de izquierda a derecha.
  const lineasDe = (toks) => {
    const ord = [...toks].sort((a, b) => b.y - a.y || a.x - b.x); const out = [];
    for (const t of ord) { const l = out.find((q) => Math.abs(q.y - t.y) < 2.5); l ? l.t.push(t) : out.push({ y: t.y, t: [t] }); }
    return out.map((l) => ({ y: l.y, texto: l.t.sort((a, b) => a.x - b.x).map((t) => t.s).join(' ').replace(/\s+/g, ' ') }));
  };
  // Columnas según la fila de títulos.
  let col = null, pagH = -1, yH = 0;
  for (let p = 0; p < paginas.length && !col; p++) {
    const tk = paginas[p];
    const d = tk.find((t) => norm(t.s).startsWith('descrip'));
    if (!d) continue;
    const enFila = tk.filter((t) => Math.abs(t.y - d.y) < 3);
    const it = enFila.find((t) => ['item', 'it'].includes(norm(t.s)));
    const un = enFila.find((t) => norm(t.s).startsWith('und') || norm(t.s).startsWith('unid'));
    const ca = enFila.find((t) => norm(t.s).startsWith('cant'));
    if (!ca) continue;
    col = { codMax: it ? it.x + it.w + 20 : d.x - 10, und: un ? un.x - 25 : ca.x - 60, cant: un ? (un.x + un.w + ca.x) / 2 : ca.x - 20, vu: null };
    const vu = enFila.find((t) => norm(t.s).startsWith('valor unit') || norm(t.s).startsWith('vr'));
    if (vu) col.vu = vu.x - 10;
    pagH = p; yH = d.y;
  }
  if (!col) throw new Error('No encontré la fila de títulos (Ítem, Descripción, Und, Cantidad) en el PDF.');
  const lineasTodas = [];
  const filas = []; let terminado = false;
  for (let p = 0; p < paginas.length; p++) {
    const lin = lineasDe(paginas[p]);
    lineasTodas.push(...lin.map((l) => l.texto));
    if (p < pagH || terminado) continue;
    let tk = paginas[p];
    if (p === pagH) tk = tk.filter((t) => t.y < yH - 3);
    // Corte: donde empieza VALORES / TOTAL.
    const corte = lin.find((l) => RE_FIN.test(norm(l.texto)) && (p > pagH || l.y < yH));
    if (corte) { tk = tk.filter((t) => t.y > corte.y + 2); terminado = true; }
    const anclas = tk.filter((t) => t.x < col.codMax && RE_COD.test(t.s)).sort((a, b) => b.y - a.y);
    const fs = anclas.map((a) => ({ y: a.y, cod: a.s, desc: [], und: '', cant: '' }));
    for (const t of tk) {
      if (anclas.includes(t)) continue;
      let cerca = null, dist = 1e9;
      for (const f of fs) { const dd = Math.abs(f.y - t.y); if (dd < dist) { dist = dd; cerca = f; } }
      if (!cerca || dist > 16) continue;
      if (col.vu && t.x >= col.vu) continue;
      if (t.x >= col.cant) cerca.cant = (cerca.cant ? cerca.cant + ' ' : '') + t.s;
      else if (t.x >= col.und) cerca.und = (cerca.und + t.s).trim();
      else cerca.desc.push(t);
    }
    for (const f of fs) filas.push({ cod: f.cod, desc: f.desc.sort((a, b) => b.y - a.y || a.x - b.x).map((t) => t.s).join(' ').replace(/\s+/g, ' '), und: f.und, cant: f.cant.split(' ')[0] });
  }
  const { capitulos, items } = armar(filas);
  if (!items.length) throw new Error('Encontré los títulos pero ningún ítem con cantidad.');
  // Valores por capítulo y total.
  let total = 0; let enValores = false;
  for (const l of lineasTodas) {
    if (/^valores\b/i.test(l)) { enValores = true; continue; }
    const mt = l.match(/^total\s+\$?\s*([\d.,]+)/i); if (mt) { total = dinero(mt[1]); enValores = false; continue; }
    if (!enValores) continue;
    const m = l.match(/^(\d+)\s+.+?\s+\$\s*([\d.,]+)$/);
    if (m) { const cap = capitulos.find((k) => k.codigo === m[1]); if (cap) cap.valor = dinero(m[2]); }
  }
  return { ...encabezado(lineasTodas), capitulos, items, total };
}

export async function leerCotizacion(archivo) {
  const n = archivo.name.toLowerCase();
  if (n.endsWith('.pdf')) return leerPDF(archivo);
  if (/\.(xlsx|xlsm|xls|ods|csv)$/.test(n)) return leerExcel(archivo);
  throw new Error('Ese archivo no es Excel ni PDF.');
}
