import { eNomeNota, titoloDaTesto } from '../../../../domain/Note/Policies/NomiNote';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { cartellaNote } from '../../CartellaNote';
import { ElencoNoteQuery, type VoceNota } from './ElencoNoteQuery';

/** Oltre, l'elenco si ferma: è una cartella di note scritte a mano, non un archivio. */
const MASSIMO_NOTE = 500;
/** Per il titolo basta l'inizio del file. */
const INIZIO = 16 * 1024;

export class ElencoNoteHandler implements RequestHandler<ElencoNoteQuery, Result<VoceNota[]>> {
  constructor(private readonly p: Porte) {}

  async handle(q: ElencoNoteQuery): Promise<Result<VoceNota[]>> {
    const c = cartellaNote(this.p, q.idProgetto);
    if (!c.ok) return Result.failure(c.error);
    const nomi = (await this.p.lettoreFile.elenca(c.value)).filter((v) => !v.cartella && eNomeNota(v.nome)).map((v) => v.nome).slice(0, MASSIMO_NOTE);
    const voci = await Promise.all(nomi.map(async (nome) => {
      const f = await this.p.lettoreFile.leggi(`${c.value}\\${nome}`, INIZIO);
      return { nome, titolo: f && !f.binario ? titoloDaTesto(f.testo) : '' };
    }));
    const chiave = (v: VoceNota) => (v.titolo || v.nome).toLocaleLowerCase();
    return Result.success(voci.sort((a, b) => chiave(a).localeCompare(chiave(b))));
  }
}

export const definizione = definisciHandler(ElencoNoteQuery.tipo, (p) => new ElencoNoteHandler(p));
