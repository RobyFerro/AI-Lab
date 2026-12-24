import type { IRepositoryProgetti } from '../domain/Progetti/Repositories/IRepositoryProgetti';
import type { IRepositorySessioni } from '../domain/Sessioni/Repositories/IRepositorySessioni';
import type { IRepositoryPreferenze } from '../domain/Preferenze/Repositories/IRepositoryPreferenze';
import type { IRepositoryAttribuzioni } from '../domain/Versioni/Repositories/IRepositoryAttribuzioni';
import type { IRepositoryConversazioniNascoste } from '../domain/Sessioni/Repositories/IRepositoryConversazioniNascoste';
import type { ILettoreConversazioni } from './Sessioni/ILettoreConversazioni';
import type { ICreatoreCartelle } from './Progetti/ICreatoreCartelle';
import type { IGeneratoreId, ILog, IOrologio } from './Common/Porte/IOrologio';
import type { IIspettoreCartelle } from './Progetti/IIspettoreCartelle';
import type { IAvviatoreAgenti } from './Sessioni/IAvviatoreAgenti';
import type { IAvvisiInterfaccia } from './Sessioni/IAvvisiInterfaccia';
import type { ILettoreGit } from './Versioni/ILettoreGit';
import type { IScrittoreGit } from './Versioni/IScrittoreGit';
import type { ILettoreHarness } from './Harness/ILettoreHarness';
import type { ILettoreFile } from './File/ILettoreFile';
import type { IScrittoreFile } from './File/IScrittoreFile';
import type { IPreparatoreWorktree } from './Versioni/IPreparatoreWorktree';
import type { IRilevatoreAgenti } from './Sessioni/IRilevatoreAgenti';
import type { ILettoreConsumi } from './Consumi/ILettoreConsumi';
import type { INoteSessioni } from './Sessioni/INoteSessioni';
import type { IMargine } from './Sessioni/IMargine';
import type { IRepositoryEstensioni } from '../domain/Estensioni/Repositories/IRepositoryEstensioni';
import type { ILettoreEstensioni } from './Estensioni/ILettoreEstensioni';
import type { IHostEstensioni } from './Estensioni/IHostEstensioni';

/** Tutto ciò di cui gli handler hanno bisogno. Il composition root (presentation/main.ts) lo compone. */
export interface Porte {
  readonly repositoryProgetti: IRepositoryProgetti;
  readonly repositorySessioni: IRepositorySessioni;
  readonly repositoryPreferenze: IRepositoryPreferenze;
  readonly repositoryAttribuzioni: IRepositoryAttribuzioni;
  readonly repositoryConversazioniNascoste: IRepositoryConversazioniNascoste;
  readonly lettoreConversazioni: ILettoreConversazioni;
  readonly creatoreCartelle: ICreatoreCartelle;
  readonly ispettoreCartelle: IIspettoreCartelle;
  readonly avviatoreAgenti: IAvviatoreAgenti;
  readonly avvisiInterfaccia: IAvvisiInterfaccia;
  readonly lettoreGit: ILettoreGit;
  readonly scrittoreGit: IScrittoreGit;
  readonly lettoreHarness: ILettoreHarness;
  readonly lettoreFile: ILettoreFile;
  readonly scrittoreFile: IScrittoreFile;
  readonly preparatoreWorktree: IPreparatoreWorktree;
  readonly rilevatoreAgenti: IRilevatoreAgenti;
  readonly lettoreConsumi: ILettoreConsumi;
  readonly noteSessioni: INoteSessioni;
  readonly margine: IMargine;
  readonly repositoryEstensioni: IRepositoryEstensioni;
  readonly lettoreEstensioni: ILettoreEstensioni;
  /** Il processo delle estensioni: lo fornisce la presentation, perché usa Electron. */
  readonly hostEstensioni: IHostEstensioni;
  readonly generatoreId: IGeneratoreId;
  readonly orologio: IOrologio;
  readonly log: ILog;
}
