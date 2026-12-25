// Che colore è: guarda solo i pixel del capo, senza AI e senza internet.
// Lo sfondo è quello trasparente oppure, se non è stato tolto, quello che parte dai bordi.
const inLab = (r, g, b) => {
  const l = v => (v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92;
  const [R, G, B] = [l(r), l(g), l(b)];
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};

export function nomeColore(r, g, b) {
  const [L, a, bb] = inLab(r, g, b);
  const C = Math.hypot(a, bb), h = (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360;
  // Blu scuri e jeans hanno poco colore: senza questa riga sembrano grigi o neri.
  if (h >= 225 && h < 305 && C >= 4.5 && L >= 6 && L <= 74) return C < 12 || L <= 68 ? 'blu' : 'azzurro';
  if (L < 16 && C < 14 || L < 34 && C < 7) return 'nero';
  if (L > 82 && C < 9) return 'bianco';
  if (C < 7 || (C < 12 && h > 180 && h < 300 && L > 30)) return L > 88 ? 'bianco' : 'grigio';
  if (h >= 215 && h < 310) return L > 68 ? 'azzurro' : 'blu';
  if (h >= 310 && h < 338) return L > 72 && C < 30 ? 'rosa' : 'viola';
  if (h >= 338 || h < 48) {
    if (L > 62 && (h >= 338 || h < 30 || C < 45)) return C < 14 ? 'beige' : 'rosa';
    if (h >= 28 && h < 48 && C < 34) return 'marrone';
    if (L < 32) return 'bordeaux';
    return h > 42 && L > 56 ? 'arancione' : 'rosso';
  }
  if (h < 105) {
    if (C < 32 && L > 58) return 'beige';
    if (h < 72) return L < 52 || C < 40 ? 'marrone' : 'arancione';
    if (L > 62) return 'giallo';
    return h < 88 ? 'marrone' : 'verde';
  }
  return h < 195 ? 'verde' : L > 55 ? 'azzurro' : 'verde';
}

// Pixel del capo: 1 = capo, 0 = sfondo.
function maschera(d, w, h) {
  const n = w * h, m = new Uint8Array(n).fill(1);
  let vuoti = 0;
  for (let i = 0; i < n; i++) if (d[i * 4 + 3] < 128) { m[i] = 0; vuoti++; }
  if (vuoti > n * 0.03) return m;
  const bordo = [];
  for (let i = 0; i < w; i++) bordo.push(i, (h - 1) * w + i);
  for (let j = 0; j < h; j++) bordo.push(j * w, j * w + w - 1);
  const rif = [0, 1, 2].map(k => { const v = bordo.map(p => d[p * 4 + k]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const coda = [];
  const metti = p => {
    if (m[p] && Math.hypot(d[p * 4] - rif[0], d[p * 4 + 1] - rif[1], d[p * 4 + 2] - rif[2]) < 42) { m[p] = 0; coda.push(p); }
  };
  bordo.forEach(metti);
  while (coda.length) {
    const p = coda.pop();
    if (p % w) metti(p - 1);
    if (p % w < w - 1) metti(p + 1);
    if (p >= w) metti(p - w);
    if (p < n - w) metti(p + w);
  }
  const capo = m.reduce((a, v) => a + v, 0) / n;
  // Sfondo mosso, o capo dello stesso colore dello sfondo: si guarda solo il centro.
  if (capo < 0.08 || capo > 0.9) for (let i = 0; i < n; i++) m[i] = +(Math.abs(i % w - w / 2) < w * 0.22 && Math.abs((i / w | 0) - h / 2) < h * 0.22);
  return m;
}

export function coloreDi(img) {
  const { data: d, width: w, height: h } = img, m = maschera(d, w, h), voti = {};
  let tot = 0;
  for (let i = 0; i < w * h; i++) {
    if (!m[i]) continue;
    const k = nomeColore(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    voti[k] = (voti[k] || 0) + 1;
    tot++;
  }
  if (!tot) return '';
  // Le pieghe in ombra sembrano nere o grigie: un colore vero vince anche se non copre tutto.
  const ordine = Object.entries(voti).sort((a, b) => b[1] - a[1]);
  const vivo = ordine.find(([k, v]) => !['nero', 'grigio', 'bianco'].includes(k) && v > tot * 0.38);
  return (vivo || ordine[0])[0];
}
