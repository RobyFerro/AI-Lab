import { CARTELLA_NOTE, eNomeNota } from '../../domain/Note/Policies/NomiNote';
import { Result } from '../Common/Results/Result';
import type { Porte } from '../Porte';
import { ProgettiErrors } from '../Progetti/ProgettiErrors';
import { NoteErrors } from './NoteErrors';

/** La cartella delle note: sempre nella cartella principale del progetto, non in un worktree, così si trovano da ogni sessione. */
export function cartellaNote(p: Porte, idProgetto: string): Result<string> {
  const progetto = p.repositoryProgetti.trova(idProgetto);
  if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(idProgetto));
  return Result.success(`${progetto.cartella.replace(/[\\/]+$/, '')}\\${CARTELLA_NOTE.replace(/\//g, '\\')}`);
}

/** Il file di una nota, dopo aver controllato il nome: niente cartelle, niente «..», solo .md. */
export function fileNota(p: Porte, idProgetto: string, nome: string): Result<string> {
  if (!eNomeNota(nome)) return Result.failure(NoteErrors.NomeNonValido(nome));
  const c = cartellaNote(p, idProgetto);
  return c.ok ? Result.success(`${c.value}\\${nome}`) : Result.failure(c.error);
}
