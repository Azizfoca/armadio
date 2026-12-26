// Fa girare il modello in un processo a parte: così i tasti dell'app rispondono anche mentre guarda le foto.
import { vettoreDi } from './modello.js?v=12';

onmessage = async ({ data: { id, pixel, w, h } }) => {
  try {
    const vettore = await vettoreDi(pixel, w, h, progresso => postMessage({ progresso }));
    postMessage({ id, vettore });
  } catch (e) {
    postMessage({ id, errore: String(e?.message || e) });
  }
};
postMessage({ partito: true });
