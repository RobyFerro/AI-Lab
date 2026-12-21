import type { EstensioneDto, EventoEstensioniDto, RichiestaEstensioneDto, RigaRegistroEstensioniDto, VoceStatoDto } from '../presentation/contracts/api';
import { t } from './i18n.svelte';

// Le estensioni viste dalla finestra: l'elenco (Impostazioni › Estensioni), le voci nella barra di stato,
// le domande aperte (messaggi e scelte) e il registro. Lo stato vero sta nel processo principale.

const MASSIMO_REGISTRO = 500;

export const estensioni = $state<{
  elenco: EstensioneDto[];
  voci: VoceStatoDto[];
  richieste: RichiestaEstensioneDto[];
  registro: RigaRegistroEstensioniDto[];
  /** Avvisi di AI Lab sulle estensioni (un comando fallito): si chiudono a mano. */
  avvisi: { n: number; testo: string }[];
}>({ elenco: [], voci: [], richieste: [], registro: [], avvisi: [] });

let prossimoAvviso = 1;
let rilettura: ReturnType<typeof setTimeout> | undefined;

export async function caricaEstensioni(): Promise<void> {
  const r = await window.ade.estensioni.elenco();
  if (r.ok) estensioni.elenco = r.valore;
}

function evento(e: EventoEstensioniDto): void {
  switch (e.tipo) {
    // Più cambi di fila (le estensioni che partono una dopo l'altra) diventano una lettura sola.
    case 'cambiate': clearTimeout(rilettura); rilettura = setTimeout(() => void caricaEstensioni(), 150); return;
    case 'voci': estensioni.voci = [...e.voci]; return;
    case 'richiesta': estensioni.richieste = [...estensioni.richieste, e.richiesta]; return;
    case 'richiestaChiusa': estensioni.richieste = estensioni.richieste.filter((r) => r.richiesta !== e.richiesta); return;
    case 'registro': estensioni.registro = [...estensioni.registro.slice(-(MASSIMO_REGISTRO - 1)), e.riga]; return;
  }
}

/** Alla partenza della finestra: legge ciò che c'è già e ascolta il resto. Restituisce la funzione che smette di ascoltare. */
export function seguiEstensioni(): () => void {
  const smetti = window.ade.estensioni.suEvento(evento);
  void window.ade.estensioni.stato().then((s) => {
    estensioni.voci = [...s.voci];
    estensioni.richieste = [...s.richieste];
    estensioni.registro = [...s.registro];
  });
  void caricaEstensioni();
  return smetti;
}

export function nomeEstensione(id: string): string {
  return estensioni.elenco.find((e) => e.id === id)?.nome ?? id;
}

/** I comandi delle estensioni che stanno girando o aspettano un comando per partire: vanno nella palette. */
export function comandiEstensioni(): { comando: string; titolo: string; estensione: string }[] {
  return estensioni.elenco
    .filter((e) => e.stato === 'attiva' || e.stato === 'in-attesa')
    .flatMap((e) => e.comandi.map((c) => ({ comando: c.comando, titolo: c.categoria ? `${c.categoria}: ${c.titolo}` : c.titolo, estensione: e.nome })));
}

export async function eseguiComandoEstensione(comando: string): Promise<void> {
  const r = await window.ade.estensioni.esegui(comando);
  if (!r.ok) avvisa(t('estensioni:comandoFallito', { comando, errore: r.errore ?? '' }));
}

export function avvisa(testo: string): void {
  estensioni.avvisi = [...estensioni.avvisi.slice(-4), { n: prossimoAvviso++, testo }];
}

export function chiudiAvviso(n: number): void {
  estensioni.avvisi = estensioni.avvisi.filter((a) => a.n !== n);
}

export function rispondi(richiesta: number, valore: string | number | null): void {
  estensioni.richieste = estensioni.richieste.filter((r) => r.richiesta !== richiesta);
  window.ade.estensioni.rispondi(richiesta, valore);
}
