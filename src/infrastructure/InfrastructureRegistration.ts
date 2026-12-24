import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { apriDatabase } from './Common/Database';
import { generatoreUuid, logSuConsole, orologioDiSistema } from './Common/Comuni';
import { registraProgettiInfrastructure } from './Progetti/ProgettiRegistration';
import { registraSessioniInfrastructure } from './Sessioni/SessioniRegistration';
import { registraVersioniInfrastructure } from './Versioni/VersioniRegistration';
import { registraConsumiInfrastructure } from './Consumi/ConsumiRegistration';
import { registraHarnessInfrastructure } from './Harness/HarnessRegistration';
import { registraFileInfrastructure } from './File/FileRegistration';
import { registraPreferenzeInfrastructure } from './Preferenze/PreferenzeRegistration';
import { NoteSessioniFile } from './Sessioni/NoteSessioniFile';
import { ArchivioMargineFile } from './Sessioni/ArchivioMargineFile';
import { GestoreMargine } from '../application/Sessioni/Margine/GestoreMargine';
import { registraEstensioniInfrastructure } from './Estensioni/EstensioniRegistration';

export interface OpzioniInfrastruttura {
  /** Dove AI Lab tiene il suo database (in produzione: la cartella dati dell'utente). */
  readonly cartellaDati: string;
  /** Dove scrive script e impostazioni temporanee per gli agenti. */
  readonly cartellaTemporanea: string;
}

export function registraInfrastruttura(o: OpzioniInfrastruttura) {
  mkdirSync(o.cartellaDati, { recursive: true });
  const db = apriDatabase(join(o.cartellaDati, 'ade.db'));
  const progetti = registraProgettiInfrastructure(db);
  const sessioni = registraSessioniInfrastructure(db, o.cartellaTemporanea);
  return {
    porte: {
      ...progetti,
      ...sessioni.porte,
      ...registraVersioniInfrastructure(db),
      ...registraConsumiInfrastructure(),
      ...registraHarnessInfrastructure(),
      ...registraFileInfrastructure(),
      ...registraPreferenzeInfrastructure(db),
      ...registraEstensioniInfrastructure(db, join(o.cartellaDati, 'estensioni')),
      noteSessioni: new NoteSessioniFile(join(o.cartellaDati, 'note')),
      margine: new GestoreMargine({ chat: sessioni.chat, archivio: new ArchivioMargineFile(join(o.cartellaDati, 'margine')), generatoreId: generatoreUuid, orologio: orologioDiSistema, log: logSuConsole }),
      generatoreId: generatoreUuid,
      orologio: orologioDiSistema,
      log: logSuConsole,
    },
    terminali: sessioni.terminali,
    canaleHook: sessioni.canaleHook,
    canaleBrowser: sessioni.canaleBrowser,
    pilota: sessioni.pilota,
    chat: sessioni.chat,
    eventiAgenti: sessioni.eventiAgenti,
    chiudi: () => { sessioni.pilota.chiudiTutti(); sessioni.terminali.chiudiTutti(); sessioni.canaleHook.chiudi(); sessioni.canaleBrowser.chiudi(); db.close(); },
  };
}
