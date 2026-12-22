import type { SessioneDto } from '../presentation/contracts/api';
import { orario, quando, trascorso } from './formati';
import { t } from './i18n.svelte';
import { etichettaStato } from './stato.svelte';

/** Lo stato di una sessione in una riga, col suo tempo: «Al lavoro da 2 min», «Da riprendere ieri». */
export function statoBreve(s: SessioneDto, adesso: number): string {
  if (s.stato === 'al-lavoro' || s.stato === 'ti-aspetta') return t('progetto:generale.statoDa', { stato: etichettaStato(s.stato), tempo: trascorso(s.statoDal, adesso) });
  if (s.stato === 'turno-concluso') return t('progetto:generale.turnoConclusoAlle', { ora: orario(s.statoDal) });
  if (s.stato === 'da-riprendere') return t('progetto:attivita.daRiprendere', { quando: quando(s.statoDal, adesso) });
  return etichettaStato(s.stato);
}
