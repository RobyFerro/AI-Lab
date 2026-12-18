import { finestraDiContesto, nomeModello } from '../../../../domain/Consumi/Policies/Finestra';
import { testoCodificato } from '../../../../domain/Shared/TestoCodificato';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../../Sessioni/SessioniErrors';
import type { ReportVista } from '../../ReportVista';
import { ricordaCommitDelRegistro } from '../../../Versioni/Attribuzioni';
import { ReportSessioneQuery } from './ReportSessioneQuery';

const VUOTO = { commit: 0, modello: null, inizio: null, turni: 0, ingresso: 0, uscita: 0, cacheLetta: 0, cacheScritta: 0, contesto: 0, finestra: 0, perTurno: [], rispostaMedia: null, durataTotale: 0, azioni: [], subagenti: { numero: 0, token: 0 }, oggi: { token: 0, durata: 0, turni: 0, cacheLetta: 0 } };

export class ReportSessioneHandler implements RequestHandler<ReportSessioneQuery, Result<ReportVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: ReportSessioneQuery): Promise<Result<ReportVista>> {
    const s = this.p.repositorySessioni.trova(q.idSessione);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(q.idSessione));
    const d = s.istantanea;
    const commitDi = () => this.p.repositoryAttribuzioni.perSessioni([s.id]).length;
    if (d.agente === 'shell') return Result.success({ ...VUOTO, commit: commitDi(), disponibile: false, motivo: testoCodificato('report.shell', 'Una shell non ha un agente: non c\'è nulla da riportare.') });
    const c = await this.p.lettoreConsumi.leggi(d.agente, d.idConversazione, q.giorno);
    if (!c) {
      const motivo = d.agente === 'codex'
        ? testoCodificato('report.codex', 'Per Codex il registro non è ancora verificato su questo PC: dati non disponibili.')
        : testoCodificato('report.senzaRegistro', 'La conversazione non ha ancora un registro: comparirà dopo il primo messaggio.');
      return Result.success({ ...VUOTO, commit: commitDi(), disponibile: false, motivo });
    }
    ricordaCommitDelRegistro(this.p, s, c);
    const durataTotale = c.durataTurni.reduce((a, b) => a + b, 0);
    return Result.success({
      disponibile: true, motivo: null,
      modello: nomeModello(c.modello), inizio: c.inizio, turni: c.turni,
      ingresso: c.ingresso, uscita: c.uscita, cacheLetta: c.cacheLetta, cacheScritta: c.cacheScritta,
      contesto: c.contesto, finestra: finestraDiContesto(c.modello),
      perTurno: c.perTurno,
      rispostaMedia: c.durataTurni.length ? Math.round(durataTotale / c.durataTurni.length) : null,
      durataTotale, azioni: c.azioni.slice(-5).reverse(), oggi: c.oggi, commit: commitDi(), subagenti: c.subagenti,
    });
  }
}

export const definizione = definisciHandler(ReportSessioneQuery.tipo, (p) => new ReportSessioneHandler(p));
