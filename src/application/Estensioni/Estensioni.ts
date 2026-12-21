import { compatibile, comandiCheAttivano, leggiManifesto, partiAllAvvio, type ComandoContribuito, type Manifesto } from '../../domain/Estensioni/Policies/Manifesto';
import { SCELTA_INIZIALE, type SceltaEstensione } from '../../domain/Estensioni/Repositories/IRepositoryEstensioni';
import type { AppError } from '../Common/Errors/AppError';
import type { Porte } from '../Porte';
import { EstensioniErrors } from './EstensioniErrors';
import type { EstensioneDaAvviare } from './IHostEstensioni';

export type OrigineEstensione = 'installata' | 'sviluppo';

/** Una cartella d'estensione com'è sul disco: col manifesto, se si legge, e col primo problema che le impedisce di partire. */
export interface EstensioneTrovata {
  readonly cartella: string;
  readonly origine: OrigineEstensione;
  readonly manifesto?: Manifesto;
  readonly problema?: AppError;
}

export type StatoEstensione = 'attiva' | 'in-attesa' | 'spenta' | 'da-confermare' | 'non-valida' | 'errore' | 'senza-estensioni';

export interface EstensioneVista {
  /** L'id del manifesto; la cartella, se il manifesto non si legge. */
  readonly id: string;
  readonly nome: string;
  readonly versione: string;
  readonly descrizione: string;
  readonly cartella: string;
  readonly origine: OrigineEstensione;
  readonly stato: StatoEstensione;
  readonly accesa: boolean;
  readonly fidata: boolean;
  /** Perché non può partire (stato non-valida). */
  readonly problema?: AppError;
  /** L'errore del processo delle estensioni (stato errore): il testo che ha scritto l'estensione. */
  readonly erroreHost?: string;
  readonly comandi: readonly ComandoContribuito[];
}

const nomeCartella = (c: string) => c.split(/[\\/]/).filter(Boolean).pop() ?? c;

/** Legge e controlla una cartella: manifesto, compatibilità con questa versione di AI Lab, file principale. */
export async function controllaCartella(p: Porte, cartella: string, origine: OrigineEstensione): Promise<EstensioneTrovata> {
  const l = await p.lettoreEstensioni.leggiManifesto(cartella);
  if (!l) return { cartella, origine, problema: EstensioniErrors.ManifestoAssente(cartella) };
  if ('errore' in l) return { cartella, origine, problema: EstensioniErrors.ManifestoIlleggibile(cartella, l.errore) };
  const m = leggiManifesto(l.json);
  if (!m.ok) return { cartella, origine, problema: EstensioniErrors.ManifestoNonValido(nomeCartella(cartella), m.motivo) };
  const manifesto = m.manifesto;
  const versione = p.hostEstensioni.versioneApp;
  if (!compatibile(manifesto.motore, versione)) return { cartella, origine, manifesto, problema: EstensioniErrors.Incompatibile(manifesto.nomeVisibile, manifesto.motore, versione) };
  if (!(await p.lettoreEstensioni.fileEsistente(p.lettoreEstensioni.percorsoPrincipale(cartella, manifesto.principale))))
    return { cartella, origine, manifesto, problema: EstensioniErrors.PrincipaleAssente(manifesto.nomeVisibile, manifesto.principale) };
  return { cartella, origine, manifesto };
}

/**
 * Tutte le estensioni: prima quelle in sviluppo, poi le installate. Con due cartelle dello stesso id
 * vale la prima (quella in sviluppo prende il posto di quella installata, come in VS Code); l'altra resta ferma.
 */
export async function trovaEstensioni(p: Porte): Promise<EstensioneTrovata[]> {
  const sviluppo = p.repositoryEstensioni.cartelleSviluppo();
  const installate = await p.lettoreEstensioni.cartelleInstallate();
  const tutte = await Promise.all([
    ...sviluppo.map((c) => controllaCartella(p, c, 'sviluppo')),
    ...installate.map((c) => controllaCartella(p, c, 'installata')),
  ]);
  const visti = new Map<string, string>();
  return tutte.map((e) => {
    if (!e.manifesto) return e;
    const prima = visti.get(e.manifesto.id);
    if (prima !== undefined) return { ...e, problema: e.problema ?? EstensioniErrors.GiaPresente(e.manifesto.id, prima) };
    visti.set(e.manifesto.id, e.cartella);
    return e;
  });
}

const sceltaDi = (scelte: ReadonlyMap<string, SceltaEstensione>, id: string) => scelte.get(id) ?? SCELTA_INIZIALE;

export function vista(p: Porte, e: EstensioneTrovata, scelte: ReadonlyMap<string, SceltaEstensione>): EstensioneVista {
  const m = e.manifesto;
  const id = m?.id ?? e.cartella;
  const s = sceltaDi(scelte, id);
  const nelHost = p.hostEstensioni.statoDi(id);
  const stato: StatoEstensione = e.problema ? 'non-valida'
    : !s.accesa ? 'spenta'
    : !s.fidata ? 'da-confermare'
    : p.hostEstensioni.spento ? 'senza-estensioni'
    : nelHost?.stato ?? 'in-attesa';
  return {
    id, nome: m?.nomeVisibile ?? nomeCartella(e.cartella), versione: m?.versione ?? '', descrizione: m?.descrizione ?? '',
    cartella: e.cartella, origine: e.origine, stato, accesa: s.accesa, fidata: s.fidata,
    ...(e.problema ? { problema: e.problema } : {}),
    ...(stato === 'errore' && nelHost ? { erroreHost: nelHost.motivo } : {}),
    comandi: m?.comandi ?? [],
  };
}

/** Le estensioni da eseguire: valide, accese e confermate. */
export function daAvviare(p: Porte, trovate: readonly EstensioneTrovata[], scelte: ReadonlyMap<string, SceltaEstensione>): EstensioneDaAvviare[] {
  return trovate.flatMap((e) => {
    const m = e.manifesto;
    if (!m || e.problema) return [];
    const s = sceltaDi(scelte, m.id);
    if (!s.accesa || !s.fidata) return [];
    return [{ id: m.id, versione: m.versione, cartella: e.cartella, principale: p.lettoreEstensioni.percorsoPrincipale(e.cartella, m.principale), allAvvio: partiAllAvvio(m), comandi: comandiCheAttivano(m) }];
  });
}

/** Rilegge le estensioni e riavvia il processo che le esegue con quelle da eseguire. */
export async function riavviaEstensioni(p: Porte): Promise<void> {
  const trovate = await trovaEstensioni(p);
  p.hostEstensioni.avvia(daAvviare(p, trovate, p.repositoryEstensioni.scelte()));
}
