import { MAX_BYTE_IMMAGINE_CHAT, type ImmagineChatDto } from '../presentation/contracts/api';

// Un'immagine da allegare a un messaggio: Claude la riceve in base64, in PNG o JPEG, non più grande di quanto gli serve per leggerla.

/** Oltre questo lato Claude la rimpicciolisce comunque: tanto vale non spedire il resto. */
export const LATO_MASSIMO = 2000;
const LATO_ANTEPRIMA = 96;
/** I tipi che si provano ad aprire come immagine; quelli che la pagina non sa leggere tornano null. */
const APRIBILI = /^image\/(png|jpeg|gif|webp|bmp|avif|x-icon)$/;

export const eImmagine = (f: Blob) => APRIBILI.test(f.type);

export interface ImmaginePronta extends ImmagineChatDto { /** In piccolo, per mostrarla accanto al messaggio che si scrive (data URL). */ readonly anteprima: string }

function inBase64(b: Blob): Promise<string> {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] ?? '');
    r.onerror = () => no(r.error ?? new Error('lettura'));
    r.readAsDataURL(b);
  });
}

async function disegna(img: ImageBitmap, lato: number, tipo: 'image/png' | 'image/jpeg', qualita?: number): Promise<Blob> {
  const scala = Math.min(1, lato / Math.max(img.width, img.height));
  const tela = new OffscreenCanvas(Math.max(1, Math.round(img.width * scala)), Math.max(1, Math.round(img.height * scala)));
  const c = tela.getContext('2d');
  if (!c) throw new Error('tela');
  // Il JPEG non ha trasparenza: ciò che era trasparente diventa bianco, non nero.
  if (tipo === 'image/jpeg') { c.fillStyle = '#fff'; c.fillRect(0, 0, tela.width, tela.height); }
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, tela.width, tela.height);
  return tela.convertToBlob({ type: tipo, quality: qualita });
}

/**
 * Prepara un'immagine per Claude. PNG e JPEG già nella misura giusta passano come sono; il resto (GIF, WebP, immagini
 * grandi o pesanti) si ridisegna: PNG finché sta nel peso, poi JPEG, poi più piccola. null se non è un'immagine leggibile.
 */
export async function preparaImmagine(file: Blob): Promise<ImmaginePronta | null> {
  if (!eImmagine(file)) return null;
  let img: ImageBitmap;
  try { img = await createImageBitmap(file); } catch { return null; }
  try {
    if (!img.width || !img.height) return null;
    const anteprima = 'data:image/jpeg;base64,' + (await inBase64(await disegna(img, LATO_ANTEPRIMA, 'image/jpeg', 0.8)));
    const tipo = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    if ((file.type === 'image/png' || file.type === 'image/jpeg') && file.size <= MAX_BYTE_IMMAGINE_CHAT && Math.max(img.width, img.height) <= LATO_MASSIMO) {
      return { tipo, dati: await inBase64(file), anteprima };
    }
    const prove: [number, 'image/png' | 'image/jpeg', number?][] = [
      ...(tipo === 'image/png' ? [[LATO_MASSIMO, 'image/png'] as [number, 'image/png']] : []),
      [LATO_MASSIMO, 'image/jpeg', 0.88], [1568, 'image/jpeg', 0.85], [1200, 'image/jpeg', 0.8], [800, 'image/jpeg', 0.75],
    ];
    for (const [lato, come, qualita] of prove) {
      const b = await disegna(img, lato, come, qualita);
      if (b.size <= MAX_BYTE_IMMAGINE_CHAT) return { tipo: come, dati: await inBase64(b), anteprima };
    }
    return null;
  } catch { return null; }
  finally { img.close(); }
}
