import type { CambioChat, ImmagineChat } from '../../application/Sessioni/IChat';
import { MAX_BYTE_IMMAGINE_CHAT, MAX_IMMAGINI_CHAT } from '../contracts/api';

// Ciò che la finestra manda alla chat, prima di fidarsene: forme conosciute, misure ammesse. Niente Electron qui: si prova da solo.

const TIPI_IMMAGINE = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
/** In base64 quattro caratteri ogni tre byte. */
const MAX_BASE64 = Math.ceil(MAX_BYTE_IMMAGINE_CHAT / 3) * 4;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Le immagini allegate: solo i tipi che Claude accetta, solo base64, e non oltre il numero e il peso ammessi. */
export function immagini(x: unknown): ImmagineChat[] {
  const out: ImmagineChat[] = [];
  for (const v of Array.isArray(x) ? x.slice(0, MAX_IMMAGINI_CHAT) : []) {
    const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
    const tipo = o['tipo'], dati = o['dati'];
    if (typeof tipo === 'string' && TIPI_IMMAGINE.has(tipo) && typeof dati === 'string' && dati.length > 0 && dati.length <= MAX_BASE64 && BASE64.test(dati)) out.push({ tipo: tipo as ImmagineChat['tipo'], dati });
  }
  return out;
}

/** Un cambio chiesto dalla finestra: che cosa, e un valore breve. Se è ammesso lo decide la chat, che sa cosa offre Claude Code. */
export function cambio(x: unknown): CambioChat | undefined {
  const o = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
  const tipo = o['tipo'], valore = o['valore'];
  if ((tipo !== 'modalita' && tipo !== 'modello' && tipo !== 'effort') || typeof valore !== 'string' || !/^[A-Za-z0-9._:\-[\]]{0,80}$/.test(valore)) return undefined;
  return { tipo, valore };
}
