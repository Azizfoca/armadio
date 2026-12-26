// Consiglia tipo, nome e colore guardando la foto. Decide sempre la persona: qui non si salva niente.
// Il modello (Marqo FashionSigLIP, licenza Apache 2.0) si scarica una volta sola e lavora sul telefono: le foto non escono.
import { inCanvas } from './immagini.js';
import { coloreDi } from './colore.js';
import { VOCI, VETTORI } from './vocabolario.js';

export const PESO = 'circa 60 MB';

// Acceso dopo la prima volta che la persona lo chiede: prima non si scarica nulla.
export const acceso = () => { try { return localStorage.getItem('consigli') === 'si'; } catch { return false; } };
const accendi = () => { try { localStorage.setItem('consigli', 'si'); } catch { /* lo richiederà */ } };

let lavoratore, numero = 0, senza = false;
const attese = new Map();
// Ferma tutto e libera la memoria, anche a metà di uno scaricamento.
export function libera(motivo = 'fermato') {
  lavoratore?.terminate();
  lavoratore = null;
  for (const [, a] of attese) a.ko(new Error(motivo));
  attese.clear();
}

function avvia() {
  const l = new Worker(new URL('./lavoratore.js?v=12', import.meta.url), { type: 'module' });
  let partito = false;
  l.onmessage = ({ data: d }) => {
    partito = true;
    if (d.progresso !== undefined) for (const [, a] of attese) a.progresso?.(d.progresso);
    const a = attese.get(d.id);
    if (!a) return;
    attese.delete(d.id);
    if (d.errore) a.ko(new Error(d.errore)); else a.ok(d.vettore);
  };
  l.onerror = e => { e.preventDefault?.(); if (!partito) senza = true; libera(senza ? 'senza processo' : e.message || 'fermato'); };
  return l;
}

async function calcola(img, progresso) {
  if (!senza) {
    try {
      lavoratore ||= avvia();
      const v = await new Promise((ok, ko) => {
        const id = ++numero;
        attese.set(id, { ok, ko, progresso });
        lavoratore.postMessage({ id, pixel: img.data.buffer, w: img.width, h: img.height });
      });
      accendi();
      return v;
    } catch (e) {
      if (typeof Worker === 'undefined') senza = true;
      if (!senza) throw e;
    }
  }
  // Alcuni browser non permettono processi a parte: più lento, ma funziona.
  const v = await (await import('./modello.js')).vettoreDi(img.data.buffer, img.width, img.height, progresso);
  accendi();
  return v;
}

let testi;
function vettori() {
  if (testi) return testi;
  const b = Uint8Array.from(atob(VETTORI), c => c.charCodeAt(0)), n = b.length / VOCI.length;
  return testi = VOCI.map((_, i) => {
    const t = Float32Array.from(new Int8Array(b.buffer, i * n, n)), lungo = Math.hypot(...t);
    return t.map(x => x / lungo);
  });
}

// Accordo: «Camicia bianca», «Pantaloni neri», «Maglione blu».
const FORME = { nero: ['nera', 'neri', 'nere'], bianco: ['bianca', 'bianchi', 'bianche'], grigio: ['grigia', 'grigi', 'grigie'], rosso: ['rossa', 'rossi', 'rosse'],
  giallo: ['gialla', 'gialli', 'gialle'], azzurro: ['azzurra', 'azzurri', 'azzurre'], verde: ['verde', 'verdi', 'verdi'], marrone: ['marrone', 'marroni', 'marroni'], arancione: ['arancione', 'arancioni', 'arancioni'] };
export const nomeCon = (nome, genere, colore) => colore ? `${nome} ${genere === 'm' ? colore : FORME[colore]?.[{ f: 0, mp: 1, fp: 2 }[genere]] || colore}` : nome;

async function suBianco(blob) {
  const c = await inCanvas(blob, 512), x = c.getContext('2d');
  x.globalCompositeOperation = 'destination-over';
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  return x.getImageData(0, 0, c.width, c.height);
}

export async function colore(blob) {
  const c = await inCanvas(blob, 160);
  return coloreDi(c.getContext('2d').getImageData(0, 0, c.width, c.height));
}

let coda = Promise.resolve();
// Restituisce { colore, sicuro, scelte: [{ categoria, nome }] }, dalla più probabile.
export function consiglia(blob, progresso) {
  const lavoro = coda.then(async () => {
    const tinta = await colore(blob);
    const v = await calcola(await suBianco(blob), progresso), lungo = Math.hypot(...v);
    const punti = vettori().map((t, i) => t.reduce((s, x, k) => s + x * v[k], 0) / lungo * 100);
    const max = Math.max(...punti), tipi = {};
    punti.forEach((p, i) => {
      const [categoria, nome, genere] = VOCI[i], peso = Math.exp(p - max);
      const t = tipi[categoria] ||= { categoria, somma: 0, punta: 0 };
      t.somma += peso;
      if (peso > t.punta) Object.assign(t, { punta: peso, nome: nomeCon(nome, genere, tinta) });
    });
    const l = Object.values(tipi).sort((a, b) => b.somma - a.somma), tot = l.reduce((s, t) => s + t.somma, 0);
    return { colore: tinta, sicuro: l[0].somma / tot > 0.7, scelte: l.slice(0, 2).map(({ categoria, nome }) => ({ categoria, nome })) };
  });
  coda = lavoro.catch(() => {});
  return lavoro;
}
