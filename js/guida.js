// Testi della guida e messaggi pronti da incollare in Gemini.
const nomi = capi => capi.map(c => c.nome);

export const testoProva = capi => `In questa foto ci sono io con i vestiti appoggiati sopra: ${nomi(capi).join(', ')}. ` +
  'Fammi indossare davvero questo outfit, con vestibilità, pieghe e proporzioni realistiche, in una foto verticale a figura intera. ' +
  'Non cambiare il mio viso, i capelli, il corpo o la posa. Mantieni colori, fantasie e loghi dei capi. Sfondo chiaro e semplice.';

export const testoUna = capi => `Nell'immagine a sinistra ci sono io, a destra i vestiti: ${nomi(capi).join(', ')}. ` +
  'Crea una sola foto verticale a figura intera di me che indosso insieme quei vestiti, con vestibilità, pieghe e proporzioni realistiche. ' +
  'Non cambiare il mio viso, i capelli, il corpo o la posa. Mantieni colori, fantasie e loghi dei capi. Sfondo chiaro e semplice.';

export const testoSeparate = capi => `Nella foto 1 ci sono io. Le altre sono i vestiti: ${nomi(capi).map((n, i) => `foto ${i + 2}: ${n}`).join(', ')}. ` +
  'Crea una sola foto verticale a figura intera di me che indosso insieme tutti questi capi, con vestibilità, pieghe e proporzioni realistiche. ' +
  'Non cambiare il mio viso, i capelli, il corpo o la posa. Mantieni colori, fantasie e loghi dei capi. Sfondo chiaro e semplice.';

export const TESTI = {
  avatar: 'Questa è una mia foto. Trasformala in una foto pulita da usare come avatar per provare i vestiti: figura intera dalla testa alle scarpe, in verticale, di fronte, ' +
    'in piedi, braccia leggermente staccate dal corpo. Vestimi con una maglietta grigia aderente e pantaloni neri aderenti, senza scritte. ' +
    'Sfondo bianco puro e luce uniforme. Non cambiare viso, capelli, corporatura e altezza, e non farmi più magro o più muscoloso.',
  indossato: 'Nella foto indosso una felpa. Prendi solo la felpa e mostramela da sola, intera e di fronte, come nella foto di un catalogo, su sfondo bianco puro. ' +
    'Niente persona, gruccia, ombre o scritte aggiunte. Mantieni identici colore, tessuto, fantasia, loghi, lunghezza e taglio.',
  sfondo: 'Togli lo sfondo da questa foto e metti al suo posto un bianco puro e uniforme, senza ombre. Non cambiare nient\'altro: il vestito deve restare identico.',
  esempio: testoSeparate([{ nome: 'Maglietta bianca' }, { nome: 'Pantaloni neri' }]),
  capo: 'Sistema la foto di questo vestito come in un catalogo: solo il capo intero, visto di fronte, ben steso, luce uniforme, sfondo bianco puro. ' +
    'Niente persone, grucce, ombre o scritte aggiunte. Mantieni identici colore, tessuto, fantasia, loghi, lunghezza e taglio.',
  viso: 'Il viso non è il mio. Rifai la foto tenendo viso, capelli e corporatura identici alla mia prima foto e cambiando solo i vestiti.',
  capoDiverso: 'Il vestito non è uguale a quello della foto. Rifallo con lo stesso colore, la stessa fantasia, gli stessi loghi e la stessa lunghezza.',
  taglia: 'La taglia non è realistica. Fai cadere i vestiti in modo naturale sul mio corpo, senza stringerli e senza farmi più magro.',
  intera: 'Fammi vedere a figura intera, dalla testa alle scarpe, in verticale e con le scarpe visibili.'
};

const copia = (k, titolo) => `<div class="testo"><b>${titolo}</b><p>${TESTI[k]}</p><button data-copia="${k}">📋 Copia prompt</button></div>`;

const apriGemini = '<p style="margin:10px 0"><a class="btn" style="color:inherit;text-decoration:none" href="https://gemini.google.com/app" target="_blank" rel="noopener">Apri Gemini</a></p>';

const FOTO_TUA = `<ul><li>Figura intera, dalla testa alle scarpe, telefono dritto all'altezza del petto.</li>
<li>Di fronte, braccia un po' staccate dal corpo, vestiti aderenti.</li>
<li>Luce davanti a te e sfondo semplice, senza altre persone.</li></ul>`;
const PROMPT_TUA = `<p>Sfondo disordinato o vestiti larghi? Metti la foto su Gemini, incolla questo prompt e carica qui il risultato.</p>
${copia('avatar', 'Prompt per il tuo avatar')}
<p>Parti comunque da una foto intera: se mancano gambe o testa, Gemini se le inventa. Poi controlla che viso e corporatura siano i tuoi.</p>`;
const PROMPT_CAPI = `<p>Metti la foto su Gemini, incolla il prompt che ti serve e carica qui il risultato.</p>
${copia('capo', 'Vestito stropicciato o foto brutta')}${copia('indossato', 'Vestito che hai addosso')}
<p>Al posto di «felpa» scrivi il capo che ti serve. Va bene anche se nella foto ci sono più vestiti: ne chiedi uno alla volta.</p>
${copia('sfondo', 'Solo togliere lo sfondo')}
<p>Dopo, nell'app, tocca «Sfondo a tinta unita»: il bianco sparisce. Se il vestito è bianco o molto chiaro, nel prompt scrivi «verde acceso» al posto di «bianco puro», altrimenti si cancella anche lui.</p>`;

