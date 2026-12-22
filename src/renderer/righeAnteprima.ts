import type { VoceChatDto } from '../presentation/contracts/api';

/** Che cosa dice una voce della chat, in righe di solo testo. */
export function righeVoce(v: VoceChatDto): string[] {
  const testo = v.tipo === 'utente' ? '> ' + v.testo
    : v.tipo === 'assistente' || v.tipo === 'comando' ? v.testo
    : v.tipo === 'strumento' ? `${v.nome} ${v.sintesi}`
    : v.tipo === 'permesso' ? `${v.stato === 'in-attesa' ? '? ' : ''}${v.strumento} ${v.sintesi}`
    : v.tipo === 'domanda' ? v.domande.map((d) => '? ' + d.domanda).join('\n')
    : v.tipo === 'piano' ? v.testo : v.dettaglio;
  return testo.split(/\r?\n/).map((r) => r.trimEnd()).filter((r) => r.trim());
}

const RIGHELLO = /^[\s─━═╭╮╰╯-]+$/;
/** Sotto l'ultima risposta Claude Code disegna il campo in cui scrivere, fra due righelli, e i suoi suggerimenti: non sono una notizia. */
export function senzaCampo(righe: readonly string[]): string[] {
  const vuoto = righe.findLastIndex((r) => /^\s*[│|]?\s*[❯>›]\s*[│|]?\s*$/.test(r));
  return (vuoto > 0 && RIGHELLO.test(righe[vuoto - 1]!) ? righe.slice(0, vuoto - 1) : [...righe]).filter((r) => r.trim() && !RIGHELLO.test(r));
}
