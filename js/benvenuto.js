window.BENVENUTO = {
  "id": "armadio",
  "nome": "Armadio",
  "frase": "Tutti i tuoi vestiti sul telefono.",
  "passi": [
    "Fotografi i tuoi vestiti, uno alla volta o tanti insieme.",
    "Li provi sulla tua foto e salvi gli outfit che ti piacciono.",
    "Sai cosa è pulito e, se non sai cosa mettere, sceglie l’app."
  ],
  "invito": "Fotografi i tuoi vestiti, li provi sulla tua foto e componi gli outfit.",
  "dati": "Niente account. Le tue foto restano su questo telefono: non le vede nessuno, nemmeno chi ti ha mandato il link.",
  "sfondo": "#1f1b2e",
  "testo": "#f1eefa",
  "riquadro": "#332e48",
  "tasto": "#9a83ff",
  "testoTasto": "#14102a"
};
// Prima apertura: cosa fa l'app, come si installa, dove stanno i dati. Uguale per tutte le app, cambia solo BENVENUTO.
window.Benvenuto = (() => {
  const B = window.BENVENUTO, chiave = B.id + ':benvenuto', ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua), dentro = /Instagram|FBAN|FBAV|TikTok|musical_ly|Snapchat/i.test(ua);
  const installata = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let pronto = null, d;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); pronto = e; if (d?.open) mostra(); });
  addEventListener('appinstalled', () => { pronto = null; if (d?.open) mostra(true); });
  const stile = document.createElement('style');
  stile.textContent = `dialog.benv{box-sizing:border-box;border:0;border-radius:0;margin:0;padding:0;width:100vw;max-width:none;height:100dvh;max-height:none;overflow:auto;background:${B.sfondo};color:${B.testo};font-size:17px;line-height:1.45}
dialog.benv>div{box-sizing:border-box;max-width:520px;min-height:100%;margin:auto;padding:max(28px,env(safe-area-inset-top)) 22px 28px;display:flex;flex-direction:column;gap:20px}
dialog.benv img{width:76px;height:76px;border-radius:18px;display:block}dialog.benv h2{font-size:38px;line-height:1.05;margin:0}dialog.benv h3{font-size:21px;margin:0 0 8px;color:inherit}dialog.benv p{margin:0}
dialog.benv ol{margin:0;padding:0;list-style:none;display:grid;gap:12px;counter-reset:n}dialog.benv li{margin:0;display:grid;grid-template-columns:34px 1fr;gap:12px;align-items:start;counter-increment:n}dialog.benv li::before{content:counter(n);display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:${B.tasto};color:${B.testoTasto};font-weight:700}
dialog.benv section{background:${B.riquadro};border-radius:18px;padding:18px;margin:0}dialog.benv button{font:inherit;font-weight:700;border:0;border-radius:14px;min-height:54px;padding:12px 18px;width:100%;cursor:pointer;background:${B.tasto};color:${B.testoTasto}}dialog.benv button.piano{background:none;color:inherit;border:2px solid currentColor}dialog.benv details{background:${B.riquadro};color:inherit;border:0;border-radius:18px;padding:0 18px;margin:0}dialog.benv summary{cursor:pointer;font-weight:700;padding:16px 0}dialog.benv details[open]{padding-bottom:18px}dialog.benv .giu{margin-top:auto;display:grid;gap:10px}`;
  document.head.append(stile);
  const passi = l => `<ol>${l.map(x => `<li><span>${x}</span></li>`).join('')}</ol>`;
  // L'installazione è facoltativa: l'app funziona già dal browser.
  function installa(aperta) {
    if (dentro) return `<section><h3>Aprila nel browser</h3><p>Sei dentro un’altra app: tocca il menu con i puntini e scegli “Apri nel browser”. Così ritrovi sempre i tuoi dati.</p></section>`;
    if (!ios && !android && !pronto) return `<p>Quello che segni sul computer resta sul computer. Se la vuoi sul telefono, apri lì lo stesso link.</p>`;
    const come = pronto ? '<button data-b="installa" class="piano">Metti l’icona</button>' : passi(ios ? ['Tocca <b>Condividi</b>, il quadrato con la freccia in su. Se non lo vedi, cercalo nel menu con i puntini.', 'Scorri e tocca <b>Aggiungi alla schermata Home</b>.', 'Da lì in poi aprila sempre dall’icona.'] : ['Tocca il menu <b>⋮</b> in alto a destra.', 'Tocca <b>Installa app</b> o <b>Aggiungi a schermata Home</b>.']);
    return `<details ${aperta ? 'open' : ''}><summary>Vuoi l’icona nella schermata Home?</summary><p style="margin-bottom:14px">${ios ? 'Non è obbligatorio, ma su iPhone conviene farlo subito: l’app nella Home tiene i dati per conto suo, e Safari può cancellare quelli dei siti che non apri da un po’.' : 'Non è obbligatorio: funziona già così. Con l’icona la apri come le altre app.'}</p>${come}</details>`;
  }
  function mostra(fatta, aperta) {
    const I = installata();
    d.innerHTML = `<div><img src="icons/icon-192.png" alt=""><h2 tabindex="-1" autofocus style="outline:0">${B.nome}</h2><p style="font-size:19px">${B.frase}</p>${passi(B.passi)}<p>${B.dati || 'Niente account. I tuoi dati restano su questo telefono: non li vede nessuno, nemmeno chi ti ha mandato il link.'}</p>${fatta ? '<section><h3>Fatto</h3><p>Trovi l’icona nella schermata Home.</p></section>' : I ? '' : installa(aperta)}<div class="giu"><button data-b="inizia">Inizia</button></div></div>`;
  }
  function apri(aperta) { if (!d) { d = document.createElement('dialog'); d.className = 'benv'; d.setAttribute('aria-label', 'Benvenuto'); d.addEventListener('close', () => { try { localStorage.setItem(chiave, '1'); } catch {} }); document.body.append(d); } mostra(false, aperta === true); if (!d.open) d.showModal(); d.scrollTop = 0; }
  async function manda() {
    const url = location.origin + location.pathname, text = B.invito + '';
    if (navigator.share && matchMedia('(pointer:coarse)').matches) try { await navigator.share({ title: B.nome, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + '\n' + url); return 'Messaggio copiato: incollalo nella chat.'; } catch { return 'Il link è ' + url; }
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    if (b.dataset.b === 'inizia') d.close();
    else if (b.dataset.b === 'installa' && pronto) { const p = pronto; pronto = null; p.prompt(); const r = await p.userChoice.catch(() => null); if (r?.outcome !== 'accepted') { pronto = null; mostra(); } }
    else if (b.dataset.b === 'apri') { b.closest('dialog')?.close(); apri(true); }
    else if (b.dataset.b === 'manda') { const t = await manda(); if (t) { const v = b.textContent; b.textContent = t; setTimeout(() => b.textContent = v, 3500); } }
  });
  let visto = true; try { visto = !!localStorage.getItem(chiave); } catch {}
  if (!window.claude && !visto) document.readyState === 'loading' ? addEventListener('DOMContentLoaded', apri) : apri();
  // Da mettere in fondo alle guide.
  return { apri, tasti: classe => window.claude ? '' : `<button class="${classe}" data-b="apri">${installata() ? 'Rivedi il benvenuto' : 'Metti l’icona nella Home'}</button> <button class="${classe}" data-b="manda">Manda l’app a un amico</button>` };
})();
