import type { DettaglioStrumentoDto, VoceChatDto } from '../presentation/contracts/api';

// La conversazione divisa in turni (una tua richiesta e ciò che Claude fa per risponderti) e, dentro ognuno, i passaggi raccolti.
// Niente pagina qui: si prova da solo.

type Strumento = Extract<VoceChatDto, { tipo: 'strumento' }>;
export type Categoria = 'letti' | 'ricerche' | 'modifiche' | 'comandi' | 'web' | 'altri';
const CATEGORIE: readonly Categoria[] = ['letti', 'ricerche', 'modifiche', 'comandi', 'web', 'altri'];

/** Una fila di strumenti usati uno dopo l'altro, senza che Claude abbia scritto nulla in mezzo. */
export interface Lavoro {
  readonly tipo: 'lavoro';
  readonly id: string;
  readonly passi: readonly Strumento[];
  /** Quanti passi per genere, nell'ordine in cui si dicono; solo quelli che ci sono. */
  readonly conti: readonly { readonly categoria: Categoria; readonly n: number }[];
  readonly errori: number;
  /** Il passo ancora in corso, se c'è. */
  readonly adesso: Strumento | undefined;
}
export type Blocco = Lavoro | { readonly tipo: 'voce'; readonly id: string; readonly voce: VoceChatDto };
export interface FileToccato { readonly file: string; readonly aggiunte: number; readonly tolte: number; readonly nuovo: boolean; readonly dettagli: readonly DettaglioStrumentoDto[] }
export interface Turno {
  readonly id: string;
  /** Ciò che hai chiesto, su una riga; vuoto per ciò che viene prima della prima richiesta. */
  readonly richiesta: string;
  readonly blocchi: readonly Blocco[];
  /** I file cambiati con gli strumenti di Claude: ciò che cambia un comando di shell non si vede da qui. */
  readonly file: readonly FileToccato[];
  /** Quanto Claude ci ha lavorato, a turno concluso; zero se non si sa. */
  readonly durataMs: number;
}

function categoria(nome: string): Categoria {
  if (/^(Read|NotebookRead)$/.test(nome)) return 'letti';
  if (/^(Grep|Glob|LS)$/.test(nome)) return 'ricerche';
  if (/^(Edit|MultiEdit|Write|NotebookEdit)$/.test(nome)) return 'modifiche';
  if (/^(Bash|PowerShell)$/.test(nome)) return 'comandi';
  if (/^(WebFetch|WebSearch)$/.test(nome)) return 'web';
  return 'altri';
}

export function lavoroDa(passi: readonly Strumento[]): Lavoro {
  const n = new Map<Categoria, number>();
  for (const p of passi) n.set(categoria(p.nome), (n.get(categoria(p.nome)) ?? 0) + 1);
  return {
    tipo: 'lavoro', id: 'l-' + passi[0]!.id, passi,
    conti: CATEGORIE.flatMap((c) => (n.has(c) ? [{ categoria: c, n: n.get(c)! }] : [])),
    errori: passi.filter((p) => p.stato === 'errore' || p.sfondo?.stato === 'fallito').length,
    adesso: passi.findLast((p) => p.stato === 'in-corso'),
  };
}

const chiaveFile = (f: string) => f.replace(/\\/g, '/').toLowerCase();

/** I file cambiati, ognuno una volta sola con la somma delle sue modifiche; quelle rifiutate o non riuscite non contano. */
export function fileToccati(voci: readonly VoceChatDto[]): FileToccato[] {
  const per = new Map<string, FileToccato>();
  for (const v of voci) {
    if (v.tipo !== 'strumento' || v.stato !== 'ok' || categoria(v.nome) !== 'modifiche') continue;
    const d = v.dettaglio;
    if (d.tipo !== 'modifica' && d.tipo !== 'file') continue;
    const k = chiaveFile(d.file), prima = per.get(k);
    per.set(k, {
      file: prima?.file ?? d.file,
      aggiunte: (prima?.aggiunte ?? 0) + (d.tipo === 'modifica' ? d.aggiunte : d.nuovo ? d.righe : 0),
      tolte: (prima?.tolte ?? 0) + (d.tipo === 'modifica' ? d.tolte : 0),
      nuovo: prima?.nuovo ?? (d.tipo === 'file' && d.nuovo),
      dettagli: [...(prima?.dettagli ?? []), d],
    });
  }
  return [...per.values()];
}

/** raccolti: gli strumenti di seguito stanno in un blocco solo. Un subagent o un workflow resta sempre a sé: ha il suo riquadro. */
export function turniDa(voci: readonly VoceChatDto[], raccolti: boolean): Turno[] {
  const gruppi: VoceChatDto[][] = [];
  for (const v of voci) {
    if (v.tipo === 'utente' || !gruppi.length) gruppi.push([v]);
    else gruppi.at(-1)!.push(v);
  }
  return gruppi.map((g) => {
    const blocchi: Blocco[] = [];
    let fila: Strumento[] = [];
    const chiudi = () => { if (fila.length) blocchi.push(lavoroDa(fila)); fila = []; };
    let durataMs = 0;
    for (const v of g) {
      // Un lavoro in background che finisce fa ripartire Claude: sono altri minuti della stessa richiesta.
      if (v.tipo === 'turno') { durataMs += v.durataMs; continue; }
      if (raccolti && v.tipo === 'strumento' && !v.attivita) { fila.push(v); continue; }
      chiudi();
      blocchi.push({ tipo: 'voce', id: v.id, voce: v });
    }
    chiudi();
    const capo = g[0]!;
    return { id: capo.id, richiesta: capo.tipo === 'utente' ? capo.testo.replace(/\s+/g, ' ').trim().slice(0, 200) : '', blocchi, file: fileToccati(g), durataMs };
  });
}
