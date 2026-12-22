# Codici d'errore

Un codice è stabile e non si riusa mai: se un errore sparisce, il suo numero resta occupato. Un test di presidio confronta questo file con il codice.

## Progetti (PRG)

| Codice | Quando |
|---|---|
| PRG_001 | Il nome del progetto è vuoto o supera 80 caratteri. |
| PRG_002 | La cartella indicata non esiste o non è una cartella. |
| PRG_003 | La cartella è già un progetto. |
| PRG_004 | Nessun progetto con l'id indicato. |
| PRG_005 | Il nome del modello non è valido (lettere, cifre, `.`, `-`, `:`, parentesi quadre; massimo 80). |
| PRG_006 | Il comando di preparazione non sta su una riga o supera 500 caratteri. |
| PRG_007 | Le note del progetto superano 4000 caratteri. |
| PRG_008 | Il progetto ha sessioni aperte: si toglie solo quando sono ferme. |
| PRG_009 | L'agente predefinito indicato non è uno di quelli che AI Lab sa avviare. |
| PRG_010 | Il nome della cartella del progetto nuovo non è valido su Windows. |
| PRG_011 | La cartella del progetto nuovo esiste già. |
| PRG_012 | Il sistema non ha permesso di creare la cartella del progetto nuovo. |

## Sessioni (SES)

| Codice | Quando |
|---|---|
| SES_001 | Il nome della sessione è vuoto o supera 80 caratteri. |
| SES_002 | L'agente indicato non è fra quelli che AI Lab sa avviare. |
| SES_003 | Nessuna sessione con l'id indicato. |
| SES_004 | Il programma dell'agente non si avvia (non trovato nel PATH o rifiutato dal sistema). |
| SES_005 | La cartella scelta per la sessione non è dentro il progetto né in uno dei suoi worktree. |
| SES_006 | Gli argomenti di avvio non stanno su una riga o superano 300 caratteri. |
| SES_007 | Si chiede di riprendere una conversazione che l'agente non conserva più: si può avviare la sessione da capo. |
| SES_008 | Si avvia una sessione la cui cartella non esiste più (per esempio il suo worktree è stato rimosso). |
| SES_009 | Si chiede di togliere dall'elenco una sessione ancora aperta. |
| SES_010 | La conversazione di Claude Code che si vuole portare in AI Lab è già in una sessione di AI Lab. |
| SES_011 | La conversazione da riprendere non è più fra quelle che Claude Code conserva nelle cartelle del progetto. |

## Versioni (VER)

| Codice | Quando |
|---|---|
| VER_001 | Il nome del worktree non è valido (minuscole, cifre, «-», «_», «.», da 1 a 60). |
| VER_002 | Il progetto non è un repository Git, quindi non ha worktree. |
| VER_003 | Git ha rifiutato l'operazione (il dettaglio riporta il suo messaggio). |
| VER_004 | Nessuna copia di lavoro del progetto nel percorso indicato. |
| VER_005 | La copia di lavoro non si può rimuovere (è la principale, ci lavora una sessione, ha modifiche non in un commit). |
| VER_006 | Il nome di ramo indicato non è valido. |
| VER_007 | Il messaggio del commit è vuoto o supera 5000 caratteri. |
| VER_008 | Nessun file scelto per il commit. |
| VER_009 | Il percorso chiesto esce dalla copia di lavoro (assoluto o con «..»). |
| VER_010 | La cartella della sessione non è dentro un repository Git. |
| VER_011 | Il comando di preparazione di un worktree nuovo è uscito con errore o ha superato 10 minuti (il worktree resta). |
| VER_012 | Il ramo indicato non esiste, né in locale né su «origin». |

## Harness (HRN)

| Codice | Quando |
|---|---|
| HRN_001 | L'agente indicato non ha un harness da leggere (solo Claude Code e Codex). |
| HRN_002 | Il file chiesto non è fra quelli del harness del progetto. |

## File (FIL)

| Codice | Quando |
|---|---|
| FIL_001 | Il percorso chiesto esce dalla cartella della sessione (assoluto o con «..»). |
| FIL_002 | Il file chiesto non esiste più. |
| FIL_003 | Salvataggio rifiutato: il file è binario, non è in UTF-8 (salvarlo ne rovinerebbe i caratteri) o supera 2 MB (AI Lab ne legge solo l'inizio). |
| FIL_004 | Salvataggio rifiutato: il file sul disco non è più la versione aperta (l'ha cambiato l'agente o un altro programma). |
| FIL_005 | Scrittura del file fallita: è in sola lettura o un altro programma lo tiene bloccato. Il file resta com'era. |

## Note di progetto (NOT)

| Codice | Quando |
|---|---|
| NOT_001 | Il nome chiesto non è quello di una nota: deve essere un file `.md` nella cartella `.ailab/note`, senza cartelle né «..». |
| NOT_002 | Il titolo di una nota nuova è vuoto, va su più righe o supera 120 caratteri. |
| NOT_003 | La nota chiesta non esiste più. |
| NOT_004 | La nota non è in UTF-8 o supera 2 MB: AI Lab non la apre nell'editor né la salva. |
| NOT_005 | Salvataggio rifiutato: la nota sul disco non è più la versione aperta (l'ha cambiata un agente, un pull o un altro programma). |
| NOT_006 | Salvataggio rifiutato: il testo contiene immagini incorporate (`data:` o `blob:`), che non vanno nel repository. |
| NOT_007 | Scrittura della nota fallita: è in sola lettura o un altro programma la tiene bloccata. |
| NOT_008 | Esistono già 99 note con un nome derivato dallo stesso titolo. |

## Opzioni di Claude (AMB)

| Codice | Quando |
|---|---|
| AMB_001 | Una variabile delle opzioni di Claude non va: nome non valido o doppio, valore su più righe o fuori dai limiti del catalogo, oppure variabile vietata (credenziali, variabili `ADE_*`, quelle che spostano il registro delle conversazioni o saltano gli hook). |

## Preferenze (PRF)

| Codice | Quando |
|---|---|
| PRF_001 | La chiave non è una preferenza di AI Lab. |
| PRF_002 | Il valore di una preferenza non è valido (percorso non completo o non un programma, carattere con simboli, dimensione fuori da 9–24, notifiche diverse da si/no). |
| PRF_003 | Il programma scelto per un agente non esiste. |

## Estensioni (EST)

| Codice | Quando |
|---|---|
| EST_001 | Nella cartella dell'estensione non c'è un package.json. |
| EST_002 | Il package.json dell'estensione non si legge (JSON non valido o file troppo grande). |
| EST_003 | Il package.json non è un manifesto valido: nome, editore, versione, engines.ailab, main, eventi di attivazione o comandi fuori dalle regole. |
| EST_004 | L'estensione dichiara in engines.ailab versioni di AI Lab che non comprendono quella in uso. |
| EST_005 | Il file indicato in main non esiste nella cartella dell'estensione. |
| EST_006 | Un'altra cartella porta già un'estensione con lo stesso id (editore.nome). |
| EST_007 | Nessuna estensione con l'id o la cartella indicati. |
| EST_008 | Si prova a togliere un'estensione installata: si toglie solo quella caricata da una cartella. |
| EST_009 | La cartella scelta per caricare un'estensione non esiste. |
