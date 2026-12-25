// Cambiare i file dell'app non tocca questi dati, finché l'indirizzo resta lo stesso.
// Regole per gli aggiornamenti: non rinominare il database «armadio» e non cancellare mai un archivio.
// Per aggiungerne uno: mettilo in STORE e aumenta VERSIONE. Quelli esistenti restano come sono.
// Tutto resta sul dispositivo (IndexedDB). Per la versione con gli amici
// basterà sostituire queste funzioni con chiamate a un server.
const STORE = ['capi', 'outfit', 'eventi', 'sondaggi', 'profilo'];
const VERSIONE = 1;
let db;

function apri() {
  return db || (db = new Promise((ok, ko) => {
    const r = indexedDB.open('armadio', VERSIONE);
    r.onupgradeneeded = () => STORE.filter(s => !r.result.objectStoreNames.contains(s)).forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  }));
}

async function tx(store, modo, fn) {
  const d = await apri();
  return new Promise((ok, ko) => {
    const t = d.transaction(store, modo);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => ko(t.error);
  });
}

export const tutti = s => tx(s, 'readonly', o => o.getAll());
export const leggi = (s, id) => tx(s, 'readonly', o => o.get(id));
export const salva = (s, v) => tx(s, 'readwrite', o => o.put(v)).then(() => v);
export const elimina = (s, id) => tx(s, 'readwrite', o => o.delete(id));
export const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const inTesto = blob => new Promise(ok => {
  const f = new FileReader();
  f.onload = () => ok(f.result);
  f.readAsDataURL(blob);
});

export async function esporta() {
  const out = {};
  for (const s of STORE) {
    out[s] = await Promise.all((await tutti(s)).map(async v => {
      const c = { ...v };
      for (const k in c) if (c[k] instanceof Blob) c[k] = { __blob: await inTesto(c[k]) };
      return c;
    }));
  }
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}

export async function importa(file) {
  const dati = JSON.parse(await file.text());
  if (!Array.isArray(dati.capi)) throw new Error('File non valido');
  for (const s of STORE) {
    for (const v of dati[s] || []) {
      for (const k in v) if (v[k]?.__blob?.startsWith('data:')) v[k] = await (await fetch(v[k].__blob)).blob();
      await salva(s, v);
    }
  }
}
