import type { AgentiTrovati, IRilevatoreAgenti } from '../../application/Sessioni/IRilevatoreAgenti';
import { trovaEseguibile } from './Eseguibili';

/** Cerca i programmi nel PATH di AI Lab. Il PATH si legge a ogni richiesta: un agente installato mentre AI Lab è aperto si vede subito. */
export class RilevatoreAgentiPath implements IRilevatoreAgenti {
  rileva(): AgentiTrovati {
    return {
      claude: trovaEseguibile('claude') ?? null,
      codex: trovaEseguibile('codex') ?? null,
      shell: trovaEseguibile('powershell.exe') ?? null,
      node: trovaEseguibile('node') ?? null,
    };
  }
}
