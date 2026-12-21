import type { AmbienteVista } from '../../application/Ambiente/LivelloAmbiente';
import type { AppError } from '../../application/Common/Errors/AppError';
import type { ReportVista } from '../../application/Consumi/ReportVista';
import type { HarnessVista } from '../../application/Harness/Queries/Harness/HarnessQuery';
import type { ProgettoCreato } from '../../application/Progetti/Commands/CreaProgetto/CreaProgettoCommand';
import { ATTESA_DOMANDA, ATTESA_FIDUCIA_CARTELLA, ATTESA_PERMESSO } from '../../application/Sessioni/IAvviatoreAgenti';
import type { SessioneVista } from '../../application/Sessioni/SessioneVista';
import type { WorktreeCreato } from '../../application/Versioni/Commands/CreaWorktree/CreaWorktreeCommand';
import type { EsitoRimozione } from '../../application/Versioni/Commands/RimuoviWorktree/RimuoviWorktreeCommand';
import type { EstensioneVista } from '../../application/Estensioni/Estensioni';
import type { AmbienteDto, EstensioneDto, HarnessDto, ReportDto, SessioneDto } from '../contracts/api';
import { t } from '../lingua/i18n';
import { erroreTradotto, seEsiste, testoTradotto } from '../lingua/Testi';

// Le viste dell'application che portano testi per l'utente diventano DTO nella lingua in uso.

/** Un errore in una riga sola (o due, con separa = '\n'), per gli avvisi che non fermano l'operazione. */
function erroreInTesto(e: AppError, separa: string): string {
  const d = erroreTradotto(t, e);
  return d.descrizione ? `${d.messaggio}${separa}${d.descrizione}` : d.messaggio;
}

/** Perché la sessione aspetta: i codici di AI Lab diventano una frase, il testo che viene dall'agente resta com'è. */
function motivoTradotto(motivo: string | null): string | null {
  if (motivo === ATTESA_FIDUCIA_CARTELLA) return t('avvisi:attesa.fiduciaCartella');
  if (motivo === ATTESA_DOMANDA) return t('avvisi:attesa.domanda');
  if (motivo?.startsWith(ATTESA_PERMESSO)) return t('avvisi:attesa.permesso', { strumento: motivo.slice(ATTESA_PERMESSO.length) });
  return motivo;
}

export function sessioneDto(s: SessioneVista): SessioneDto {
  return { ...s, motivo: motivoTradotto(s.motivo) } as SessioneDto;
}

export function reportDto(r: ReportVista): ReportDto {
  return { ...r, motivo: r.motivo ? testoTradotto(t, r.motivo) : null };
}

/** Le opzioni di Claude: etichette, descrizioni, gruppi e predefiniti a parole si cercano per nome della variabile. */
export function ambienteDto(a: AmbienteVista): AmbienteDto {
  return {
    ...a,
    catalogo: a.catalogo.map((o) => {
      const chiave = `opzioniClaude:opzioni.${o.nome}`;
      const predefinito = o.predefinito === undefined ? {} : { predefinito: seEsiste(t, `${chiave}.predefinito`) ?? o.predefinito };
      return {
        ...o,
        gruppo: seEsiste(t, `opzioniClaude:gruppi.${o.gruppo}`) ?? o.gruppo,
        etichetta: seEsiste(t, `${chiave}.etichetta`) ?? o.etichetta,
        descrizione: seEsiste(t, `${chiave}.descrizione`) ?? o.descrizione,
        ...predefinito,
      };
    }),
  };
}

export function harnessDto(h: HarnessVista): HarnessDto {
  return {
    ...h,
    voci: h.voci.map(({ descrizioneCodificata, ...v }) => ({ ...v, descrizione: descrizioneCodificata ? testoTradotto(t, descrizioneCodificata) : v.descrizione })),
    illeggibili: h.illeggibili.map((i) => ({ percorso: i.percorso, motivo: testoTradotto(t, i.motivo) })),
  };
}

export function worktreeCreatoDto(w: WorktreeCreato): { percorso: string; ramo: string; copiati: number; avvisoPreparazione?: string; avvisoRemoto?: string } {
  const { avvisoPreparazione, avvisoRemoto, ...resto } = w;
  return {
    ...resto,
    ...(avvisoPreparazione ? { avvisoPreparazione: erroreInTesto(avvisoPreparazione, '\n') } : {}),
    ...(avvisoRemoto ? { avvisoRemoto: testoTradotto(t, avvisoRemoto) } : {}),
  };
}

export function rimozioneDto(r: EsitoRimozione): { motivoRamo?: string } {
  return r.motivoRamo ? { motivoRamo: erroreInTesto(r.motivoRamo, ' ') } : {};
}

export function progettoCreatoDto(p: ProgettoCreato): Omit<ProgettoCreato, 'avvisoGit'> & { avvisoGit?: string } {
  const { avvisoGit, ...resto } = p;
  return avvisoGit ? { ...resto, avvisoGit: testoTradotto(t, avvisoGit) } : resto;
}

export function estensioneDto(e: EstensioneVista): EstensioneDto {
  const { problema, erroreHost, ...resto } = e;
  return { ...resto, problema: problema ? erroreTradotto(t, problema).messaggio : '', erroreHost: erroreHost ?? '' };
}
