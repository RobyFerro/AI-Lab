import { eTitoloNota, nomeConNumero, nomeDaTitolo } from '../../../../domain/Note/Policies/NomiNote';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { cartellaNote } from '../../CartellaNote';
import { NoteErrors } from '../../NoteErrors';
import { CreaNotaCommand } from './CreaNotaCommand';

const TENTATIVI = 99;

export class CreaNotaHandler implements RequestHandler<CreaNotaCommand, Result<{ nome: string }>> {
  constructor(private readonly p: Porte) {}

  async handle(c: CreaNotaCommand): Promise<Result<{ nome: string }>> {
    if (!eTitoloNota(c.titolo)) return Result.failure(NoteErrors.TitoloNonValido());
    const cartella = cartellaNote(this.p, c.idProgetto);
    if (!cartella.ok) return Result.failure(cartella.error);
    const titolo = c.titolo.trim(), base = nomeDaTitolo(titolo);
    // Una nota che c'è già non si tocca: si prova lo stesso nome con un numero.
    for (let n = 1; n <= TENTATIVI; n++) {
      const nome = n === 1 ? base : nomeConNumero(base, n);
      try {
        if (await this.p.scrittoreFile.crea(`${cartella.value}\\${nome}`, `# ${titolo}\n`)) {
          this.p.log.info('nota creata', { nome });
          return Result.success({ nome });
        }
      } catch (e) { return Result.failure(NoteErrors.ScritturaFallita(nome, e instanceof Error ? e.message : String(e))); }
    }
    return Result.failure(NoteErrors.TroppeNote());
  }
}

export const definizione = definisciHandler(CreaNotaCommand.tipo, (p) => new CreaNotaHandler(p));
