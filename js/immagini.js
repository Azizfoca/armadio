// Foto: ridimensionamento, rimozione sfondo, ritaglio e riconoscimento del corpo.
// I modelli AI si scaricano da CDN al primo uso; le foto non lasciano il dispositivo.
const LIB_SFONDO = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm';
const LIB_POSA = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODELLO_POSA = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// Alcuni browser aprono certe foto (HEIC, WebP…) solo come immagine normale: secondo tentativo.
async function apriFoto(blob) {
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { /* prova sotto */ }
  const img = new Image(), u = URL.createObjectURL(blob);
  try {
    img.src = u;
    await img.decode();
    return await createImageBitmap(img);
  } finally { URL.revokeObjectURL(u); }
}

export async function inCanvas(blob, max = 1200) {
  const bmp = await apriFoto(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export const inBlob = (c, tipo = 'image/png') => new Promise(ok => c.toBlob(ok, tipo, 0.9));

export async function sfondoAI(blob, progresso) {
  const { removeBackground } = await import(LIB_SFONDO);
  return removeBackground(blob, { model: 'isnet_fp16', output: { format: 'image/png' },
    progress: (k, fatti, tot) => { if (k.startsWith('fetch') && tot) progresso?.(Math.floor(fatti / tot * 100)); } });
}

// Alternativa senza AI: cancella partendo dai bordi i pixel simili allo sfondo.
export async function sfondoSemplice(blob, tolleranza = 40) {
  const c = await inCanvas(blob);
  const x = c.getContext('2d');
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data, w = c.width, h = c.height;
  const bordo = [];
  for (let i = 0; i < w; i++) bordo.push(i, (h - 1) * w + i);
  for (let j = 0; j < h; j++) bordo.push(j * w, j * w + w - 1);
  const rif = [0, 1, 2].map(k => {
    const v = bordo.map(p => d[p * 4 + k]).sort((a, b) => a - b);
    return v[v.length >> 1];
  });
  const simile = p => Math.hypot(d[p * 4] - rif[0], d[p * 4 + 1] - rif[1], d[p * 4 + 2] - rif[2]) < tolleranza;
  const visto = new Uint8Array(w * h);
  const coda = [];
  const metti = p => { if (!visto[p] && simile(p)) { visto[p] = 1; coda.push(p); } };
  bordo.forEach(metti);
  while (coda.length) {
    const p = coda.pop();
    d[p * 4 + 3] = 0;
    if (p % w) metti(p - 1);
    if (p % w < w - 1) metti(p + 1);
    if (p >= w) metti(p - w);
    if (p < w * (h - 1)) metti(p + w);
  }
  x.putImageData(img, 0, 0);
  return inBlob(c);
}

// L'AI lascia aloni quasi invisibili: li cancella, insieme alle macchie isolate.
function pulisci(d, w, h) {
  const gruppo = new Int32Array(w * h), aree = [0];
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] < 100) d[i * 4 + 3] = 0;
  for (let i = 0; i < w * h; i++) {
    if (gruppo[i] || !d[i * 4 + 3]) continue;
    const n = aree.length, coda = [i];
    let area = 0;
    gruppo[i] = n;
    const metti = p => { if (!gruppo[p] && d[p * 4 + 3]) { gruppo[p] = n; coda.push(p); } };
    while (coda.length) {
      const p = coda.pop();
      area++;
      if (p % w) metti(p - 1);
      if (p % w < w - 1) metti(p + 1);
      if (p >= w) metti(p - w);
      if (p < w * (h - 1)) metti(p + w);
    }
    aree.push(area);
  }
  const minima = aree.reduce((a, b) => Math.max(a, b)) * 0.08;
  for (let i = 0; i < w * h; i++) if (gruppo[i] && aree[gruppo[i]] < minima) d[i * 4 + 3] = 0;
}

// Toglie i margini trasparenti: serve per misurare bene il capo sull'avatar.
export async function ritaglia(blob) {
  const c = await inCanvas(blob);
  const x2d = c.getContext('2d');
  const img = x2d.getImageData(0, 0, c.width, c.height);
  pulisci(img.data, c.width, c.height);
  x2d.putImageData(img, 0, 0);
  const { data } = img;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (data[(y * c.width + x) * 4 + 3]) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
  }
  if (x1 < 0) return blob;
  const o = document.createElement('canvas');
  o.width = x1 - x0 + 1;
  o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return inBlob(o);
}

let posa;
// Restituisce i punti del corpo (0..1) oppure null se non trova una persona.
export async function trovaCorpo(blob) {
  if (!posa) {
    const v = await import(LIB_POSA + '/+esm');
    const files = await v.FilesetResolver.forVisionTasks(LIB_POSA + '/wasm');
    posa = await v.PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODELLO_POSA }, runningMode: 'IMAGE'
    });
  }
  const p = posa.detect(await inCanvas(blob)).landmarks[0];
  if (!p) return null;
  const medio = (a, b) => ({
    x: (p[a].x + p[b].x) / 2,
    y: (p[a].y + p[b].y) / 2,
    w: Math.abs(p[a].x - p[b].x)
  });
  const punti = { spalle: medio(11, 12), fianchi: medio(23, 24), caviglie: medio(27, 28) };
  // Testa (naso e orecchie) e polso sinistro, per cappelli, occhiali e orologi.
  if (Math.abs(p[7].x - p[8].x) > 0.01) punti.testa = { x: p[0].x, y: p[0].y, w: Math.abs(p[7].x - p[8].x) };
  if ((p[15].visibility ?? 1) > 0.5) punti.polso = { x: p[15].x, y: p[15].y, w: 0 };
  return punti;
}
