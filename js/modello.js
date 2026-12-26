// Il modello che riconosce il capo. Di solito gira nel processo a parte (lavoratore.js); se il telefono non lo permette, nella pagina.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
const MODELLO = 'Marqo/marqo-fashionSigLIP';

let pronto;
const carica = progresso => pronto ||= (async () => {
  const T = await import(LIB);
  const fatti = {};
  const progress_callback = p => {
    if (p.status !== 'progress' || !p.total) return;
    fatti[p.file] = [p.loaded, p.total];
    const [a, b] = Object.values(fatti).reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]);
    if (b > 1e6) progresso?.(Math.min(99, Math.floor(a / b * 100)));
  };
  const [prepara, vista] = await Promise.all([
    T.AutoProcessor.from_pretrained(MODELLO, { progress_callback }),
    T.SiglipVisionModel.from_pretrained(MODELLO, { dtype: 'q4', progress_callback })]);
  return { T, prepara, vista };
})().catch(e => { pronto = null; throw e; });

// Da pixel RGBA a un vettore di 768 numeri.
export async function vettoreDi(pixel, w, h, progresso) {
  const { T, prepara, vista } = await carica(progresso);
  const { image_embeds: e } = await vista(await prepara(new T.RawImage(new Uint8ClampedArray(pixel), w, h, 4).rgb()));
  return Float32Array.from(e.data);
}
