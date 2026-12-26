// Disegna l'avatar (la tua foto scontornata, o un manichino) con i capi sopra.
export const W = 600, H = 900;
const ORDINE = ['pantaloni', 'scarpe', 'vestito', 'maglia', 'camicia', 'cintura', 'maglione', 'felpa', 'giacca', 'accessorio'];

// Dove si mette un accessorio: lo sceglie la persona, altrimenti si capisce dal nome.
export const POSTI = { testa: 'Testa', occhi: 'Occhi', collo: 'Collo', polso: 'Polso', mano: 'Mano', altro: 'Altro' };
export function postoDi(c) {
  if (POSTI[c.posto]) return c.posto;
  const n = (c.nome || '').toLowerCase();
  const r = [[/cappell|berrett|cuffi|bandan/, 'testa'], [/occhial/, 'occhi'], [/sciarp|cravatt|collan|papillon|foulard/, 'collo'], [/orolog|braccial|watch/, 'polso'], [/bors|guant/, 'mano']];
  return r.find(([e]) => e.test(n))?.[1] || 'altro';
}

const BASE = {
  spalle: { x: 300, y: 215, w: 130 },
  fianchi: { x: 300, y: 450, w: 80 },
  caviglie: { x: 300, y: 790, w: 80 }
};

const cache = new Map();
function immagine(blob) {
  if (!cache.has(blob)) cache.set(blob, createImageBitmap(blob));
  return cache.get(blob);
}

async function corpo(profilo) {
  if (!profilo?.foto) return { punti: BASE };
  const img = await immagine(profilo.foto);
  const k = Math.min(W / img.width, H / img.height) * 0.97;
  const r = { x: (W - img.width * k) / 2, y: H - img.height * k - 10, w: img.width * k, h: img.height * k };
  // Se il corpo non è stato riconosciuto, usa proporzioni medie sulla foto ritagliata.
  const media = {
    spalle: { x: 0.5, y: 0.2, w: Math.min(0.75, 0.21 * r.h / r.w) },
    fianchi: { x: 0.5, y: 0.5, w: Math.min(0.5, 0.11 * r.h / r.w) },
    caviglie: { x: 0.5, y: 0.93, w: Math.min(0.5, 0.11 * r.h / r.w) }
  };
  const punti = {};
  for (const [n, p] of Object.entries(profilo.punti || media)) {
    punti[n] = { x: r.x + p.x * r.w, y: r.y + p.y * r.h, w: p.w * r.w };
  }
  return { img, r, punti };
}

function manichino(x) {
  x.fillStyle = '#b9b0d6';
  const forma = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fill(); };
  x.beginPath(); x.ellipse(300, 125, 45, 58, 0, 0, 7); x.fill();
  x.fillRect(283, 170, 34, 40);
  forma([[225, 210], [375, 210], [350, 340], [362, 460], [238, 460], [250, 340]]);
  forma([[225, 212], [190, 450], [212, 455], [258, 240]]);
  forma([[375, 212], [410, 450], [388, 455], [342, 240]]);
  forma([[238, 455], [298, 455], [282, 810], [256, 810]]);
  forma([[302, 455], [362, 455], [344, 810], [318, 810]]);
}

// Larghezza e centro della stoffa a una certa altezza del capo (0 = cima, 1 = fondo).
// Al centro si prende solo il tratto continuo, così le maniche aperte non contano.
const sagome = new WeakMap();
function misura(img, quota, soloCentro) {
  if (!sagome.has(img)) {
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d');
    c.drawImage(img, 0, 0);
    sagome.set(img, c.getImageData(0, 0, img.width, img.height).data);
  }
  const d = sagome.get(img), y = Math.min(img.height - 1, Math.round(quota * img.height));
  const pieno = x => d[(y * img.width + x) * 4 + 3] > 100;
  let a = 0, b = img.width - 1;
  const meta = img.width >> 1;
  if (soloCentro && pieno(meta)) {
    a = b = meta;
    while (a > 0 && pieno(a - 1)) a--;
    while (b < img.width - 1 && pieno(b + 1)) b++;
  } else {
    while (a < b && !pieno(a)) a++;
    while (b > a && !pieno(b)) b--;
  }
  return { w: (b - a + 1) / img.width, c: (a + b + 1) / 2 / img.width };
}

// Il capo mantiene le sue proporzioni: al massimo un ritocco del 10% per vestire meglio.
const RITOCCO = 0.1;
function proporzioni(wIdeale, rapporto, hMin, hMax) {
  const h = Math.min(hMax, Math.max(hMin, wIdeale * rapporto)), w = h / rapporto;
  return { h, w: Math.min(w * (1 + RITOCCO), Math.max(w * (1 - RITOCCO), wIdeale)) };
}

