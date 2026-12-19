import { nativeImage } from 'electron';

/** Il lato più lungo di un'immagine allegata, quando si mostra in piccolo nella chat. */
const LATO = 320;
const MAX_RICORDATE = 200;
/** Rifare la stessa miniatura a ogni rilettura dello storico costa: le ultime si ricordano. */
const ricordate = new Map<string, string>();

/**
 * Un'immagine in piccolo, come data URL JPEG; vuoto se non si riesce a leggerla. Electron legge PNG e JPEG:
 * la chat manda solo quelli, e in JPEG Claude Code tiene nel registro le immagini pesanti.
 */
export function miniaturaImmagine(tipo: string, dati: string): string {
  if (tipo !== 'image/png' && tipo !== 'image/jpeg') return '';
  const chiave = dati.length + ':' + dati.slice(0, 96) + dati.slice(-96);
  const gia = ricordate.get(chiave);
  if (gia !== undefined) return gia;
  let url = '';
  try {
    const immagine = nativeImage.createFromBuffer(Buffer.from(dati, 'base64'));
    if (!immagine.isEmpty()) {
      const { width, height } = immagine.getSize();
      const scala = Math.min(1, LATO / Math.max(width, height, 1));
      const piccola = scala < 1 ? immagine.resize({ width: Math.max(1, Math.round(width * scala)), height: Math.max(1, Math.round(height * scala)), quality: 'good' }) : immagine;
      url = 'data:image/jpeg;base64,' + piccola.toJPEG(82).toString('base64');
    }
  } catch { /* resta vuoto: l'immagine si segnala senza mostrarla */ }
  ricordate.set(chiave, url);
  if (ricordate.size > MAX_RICORDATE) ricordate.delete(ricordate.keys().next().value as string);
  return url;
}
