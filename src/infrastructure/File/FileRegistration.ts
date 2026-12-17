import { LettoreFileDisco } from './LettoreFileDisco';
import { ScrittoreFileDisco } from './ScrittoreFileDisco';

export function registraFileInfrastructure() {
  return { lettoreFile: new LettoreFileDisco(), scrittoreFile: new ScrittoreFileDisco() };
}
