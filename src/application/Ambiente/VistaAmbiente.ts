import { CATALOGO } from '../../domain/Ambiente/Policies/OpzioniClaude';
import { Result } from '../Common/Results/Result';
import type { Porte } from '../Porte';
import { ProgettiErrors } from '../Progetti/ProgettiErrors';
import { SessioniErrors } from '../Sessioni/SessioniErrors';
import { ambienteAiLab, ereditati, type AmbienteVista, type LivelloAmbiente } from './LivelloAmbiente';

/** Valori del livello ed ereditati, letti dai repository. */
export function vistaAmbiente(p: Porte, l: LivelloAmbiente): Result<AmbienteVista> {
  const ailab = ambienteAiLab(p);
  if (l.tipo === 'ailab') return Result.success({ catalogo: CATALOGO, valori: ailab, ereditati: {} });
  if (l.tipo === 'progetto') {
    const pr = p.repositoryProgetti.trova(l.id);
    if (!pr) return Result.failure(ProgettiErrors.ProgettoNonTrovato(l.id));
    return Result.success({ catalogo: CATALOGO, valori: pr.dati.ambiente ?? {}, ereditati: ereditati([[ailab, 'AI Lab']]) });
  }
  const s = p.repositorySessioni.trova(l.id);
  if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(l.id));
  const pr = p.repositoryProgetti.trova(s.istantanea.idProgetto);
  return Result.success({ catalogo: CATALOGO, valori: s.istantanea.ambiente ?? {}, ereditati: ereditati([[ailab, 'AI Lab'], [pr?.dati.ambiente, 'progetto']]) });
}
