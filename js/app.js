import * as db from './db.js';
import * as foto from './immagini.js';
import * as google from './google.js';
import { disegna, postoDi, POSTI, W, H } from './avatar.js';
import { guida, aiutoTua, aiutoCapi, TESTI, testoProva, testoUna, testoSeparate } from './guida.js';
import * as riconosci from './riconosci.js';
import { scegli, tempoDi, occasioneDi, tipoDaNome, TEMPO, OCCASIONI } from './scelta.js';

// Le API di Google sono spente: metti true per rivedere la chiave e i tasti automatici.
const API = false;
// La versione aperta dentro Claude non può scaricare i modelli AI: lì sfondo automatico e consigli non si mostrano.
const DENTRO_CLAUDE = !!window.DENTRO_CLAUDE, SITO = 'https://azizfoca.github.io/armadio/';

const CATEGORIE = { maglia: 'Maglie', camicia: 'Camicie', maglione: 'Maglioni', felpa: 'Felpe', giacca: 'Giacche', pantaloni: 'Pantaloni', vestito: 'Completi', scarpe: 'Scarpe', cintura: 'Cinture', accessorio: 'Accessori' };
const STATI = { pulito: '✨ Pulito', lavare: '🧺 Da lavare', altro: '📦 Altro' };
const TAG = ['elegante', 'casual', 'sportivo', 'lavoro', 'sera', 'estate', 'inverno', 'mezza stagione', 'preferito'];

const $ = s => document.querySelector(s);
const vista = $('#vista'), foglio = $('#foglio');
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const oggi = () => new Date().toLocaleDateString('sv');
const data = d => new Date(d + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

let urls = [];
const url = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };

let timer;
function avviso(testo, ms = 2500) {
  const a = $('#avviso');
  // Dentro il dialog aperto, altrimenti resta nascosto sotto.
  (foglio.open ? foglio : document.body).append(a);
  a.textContent = testo;
  a.hidden = false;
  clearTimeout(timer);
  if (ms) timer = setTimeout(() => a.hidden = true, ms);
}

function apri(html) {
  document.body.append($('#avviso'));
  foglio.innerHTML = `<div class="riga" style="justify-content:flex-end"><button data-chiudi>✕</button></div>${html}`;
  foglio.querySelector('[data-chiudi]').onclick = () => foglio.close();
  if (!foglio.open) foglio.showModal();
  foglio.scrollTop = 0;
}
const chiudi = () => foglio.close();

const chips = (voci, attivi, attr) => voci.map(([k, v]) =>
  `<button type="button" class="chip ${attivi.includes(k) ? 'on' : ''}" data-${attr}="${esc(k)}">${esc(v)}</button>`).join('');

const scaricaFile = (blob, nome) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

// Primo tocco: chiede conferma. Secondo tocco: fa.
const conferma = (b, fn) => {
  const prima = b.textContent;
  let t;
  b.onclick = () => {
    if (b.dataset.sicuro) { clearTimeout(t); return fn(); }
    b.dataset.sicuro = '1'; b.textContent = 'Sicuro?';
    t = setTimeout(() => { delete b.dataset.sicuro; b.textContent = prima; }, 3500);
  };
};

async function copiaTesto(t) {
  try { await navigator.clipboard.writeText(t); return avviso('Prompt copiato'); } catch { /* in http non c'è: si passa dalla selezione */ }
  const a = document.createElement('textarea');
  a.value = t;
  (foglio.open ? foglio : document.body).append(a);
  a.select();
  const ok = document.execCommand('copy');
  a.remove();
  avviso(ok ? 'Prompt copiato' : 'Tieni premuto sul testo e copialo');
}

// Vale per tutti i prompt, nella guida e accanto alle foto.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copia]');
  if (b) copiaTesto(TESTI[b.dataset.copia]);
});

function apriGuida() {
  apri(guida() + `<div class="riga" style="margin-top:14px">${window.Benvenuto?.tasti('cresci') || ''}</div>`);
  foglio.querySelector('[data-gia]').onclick = () => nuovoOutfit([]);
  foglio.querySelectorAll('[data-vai]').forEach(b => b.onclick = () => { chiudi(); vai(b.dataset.vai); });
}

const profilo = async () => (await db.leggi('profilo', 'io')) || { id: 'io' };

// Adatta i dati salvati con versioni precedenti, senza perdere niente.
async function aggiornaDati() {
  for (const c of await db.tutti('capi')) {
    // Le cinture prima stavano tra gli accessori.
    if (c.categoria === 'accessorio' && /cintur/i.test(c.nome)) { c.categoria = 'cintura'; await db.salva('capi', c); }
    if (STATI[c.stato]) continue;
    if (c.stato === 'stirare') { c.stato = 'altro'; c.nota = 'Da stirare'; }
    else c.stato = c.stato === 'lavaggio' ? 'lavare' : 'pulito';
    await db.salva('capi', c);
  }
}

// Copia di sicurezza: un file con foto e dati, da rimettere su qualsiasi dispositivo o indirizzo.
const ultimaCopia = () => { try { return JSON.parse(localStorage.getItem('ultimaCopia')); } catch { return null; } };
async function faiCopia() {
  if (window.top !== window.self) return avviso('Nell’anteprima non si può scaricare: fallo dall’app vera', 4000);
  avviso('Preparo la copia…', 0);
  const n = (await db.tutti('capi')).length;
  scaricaFile(await db.esporta(), `armadio-${oggi()}.json`);
  try { localStorage.setItem('ultimaCopia', JSON.stringify({ data: oggi(), n })); } catch { /* resta solo il promemoria */ }
  avviso('Copia scaricata: mettila su Drive o sul PC', 4000);
  mostra();
}

/* ---------- ARMADIO ---------- */
const filtro = { cat: '', stato: '', tag: '', testo: '' };

const scheda = (c, on) => `<button class="capo ${on ? 'on' : ''}" data-id="${c.id}">
  <img src="${url(c.foto)}" alt="">${c.stato !== 'pulito' ? `<i>${STATI[c.stato].split(' ')[0]}</i>` : ''}<span>${esc(c.nome)}</span></button>`;

async function armadio() {
  const [capi, p, outfit] = await Promise.all([db.tutti('capi'), profilo(), db.tutti('outfit')]);
  $('#azione').innerHTML = '<button id="tante">＋ Tante foto</button> <button class="primo" id="aggiungi">＋ Capo</button>';
  $('#aggiungi').onclick = () => modificaCapo();
  $('#tante').onclick = tanteFoto;
  const tags = [...new Set([...TAG, ...capi.flatMap(c => c.tag)])];
  const tappe = [
    ['foto', !!p.foto, 'La tua foto', 'Figura intera, di fronte'],
    ['capi', capi.length >= 5, 'I primi 5 vestiti', capi.length ? `Ne hai ${capi.length}` : '2 sopra, 2 pantaloni, 1 paio di scarpe'],
    ['outfit', outfit.length > 0, 'Il primo outfit', 'Scegli i vestiti e guarda come ti stanno']];
  const inizio = tappe.every(t => t[1]) ? '' : `<div class="card inizio"><h2>Per iniziare</h2><p style="margin-top:6px">Fotografa i tuoi vestiti, poi provali sulla tua foto.</p>
    ${tappe.map(([k, ok, t, s], i) => `<button class="tappa" data-tappa="${k}"><span class="fatto ${ok ? '' : 'no'}">${ok ? '✓' : i + 1}</span><span>${t}<small>${ok ? 'Fatto' : s}</small></span></button>`).join('')}
    <p style="margin-top:12px"><button class="primo" id="leggi" style="width:100%">Come fare foto che vengono bene</button></p></div>`;
  const daCopiare = capi.length - (ultimaCopia()?.n || 0);
  const promemoria = daCopiare >= 10 ? `<div class="card"><b>${daCopiare} capi non sono ancora nella copia di sicurezza</b>
    <p style="margin:6px 0 10px">Se cambi telefono o cancelli i dati del browser, con la copia li riprendi tutti.</p><button id="copiaOra">⬇️ Fai la copia</button></div>` : '';
  const altrove = DENTRO_CLAUDE ? `<div class="card"><b>Questa è la prova dentro Claude</b><p style="margin:6px 0 10px">L’app vera è sul sito: lì trovi anche lo sfondo automatico e i consigli 💡 sul tipo. I vestiti messi qui restano qui.</p><a class="btn primo" style="color:#fff;text-decoration:none;display:block" href="${SITO}" target="_blank" rel="noopener">Apri l’app vera</a></div>` : '';
  const soloOutfit = filtro.cat === 'outfit';
  vista.innerHTML = `${soloOutfit ? '' : altrove + inizio + promemoria}
    <input id="cerca" placeholder="Cerca (nome, colore, tag)" value="${esc(filtro.testo)}">
    <h3>Tipo</h3><div class="chips">${chips([['', 'Tutti'], ...Object.entries(CATEGORIE), ['outfit', 'Outfit']], [filtro.cat], 'cat')}</div>
    ${soloOutfit ? '' : `<div class="chips">${chips([['', 'Ogni stato'], ...Object.entries(STATI)], [filtro.stato], 'stato')}</div>
    <div class="chips">${chips([['', 'Ogni tag'], ...tags.map(t => [t, t])], [filtro.tag], 'tag')}</div>
    <div id="lista"></div>`}
    <section id="outfit"></section>`;
  const lista = () => {
    const t = filtro.testo.toLowerCase();
    sezioneOutfit(outfit, capi, soloOutfit || !(filtro.cat || filtro.stato || filtro.tag), t);
    if (soloOutfit) return;
    const l = capi.filter(c =>
      (!filtro.cat || c.categoria === filtro.cat) &&
      (!filtro.stato || c.stato === filtro.stato) &&
      (!filtro.tag || c.tag.includes(filtro.tag)) &&
      (!t || [c.nome, c.colore, c.nota || '', ...c.tag].join(' ').toLowerCase().includes(t)));
    $('#lista').innerHTML = l.length ? `<div class="griglia">${l.map(c => scheda(c)).join('')}</div>`
      : `<p class="vuoto">${capi.length ? 'Nessun capo con questi filtri.' : 'Armadio vuoto.<br>Tocca «＋ Capo» per il primo vestito, o «＋ Tante foto» se le hai già in galleria.'}</p>`;
    $('#lista').querySelectorAll('[data-id]').forEach(b => b.onclick = () => modificaCapo(capi.find(c => c.id === b.dataset.id)));
  };
  if (soloOutfit) $('[data-cat].on').scrollIntoView({ block: 'nearest', inline: 'center' });
  if (promemoria && !soloOutfit) $('#copiaOra').onclick = faiCopia;
  if (inizio && !soloOutfit) {
    $('#leggi').onclick = apriGuida;
    vista.querySelectorAll('[data-tappa]').forEach(b => b.onclick = () => ({ foto: () => vai('io'), capi: () => modificaCapo(), outfit: () => vai('prova') })[b.dataset.tappa]());
  }
  lista();
  $('#cerca').oninput = e => { filtro.testo = e.target.value; lista(); };
  for (const k of ['cat', 'stato', 'tag']) {
    vista.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => { filtro[k] = b.dataset[k]; mostra(); });
  }
}

