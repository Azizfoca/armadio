// «Cosa mi metto?»: sceglie tra i capi puliti guardando tempo, occasione, colori e da quanto non li metti.
export const TEMPO = { caldo: 'Caldo', mezza: 'Mezza stagione', freddo: 'Freddo' };
export const OCCASIONI = ['casual', 'elegante', 'sportivo', 'lavoro', 'sera'];
const TAG_TEMPO = { caldo: 'estate', mezza: 'mezza stagione', freddo: 'inverno' };
const NEUTRI = /ner[oiae]|bianc|grig|beige|panna|crema|blu|jeans|denim|marron|kaki|cachi|antracite/;
const COLORI = ['ross', 'bordeaux', 'verd', 'giall', 'aranci', 'ros', 'viol', 'lill', 'azzurr', 'celest'];

export const tempoDi = mese => mese >= 5 && mese <= 8 ? 'caldo' : mese <= 1 || mese >= 10 ? 'freddo' : 'mezza';

export function occasioneDi(titolo) {
  const t = titolo.toLowerCase();
  if (/gal[aà]|matrimon|cerimon|laurea|battesim/.test(t)) return 'elegante';
  if (/lavor|colloqui|riunion/.test(t)) return 'lavoro';
  if (/palestra|corsa|partita|calcet|allenament/.test(t)) return 'sportivo';
  if (/cena|festa|serata|aperitiv|discotec/.test(t)) return 'sera';
  return '';
}

// Colore non neutro del capo, o '' se neutro o non scritto.
export function tinta(colore) {
  const c = (colore || '').toLowerCase().trim();
  if (!c || NEUTRI.test(c)) return '';
  return COLORI.find(k => c.includes(k)) || c;
}

export function scegli(capi, { tempo, occasione, oggi, caso = Math.random }) {
  const buoni = capi.filter(c => {
    if (c.stato !== 'pulito') return false;
    const stagioni = Object.values(TAG_TEMPO).filter(t => c.tag.includes(t));
    return !stagioni.length || stagioni.includes(TAG_TEMPO[tempo]);
  });
  const uno = (...k) => { const l = buoni.filter(c => k.includes(c.categoria)); return l[caso() * l.length | 0]; };
  const riposo = c => c.ultimo ? Math.min(30, Math.max(0, (new Date(oggi) - new Date(c.ultimo)) / 864e5)) / 15 : 2;
  const formale = ['elegante', 'lavoro', 'sera'].includes(occasione);
  let meglio = null;
  for (let i = 0; i < 200; i++) {
    const intero = caso() < (formale ? 0.4 : 0.1) && uno('vestito');
    const set = intero ? [intero] : [uno('maglia', 'camicia'), uno('pantaloni')];
    if (tempo === 'freddo') {
      if (!intero && occasione !== 'elegante' && caso() < 0.7) set.push(uno('felpa', 'maglione'));
      // Il maglione sta bene anche da elegante, la felpa no.
      if (!intero && occasione === 'elegante' && caso() < 0.4) set.push(uno('maglione'));
      if (!intero || caso() < 0.5) set.push(uno('giacca'));
    }
    if (tempo === 'mezza' && !intero) set.push(occasione === 'elegante' ? uno('giacca', 'maglione') : uno('felpa', 'maglione', 'giacca'));
    set.push(uno('scarpe'));
    if (!intero && set[1] && occasione !== 'sportivo' && caso() < (formale ? 1 : 0.5)) set.push(uno('cintura'));
    const l = set.filter(Boolean);
    if (!l.length) continue;
    const tinte = new Set(l.map(c => tinta(c.colore)).filter(Boolean));
    let voto = caso() * 1.5 - Math.max(0, tinte.size - 1) * 4;
    for (const c of l) {
      const occ = OCCASIONI.filter(o => c.tag.includes(o));
      if (occasione && occ.length) voto += (occ.includes(occasione) ? 3 : -3) / l.length * 2;
      voto += riposo(c) / l.length + (c.tag.includes('preferito') ? 0.4 : 0);
    }
    // Cintura e scarpe dello stesso colore stanno meglio.
    const [cinta, scarpe] = ['cintura', 'scarpe'].map(k => (l.find(c => c.categoria === k)?.colore || '').toLowerCase().trim());
    if (cinta && cinta === scarpe) voto += 1;
    const ha = (...k) => l.some(c => k.includes(c.categoria));
    if (ha('vestito') || (ha('maglia', 'camicia') && ha('pantaloni'))) voto += 20;
    if (!meglio || voto > meglio.voto) meglio = { voto, l };
  }
  return meglio?.l || [];
}

// Dal nome del file prova a capire il tipo di capo.
export function tipoDaNome(nome) {
  const n = nome.toLowerCase();
  const r = [[/pantal|jeans|short|bermuda/, 'pantaloni'], [/camic|shirt(?!.*t-shirt)/, 'camicia'], [/maglion|cardigan|pullover|dolcevita|lupetto/, 'maglione'], [/felp|hoodie/, 'felpa'],
    [/giacc|giubb|cappott|piumin/, 'giacca'], [/scarp|sneaker|stival/, 'scarpe'], [/complet/, 'vestito'], [/cintur/, 'cintura'], [/cappell|berrett|orolog|braccial|collan|sciarp|cravatt|occhial|guant|zain|bors/, 'accessorio']];
  if (/magli(?!on)|t-?shirt|polo/.test(n)) return 'maglia';
  return r.find(([e]) => e.test(n))?.[1] || '';
}
