<p align="center">
  <img src=".github/readme/icona.svg" alt="" width="72" height="72">
</p>

<h1 align="center">AI Lab</h1>

<p align="center"><strong>Tanti agenti al lavoro. Sai sempre chi aspetta te.</strong></p>

<p align="center">
  AI Lab raccoglie in una finestra le sessioni di Claude Code e degli altri agenti a riga di comando.<br>
  Sono terminali veri, ordinati per progetto, e di ognuno vedi lo stato senza aprirlo.
</p>

<p align="center">
  <a href="https://github.com/RobyFerro/AI-Lab/releases/latest"><strong>Scarica per Windows</strong></a>
  ·
  <a href="#provalo-su-windows">Come si installa</a>
  ·
  <a href="#avviarlo-dal-sorgente">Dal sorgente</a>
</p>

<p align="center">
  <img src=".github/readme/hero.jpg" alt="La finestra di AI Lab: a sinistra i progetti con le loro sessioni, al centro il terminale dell'agente." width="880">
</p>

## Lo stato di ogni sessione, accanto al suo nome

| | Stato | Cosa vuol dire |
|---|---|---|
| ◌ | **Al lavoro** | L'agente sta facendo il suo turno. |
| ● | **Ti aspetta** | Serve una risposta o un permesso. Ti arriva un avviso anche se stai guardando un'altra sessione. |
| ✓ | **Turno concluso** | Ha finito e aspetta la prossima richiesta. |

Chiedi una modifica a un agente e intanto apri un'altra sessione. Quando la prima ha bisogno di te arriva l'avviso: torni da lei con un clic e dai il permesso.

## Accanto al terminale c'è tutto il resto

### Il report della sessione

Token in ingresso e in uscita, cache, finestra di contesto usata, token per turno e ultime azioni, anche dei subagent. I numeri vengono dai registri che Claude Code scrive sul tuo PC e si aggiornano mentre lavora.

<img src=".github/readme/report.jpg" alt="Il pannello del report con token, contesto e ultime azioni della sessione." width="720">

### File toccati e commit

L'elenco dei file che quella sessione ha modificato, le differenze riga per riga, un editor per ritoccarli, il commit e la cronologia con il grafo dei rami. Senza cambiare finestra.

<img src=".github/readme/file-git.jpg" alt="I file toccati dalla sessione con le differenze e il pannello del commit." width="720">

### La casa del progetto

Ogni progetto ha una pagina sua: le sessioni con il loro stato, l'harness che un agente trova in quella cartella (istruzioni, skill, agenti, comandi, hook, server MCP, permessi), l'attività di oggi e il Git.

<img src=".github/readme/progetto.jpg" alt="La pagina del progetto con il riepilogo delle sessioni." width="720">

### Un worktree per ogni lavoro

Crei una copia di lavoro con il suo ramo e ci apri una sessione in pochi clic. Due agenti sullo stesso progetto non si pestano i piedi.

<img src=".github/readme/worktree.jpg" alt="Le copie di lavoro del progetto e la creazione di un nuovo worktree." width="720">

## Com'è pensato

- **Terminali veri.** Nessuna interfaccia sopra la riga di comando: nella scheda c'è l'agente così come lo conosci, con i suoi comandi e le sue scorciatoie. Puoi affiancare più sessioni nella stessa vista.
- **Il progetto al centro.** Un progetto è un repository con i suoi worktree. Le sessioni nascono lì dentro, non in cartelle sparse, e nell'albero ritrovi anche le conversazioni avviate fuori da AI Lab.
- **Un browser per ogni sessione.** Accanto al terminale si apre un pannello browser che l'agente può guidare, per provare una pagina mentre la scrive.
- **Riprendi da dove eri.** Niente servizi in sottofondo: quando chiudi AI Lab gli agenti si fermano. Quando lo riapri tornano le schede e ripartono le sessioni che erano aperte, ognuna dalla sua conversazione.
- **Le opzioni di Claude Code a tre livelli.** Funzioni sperimentali, modelli e limiti si impostano per tutto AI Lab, per un progetto o per una singola sessione.
- **Codice aperto.** AI Lab è software libero, con licenza GPL 3.0 o successiva.

## Provalo su Windows

AI Lab è alla versione **0.1.0** e gira su Windows a 64 bit.

1. Scarica `AI-Lab-Setup-0.1.0.exe` dalla [pagina delle release](https://github.com/RobyFerro/AI-Lab/releases/latest).
2. Avvialo e scegli dove installarlo. L'installer non è firmato, quindi Windows può mostrare un avviso di SmartScreen: «Ulteriori informazioni» → «Esegui comunque».
3. Apri AI Lab, aggiungi la cartella di un progetto e crea la prima sessione.

Cosa serve sul PC:

- **Claude Code** installato e nel PATH (se sta altrove, lo indichi nelle impostazioni).
- **Git**, per worktree, differenze e commit.
- **Node.js**, perché AI Lab sappia quando un agente ti aspetta.

Il report completo c'è per Claude Code. Di Codex, per ora, AI Lab mostra solo se è acceso. PowerShell è un terminale semplice.

## Avviarlo dal sorgente

```sh
git clone https://github.com/RobyFerro/AI-Lab.git
cd AI-Lab
npm install
npm run dev
```

Con `npm run pacchetto` crei l'installer nella cartella `dist`. Con `npm test` e `npm run typecheck` lanci le prove e il controllo dei tipi.

---

<sub>Nelle immagini l'app è quella vera e i progetti sono d'esempio. Claude Code e Codex sono prodotti di Anthropic e di OpenAI; AI Lab è un progetto indipendente.<br>
© 2026 Roberto Ferro. Licenza [GPL-3.0-or-later](LICENSE).</sub>
