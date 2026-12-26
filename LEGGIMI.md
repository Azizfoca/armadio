# Armadio

App web (installabile) senza compilazione. I dati restano nel browser del dispositivo.

## Avvio sul PC

Da dentro questa cartella:

    python -m http.server 8777

Poi apri http://localhost:8777

## Sul telefono (prova)

Stesso Wi-Fi del PC: apri `http://IP-DEL-PC:8777`. In http funziona, ma non si installa,
non lavora offline e «Manda agli amici» scarica l'immagine invece di aprire WhatsApp.
Per tutto questo serve pubblicarla su un indirizzo https.

## Cosa c'è

- Armadio: foto, scontorno (AI o tinta unita), tipo, colore, tag, stato, conteggio utilizzi
- Prova: capi sull'avatar o sul manichino, trascinabili e ridimensionabili, outfit a caso
- Calendario con eventi e outfit
- Sondaggio A/B come immagine da mandare nel gruppo, voti segnati a mano
- Outfit da foto, statistiche, esporta/importa

## Guida nell'app

Il tasto «?» in alto apre la guida (testi in `js/guida.js`): foto, sfondo, outfit, messaggi pronti per Gemini.
«Prova» → «Vestimi con Gemini» prepara la foto come in Prova, le foto separate o i capi affiancati, più il testo. Il risultato si ricarica come outfit.
Gli outfit stanno in fondo all'«Armadio»: si salvano da «Prova» o da una foto, scegliendo quali capi contengono, e si riaprono in «Prova» per aggiungere altro.
Gli accessori hanno un posto (testa, occhi, collo, polso, mano) in `js/avatar.js`; le cinture sono un tipo a parte.
«Armadio» → «Tante foto» carica più capi insieme, anche di tipi diversi.
Il riquadro «💡» consiglia tipo, nome e colore (`js/riconosci.js`, `js/lavoratore.js`, `js/modello.js`, `js/colore.js`, `js/vocabolario.js`): cambia i campi solo se accetti.
Il modello è Marqo FashionSigLIP (Apache 2.0), circa 60 MB scaricati al primo uso; le foto restano sul dispositivo.
«Cosa mi metto?» guarda tempo, occasione, colori e ultimo uso (`js/scelta.js`).

## API Google (spente)

Il codice è in `js/google.js`. Per riattivarle metti `API = true` in `js/app.js`: tornano la chiave nella scheda «Io»
e i tasti automatici. Sono a pagamento. Non scrivere mai la chiave nel codice.

## Aggiornare l'app senza perdere i dati

Le foto stanno nel browser, non in questa cartella. Se cambi i file e pubblichi allo **stesso indirizzo**, restano.
A un indirizzo nuovo l'armadio è vuoto: prima «Esporta», poi «Importa».
A ogni modifica aumenta il numero `v=` in `index.html` (e in `js/riconosci.js` e `js/lavoratore.js`) e quello di `CACHE` in `sw.js`, altrimenti il browser può tenere il codice vecchio. Le regole sui dati sono in cima a `js/db.js`.

## Limiti e prossimi passi

- L'avatar è la tua foto con i capi sovrapposti, non un modello 3D. La prova realistica
  usa Google ed è a pagamento.
- Chat e voti in tempo reale richiedono un server (es. Supabase) e account utente.
- Play Store: impacchettare con Capacitor o TWA; account sviluppatore Google a pagamento.
- Licenza: `@imgly/background-removal` è AGPL. Prima di distribuire l'app come prodotto
  chiuso va sostituita o va presa una licenza commerciale.
- Scontorno e riconoscimento del corpo scaricano i modelli da internet al primo uso.