// In fondo all'armadio: gli outfit salvati. Si cercano anche dal nome dei capi che contengono.
function sezioneOutfit(outfit, capi, vedi, testo) {
  const el = $('#outfit');
  el.hidden = !vedi;
  if (!vedi) return;
  const dentro = o => capi.filter(c => o.capi?.includes(c.id));
  const l = outfit.filter(o => !testo || [o.nome, ...dentro(o).map(c => c.nome)].join(' ').toLowerCase().includes(testo))
    .sort((a, b) => ((b.creato || '') + b.id).localeCompare((a.creato || '') + a.id));
  el.innerHTML = `<h2 style="margin:22px 0 8px">I miei outfit</h2>
    ${l.length ? `<div class="duo">${l.map(o => { const n = dentro(o).length; return `<button class="capo outfit" data-outfit="${o.id}"><img alt=""><span>${esc(o.nome)}</span><small>${n ? `${n} ${n === 1 ? 'capo' : 'capi'}` : 'Capi da scegliere'}</small></button>`; }).join('')}</div>`
      : `<p class="vuoto" style="padding:14px 10px">${outfit.length ? 'Nessun outfit con questa ricerca.' : 'Nessun outfit salvato.'}</p>`}
    <div class="riga" style="margin-top:10px"><button class="cresci" id="fotoOutfit">📷 Da una foto</button><button class="cresci" id="componi">🧍 Componi in Prova</button></div>`;
  $('#fotoOutfit').onclick = () => nuovoOutfit([]);
  $('#componi').onclick = () => { inModifica = null; vai('prova'); };
  el.querySelectorAll('[data-outfit]').forEach(async b => {
    const o = l.find(x => x.id === b.dataset.outfit);
    b.onclick = () => apriOutfit(o.id);
    try { const i = await immagineOutfit(o); if (b.isConnected) b.querySelector('img').src = url(i); } catch (e) { console.error(e); }
  });
}
const vaiOutfit = () => { Object.assign(filtro, { cat: 'outfit', testo: '' }); vai('armadio'); };

const nonSiApre = f => /\.hei[cf]$/i.test(f.name) || /hei[cf]/.test(f.type)
  ? 'Questa foto è in formato HEIC (iPhone) e qui non si apre. Falle uno screenshot, o salvala in JPG, e carica quello.'
  : 'Non riesco ad aprire questa foto. Prova con un’altra, o con uno screenshot.';

// Scelta foto + rimozione sfondo, usata per capi, avatar e outfit.
function sceltaFoto(el, alPronta, capo = false) {
  el.innerHTML = `
    <div class="riga">
      <label class="btn primo cresci">📷 Scatta<input type="file" accept="image/*" capture="environment"></label>
      <label class="btn cresci">🖼️ Galleria<input type="file" accept="image/*"></label>
    </div>
    <div hidden><img class="anteprima" alt="Anteprima">
      <div class="chips va" style="margin-top:8px">${chips([...(API && capo ? [['google', '✨ Sistema con Google']] : []), ...(DENTRO_CLAUDE ? [] : [['ai', '🪄 Togli sfondo (AI)']]), ['semplice', 'Sfondo a tinta unita'], ['originale', 'Originale']], ['originale'], 'm')}</div>
      <p class="nota" style="font-size:13px">Togliere lo sfondo è facoltativo: serve per la scheda Prova, non per Gemini.</p>
    </div>`;
  const box = el.children[1], img = box.querySelector('img');
  let originale;
  const usa = (blob, modo) => {
    img.src = url(blob);
    box.hidden = false;
    box.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === modo));
    alPronta(blob);
  };
  let giro = 0;
  const applica = async modo => {
    const n = ++giro;
    alPronta(null);
    try {
      let b = originale;
      if (modo === 'ai') { avviso('Tolgo lo sfondo… la prima volta ci mette un po’', 0); b = await foto.ritaglia(await foto.sfondoAI(originale)); }
      if (modo === 'google') {
        avviso('Google sta sistemando il capo…', 0);
        b = await google.sistemaCapo(originale);
        b = await foto.ritaglia(await foto.sfondoAI(b).catch(() => foto.sfondoSemplice(b)));
      }
      if (modo === 'semplice') b = await foto.ritaglia(await foto.sfondoSemplice(originale));
      if (n !== giro) return;
      usa(b, modo);
      if (modo === 'ai') avviso('Sfondo tolto ✔');
      if (modo === 'google') avviso('Capo sistemato ✔');
    } catch (e) {
      console.error(e);
      if (n !== giro) return;
      usa(originale, 'originale');
      avviso(modo === 'google' ? e.message : 'AI non disponibile (serve internet). Prova «tinta unita».', 6000);
    }
  };
  el.querySelectorAll('input').forEach(i => i.onchange = async () => {
    const f = i.files[0];
    if (!f) return;
    const n = ++giro;
    avviso('Apro la foto…', 0);
    let letta;
    try { letta = await foto.inBlob(await foto.inCanvas(f)); } catch (e) { console.error(e); }
    // Svuotato, altrimenti scegliere di nuovo la stessa foto non farebbe niente.
    i.value = '';
    if (n !== giro) return;
    if (!letta) return avviso(nonSiApre(f), 7000);
    $('#avviso').hidden = true;
    originale = letta;
    usa(originale, 'originale');
  });
  box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => originale && applica(b.dataset.m));
  return { mostraEsistente: blob => { originale = blob; usa(blob, 'originale'); } };
}

