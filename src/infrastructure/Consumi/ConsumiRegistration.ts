import { LettoreConsumiClaude } from './LettoreConsumiClaude';
import { LettoreConversazioniClaude } from './LettoreConversazioniClaude';

export function registraConsumiInfrastructure() {
  return { lettoreConsumi: new LettoreConsumiClaude(), lettoreConversazioni: new LettoreConversazioniClaude() };
}
