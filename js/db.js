// Capa de datos: Firebase (sincroniza entre aparatos y personas) o modo local (solo este aparato).
// Rutas tipo 'config/empresa' (documento) o 'obras' (colección). Todo vive bajo civiltec/datos/.
import { firebaseConfig } from '../firebase-config.js';

const ROOT = 'civiltec/datos/';
const V = '10.12.2';
const clone = (x) => x === undefined ? undefined : JSON.parse(JSON.stringify(x));

// ---------------- Modo local (IndexedDB: aguanta fotos) ----------------
async function crearLocal() {
  const idb = await new Promise((ok, mal) => {
    const r = indexedDB.open('civiltec_obras', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('docs');
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
  const mem = {};
  await new Promise((ok) => {
    const tx = idb.transaction('docs').objectStore('docs').openCursor();
    tx.onsuccess = () => { const c = tx.result; if (c) { mem[c.key] = c.value; c.continue(); } else ok(); };
  });
  const escribir = (k, v) => new Promise((ok, mal) => {
    const t = idb.transaction('docs', 'readwrite'); const s = t.objectStore('docs');
    v === undefined ? s.delete(k) : s.put(v, k);
    t.oncomplete = ok; t.onerror = () => { alert('No se pudo guardar en este aparato: ' + t.error); mal(t.error); };
  });
  const subs = new Set();
  const avisar = () => subs.forEach((s) => s());
  const colDe = (col) => Object.keys(mem).filter((k) => k.startsWith(col + '/') && k.split('/').length === 2)
    .map((k) => ({ id: k.split('/')[1], ...clone(mem[k]) }));
  const quitar = (f) => () => subs.delete(f);
  return {
    modo: 'local',
    usuario: () => ({ nombre: 'Yo', correo: 'local' }),
    watchDoc(path, cb) { const f = () => cb(clone(mem[path]) ?? null); subs.add(f); f(); return quitar(f); },
    watchCol(col, cb) { const f = () => cb(colDe(col)); subs.add(f); f(); return quitar(f); },
    watchWhere(col, campo, valor, cb) { const f = () => cb(colDe(col).filter((d) => d[campo] === valor)); subs.add(f); f(); return quitar(f); },
    async set(path, data, merge = true) { mem[path] = merge ? { ...(mem[path] || {}), ...clone(data) } : clone(data); await escribir(path, mem[path]); avisar(); },
    async del(path) { delete mem[path]; await escribir(path, undefined); avisar(); },
    async getDoc(path) { return clone(mem[path]) ?? null; },
    async getWhere(col, campo, valor) { return colDe(col).filter((d) => d[campo] === valor); },
    nuevoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
  };
}

// ---------------- Modo Firebase ----------------
async function crearFirebase(onEstado) {
  const app = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const au = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
  const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
  const a = app.initializeApp(firebaseConfig);
  const auth = au.getAuth(a);
  await au.setPersistence(auth, au.browserLocalPersistence);
  let db;
  // Caché local: se puede registrar avance sin señal en la obra; sube cuando vuelva el internet.
  try { db = fs.initializeFirestore(a, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) }); }
  catch (e) { db = fs.getFirestore(a); }
  const ref = (p) => fs.doc(db, ROOT + p);
  const colRef = (c) => fs.collection(db, ROOT + c);
  const errorCb = (e) => {
    console.error(e);
    onEstado('error', e.code === 'permission-denied'
      ? 'Este correo no está autorizado. Pídele al administrador que lo agregue en Ajustes → Equipo.' : e.message);
  };
  const meta = (s) => onEstado(s.metadata.hasPendingWrites || s.metadata.fromCache ? 'pendiente' : 'ok');
  const lista = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
  return {
    modo: 'firebase', auth, au,
    usuario: () => { const u = auth.currentUser; return { nombre: (u?.displayName || u?.email || '?'), correo: u?.email, foto: u?.photoURL }; },
    watchDoc(path, cb) { return fs.onSnapshot(ref(path), { includeMetadataChanges: true }, (s) => { meta(s); cb(s.exists() ? s.data() : null); }, errorCb); },
    watchCol(col, cb) { return fs.onSnapshot(colRef(col), { includeMetadataChanges: true }, (s) => { meta(s); cb(lista(s)); }, errorCb); },
    watchWhere(col, campo, valor, cb) { return fs.onSnapshot(fs.query(colRef(col), fs.where(campo, '==', valor)), (s) => cb(lista(s)), errorCb); },
    async set(path, data, merge = true) { try { await fs.setDoc(ref(path), clone(data), { merge }); } catch (e) { errorCb(e); } },
    async del(path) { try { await fs.deleteDoc(ref(path)); } catch (e) { errorCb(e); } },
    async getDoc(path) { const s = await fs.getDoc(ref(path)); return s.exists() ? s.data() : null; },
    async getWhere(col, campo, valor) { return lista(await fs.getDocs(fs.query(colRef(col), fs.where(campo, '==', valor)))); },
    nuevoId() { return fs.doc(colRef('x')).id; },
    async entrar() {
      const prov = new au.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
      try { await au.signInWithPopup(auth, prov); }
      catch (e) {
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) await au.signInWithRedirect(auth, prov);
        else throw e;
      }
    },
    salir() { return au.signOut(auth); },
  };
}

export async function crearDB(onEstado) {
  if (!firebaseConfig) return crearLocal();
  return crearFirebase(onEstado);
}
