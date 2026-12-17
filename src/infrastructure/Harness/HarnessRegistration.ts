import { LettoreHarnessDisco } from './LettoreHarnessDisco';

export function registraHarnessInfrastructure() {
  return { lettoreHarness: new LettoreHarnessDisco() };
}
