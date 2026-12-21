import { ipcMain, type BrowserWindow } from 'electron';
import type { DomandaMargineChat, IChat, OrigineChat, RifAgenteChat, RispostaChat } from '../../application/Sessioni/IChat';
import { AZIONI_MCP_CHAT, Canali, MARGINE_CHAT } from '../contracts/api';
import { cambio, immagini } from './IngressiChat';

const RISPOSTE = new Set(['consenti', 'nega', 'rispondi']);

/** Valida la risposta che arriva dalla finestra: solo le forme conosciute, solo testi. */
function risposta(r: unknown): RispostaChat | undefined {
  const o = r && typeof r === 'object' ? (r as Record<string, unknown>) : {};
  if (!RISPOSTE.has(String(o['tipo']))) return undefined;
  if (o['tipo'] === 'consenti') return { tipo: 'consenti', sempre: o['sempre'] === true };
  if (o['tipo'] === 'nega') return { tipo: 'nega', ...(typeof o['messaggio'] === 'string' ? { messaggio: o['messaggio'].slice(0, 2000) } : {}) };
  const risposte: Record<string, string> = {};
  const x = o['risposte'] && typeof o['risposte'] === 'object' ? (o['risposte'] as Record<string, unknown>) : {};
  for (const [k, v] of Object.entries(x)) if (typeof v === 'string') risposte[k.slice(0, 1000)] = v.slice(0, 4000);
  return { tipo: 'rispondi', risposte };
}

const ID_RIF = /^[A-Za-z0-9_-]{1,120}$/;

/** Le domande a margine di prima: solo testi, le ultime, accorciate. */
function storiaMargine(s: unknown): DomandaMargineChat[] {
  if (!Array.isArray(s)) return [];
  return s.slice(-MARGINE_CHAT.storia).flatMap((x) => {
    const o = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    return typeof o['domanda'] === 'string' && typeof o['risposta'] === 'string' && o['domanda'].trim()
      ? [{ domanda: o['domanda'].slice(0, MARGINE_CHAT.domanda), risposta: o['risposta'].slice(0, MARGINE_CHAT.voce) }] : [];
  });
}

/** Di chi mostrare i passi: dalla finestra arrivano solo identificativi, e solo nella forma che hanno quelli di Claude Code. */
function rif(r: unknown): RifAgenteChat | undefined {
  const o = r && typeof r === 'object' ? (r as Record<string, unknown>) : {};
  const s = (k: string) => (typeof o[k] === 'string' ? (o[k] as string) : '');
  const x = { idStrumento: s('idStrumento'), idAgente: s('idAgente'), idCorsa: s('idCorsa') };
  return ID_RIF.test(x.idStrumento) && (!x.idAgente || ID_RIF.test(x.idAgente)) && (!x.idCorsa || ID_RIF.test(x.idCorsa)) ? x : undefined;
}

/**
 * La chat va e viene direttamente fra ChatClaude e la finestra, come i byte del terminale.
 * origine: dove sta la conversazione di una sessione ferma, per mostrarne lo storico.
 */
/** destinatari: le finestre a cui mandare ciò che riguarda una sessione; con soloChiLaMostra, solo quella che la mostra. */
export function registraTrasportoChat(chat: IChat, destinatari: (idSessione: string, soloChiLaMostra: boolean) => BrowserWindow[], origine: (idSessione: string) => OrigineChat | undefined): void {
  ipcMain.handle(Canali.chatInvia, (_e, id: string, testo: string, allegate: unknown) => chat.invia(String(id), String(testo ?? '').slice(0, 200_000), immagini(allegate)));
  ipcMain.on(Canali.chatImposta, (_e, id: string, c: unknown) => { const x = cambio(c); if (x) chat.imposta(String(id), x); });
  ipcMain.handle(Canali.chatComandi, (_e, id: string) => chat.comandi(String(id)));
  ipcMain.on(Canali.chatFermaComando, (_e, id: string, idComando: string) => { if (ID_RIF.test(String(idComando))) chat.fermaComando(String(id), String(idComando)); });
  ipcMain.handle(Canali.chatUscitaComando, (_e, id: string, idComando: string) => (ID_RIF.test(String(idComando)) ? chat.uscitaComando(String(id), String(idComando)) : null));
  ipcMain.handle(Canali.chatMcp, (_e, id: string) => chat.mcp(String(id)));
  ipcMain.handle(Canali.chatAgisciMcp, (_e, id: string, nome: unknown, azione: unknown) => {
    const a = AZIONI_MCP_CHAT.find((x) => x === azione);
    return a && typeof nome === 'string' && nome.length <= 200 ? chat.agisciMcp(String(id), nome, a) : { esito: 'errore', motivo: '' };
  });
  ipcMain.handle(Canali.chatMargine, (_e, id: string, domanda: unknown, storia: unknown) => {
    const q = typeof domanda === 'string' ? domanda.trim().slice(0, MARGINE_CHAT.domanda) : '';
    return q ? chat.aMargine(String(id), q, storiaMargine(storia)) : { esito: 'errore', risposta: '', sintetica: false, motivo: '' };
  });
  ipcMain.on(Canali.chatRispondi, (_e, id: string, idVoce: string, r: unknown) => { const x = risposta(r); if (x) chat.rispondi(String(id), String(idVoce), x); });
  ipcMain.on(Canali.chatFerma, (_e, id: string) => chat.ferma(String(id)));
  ipcMain.handle(Canali.chatStorico, (_e, id: string) => chat.storico(String(id), origine(String(id))));
  ipcMain.handle(Canali.chatWorkflow, (_e, id: string, idCorsa: unknown) => (typeof idCorsa === 'string' && ID_RIF.test(idCorsa) ? chat.workflow(String(id), idCorsa, origine(String(id))) : null));
  ipcMain.handle(Canali.chatAgente, (_e, id: string, r: unknown) => { const x = rif(r); return x ? chat.agente(String(id), x, origine(String(id))) : []; });
  // Le voci servono solo a chi mostra la chat; stato e informazioni anche alle altre finestre (barra di stato, lavori in background).
  const manda = (id: string, solo: boolean, canale: string, ...argomenti: unknown[]) => { for (const f of destinatari(id, solo)) if (!f.isDestroyed()) f.webContents.send(canale, ...argomenti); };
  chat.suVoce((id, voce, padre) => manda(id, true, Canali.chatVoce, id, voce, padre));
  chat.suStato((id, stato) => manda(id, false, Canali.chatStato, id, stato));
  chat.suInfo((id, info) => manda(id, false, Canali.chatInfo, id, info));
  chat.suAzzerata((id) => manda(id, false, Canali.chatAzzerata, id));
}
