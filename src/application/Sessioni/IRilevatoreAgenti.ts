/** Dove sta sul PC ogni programma che AI Lab avvia; null se non è nel PATH. */
export interface AgentiTrovati {
  readonly claude: string | null;
  readonly codex: string | null;
  readonly shell: string | null;
  /** Node.js serve agli hook di Claude Code: senza, la sessione non riporta lo stato. */
  readonly node: string | null;
}

export interface IRilevatoreAgenti {
  rileva(): AgentiTrovati;
}
