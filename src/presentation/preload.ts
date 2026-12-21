import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { Canali, type AdeApi, type SessioneDto, type StatoBrowserDto, type StatoAggiornamentoDto, type InfoChatDto, type StatoChatDto, type VoceChatDto } from './contracts/api';

function ascolta<T extends unknown[]>(canale: string, a: (...x: T) => void): () => void {
  const f = (_e: unknown, ...x: unknown[]) => a(...(x as T));
  ipcRenderer.on(canale, f);
  return () => { ipcRenderer.off(canale, f); };
}

const api: AdeApi = {
  progetti: {
    elenco: () => ipcRenderer.invoke(Canali.progettiElenco),
    aggiungi: (cartella, nome) => ipcRenderer.invoke(Canali.progettiAggiungi, cartella, nome),
    crea: (dove, nomeCartella, nome, conGit) => ipcRenderer.invoke(Canali.progettiCrea, dove, nomeCartella, nome, conGit),
    esamina: (cartella) => ipcRenderer.invoke(Canali.progettiEsamina, cartella),
    impostazioni: (id) => ipcRenderer.invoke(Canali.progettiImpostazioni, id),
    imposta: (id, dati) => ipcRenderer.invoke(Canali.progettiImposta, id, dati),
    togli: (id) => ipcRenderer.invoke(Canali.progettiTogli, id),
    mostraCartella: (id) => ipcRenderer.invoke(Canali.progettiMostraCartella, id),
  },
  sessioni: {
    elenco: () => ipcRenderer.invoke(Canali.sessioniElenco),
    agenti: () => ipcRenderer.invoke(Canali.sessioniAgenti),
    modelli: () => ipcRenderer.invoke(Canali.sessioniModelli),
    crea: (idProgetto, nome, agente, cartella, modello, argomenti, nomeAutomatico) => ipcRenderer.invoke(Canali.sessioniCrea, idProgetto, nome, agente, cartella ?? '', modello ?? null, argomenti ?? '', nomeAutomatico === true),
    avvia: (id, colonne, righe, daCapo) => ipcRenderer.invoke(Canali.sessioniAvvia, id, colonne, righe, daCapo === true),
    interrompi: (id) => ipcRenderer.invoke(Canali.sessioniInterrompi, id),
    togli: (id) => ipcRenderer.invoke(Canali.sessioniTogli, id),
    rinomina: (id, nome) => ipcRenderer.invoke(Canali.sessioniRinomina, id, nome),
    note: (id) => ipcRenderer.invoke(Canali.sessioniNote, id),
    scriviNote: (id, testo) => ipcRenderer.invoke(Canali.sessioniScriviNote, id, testo),
    fissa: (id, fissata) => ipcRenderer.invoke(Canali.sessioniFissa, id, fissata === true),
    archivia: (id, archiviata) => ipcRenderer.invoke(Canali.sessioniArchivia, id, archiviata === true),
    conversazioniEsterne: (idProgetto) => ipcRenderer.invoke(Canali.sessioniConversazioniEsterne, idProgetto),
    riprendiConversazione: (idProgetto, idConversazione, nome) => ipcRenderer.invoke(Canali.sessioniRiprendiConversazione, idProgetto, idConversazione, nome),
    nascondiConversazione: (idProgetto, idConversazione) => ipcRenderer.invoke(Canali.sessioniNascondiConversazione, idProgetto, idConversazione),
    suCambio: (a) => ascolta<[SessioneDto]>(Canali.sessioneCambiata, a),
    suVai: (a) => ascolta<[string]>(Canali.vaiASessione, a),
  },
  versioni: {
    copie: (idProgetto, dettaglio) => ipcRenderer.invoke(Canali.versioniCopie, idProgetto, dettaglio ?? false),
    creaWorktree: (idProgetto, nome, ramo, partiDa, copiaLocali, comando, daRemoto) => ipcRenderer.invoke(Canali.versioniCreaWorktree, idProgetto, nome, ramo, partiDa, copiaLocali, comando, daRemoto),
    rimuoviWorktree: (idProgetto, percorso, perdiModifiche, eliminaRamo) => ipcRenderer.invoke(Canali.versioniRimuoviWorktree, idProgetto, percorso, perdiModifiche === true, eliminaRamo === true),
    modifiche: (id, giorno) => ipcRenderer.invoke(Canali.versioniModifiche, id, giorno),
    commit: (id, percorsi, messaggio, correggi, invia) => ipcRenderer.invoke(Canali.versioniCommit, id, percorsi, messaggio, correggi, invia),
    aggiorna: (idSessione) => ipcRenderer.invoke(Canali.versioniAggiorna, idSessione),
    ripristina: (id, percorsi) => ipcRenderer.invoke(Canali.versioniRipristina, id, percorsi),
    cronologia: (id, limite, tutti) => ipcRenderer.invoke(Canali.versioniCronologia, id, limite, tutti === true),
    fileDelCommit: (id, hash) => ipcRenderer.invoke(Canali.versioniFileCommit, id, hash),
  },
  consumi: {
    report: (id, giorno) => ipcRenderer.invoke(Canali.consumiReport, id, giorno),
    oggi: (giorno) => ipcRenderer.invoke(Canali.consumiOggi, giorno),
    progetto: (idProgetto, giorno) => ipcRenderer.invoke(Canali.consumiProgetto, idProgetto, giorno),
    attivita: (idProgetto, giorno) => ipcRenderer.invoke(Canali.consumiAttivita, idProgetto, giorno),
  },
  file: {
    albero: (id, sotto) => ipcRenderer.invoke(Canali.fileAlbero, id, sotto),
    contenuto: (id, percorso, dallaRadice) => ipcRenderer.invoke(Canali.fileContenuto, id, percorso, dallaRadice),
    salva: (id, percorso, dallaRadice, testo, versione) => ipcRenderer.invoke(Canali.fileSalva, id, percorso, dallaRadice, testo, versione),
  },
  ambiente: {
    leggi: (livello) => ipcRenderer.invoke(Canali.ambienteLeggi, livello),
    imposta: (livello, valori) => ipcRenderer.invoke(Canali.ambienteImposta, livello, valori),
  },
  harness: {
    leggi: (id, agente) => ipcRenderer.invoke(Canali.harnessLeggi, id, agente),
    anteprima: (id, agente, percorso) => ipcRenderer.invoke(Canali.harnessAnteprima, id, agente, percorso),
    apri: (id, agente, percorso, modo) => ipcRenderer.invoke(Canali.harnessApri, id, agente, percorso, modo),
  },
  preferenze: {
    leggi: () => ipcRenderer.invoke(Canali.preferenzeLeggi),
    imposta: (chiave, valore) => ipcRenderer.invoke(Canali.preferenzeImposta, chiave, valore),
  },
  sistema: {
    linguaIniziale: process.argv.find((a) => a.startsWith('--ailab-lingua='))?.slice('--ailab-lingua='.length) ?? 'it',
    scegliCartella: () => ipcRenderer.invoke(Canali.sistemaScegliCartella),
    scegliProgramma: (titolo) => ipcRenderer.invoke(Canali.sistemaScegliProgramma, titolo),
    versione: () => ipcRenderer.invoke(Canali.sistemaVersione),
    salvaImmagine: (dati, tipo) => ipcRenderer.invoke(Canali.sistemaSalvaImmagine, dati, tipo),
    percorsoFile: (file) => webUtils.getPathForFile(file),
    leggiImmagine: (percorso, cartella) => ipcRenderer.invoke(Canali.sistemaLeggiImmagine, percorso, cartella),
    finestra: (comando) => ipcRenderer.send(Canali.finestraComando, comando),
    riprendiFuoco: () => ipcRenderer.send(Canali.finestraFuoco),
    suMassimizzata: (a) => ascolta<[boolean]>(Canali.finestraMassimizzata, a),
    suChiusuraRichiesta: (a) => ascolta<[boolean]>(Canali.finestraChiusuraRichiesta, a),
    nonSalvati: (quanti) => ipcRenderer.send(Canali.finestraNonSalvati, quanti),
  },
  aggiornamenti: {
    leggi: () => ipcRenderer.invoke(Canali.aggiornamentiLeggi),
    controlla: () => ipcRenderer.invoke(Canali.aggiornamentiControlla),
    installa: () => ipcRenderer.send(Canali.aggiornamentiInstalla),
    suStato: (a) => ascolta<[StatoAggiornamentoDto]>(Canali.aggiornamentiStato, a),
  },
  browser: {
    limiti: (id, limiti) => ipcRenderer.send(Canali.browserLimiti, id, limiti),
    naviga: (id, indirizzo) => ipcRenderer.send(Canali.browserNaviga, id, indirizzo),
    comando: (id, comando) => ipcRenderer.send(Canali.browserComando, id, comando),
    scheda: (id, azione, idScheda) => ipcRenderer.send(Canali.browserScheda, id, azione, idScheda),
    conferma: (id, idConferma, consenti) => ipcRenderer.send(Canali.browserConferma, id, idConferma, consenti),
    suStato: (a) => ascolta<[string, StatoBrowserDto]>(Canali.browserStato, a),
    suRichiesta: (a) => ascolta<[string]>(Canali.browserRichiesta, a),
  },
  chat: {
    invia: (id, testo, immagini) => ipcRenderer.invoke(Canali.chatInvia, id, testo, immagini),
    imposta: (id, cambio) => ipcRenderer.send(Canali.chatImposta, id, cambio),
    comandi: (id) => ipcRenderer.invoke(Canali.chatComandi, id),
    fermaComando: (id, idComando) => ipcRenderer.send(Canali.chatFermaComando, id, idComando),
    uscitaComando: (id, idComando) => ipcRenderer.invoke(Canali.chatUscitaComando, id, idComando),
    mcp: (id) => ipcRenderer.invoke(Canali.chatMcp, id),
    agisciMcp: (id, nome, azione) => ipcRenderer.invoke(Canali.chatAgisciMcp, id, nome, azione),
    rispondi: (id, idVoce, risposta) => ipcRenderer.send(Canali.chatRispondi, id, idVoce, risposta),
    ferma: (id) => ipcRenderer.send(Canali.chatFerma, id),
    storico: (id) => ipcRenderer.invoke(Canali.chatStorico, id),
    agente: (id, rif) => ipcRenderer.invoke(Canali.chatAgente, id, rif),
    suVoce: (a) => ascolta<[string, VoceChatDto, string]>(Canali.chatVoce, a),
    suStato: (a) => ascolta<[string, StatoChatDto]>(Canali.chatStato, a),
    suInfo: (a) => ascolta<[string, InfoChatDto]>(Canali.chatInfo, a),
    suAzzerata: (a) => ascolta<[string]>(Canali.chatAzzerata, a),
  },
  terminale: {
    scrivi: (id, dati) => ipcRenderer.send(Canali.terminaleScrivi, id, dati),
    dimensiona: (id, c, r) => ipcRenderer.send(Canali.terminaleDimensiona, id, c, r),
    storico: (id) => ipcRenderer.invoke(Canali.terminaleStorico, id),
    suDati: (a) => ascolta<[string, string]>(Canali.terminaleDati, a),
  },
};

contextBridge.exposeInMainWorld('ade', api);