// Riquadri da aprire dove servono, senza lasciare la schermata.
export const aiutoTua = () => `${FOTO_TUA}<details class="aiuti"><summary>✨ Migliorala con Gemini</summary>${PROMPT_TUA}${apriGemini}</details>`;
export const aiutoCapi = () => `<details class="aiuti"><summary>✨ Foto venuta male? Prompt per Gemini</summary>${PROMPT_CAPI}${apriGemini}</details>`;

export const guida = () => `<h2>Come si usa</h2>
<p class="nota">Per cominciare bastano una tua foto e 4 o 5 vestiti. Il resto dell'armadio lo carichi con calma.</p>

<section class="passo"><h4><b>1</b>La tua foto</h4>
${FOTO_TUA}
${PROMPT_TUA}
<button data-vai="io">Vai alla tua foto</button></section>

<section class="passo"><h4><b>2</b>I primi vestiti</h4>
<p>Ti consiglio 2 capi per il sopra, 2 pantaloni e 1 paio di scarpe: sono già 4 outfit diversi.</p>
<ul><li>Un capo per foto, intero e ben steso, su un letto o appeso.</li>
<li>Sfondo di un solo colore, diverso dal capo: una maglietta bianca su un lenzuolo bianco non si distingue.</li>
<li>Luce del giorno, niente flash, foto dritta dall'alto o di fronte.</li>
<li>Bottoni chiusi e maniche leggermente aperte. Le scarpe insieme, tutte e due.</li>
<li>Tocca «💡 Consigliami tipo e colore»: propone lui, tu accetti o cambi. La prima volta scarica circa 60 MB, poi è automatico.</li>
<li>Scrivi un nome chiaro, come «Maglietta bianca»: finisce nel prompt per Gemini.</li></ul>
<h5>Vuoi sistemarli?</h5>
${PROMPT_CAPI}
<button data-vai="armadio">Vai all'armadio</button></section>

<section class="passo"><h4><b>3</b>Togliere lo sfondo, se vuoi</h4>
<ul><li><b>Per la scheda Prova serve:</b> senza, il vestito appare come un rettangolo.</li>
<li><b>Per Gemini non serve:</b> capisce il capo anche con lo sfondo.</li>
<li>Prova prima «Togli sfondo (AI)». Se sbaglia e lo sfondo è di un solo colore, usa «Sfondo a tinta unita».</li>
<li>Puoi anche farlo fare a Gemini, con il prompt «Solo togliere lo sfondo» qui sopra.</li></ul></section>

<section class="passo"><h4><b>4</b>Scegli l'outfit</h4>
<p>In «Prova» tocca i vestiti da mettere insieme, oppure usa «Cosa mi metto?». Qui i capi sono appoggiati sulla foto: serve a vedere se stanno bene insieme, non come cadono addosso.</p>
<button data-vai="prova">Vai a Prova</button></section>

<section class="passo"><h4><b>5</b>Vestiti con Gemini</h4>
<p>Gemini è l'AI di Google: può farti vedere i vestiti addosso come in una foto vera. Serve la sua app con il tuo account. Va bene anche quello gratis, che ha un limite di immagini.</p>
<ol><li>In «Prova» scegli i capi e tocca «Vestimi con Gemini».</li>
<li>Parti da <b>Come in Prova</b>: è la tua foto con i vestiti già appoggiati sopra, una sola immagine da mandare. Mandala dal tasto, non con uno screenshot: se la testa resta fuori, Gemini si inventa il viso.</li>
<li>Manda la foto a Gemini e incolla il prompt, che trovi già scritto con i nomi dei tuoi capi.</li>
<li>Salva l'immagine che ti dà Gemini.</li>
<li>Torna qui e tocca «Carica il risultato»: la trovi in fondo all'«Armadio», tra i tuoi outfit.</li></ol>
<p>Se un vestito esce diverso o in Prova si vede poco, usa <b>Foto separate</b>: prima la tua, poi ogni capo. <b>Affiancati</b> mette tutto in una sola immagine.</p>
${copia('esempio', 'Esempio con foto separate: maglietta bianca e pantaloni neri')}</section>

<section class="passo"><h4><b>6</b>Sei già vestito?</h4>
<p>Allora Gemini non serve. Fatti una foto prima di uscire e, se ti piace, salvala così com'è. Poi tocca i capi dell'armadio che hai addosso: la prossima volta riapri l'outfit in Prova e ci aggiungi una cintura o altre scarpe.</p>
<p>Gli outfit stanno in fondo all'«Armadio». Con «Lo metto oggi» segni come usati tutti i capi insieme.</p>
<button data-gia>Salva la foto di come sei vestito</button></section>

<section class="passo"><h4><b>7</b>Se il risultato di Gemini non va</h4>
<p>Rispondi a Gemini nella stessa chat con uno di questi prompt:</p>
${copia('viso', 'Il viso è cambiato')}${copia('capoDiverso', 'Il vestito è diverso')}${copia('taglia', 'La taglia è strana')}${copia('intera', 'La foto è tagliata')}
<p>Se continua a sbagliare, apri una chat nuova e usa meno capi: prima sopra e pantaloni, poi giacca e scarpe.</p></section>

<section class="passo"><h4><b>8</b>Foto e dati</h4>
<ul><li>Le foto restano su questo dispositivo. A Gemini arrivano solo quelle che gli mandi tu.</li>
<li>Usa foto tue, o di chi ti ha detto di sì.</li>
<li>Quando l'app si aggiorna non perdi niente: foto, outfit e calendario restano.</li>
<li>Li perdi se cancelli i dati del browser, e non ti seguono su un altro telefono. Per questo ogni tanto fai «Esporta» nella scheda «Io»: con quel file riprendi tutto.</li></ul></section>`;
