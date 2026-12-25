// Nano Banana 3 (Google). La chiave la inserisce l'utente e resta nel browser:
// non sta nel codice e non finisce nella copia di sicurezza.
import { inCanvas, inBlob } from './immagini.js';

const URL_API = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MODELLO = 'gemini-nano-banana-3';

export const chiave = () => localStorage.getItem('chiaveGoogle') || '';
export const salvaChiave = k => k ? localStorage.setItem('chiaveGoogle', k) : localStorage.removeItem('chiaveGoogle');

// Foto ridotta, su fondo bianco, in base64.
async function parte(blob) {
  const c = await inCanvas(blob, 1024);
  const x = c.getContext('2d');
  x.globalCompositeOperation = 'destination-over';
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  return { type: 'image', mime_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.9).split(',')[1] };
}

function cercaImmagine(o) {
  if (!o || typeof o !== 'object') return null;
  if (o.type === 'image' && o.data) return o;
  // L'ultima immagine è quella finale.
  for (const v of Object.values(o).reverse()) {
    const trovata = cercaImmagine(v);
    if (trovata) return trovata;
  }
  return null;
}

async function genera(testo, foto) {
  if (!chiave()) throw new Error('Manca la chiave Google: inseriscila nella scheda «Io».');
  const r = await fetch(URL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chiave() },
    body: JSON.stringify({
      model: MODELLO,
      input: [{ type: 'text', text: testo }, ...await Promise.all(foto.map(parte))],
      response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '3:4', image_size: '1K' }
    })
  });
  const dati = await r.json().catch(() => null);
  if (!r.ok) {
    // Gli errori a volte arrivano dentro un elenco.
    const perche = [dati].flat()[0]?.error?.message || `errore ${r.status}`;
    if (r.status === 429) throw new Error('Limite raggiunto o pagamento non attivo sulla chiave Google.');
    throw new Error('Google: ' + perche);
  }
  const img = cercaImmagine(dati.steps || dati);
  if (!img) throw new Error('Google non ha restituito un’immagine. Riprova con un’altra foto.');
  const byte = Uint8Array.from(atob(img.data), c => c.charCodeAt(0));
  return inBlob(await inCanvas(new Blob([byte], { type: img.mime_type || 'image/jpeg' })));
}

export const sistemaCapo = foto => genera(
  'Product photo of only the main clothing item (or pair of shoes, or accessory) in this picture, for a wardrobe catalogue. ' +
  'Front view, neatly laid out as if on an invisible mannequin, wrinkles smoothed, even studio light. ' +
  'Keep exactly the same colours, fabric, pattern, logos, length and cut. No person, no hanger, no text, no shadows. ' +
  'The whole item visible and centred on a plain pure white background.', [foto]);

export const indossa = (persona, capi) => genera(
  'The first image is a photo of a person. The other images are clothing items: ' +
  capi.map(c => c.nome).join(', ') + '. ' +
  'Show the same person wearing all of these items, with realistic fit, proportions and folds. ' +
  'Keep face, hair, skin, body shape, height and pose exactly as in the first photo. Do not slim or reshape the body. ' +
  'Keep each item’s colours, pattern and logos. Full body from head to feet, plain light background.',
  [persona, ...capi.map(c => c.foto)]);