function modificaCapo(capo) {
  const c = capo ? { ...capo, tag: [...capo.tag] } : { id: db.nuovoId(), nome: '', categoria: 'maglia', colore: '', stato: 'pulito', tag: [], usi: 0, creato: oggi() };
  apri(`<h2>${capo ? 'Modifica capo' : 'Nuovo capo'}</h2><div id="sf"></div><div id="consiglio"></div>${aiutoCapi()}
    <label>Nome</label><input id="nome" value="${esc(c.nome)}" placeholder="es. Camicia bianca">
    <label>Tipo</label><select id="categoria">${Object.entries(CATEGORIE).map(([k, v]) => `<option value="${k}" ${k === c.categoria ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <div id="dove"><h3>Dove va?</h3><div class="chips va"></div></div>
    <label>Colore</label><input id="colore" value="${esc(c.colore)}">
    <h3>Stato</h3><div class="chips va" id="stati"></div>
    <input id="nota" maxlength="60" value="${esc(c.nota || '')}" placeholder="es. prestata a un amico, dal sarto" aria-label="Che cosa ha questo capo?">
    <h3>Tag</h3><div class="chips va" id="tags"></div>
    <div class="riga"><input class="cresci" id="nuovoTag" placeholder="Tag personalizzato" style="width:auto"><button id="piu">Aggiungi</button></div>
    ${capo ? `<p style="margin:12px 0">Indossato ${c.usi} volte${c.ultimo ? `, l'ultima ${data(c.ultimo)}` : ''}</p>
      <h3>L'ho messo oggi</h3><div class="riga"><button id="usato">È ancora pulito</button><button id="usatoLava">🧺 Da lavare</button><button class="pericolo" id="via">Elimina</button></div>` : ''}
    <p style="margin-top:14px"><button class="primo" id="ok" style="width:100%">Salva</button></p>`);
  const q = s => foglio.querySelector(s);
  // Solo per gli accessori: in Prova l'orologio va al polso, il cappello in testa.
  const disegnaDove = () => {
    const acc = q('#categoria').value === 'accessorio';
    q('#dove').hidden = !acc;
    if (!acc) return;
    q('#dove .chips').innerHTML = chips(Object.entries(POSTI), [postoDi({ posto: c.posto, nome: q('#nome').value })], 'posto');
    // Cambiando posto, le vecchie regolazioni a mano non valgono più.
    q('#dove').querySelectorAll('[data-posto]').forEach(b => b.onclick = () => { c.posto = b.dataset.posto; delete c.aggiusta; disegnaDove(); });
  };
  q('#nome').oninput = q('#categoria').onchange = disegnaDove;
  disegnaDove();
  const consiglio = mostraConsiglio(q('#consiglio'), {
    uguale: r => (!r.categoria || r.categoria === q('#categoria').value) && r.colore === q('#colore').value.trim().toLowerCase(),
    accetta: r => {
      if (r.categoria) q('#categoria').value = r.categoria;
      if (r.colore) q('#colore').value = r.colore;
      if (r.nome && !q('#nome').value.trim()) q('#nome').value = r.nome;
      disegnaDove();
    }
  });
  const sf = sceltaFoto(q('#sf'), b => { c.foto = b; if (b) consiglio(b, b !== capo?.foto); }, true);
  if (capo) sf.mostraEsistente(capo.foto);
  const campi = () => { c.nome = q('#nome').value.trim(); c.categoria = q('#categoria').value; c.colore = q('#colore').value.trim(); c.nota = c.stato === 'altro' ? q('#nota').value.trim() : ''; };
  const disegnaChips = () => {
    q('#stati').innerHTML = chips(Object.entries(STATI), [c.stato], 's');
    q('#tags').innerHTML = chips([...new Set([...TAG, ...c.tag])].map(t => [t, t]), c.tag, 't');
    q('#nota').hidden = c.stato !== 'altro';
    q('#stati').querySelectorAll('button').forEach(b => b.onclick = () => { c.stato = b.dataset.s; disegnaChips(); });
    q('#tags').querySelectorAll('button').forEach(b => b.onclick = () => {
      c.tag = c.tag.includes(b.dataset.t) ? c.tag.filter(t => t !== b.dataset.t) : [...c.tag, b.dataset.t];
      disegnaChips();
    });
  };
  disegnaChips();
  q('#piu').onclick = () => {
    const t = q('#nuovoTag').value.trim().toLowerCase();
    if (t && !c.tag.includes(t)) c.tag.push(t);
    q('#nuovoTag').value = '';
    disegnaChips();
  };
  const salva = async msg => {
    campi();
    if (!c.foto) return avviso('Manca la foto (o è ancora in lavorazione)');
    c.nome ||= CATEGORIE[c.categoria];
    await db.salva('capi', c);
    chiudi(); avviso(msg); mostra();
  };
  q('#ok').onclick = () => salva('Salvato nell’armadio');
  if (capo) {
    // Più tocchi nello stesso giorno contano una volta sola.
    const messo = stato => { if (c.ultimo !== oggi()) c.usi++; c.ultimo = oggi(); c.stato = stato; salva(stato === 'lavare' ? 'Segnato, è tra le cose da lavare' : 'Segnato, resta pulito'); };
    q('#usato').onclick = () => messo('pulito');
    q('#usatoLava').onclick = () => messo('lavare');
    conferma(q('#via'), async () => {
      await db.elimina('capi', c.id);
      chiudi(); mostra();
    });
  }
}

// Il riquadro 💡: propone, e cambia i campi solo se la persona tocca un consiglio.
function mostraConsiglio(el, { accetta, uguale }) {
  let giro = 0;
  return async (blob, subito) => {
    const n = ++giro, vecchio = () => n !== giro || !el.isConnected || !foglio.open;
    const riquadro = html => { el.innerHTML = `<div class="consiglio">${html}</div>`; };
    const chiedi = () => {
      riquadro(`<button data-vaiai>💡 Consigliami tipo e colore</button>${riconosci.acceso() ? '' : `<p class="nota">La prima volta scarica ${riconosci.PESO}: meglio col Wi-Fi. La foto resta sul telefono.</p>`}`);
      el.querySelector('[data-vaiai]').onclick = guarda;
    };
    const proponi = (titolo, voci) => {
      riquadro(`<b>💡 ${titolo}</b><div class="riga">${voci.map((v, i) => `<button data-si="${i}" class="${i ? '' : 'primo'}">${i || voci.length > 1 ? '' : '✓ '}${esc(v.etichetta)}</button>`).join('')}<button data-no>${voci.length > 1 ? 'Nessuno' : 'No'}</button></div>`);
      el.querySelectorAll('[data-si]').forEach(b => b.onclick = () => { accetta(voci[b.dataset.si]); el.innerHTML = ''; });
      el.querySelector('[data-no]').onclick = () => { el.innerHTML = ''; };
    };
    const guarda = async () => {
      riquadro('<span role="status">💡 Guardo che capo è…</span>');
      try {
        const r = await riconosci.consiglia(blob, p => { if (!vecchio()) riquadro(`<span role="status">💡 Scarico quello che serve: ${p}%</span>`); });
        if (vecchio()) return;
        const voci = r.scelte.slice(0, r.sicuro ? 1 : 2).map(s => ({ ...s, colore: r.colore, etichetta: s.nome }));
        if (r.sicuro && uguale(voci[0])) { el.innerHTML = ''; return; }
        proponi(r.sicuro ? 'Secondo me è:' : 'Non sono sicuro. È uno di questi?', voci);
      } catch (e) {
        console.error(e);
        if (vecchio()) return;
        // Senza modello resta il colore, che non ha bisogno di internet.
        const colore = await riconosci.colore(blob).catch(() => '');
        if (vecchio()) return;
        if (colore) proponi('Il tipo ora non riesco a riconoscerlo (serve internet). Il colore mi sembra:', [{ colore, etichetta: colore }]);
        else riquadro('<span>Non riesco a riconoscerlo: scegli tu tipo e colore.</span>');
      }
    };
    // Il colore si legge dalla foto senza scaricare niente.
    const soloColore = async () => {
      const colore = await riconosci.colore(blob).catch(() => '');
      if (vecchio()) return;
      if (colore && !uguale({ colore })) proponi('Il colore mi sembra:', [{ colore, etichetta: colore }]); else el.innerHTML = '';
    };
    if (DENTRO_CLAUDE) soloColore();
    else if (subito && riconosci.acceso()) guarda(); else chiedi();
  };
}

function tanteFoto() {
  apri(`<h2>Carica tante foto</h2><p style="margin:6px 0">Selezionale tutte insieme, anche di tipi diversi. Un capo per foto. ${DENTRO_CLAUDE ? "Nel passaggio dopo scegli il tipo e ti consiglio il colore." : "Nel passaggio dopo ti consiglio tipo e colore, e decidi tu."}</p>
    <label class="btn primo" style="width:100%">🖼️ Scegli le foto<input type="file" id="molte" accept="image/*" multiple></label>${aiutoCapi()}`);
  foglio.querySelector('#molte').onchange = e => { if (e.target.files.length) tipiFoto([...e.target.files]); };
}

// Per ogni foto: nome, tipo e colore, con un consiglio da accettare o ignorare.
function tipiFoto(file) {
  const voci = file.map(f => ({ f, tipo: tipoDaNome(f.name) }));
  const opz = sel => `<option value="">Che cos’è?</option>${Object.entries(CATEGORIE).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('')}`;
  apri(`<h2>${file.length === 1 ? '1 foto' : file.length + ' foto'}</h2>
    <div id="consigli" class="consiglio"></div>
    <label>Metti lo stesso tipo a quelle ancora vuote</label><select id="tutte">${opz('')}</select>
    <div>${voci.map((v, i) => `<div class="fila"><img src="${url(v.f)}" alt=""><div><input data-nome="${i}" placeholder="Nome, es. Maglietta bianca" aria-label="Nome della foto ${i + 1}"><select data-tipo="${i}" aria-label="Tipo della foto ${i + 1}">${opz(v.tipo)}</select><input data-colore="${i}" placeholder="Colore" aria-label="Colore della foto ${i + 1}"><div data-idea="${i}"></div></div></div>`).join('')}</div>
    ${DENTRO_CLAUDE ? '' : `<h3>Sfondo</h3><div class="chips va">${chips([['si', 'Togli lo sfondo'], ['no', 'Lascia com’è']], ['si'], 'sf')}</div>`}
    <p style="margin-top:14px"><button class="primo" id="ok" style="width:100%">Metti nell’armadio</button></p>`);
  const q = s => foglio.querySelector(s), tipi = [...foglio.querySelectorAll('[data-tipo]')];
  let togli = !DENTRO_CLAUDE;
  // Consigli: uno alla volta, così il telefono non si blocca.
  const idee = new Map(), pannello = q('#consigli');
  const campo = (k, i) => q(`[data-${k}="${i}"]`);
  const accetta = (i, s) => {
    campo('tipo', i).value = s.categoria;
    if (s.colore) campo('colore', i).value = s.colore;
    if (!campo('nome', i).value.trim()) campo('nome', i).value = s.nome;
    chiudiIdea(i);
  };
  const chiudiIdea = i => { idee.delete(i); campo('idea', i).innerHTML = ''; tasti(); };
  // Si ferma quando si salva o si chiude la finestra.
  let finito = false, fermo = false;
  const via = () => fermo || !pannello.isConnected || !foglio.open;
  const tasti = () => {
    const sicure = [...idee].filter(([, r]) => r.sicuro);
    if (!finito || fermo) return;
    pannello.hidden = !idee.size;
    pannello.innerHTML = sicure.length ? `<button class="primo" id="siTutti">✓ Accetta ${sicure.length === 1 ? 'il consiglio sicuro' : `i ${sicure.length} consigli sicuri`}</button>` : '<span>Restano solo consigli incerti: scegli tu.</span>';
    if (sicure.length) q('#siTutti').onclick = () => sicure.forEach(([i, r]) => accetta(i, { ...r.scelte[0], colore: r.colore }));
  };
  const guardaTutte = async () => {
    let errori = 0;
    for (const i of voci.keys()) {
      if (via()) return;
      pannello.innerHTML = `<span role="status">💡 Guardo la foto ${i + 1} di ${voci.length}…</span>`;
      try {
        const r = await riconosci.consiglia(voci[i].f, p => { if (!via()) pannello.innerHTML = `<span role="status">💡 Scarico quello che serve: ${p}%</span>`; });
        if (via()) return;
        idee.set(i, r);
        const l = r.scelte.slice(0, r.sicuro ? 1 : 2);
        campo('idea', i).innerHTML = `<div class="idea">${r.sicuro ? '💡' : '💡 Forse:'} ${l.map((s, n) => `<button class="chip" data-si="${n}">${r.sicuro ? '✓ ' : ''}${esc(s.nome)}</button>`).join('')}<button class="chip" data-no aria-label="Ignora il consiglio">✕</button></div>`;
        campo('idea', i).querySelectorAll('[data-si]').forEach(b => b.onclick = () => accetta(i, { ...l[b.dataset.si], colore: r.colore }));
        campo('idea', i).querySelector('[data-no]').onclick = () => chiudiIdea(i);
      } catch (e) {
        if (via()) return;
        console.error(e);
        // Se non parte il modello è inutile insistere su tutte le altre foto.
        if (!riconosci.acceso() || ++errori > 2) { pannello.innerHTML = '<span>Non riesco a riconoscerli ora (serve internet): scegli tu i tipi.</span>'; return; }
      }
    }
    finito = true;
    tasti();
  };
  const soloColori = async () => {
    for (const i of voci.keys()) {
      const colore = await riconosci.colore(voci[i].f).catch(() => '');
      if (via()) return;
      if (!colore || campo('colore', i).value.trim()) continue;
      campo('idea', i).innerHTML = `<div class="idea">💡 <button class="chip" data-si>✓ ${esc(colore)}</button><button class="chip" data-no aria-label="Ignora il consiglio">✕</button></div>`;
      campo('idea', i).querySelector('[data-si]').onclick = () => { campo('colore', i).value = colore; campo('idea', i).innerHTML = ''; };
      campo('idea', i).querySelector('[data-no]').onclick = () => { campo('idea', i).innerHTML = ''; };
    }
  };
  if (DENTRO_CLAUDE) { pannello.hidden = true; soloColori(); }
  else if (riconosci.acceso()) guardaTutte();
  else {
    pannello.innerHTML = `<button id="vaiai">💡 Consigliami tipo e colore</button><p class="nota">La prima volta scarica ${riconosci.PESO}: meglio col Wi-Fi. Le foto restano sul telefono.</p>`;
    q('#vaiai').onclick = guardaTutte;
  }
  foglio.querySelectorAll('[data-sf]').forEach(b => b.onclick = () => {
    togli = b.dataset.sf === 'si';
    foglio.querySelectorAll('[data-sf]').forEach(x => x.classList.toggle('on', x === b));
  });
  q('#tutte').onchange = e => tipi.forEach(t => { if (!t.value) t.value = e.target.value; });
  q('#ok').onclick = async () => {
    const vuota = tipi.find(t => !t.value);
    if (vuota) {
      const n = tipi.filter(t => !t.value).length;
      tipi.forEach(t => t.classList.toggle('manca', !t.value));
      vuota.scrollIntoView({ block: 'center' });
      return avviso(n === 1 ? 'Manca il tipo in una foto: è quella evidenziata' : `Manca il tipo in ${n} foto: sono evidenziate`, 5000);
    }
    fermo = true;
    voci.forEach((v, i) => { v.tipo = tipi[i].value; v.nome = campo('nome', i).value.trim(); v.colore = campo('colore', i).value.trim(); });
    chiudi();
    avviso('Salvo le foto…', 0);
    riconosci.libera();
    const conta = {};
    (await db.tutti('capi')).forEach(c => { conta[c.categoria] = (conta[c.categoria] || 0) + 1; });
    // Prima si salvano tutte così come sono, poi si toglie lo sfondo: se qualcosa si ferma, i vestiti ci sono già.
    const salvati = [];
    let interi = 0;
    for (const [i, v] of voci.entries()) {
      avviso(`Salvo la foto ${i + 1} di ${voci.length}…`, 0);
      try {
        const b = await foto.inBlob(await foto.inCanvas(v.f));
        conta[v.tipo] = (conta[v.tipo] || 0) + 1;
        const c = { id: db.nuovoId(), nome: v.nome || `${CATEGORIE[v.tipo]} ${conta[v.tipo]}`, categoria: v.tipo, colore: v.colore, stato: 'pulito', tag: [], usi: 0, creato: oggi(), foto: b };
        await db.salva('capi', c);
        salvati.push(c);
      } catch (err) { console.error(err); }
    }
    const n = salvati.length;
    if (attuale === 'armadio') await mostra();
    if (togli) for (const [i, { id, foto: b }] of salvati.entries()) {
      const dove = `Tolgo lo sfondo: ${i + 1} di ${n}`;
      avviso(`${dove}…`, 0);
      try {
        const pulita = await foto.ritaglia(await foto.sfondoAI(b, p => avviso(p < 100 ? `${dove}. Scarico quello che serve: ${p}%` : `${dove}…`, 0)));
        // Riletto adesso: nel frattempo il capo può essere stato modificato o eliminato.
        const c = await db.leggi('capi', id);
        if (c) await db.salva('capi', { ...c, foto: pulita });
      } catch (err) { console.error(err); interi++; }
    }
    avviso(`${n} capi aggiunti${interi ? `, ${interi} con lo sfondo` : ''}${n < voci.length ? `, ${voci.length - n} non leggibili` : ''}`, 5000);
    if (attuale === 'armadio' && !foglio.open) mostra();
  };
}

/* ---------- PROVA ---------- */
let addosso = [], scelto = null, inModifica = null; // inModifica: l'outfit salvato aperto in Prova

async function prova() {
  $('#azione').innerHTML = '<button id="caso">🎲 Cosa mi metto?</button>';
  const [capi, io] = await Promise.all([db.tutti('capi'), profilo()]);
  addosso = addosso.map(a => capi.find(c => c.id === a.id)).filter(Boolean);
  const aperto = inModifica && await db.leggi('outfit', inModifica);
  vista.innerHTML = `${aperto ? `<div class="card"><b>Hai aperto «${esc(aperto.nome)}»</b><p style="margin-top:4px">Tocca qui sotto una cintura, le scarpe o altro per aggiungerli. Tocca un capo già scelto per toglierlo.</p></div>` : ''}<canvas id="scena" width="${W}" height="${H}"></canvas>
    <div class="card" id="regola" hidden></div>
    <div class="riga" style="margin:10px 0">
      <button class="primo" id="gemini" style="width:100%">✨ Vestimi con Gemini</button>
      ${API && google.chiave() ? '<button id="vero" style="width:100%">⚡ Vestimi in automatico (chiave API)</button>' : ''}
      ${aperto ? '<button class="cresci" id="aggiornaOutfit">💾 Salva le modifiche</button><button class="cresci" id="salvaOutfit">Salva come nuovo</button>' : '<button class="cresci" id="salvaOutfit">💾 Salva outfit</button>'}<button id="svesti">Togli tutto</button>
      <button id="gia" style="width:100%">📷 Sono già vestito: salva la foto</button>
    </div>
    ${io.foto ? '' : '<p class="card">Stai usando il manichino. Vai in «Io» per creare il tuo avatar.</p>'}
    ${Object.entries(CATEGORIE).map(([k, v]) => {
      const l = capi.filter(c => c.categoria === k);
      return l.length ? `<h3>${v}</h3><div class="griglia">${l.map(c => scheda(c, addosso.some(a => a.id === c.id))).join('')}</div>` : '';
    }).join('') || '<p class="vuoto">Aggiungi prima qualche capo nell’armadio.</p>'}`;
  const tela = $('#scena');
  let pezzi = [];
  const ridisegna = async () => { pezzi = await disegna(tela, io, addosso, scelto); };
  const regola = () => {
    const c = addosso.find(a => a.id === scelto), r = $('#regola');
    r.hidden = !c;
    if (!c) return;
    c.aggiusta ||= { dx: 0, dy: 0, s: 1, l: 1 };
    r.innerHTML = `<b>${esc(c.nome)}</b> — trascinalo per spostarlo
      <label>Grandezza</label><input type="range" id="rs" min="0.4" max="2" step="0.02" value="${c.aggiusta.s}">
      <label>Larghezza</label><input type="range" id="rl" min="0.5" max="1.8" step="0.02" value="${c.aggiusta.l}">
      <button id="reset">Posizione automatica</button>`;
    const metti = (k, v) => { c.aggiusta[k] = v; ridisegna(); };
    $('#rs').oninput = e => metti('s', +e.target.value);
    $('#rl').oninput = e => metti('l', +e.target.value);
    $('#rs').onchange = $('#rl').onchange = () => db.salva('capi', c);
    $('#reset').onclick = async () => { delete c.aggiusta; await db.salva('capi', c); regola(); ridisegna(); };
  };
  const punto = e => {
    const b = tela.getBoundingClientRect();
    return { x: (e.clientX - b.left) * W / b.width, y: (e.clientY - b.top) * H / b.height };
  };
  let presa;
  tela.onpointerdown = e => {
    const p = punto(e);
    const t = [...pezzi].reverse().find(r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    scelto = t?.capo.id || null;
    if (t) {
      t.capo.aggiusta ||= { dx: 0, dy: 0, s: 1, l: 1 };
      presa = { c: t.capo, p, dx: t.capo.aggiusta.dx, dy: t.capo.aggiusta.dy };
      tela.setPointerCapture(e.pointerId);
    }
    regola(); ridisegna();
  };
  tela.onpointermove = e => {
    if (!presa) return;
    const p = punto(e);
    presa.c.aggiusta.dx = presa.dx + p.x - presa.p.x;
    presa.c.aggiusta.dy = presa.dy + p.y - presa.p.y;
    ridisegna();
  };
  tela.onpointerup = tela.onpointercancel = () => { if (presa) db.salva('capi', presa.c); presa = null; };
  vista.querySelectorAll('[data-id]').forEach(b => b.onclick = () => {
    const c = capi.find(k => k.id === b.dataset.id);
    if (addosso.some(a => a.id === c.id)) addosso = addosso.filter(a => a.id !== c.id);
    else {
      // Un solo capo per tipo (accessori: uno per posto); il vestito intero sostituisce sopra e sotto.
      const via = { vestito: ['vestito', 'maglia', 'camicia', 'maglione', 'felpa', 'giacca', 'pantaloni'], maglia: ['maglia', 'camicia', 'vestito'], camicia: ['camicia', 'maglia', 'vestito'],
        maglione: ['maglione', 'felpa', 'vestito'], felpa: ['felpa', 'maglione', 'vestito'], giacca: ['giacca', 'vestito'], pantaloni: ['pantaloni', 'vestito'], accessorio: [] }[c.categoria] || [c.categoria];
      const stessoPosto = a => c.categoria === 'accessorio' && a.categoria === 'accessorio' && postoDi(c) !== 'altro' && postoDi(a) === postoDi(c);
      addosso = [...addosso.filter(a => !via.includes(a.categoria) && !stessoPosto(a)), c];
    }
    b.classList.toggle('on');
    vista.querySelectorAll('[data-id]').forEach(x => x.classList.toggle('on', addosso.some(a => a.id === x.dataset.id)));
    scelto = null; regola(); ridisegna();
  });
  $('#svesti').onclick = () => { addosso = []; scelto = inModifica = null; mostra(); };
  if (aperto) $('#aggiornaOutfit').onclick = async () => {
    if (!addosso.length) return avviso('Scegli almeno un capo');
    await db.salva('outfit', { ...aperto, capi: addosso.map(c => c.id) });
    inModifica = null;
    vaiOutfit(); avviso(aperto.foto ? 'Salvato. La foto resta quella di prima' : 'Outfit aggiornato', 3500);
  };
  $('#salvaOutfit').onclick = () => addosso.length ? nuovoOutfit(addosso) : avviso('Scegli almeno un capo');
  $('#gia').onclick = () => nuovoOutfit([]);
  $('#gemini').onclick = () => conGemini(io, [...addosso]);
  if ($('#vero')) $('#vero').onclick = () => indossaDavvero(io, [...addosso]);
  $('#caso').onclick = () => cosaMiMetto(capi);
  regola();
  await ridisegna();
}

async function cosaMiMetto(capi) {
  if (!capi.some(c => c.stato === 'pulito')) return avviso('Servono capi puliti');
  const evento = (await db.tutti('eventi')).find(e => e.data === oggi());
  let tempo = tempoDi(new Date().getMonth()), occasione = evento ? occasioneDi(evento.titolo) : '';
  apri(`<h2>Cosa mi metto?</h2>${evento ? `<p style="margin:6px 0">Oggi hai: <b>${esc(evento.titolo)}</b></p>` : ''}
    <h3>Che tempo fa?</h3><div class="chips va">${chips(Object.entries(TEMPO), [tempo], 'tempo')}</div>
    <h3>Per cosa?</h3><div class="chips va">${chips([['', 'Va bene tutto'], ...OCCASIONI.map(o => [o, o])], [occasione], 'occ')}</div>
    <p style="margin-top:14px"><button class="primo" id="ok" style="width:100%">🎲 Scegli per me</button></p>
    <p class="nota" style="font-size:13px">Usa i capi puliti e preferisce quelli che non metti da un po’. Se scrivi colore e tag, sceglie meglio.</p>`);
  const uno = (attr, fn) => foglio.querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => {
    fn(b.dataset[attr]);
    foglio.querySelectorAll(`[data-${attr}]`).forEach(x => x.classList.toggle('on', x === b));
  });
  uno('tempo', v => { tempo = v; });
  uno('occ', v => { occasione = v; });
  foglio.querySelector('#ok').onclick = async () => {
    const l = scegli(capi, { tempo, occasione, oggi: oggi() });
    if (!l.length) return avviso('Nessun capo pulito adatto a questo tempo');
    addosso = l; scelto = inModifica = null; chiudi(); await mostra(); scrollTo(0, 0);
    const ha = (...k) => l.some(c => k.includes(c.categoria));
    if (!ha('vestito') && !(ha('maglia', 'camicia') && ha('pantaloni'))) avviso(`Manca un capo pulito: ${ha('pantaloni') ? 'il sopra' : 'i pantaloni'}`, 4000);
  };
}

// Un'unica immagine con te e i capi: basta una foto e un messaggio nell'app di Gemini.
async function foglioGemini(io, capi) {
  const c = document.createElement('canvas');
  c.width = 1600; c.height = 1200;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  const dentro = async (blob, bx, by, bw, bh) => {
    const img = await createImageBitmap(blob), k = Math.min(bw / img.width, bh / img.height);
    x.drawImage(img, bx + (bw - img.width * k) / 2, by + (bh - img.height * k) / 2, img.width * k, img.height * k);
  };
  await dentro(io.foto, 20, 20, 760, 1160);
  const colonne = capi.length > 2 ? 2 : 1, righe = Math.ceil(capi.length / colonne);
  for (const [i, capo] of capi.entries()) {
    await dentro(capo.foto, 820 + (i % colonne) * (760 / colonne), 20 + Math.floor(i / colonne) * (1160 / righe), 760 / colonne - 20, 1160 / righe - 20);
  }
  x.fillStyle = '#ccc'; x.fillRect(798, 0, 4, 1200);
  return foto.inBlob(c);
}

// Fondo bianco: le foto senza sfondo in alcune app diventano nere.
async function suBianco(blob) {
  const c = await foto.inCanvas(blob), x = c.getContext('2d');
  x.globalCompositeOperation = 'destination-over';
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  return foto.inBlob(c);
}

const daTelefono = () => matchMedia('(pointer:coarse)').matches;

async function passaImmagini(immagini, testo) {
  const file = immagini.map(([nome, b], i) => new File([b], `${i + 1}-${nome.replace(/[^\p{L}\d]+/gu, '-').slice(0, 40)}.png`, { type: 'image/png' }));
  if (daTelefono() && navigator.canShare?.({ files: file })) {
    try { await navigator.share({ files: file, text: testo }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  if (file.length === 1) {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': file[0] })]); return avviso('Immagine copiata: incollala in Gemini'); } catch { /* si scarica */ }
  }
  file.forEach((f, i) => setTimeout(() => scaricaFile(f, f.name), i * 400));
  avviso(file.length === 1 ? 'Immagine scaricata: allegala in Gemini' : 'Foto scaricate: allegale in ordine, prima la tua', 5000);
}

async function conGemini(io, capi) {
  if (!io.foto) return avviso('Prima metti la tua foto nella scheda «Io»', 4000);
  if (!capi.length) return avviso('Scegli almeno un capo');
  const una = await foglioGemini(io, capi), comeProva = await immagineOutfit({ capi: capi.map(c => c.id) });
  const separate = [['Tu', await suBianco(io.foto)]];
  for (const c of capi) separate.push([c.nome, await suBianco(c.foto)]);
  let modo = 'prova';
  apri(`<h2>Vestimi con Gemini</h2>
    <div class="chips va" style="margin-top:10px">${chips([['prova', 'Come in Prova'], ['separate', 'Foto separate'], ['una', 'Affiancati']], [modo], 'modo')}</div>
    <div id="foto"></div>
    <section class="passo"><h4><b>1</b>Manda le foto</h4><button class="primo" id="passa" style="width:100%"></button></section>
    <section class="passo"><h4><b>2</b>Incolla il prompt</h4><textarea id="testo" rows="5" aria-label="Testo per Gemini"></textarea>
      <div class="riga" style="margin-top:8px"><button class="cresci" id="copia">📋 Copia prompt</button><a class="btn cresci" style="color:inherit;text-decoration:none" href="https://gemini.google.com/app" target="_blank" rel="noopener">Apri Gemini</a></div></section>
    <section class="passo"><h4><b>3</b>Riporta qui il risultato</h4><p style="margin-bottom:8px">Salva l’immagine che ti dà Gemini, poi caricala.</p>
      <label class="btn primo" style="width:100%">⬇️ Carica il risultato<input type="file" id="ris" accept="image/*"></label></section>
    <button id="male" style="width:100%">Non è venuta bene?</button>`);
  const q = s => foglio.querySelector(s);
  const mostraModo = () => {
    q('#foto').innerHTML = modo !== 'separate' ? `<img class="anteprima" src="${url(modo === 'una' ? una : comeProva)}" alt="Tu e i capi scelti">`
      : `<div class="mini">${separate.map(([n, b], i) => `<div><img src="${url(b)}" alt="">${i + 1}. ${esc(n)}<button data-una="${i}">${daTelefono() ? 'Manda' : 'Copia'}</button></div>`).join('')}</div>`;
    q('#testo').value = { prova: testoProva, una: testoUna, separate: testoSeparate }[modo](capi);
    q('#passa').textContent = modo !== 'separate' ? '📤 Manda l’immagine' : `📤 Manda le ${separate.length} foto`;
    foglio.querySelectorAll('[data-una]').forEach(b => b.onclick = () => passaImmagini([separate[b.dataset.una]], ''));
  };
  foglio.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => {
    modo = b.dataset.modo;
    foglio.querySelectorAll('[data-modo]').forEach(x => x.classList.toggle('on', x === b));
    mostraModo();
  });
  mostraModo();
  q('#copia').onclick = () => copiaTesto(q('#testo').value);
  q('#passa').onclick = () => passaImmagini(modo === 'separate' ? separate : [['vestimi', modo === 'una' ? una : comeProva]], q('#testo').value);
  q('#male').onclick = () => { apriGuida(); foglio.querySelector('[data-copia="viso"]').closest('.passo').scrollIntoView(); };
  q('#ris').onchange = async e => {
    if (!e.target.files[0]) return;
    try {
      const risultato = await foto.inBlob(await foto.inCanvas(e.target.files[0]), 'image/jpeg');
      await db.salva('outfit', { id: db.nuovoId(), nome: capi.map(c => c.nome).join(' + '), capi: capi.map(c => c.id), foto: risultato, creato: oggi() });
      inModifica = null; chiudi(); vaiOutfit(); avviso('Salvato tra i tuoi outfit');
    } catch (err) { console.error(err); avviso(nonSiApre(e.target.files[0]), 7000); e.target.value = ''; }
  };
}

let generando = false;
async function indossaDavvero(io, capi) {
  if (!io.foto) return avviso('Prima crea il tuo avatar nella scheda «Io»', 4000);
  if (!capi.length) return avviso('Scegli almeno un capo');
  if (!google.chiave()) return avviso('Inserisci la chiave Google nella scheda «Io»', 4000);
  if (generando) return avviso('Sto già generando, un attimo…');
  generando = true;
  avviso('Ti sto vestendo… può volerci un minuto', 0);
  try {
    const risultato = await google.indossa(io.foto, capi);
    $('#avviso').hidden = true;
    apri(`<h2>Eccoti</h2><img class="anteprima" style="max-height:60vh" src="${url(risultato)}" alt="Tu con l'outfit">
      <label>Nome</label><input id="nome" placeholder="es. Galà">
      <p style="margin-top:14px"><button class="primo" id="ok" style="width:100%">Salva outfit</button></p>`);
    foglio.querySelector('#ok').onclick = async () => {
      const nome = foglio.querySelector('#nome').value.trim() || 'Outfit del ' + new Date().toLocaleDateString('it-IT');
      await db.salva('outfit', { id: db.nuovoId(), nome, capi: capi.map(c => c.id), foto: risultato, creato: oggi() });
      chiudi(); avviso('Outfit salvato');
    };
  } catch (e) {
    console.error(e);
    avviso(e.message, 7000);
  } finally { generando = false; }
}

// Immagine dell'outfit: la tua foto vera se c'è, altrimenti l'avatar vestito.
async function immagineOutfit(o) {
  if (o.foto) return o.foto;
  const capi = await db.tutti('capi');
  const tela = document.createElement('canvas');
  await disegna(tela, await profilo(), capi.filter(c => o.capi.includes(c.id)));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#e4dff2'; x.fillRect(0, 0, W, H);
  x.drawImage(tela, 0, 0);
  return foto.inBlob(c);
}

// Elenco dei capi da toccare: dice quali ci sono in un outfit. «scelti» è un Set di id.
function sceltaCapi(el, capi, scelti) {
  if (!capi.length) { el.innerHTML = '<p class="nota">L’armadio è vuoto: puoi scegliere i capi dopo, riaprendo l’outfit.</p>'; return; }
  let cat = '';
  const tipi = Object.entries(CATEGORIE).filter(([k]) => capi.some(c => c.categoria === k));
  el.innerHTML = '<p data-conta role="status" style="margin-bottom:8px"></p><div class="chips" data-tipi></div><div class="griglia scelta"></div>';
  const conta = () => { el.querySelector('[data-conta]').textContent = scelti.size ? `${scelti.size === 1 ? '1 capo scelto' : scelti.size + ' capi scelti'}` : 'Tocca quelli che hai già nell’armadio.'; };
  const ordine = Object.keys(CATEGORIE), l = [...capi].sort((a, b) => ordine.indexOf(a.categoria) - ordine.indexOf(b.categoria));
  const griglia = el.querySelector('.griglia');
  griglia.innerHTML = l.map(c => scheda(c, scelti.has(c.id))).join('');
  griglia.querySelectorAll('[data-id]').forEach(b => {
    b.type = 'button';
    b.setAttribute('aria-pressed', scelti.has(b.dataset.id));
    b.onclick = () => {
      if (!scelti.delete(b.dataset.id)) scelti.add(b.dataset.id);
      b.classList.toggle('on', scelti.has(b.dataset.id));
      b.setAttribute('aria-pressed', scelti.has(b.dataset.id));
      conta();
    };
  });
  const filtra = () => {
    el.querySelector('[data-tipi]').innerHTML = chips([['', 'Tutti'], ...tipi], [cat], 'soloc');
    el.querySelectorAll('[data-soloc]').forEach(b => b.onclick = () => { cat = b.dataset.soloc; filtra(); });
    griglia.querySelectorAll('[data-id]').forEach(b => { b.hidden = !!cat && l.find(c => c.id === b.dataset.id).categoria !== cat; });
  };
  filtra(); conta();
}

// Salva un outfit: dai capi scelti in Prova, da una foto (capi vuoto) o modificandone uno già salvato.
async function nuovoOutfit(capi, esistente) {
  const tutti = await db.tutti('capi'), daProva = capi.length > 0;
  const o = esistente ? { ...esistente } : { id: db.nuovoId(), capi: capi.map(c => c.id), creato: oggi() };
  const scelti = new Set(tutti.filter(c => o.capi?.includes(c.id)).map(c => c.id));
  apri(`<h2>${esistente ? 'Modifica outfit' : daProva ? 'Salva outfit' : 'Outfit da una foto'}</h2>
    ${daProva || esistente ? '' : '<p style="margin:6px 0">Fatti una foto vestito, o prendila dalla galleria. Lo sfondo puoi lasciarlo.</p><div id="sf" style="margin-top:12px"></div>'}
    <label>Nome</label><input id="nome" value="${esc(o.nome || '')}" placeholder="es. Serata elegante">
    ${daProva ? `<p style="margin-top:12px">${capi.map(c => esc(c.nome)).join(', ')}</p>` : '<h3>Quali capi ci sono?</h3><div id="quali"></div>'}
    <p style="margin-top:14px"><button class="primo" id="ok" style="width:100%">Salva</button></p>`);
  const q = s => foglio.querySelector(s);
  if (!daProva) sceltaCapi(q('#quali'), tutti, scelti);
  if (!daProva && !esistente) sceltaFoto(q('#sf'), b => { o.foto = b; });
  q('#ok').onclick = async () => {
    if (!daProva && !esistente && !o.foto) return avviso('Manca la foto');
    if (!o.foto && !scelti.size) return avviso('Scegli almeno un capo');
    o.capi = [...scelti];
    o.nome = q('#nome').value.trim() || o.nome || 'Outfit del ' + new Date().toLocaleDateString('it-IT');
    await db.salva('outfit', o);
    inModifica = null;
    chiudi(); vaiOutfit(); avviso(esistente ? 'Outfit aggiornato' : 'Outfit salvato');
  };
}

async function apriOutfit(id) {
  const [o, tutti] = await Promise.all([db.leggi('outfit', id), db.tutti('capi')]);
  if (!o) return;
  const l = tutti.filter(c => o.capi?.includes(c.id)), sporchi = l.filter(c => c.stato !== 'pulito');
  apri(`<h2>${esc(o.nome)}</h2><img class="anteprima" style="max-height:46vh;margin-top:8px" alt="Foto dell’outfit">
    ${l.length ? `<h3>Cosa c’è dentro</h3><div class="griglia">${l.map(c => scheda(c)).join('')}</div>
      ${sporchi.length ? `<p style="margin-top:10px">Ora non ${sporchi.length === 1 ? 'è pulito' : 'sono puliti'}: ${sporchi.map(c => esc(c.nome)).join(', ')}.</p>` : ''}
      <p style="margin-top:14px"><button class="primo" id="inProva" style="width:100%">🧍 Apri in Prova e aggiungi altro</button></p>
      <p style="margin-top:8px"><button id="metto" style="width:100%">✅ Lo metto oggi</button></p>`
      : `<p style="margin:12px 0">Scegli quali tuoi capi ci sono in questa foto: poi potrai riaprire l’outfit e aggiungere scarpe, cintura o altro.</p><button class="primo" id="quali2" style="width:100%">Scegli i capi</button>`}
    <div class="riga" style="margin-top:8px"><button class="cresci" id="modOutfit">Cambia nome o capi</button><button class="pericolo" id="via">Elimina</button></div>`);
  const q = s => foglio.querySelector(s), img = q('.anteprima');
  immagineOutfit(o).then(b => { if (img.isConnected) img.src = url(b); }, console.error);
  foglio.querySelectorAll('[data-id]').forEach(b => b.onclick = () => modificaCapo(l.find(c => c.id === b.dataset.id)));
  q('#modOutfit').onclick = () => nuovoOutfit([], o);
  if (q('#quali2')) q('#quali2').onclick = () => nuovoOutfit([], o);
  if (l.length) {
    q('#inProva').onclick = () => { addosso = l; scelto = null; inModifica = o.id; chiudi(); vai('prova'); };
    q('#metto').onclick = async () => {
      // Più tocchi nello stesso giorno contano una volta sola.
      for (const c of l) if (c.ultimo !== oggi()) { c.usi++; c.ultimo = oggi(); await db.salva('capi', c); }
      await db.salva('outfit', { ...o, ultimo: oggi() });
      chiudi(); avviso(l.length === 1 ? 'Segnato: oggi metti 1 capo' : `Segnato: oggi metti questi ${l.length} capi`, 3500); mostra();
    };
  }
  conferma(q('#via'), async () => { await db.elimina('outfit', o.id); if (inModifica === o.id) inModifica = null; chiudi(); mostra(); });
}

/* ---------- CALENDARIO ---------- */
let mese = new Date(new Date().getFullYear(), new Date().getMonth(), 1), giorno = oggi();

async function calendario() {
  $('#azione').innerHTML = '<button class="primo" id="evento">＋ Evento</button>';
  const [eventi, outfit] = await Promise.all([db.tutti('eventi'), db.tutti('outfit')]);
  const primo = (mese.getDay() + 6) % 7, n = new Date(mese.getFullYear(), mese.getMonth() + 1, 0).getDate();
  const celle = [...Array(n)].map((_, i) => {
    const d = new Date(mese.getFullYear(), mese.getMonth(), i + 1).toLocaleDateString('sv');
    return `<button data-d="${d}" class="${d === oggi() ? 'oggi' : ''} ${d === giorno ? 'on' : ''} ${eventi.some(e => e.data === d) ? 'ev' : ''}">${i + 1}</button>`;
  });
  const delGiorno = eventi.filter(e => e.data === giorno);
  vista.innerHTML = `<div class="riga" style="justify-content:space-between;margin-bottom:8px">
      <button id="prima">‹</button><h2>${mese.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</h2><button id="dopo">›</button></div>
    <div class="cal">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(g => `<small>${g}</small>`).join('')}${'<span></span>'.repeat(primo)}${celle.join('')}</div>
    <h3>${data(giorno)}</h3>
    ${delGiorno.map(e => {
      const o = outfit.find(o => o.id === e.outfit);
      return `<div class="card"><b>${esc(e.titolo)}</b><p>${o ? 'Outfit: ' + esc(o.nome) : 'Outfit ancora da decidere'}</p>
        <div class="riga" style="margin-top:8px"><button data-mod="${e.id}">Modifica</button><button data-chiedi="${e.id}">💬 Chiedi agli amici</button></div></div>`;
    }).join('') || '<p class="vuoto">Niente in programma.</p>'}`;
  $('#prima').onclick = () => { mese.setMonth(mese.getMonth() - 1); mostra(); };
  $('#dopo').onclick = () => { mese.setMonth(mese.getMonth() + 1); mostra(); };
  vista.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { giorno = b.dataset.d; mostra(); });
  const modifica = e => {
    apri(`<h2>Evento</h2><label>Cosa fai?</label><input id="titolo2" value="${esc(e.titolo)}" placeholder="es. Galà">
      <label>Giorno</label><input type="date" id="quando" value="${e.data}">
      <label>Outfit</label><select id="quale"><option value="">Da decidere</option>${outfit.map(o => `<option value="${o.id}" ${o.id === e.outfit ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select>
      <div class="riga" style="margin-top:14px"><button class="primo cresci" id="ok">Salva</button>${e.titolo ? '<button class="pericolo" id="via">Elimina</button>' : ''}</div>`);
    const q = s => foglio.querySelector(s);
    q('#ok').onclick = async () => {
      const titolo = q('#titolo2').value.trim();
      if (!titolo || !q('#quando').value) return avviso('Scrivi cosa fai e quando');
      giorno = q('#quando').value;
      mese = new Date(giorno.slice(0, 7) + '-01T12:00');
      await db.salva('eventi', { ...e, titolo, data: giorno, outfit: q('#quale').value });
      chiudi(); mostra();
    };
    if (q('#via')) conferma(q('#via'), async () => { await db.elimina('eventi', e.id); chiudi(); mostra(); });
  };
  $('#evento').onclick = () => modifica({ id: db.nuovoId(), titolo: '', data: giorno, outfit: '' });
  vista.querySelectorAll('[data-mod]').forEach(b => b.onclick = () => modifica(eventi.find(e => e.id === b.dataset.mod)));
  vista.querySelectorAll('[data-chiedi]').forEach(b => b.onclick = () => nuovoSondaggio(eventi.find(e => e.id === b.dataset.chiedi)));
}

/* ---------- AMICI ---------- */
async function cartolina(domanda, immagini) {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1080;
  const x = c.getContext('2d');
  x.fillStyle = '#1f1b2e'; x.fillRect(0, 0, 1080, 1080);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '600 46px system-ui';
  const righe = [''];
  for (const p of domanda.split(/\s+/)) {
    const prova = (righe.at(-1) + ' ' + p).trim();
    if (x.measureText(prova).width > 1000 && righe.at(-1)) righe.push(p);
    else righe[righe.length - 1] = prova;
  }
  righe.slice(0, 3).forEach((r, i) => x.fillText(r, 540, 70 + i * 56, 1000));
  for (let i = 0; i < 2; i++) {
    const img = await createImageBitmap(immagini[i]);
    const bx = 20 + i * 530, by = 220, bw = 510, bh = 750;
    x.fillStyle = '#e4dff2'; x.fillRect(bx, by, bw, bh);
    const k = Math.min(bw / img.width, bh / img.height);
    x.drawImage(img, bx + (bw - img.width * k) / 2, by + (bh - img.height * k) / 2, img.width * k, img.height * k);
    x.fillStyle = '#9a83ff'; x.font = '800 80px system-ui'; x.fillText('AB'[i], bx + bw / 2, 1052);
  }
  return foto.inBlob(c, 'image/jpeg');
}

async function nuovoSondaggio(evento) {
  const outfit = await db.tutti('outfit');
  if (outfit.length < 2) return avviso('Salva almeno 2 outfit (scheda Prova)', 4000);
  const opzioni = sel => outfit.map((o, i) => `<option value="${o.id}" ${i === sel ? 'selected' : ''}>${esc(o.nome)}</option>`).join('');
  const testo = evento ? `Ragazzi, ${data(evento.data)} ho: ${evento.titolo}. Meglio A o B?` : 'Ragazzi, meglio A o B?';
  apri(`<h2>Chiedi agli amici</h2><label>Domanda</label><textarea id="domanda" rows="3">${esc(testo)}</textarea>
    <label>Scelta A</label><select id="a">${opzioni(0)}</select>
    <label>Scelta B</label><select id="b">${opzioni(1)}</select>
    <p style="margin-top:14px"><button class="primo" id="ok" style="width:100%">Crea sondaggio</button></p>`);
  const q = s => foglio.querySelector(s);
  q('#ok').onclick = async () => {
    const ids = [q('#a').value, q('#b').value];
    if (ids[0] === ids[1]) return avviso('Scegli due outfit diversi');
    const domanda = q('#domanda').value.trim() || testo;
    const immagini = await Promise.all(ids.map(id => immagineOutfit(outfit.find(o => o.id === id))));
    await db.salva('sondaggi', { id: db.nuovoId(), domanda, outfit: ids, evento: evento?.id, voti: {}, creato: Date.now(), cartolina: await cartolina(domanda, immagini) });
    chiudi(); vai('amici');
  };
}

async function manda(s) {
  const file = new File([s.cartolina], 'quale-mi-metto.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text: s.domanda }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  scaricaFile(file, file.name);
  avviso('Immagine scaricata: mandala nel gruppo', 4000);
}

async function amici() {
  $('#azione').innerHTML = '<button class="primo" id="nuovo">＋ Sondaggio</button>';
  $('#nuovo').onclick = () => nuovoSondaggio();
  const [lista, eventi] = await Promise.all([db.tutti('sondaggi'), db.tutti('eventi')]);
  lista.sort((a, b) => b.creato - a.creato);
  vista.innerHTML = lista.map(s => {
    const voti = Object.entries(s.voti), conta = l => voti.filter(v => v[1] === l).length;
    return `<div class="card" data-s="${s.id}"><img src="${url(s.cartolina)}" style="width:100%;border-radius:12px" alt="${esc(s.domanda)}">
      <p style="margin:8px 0"><b>A: ${conta('A')} voti · B: ${conta('B')} voti</b><br>${voti.map(([n, v]) => `${esc(n)} → ${v}`).join(', ')}</p>
      <div class="riga"><input class="cresci" placeholder="Nome amico" style="width:110px"><button data-voto="A">Vota A</button><button data-voto="B">Vota B</button></div>
      <div class="riga" style="margin-top:8px"><button class="primo" data-manda>📤 Manda agli amici</button>
      ${eventi.some(e => e.id === s.evento) ? '<button data-vince>Usa il vincitore</button>' : ''}<button class="pericolo" data-via>Elimina</button></div></div>`;
  }).join('') || '<p class="vuoto">Nessun sondaggio.<br>Salva due outfit, poi chiedi «meglio A o B?».</p>';
  vista.querySelectorAll('[data-s]').forEach(el => {
    const s = lista.find(x => x.id === el.dataset.s);
    el.querySelectorAll('[data-voto]').forEach(b => b.onclick = async () => {
      const nome = el.querySelector('input').value.trim();
      if (!nome) return avviso('Scrivi chi ha votato');
      s.voti = { ...s.voti, [nome]: b.dataset.voto };
      await db.salva('sondaggi', s); mostra();
    });
    el.querySelector('[data-manda]').onclick = () => manda(s);
    const vince = el.querySelector('[data-vince]');
    if (vince) vince.onclick = async () => {
      const v = Object.values(s.voti), a = v.filter(x => x === 'A').length, b = v.length - a;
      if (a === b) return avviso('Siete in parità!');
      const e = eventi.find(e => e.id === s.evento);
      await db.salva('eventi', { ...e, outfit: s.outfit[a > b ? 0 : 1] });
      avviso('Outfit messo nel calendario');
    };
    conferma(el.querySelector('[data-via]'), async () => { await db.elimina('sondaggi', s.id); mostra(); });
  });
}

/* ---------- IO ---------- */
async function io() {
  $('#azione').innerHTML = '';
  const [p, capi] = await Promise.all([profilo(), db.tutti('capi')]);
  const limite = new Date(Date.now() - 90 * 864e5).toLocaleDateString('sv');
  const fermi = capi.filter(c => (c.ultimo || c.creato) < limite);
  vista.innerHTML = `
    <div class="card"><h2>Il tuo avatar</h2>
      <p style="margin:6px 0">Per la tua foto ti consiglio:</p>${aiutoTua()}
      <div id="sf"></div>
      <div class="riga" style="margin-top:8px"><button class="primo cresci" id="crea">Crea avatar</button>${p.foto ? '<button id="manichino">Usa il manichino</button>' : ''}</div></div>
    <div class="card"><h2>Come si usa</h2><p style="margin:6px 0">Foto, sfondo, outfit e prompt pronti per Gemini, passo per passo.</p><button id="guida">Apri la guida</button></div>
    ${API ? `<div class="card"><h2>Google Nano Banana 3</h2>
      <p style="margin:6px 0">${google.chiave() ? '✅ Chiave salvata su questo dispositivo.' : 'Incolla la tua chiave API, presa da <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:var(--acc)">Google AI Studio</a>.'}
      Ogni immagine costa circa 3–4 centesimi di dollaro. Le foto che usi con Google vengono inviate a Google.</p>
      <input type="password" id="chiave" placeholder="Chiave API" autocomplete="off">
      <div class="riga" style="margin-top:8px"><button class="primo cresci" id="salvaChiave">Salva chiave</button>${google.chiave() ? '<button id="viaChiave">Rimuovi</button>' : ''}</div></div>` : ''}
    <div class="card"><h2>Statistiche</h2>
      <p>${capi.length} capi · ${capi.filter(c => c.stato === 'lavare').length} da lavare · ${capi.filter(c => c.stato === 'altro').length} altro</p>
      <p>${fermi.length ? `Non metti da 3 mesi: ${fermi.map(c => esc(c.nome)).join(', ')}` : 'Nessun capo dimenticato 👏'}</p>
      <p style="margin-top:8px"><button id="lavati">🧼 Ho fatto la lavatrice</button></p></div>
    <div class="card"><h2>Copia di sicurezza</h2><p style="margin:6px 0">Quando l’app si aggiorna, foto e dati restano. La copia serve se cambi telefono, browser o indirizzo dell’app.</p>
      <p style="margin:6px 0"><b>${ultimaCopia() ? `Ultima copia: ${data(ultimaCopia().data)}, ${ultimaCopia().n} capi` : 'Nessuna copia fatta finora'}</b></p>
      <div class="riga"><button id="esporta">⬇️ Esporta</button><label class="btn">⬆️ Importa<input type="file" id="importa" accept=".json"></label></div></div>`;
  let nuova;
  const sf = sceltaFoto($('#sf'), b => { nuova = b; });
  if (p.foto) sf.mostraEsistente(p.foto);
  $('#crea').onclick = async () => {
    if (!nuova) return avviso('Scegli prima una foto');
    avviso('Cerco spalle e fianchi…', 0);
    let punti = null;
    try { punti = await foto.trovaCorpo(nuova); } catch (e) { console.error(e); }
    await db.salva('profilo', { id: 'io', foto: nuova, punti });
    // Le regolazioni fatte sul corpo precedente non valgono più.
    for (const c of await db.tutti('capi')) if (c.aggiusta) { delete c.aggiusta; await db.salva('capi', c); }
    avviso(punti ? 'Avatar creato ✔' : 'Avatar salvato. Corpo non riconosciuto: sposta i vestiti a mano.', 4000);
    vai('prova');
  };
  if (p.foto) $('#manichino').onclick = async () => { await db.elimina('profilo', 'io'); mostra(); };
  $('#guida').onclick = apriGuida;
  if (API) $('#salvaChiave').onclick = () => {
    const k = $('#chiave').value.trim();
    if (!k) return avviso('Incolla la chiave');
    google.salvaChiave(k); avviso('Chiave salvata'); mostra();
  };
  if ($('#viaChiave')) $('#viaChiave').onclick = () => { google.salvaChiave(''); mostra(); };
  $('#lavati').onclick = async () => {
    let n = 0;
    for (const c of capi) if (c.stato === 'lavare') { c.stato = 'pulito'; n++; await db.salva('capi', c); }
    avviso(n ? `${n} capi ora sono puliti` : 'Non c’era niente da lavare'); mostra();
  };
  $('#esporta').onclick = faiCopia;
  $('#importa').onchange = async e => {
    try { await db.importa(e.target.files[0]); await aggiornaDati(); avviso('Dati importati'); mostra(); }
    catch (err) { console.error(err); avviso('File non valido'); }
  };
}

/* ---------- NAVIGAZIONE ---------- */
const VISTE = { armadio: ['Armadio', armadio], prova: ['Prova', prova], calendario: ['Calendario', calendario], amici: ['Amici', amici], io: ['Io', io] };
let attuale = 'armadio';

async function mostra() {
  urls.forEach(URL.revokeObjectURL);
  urls = [];
  const [titolo, fn] = VISTE[attuale];
  $('#titolo').textContent = titolo;
  document.querySelectorAll('#tab button').forEach(b => b.classList.toggle('on', b.dataset.v === attuale));
  await fn();
}
function vai(v) { attuale = v; scrollTo(0, 0); mostra(); }
document.querySelectorAll('#tab button').forEach(b => b.onclick = () => vai(b.dataset.v));

$('#aiuto').onclick = apriGuida;
aggiornaDati().catch(console.error).then(mostra);
navigator.storage?.persist?.()?.catch?.(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