const fra = (v, min, max) => Math.min(max, Math.max(min, v));

// Posizione automatica: si misura il capo e lo si adatta ai punti del corpo.
function posizione(capo, img, c) {
  const { spalle: s, fianchi: f, caviglie: v } = c;
  const busto = f.y - s.y, rapporto = img.height / img.width;
  let w, h, cx = s.x, y, centro = 0.5;
  switch (capo.categoria) {
    case 'maglia': case 'camicia': case 'maglione': case 'felpa': case 'giacca': {
      const largo = { maglia: 1.18, camicia: 1.2, maglione: 1.28, felpa: 1.32, giacca: 1.38 }[capo.categoria];
      // Il busto del capo (sotto le maniche) deve coprire il busto della persona.
      const m = misura(img, 0.72, true);
      centro = m.c;
      y = s.y - busto * 0.2;
      ({ w, h } = proporzioni(fra(s.w * largo / m.w, s.w * 1.2, s.w * 2.6), rapporto, busto * 1.1, busto * 1.6));
      break;
    }
    case 'pantaloni': {
      cx = f.x; y = f.y - busto * 0.2;
      const m = misura(img, 0.04, false);
      centro = m.c;
      w = fra(f.w * 1.9 / m.w, f.w * 1.6, f.w * 3.4);
      // Lunghi fino alle caviglie; quelli corti restano corti.
      const lungo = v.y - y + busto * 0.05;
      if (rapporto > 1.3) ({ w, h } = proporzioni(w, rapporto, lungo * 0.94, lungo * 1.04));
      else h = w * rapporto;
      break;
    }
    case 'vestito': {
      y = s.y - busto * 0.2;
      h = rapporto > 1.5 ? v.y - y : s.w * 1.8 * rapporto;
      w = h / rapporto;
      break;
    }
    case 'scarpe': cx = v.x; w = Math.max(v.w, f.w) * 1.7; h = w * rapporto; y = v.y - h * 0.3; break;
    case 'cintura': {
      // Distesa va alla vita; arrotolata, si vede solo sul davanti.
      cx = f.x; w = f.w * (rapporto > 0.5 ? 0.7 : 1.9); h = w * rapporto; y = f.y - busto * 0.16 - h / 2;
      break;
    }
    default: {
      const t = c.testa || { x: s.x, y: s.y - busto * 0.42, w: s.w * 0.45 };
      const p = c.polso || { x: s.x + s.w * 0.76, y: f.y };
      const alto = (hMax, wMax) => { h = Math.min(hMax, wMax * rapporto); w = h / rapporto; };
      switch (postoDi(capo)) {
        case 'testa': cx = t.x; alto(t.w * 1.6, t.w * 1.75); y = t.y - t.w * 0.45 - h * 0.85; break;
        case 'occhi': cx = t.x; alto(t.w * 0.8, t.w * 1.15); y = t.y - t.w * 0.25 - h / 2; break;
        case 'collo': alto(busto * 0.95, s.w * 0.6); y = s.y - busto * 0.14; break;
        case 'polso': cx = p.x; alto(s.w * 0.42, s.w * 0.24); y = p.y - h * 0.7; break;
        case 'mano': cx = p.x; alto(busto * 0.6, s.w * 0.75); y = p.y; break;
        default: w = s.w * 0.7; h = w * rapporto; y = s.y - h * 0.3;
      }
    }
  }
  const a = capo.aggiusta || { dx: 0, dy: 0, s: 1, l: 1 };
  const W2 = w * a.s * a.l, H2 = h * a.s;
  return { x: cx - W2 * centro + a.dx, y: y + a.dy, w: W2, h: H2 };
}

// Disegna la scena e restituisce i rettangoli dei capi (per trascinarli).
export async function disegna(canvas, profilo, capi, scelto) {
  const c = await corpo(profilo);
  const lista = [...capi].sort((a, b) => ORDINE.indexOf(a.categoria) - ORDINE.indexOf(b.categoria));
  const imgs = await Promise.all(lista.map(k => immagine(k.foto)));
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d');
  if (c.img) x.drawImage(c.img, c.r.x, c.r.y, c.r.w, c.r.h);
  else manichino(x);
  return lista.map((capo, i) => {
    const r = posizione(capo, imgs[i], c.punti);
    x.drawImage(imgs[i], r.x, r.y, r.w, r.h);
    if (capo.id === scelto) {
      x.setLineDash([8, 6]); x.strokeStyle = '#6c4cf1'; x.lineWidth = 3;
      x.strokeRect(r.x, r.y, r.w, r.h); x.setLineDash([]);
    }
    return { capo, ...r };
  });
}
