/**
 * Un testo per l'utente nato fuori dalla presentation: un codice stabile, che la presentation cerca nei cataloghi
 * delle lingue, i parametri da inserire, e il testo italiano di riferimento (vale quando il codice non ha traduzione).
 */
export interface TestoCodificato {
  readonly codice: string;
  readonly testo: string;
  readonly parametri?: Readonly<Record<string, string | number>>;
}

export function testoCodificato(codice: string, testo: string, parametri?: Readonly<Record<string, string | number>>): TestoCodificato {
  return parametri === undefined ? { codice, testo } : { codice, testo, parametri };
}
