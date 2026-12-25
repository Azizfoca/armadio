// Consiglia tipo, nome e colore guardando la foto. Decide sempre la persona: qui non si salva niente.
// Il modello (Marqo FashionSigLIP, licenza Apache 2.0) si scarica una volta sola e lavora sul telefono: le foto non escono.
import { inCanvas } from './immagini.js';
import { coloreDi } from './colore.js';
import { VOCI, VETTORI } from './vocabolario.js';

const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
const MODELLO = 'Marqo/marqo-fashionSigLIP';
export const PESO = 'circa 60 MB';

// Acceso dopo la prima volta che la persona lo chiede: prima non si scarica nulla.
export const acceso = () => { try { return localStorage.getItem('consigli') === 'si'; } catch { return false; } };
const accendi = () => { try { localStorage.setItem('consigli', 'si'); } catch { /* lo richiederà */ } };

let pronto;
function carica(progresso) {
  return pronto ||= (async () => {
    const T = await import(LIB);
    const fatti = {};
    const progress_callback = p => {
      if (p.status !== 'progress' || !p.total) return;
      fatti[p.file] = [p.loaded, p.total];
      const [a, b] = Object.values(fatti).reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]);
      if (b > 1e6) progresso?.(Math.min(99, Math.floor(a / b * 100)));
    };
    const [prepara, vista] = await Promise.all([
      T.AutoProcessor.from_pretrained(MODELLO, { progress_callback }),
      T.SiglipVisionModel.from_pretrained(MODELLO, { dtype: 'q4', progress_callback })]);
    accendi();
    return { T, prepara, vista };
  })().catch(e => { pronto = null; throw e; });
}

// Libera la memoria prima di altri lavori pesanti, come togliere lo sfondo a tante foto.
export async function libera() {
  const p = pronto;
  pronto = null;
  try { await (await p)?.vista.dispose(); } catch { /* non era caricato */ }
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
  return c;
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
    const { T, prepara, vista } = await carica(progresso);
    const { image_embeds: e } = await vista(await prepara(T.RawImage.fromCanvas(await suBianco(blob))));
    const v = e.data, lungo = Math.hypot(...v);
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
