/** Il menu del tasto destro, uno per tutta l'applicazione: chi lo apre dice le voci, `MenuContesto.svelte` le mostra. */
export interface VoceContesto {
  readonly testo: string;
  /** La scorciatoia che fa la stessa cosa, in grigio a destra. */
  readonly tasto?: string;
  readonly spenta?: boolean;
  /** Butta via qualcosa. */
  readonly rossa?: boolean;
  /** Una riga di separazione prima di questa voce. */
  readonly separa?: boolean;
  readonly esegui: () => void;
}
export interface MenuContestoAperto { readonly x: number; readonly y: number; readonly etichetta: string; readonly voci: readonly VoceContesto[]; readonly ritorno: HTMLElement }

export const menuContesto = $state<{ aperto: MenuContestoAperto | null }>({ aperto: null });

export function apriMenuContesto(e: MouseEvent, etichetta: string, voci: readonly VoceContesto[]): void {
  e.preventDefault();
  const el = e.currentTarget as HTMLElement;
  let x = e.clientX, y = e.clientY;
  // Dalla tastiera il menu può arrivare senza coordinate: si apre sotto la riga.
  if (!x && !y) { const r = el.getBoundingClientRect(); x = r.left + 24; y = r.bottom; }
  menuContesto.aperto = { x, y, etichetta, voci, ritorno: el.matches('button') ? el : el.querySelector<HTMLElement>('button') ?? el };
}

export const copiaTesto = (testo: string): void => void navigator.clipboard.writeText(testo);
