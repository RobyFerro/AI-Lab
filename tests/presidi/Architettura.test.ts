import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const RADICE = resolve(import.meta.dirname, '../..');
const SRC = join(RADICE, 'src');

function fileTs(cartella: string): string[] {
  return readdirSync(cartella).flatMap((n) => {
    const p = join(cartella, n);
    if (statSync(p).isDirectory()) return fileTs(p);
    return /\.(ts|svelte)$/.test(n) && !n.endsWith('.d.ts') ? [p] : [];
  });
}

const tutti = fileTs(SRC).map((file) => {
  const rel = relative(SRC, file).split(sep).join('/');
  const testo = readFileSync(file, 'utf8');
  const importazioni = [...testo.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? m[2]!);
  return { rel, strato: rel.split('/')[0]!, testo, importazioni };
});

function stratoDi(daRel: string, spec: string): string | undefined {
  if (!spec.startsWith('.')) return undefined;
  const assoluto = resolve(SRC, daRel, '..', spec);
  return relative(SRC, assoluto).split(sep)[0];
}

const AMMESSI: Record<string, string[]> = {
  domain: ['domain'],
  application: ['domain', 'application'],
  infrastructure: ['domain', 'application', 'infrastructure'],
  presentation: ['application', 'presentation'],
  renderer: ['renderer', 'presentation'],
};

describe('Presidi d architettura', () => {
  it('Le dipendenze vanno solo verso l interno', () => {
    const violazioni = tutti.flatMap((f) => f.importazioni
      .map((i) => ({ i, verso: stratoDi(f.rel, i) }))
      .filter(({ verso }) => verso !== undefined && !AMMESSI[f.strato]!.includes(verso))
      // il composition root è l'unico punto che compone infrastructure
      .filter(({ verso }) => !(f.rel === 'presentation/main.ts' && verso === 'infrastructure'))
      .map(({ i }) => `${f.rel} → ${i}`));
    expect(violazioni).toEqual([]);
  });

  it('Il renderer usa solo i contratti della presentation', () => {
    const v = tutti.filter((f) => f.strato === 'renderer').flatMap((f) => f.importazioni
      .filter((i) => stratoDi(f.rel, i) === 'presentation' && !i.includes('/presentation/contracts/'))
      .map((i) => `${f.rel} → ${i}`));
    expect(v).toEqual([]);
  });

  it('Domain e application non usano pacchetti né moduli di Node', () => {
    const v = tutti.filter((f) => f.strato === 'domain' || f.strato === 'application')
      .flatMap((f) => f.importazioni.filter((i) => !i.startsWith('.')).map((i) => `${f.rel} → ${i}`));
    expect(v).toEqual([]);
  });

  it('Gli ingressi sono sottili: niente repository, niente infrastruttura, niente dominio', () => {
    const v = tutti.filter((f) => f.rel.startsWith('presentation/ingressi/'))
      .filter((f) => /repository|ispettore|avviatore/i.test(f.testo) || f.importazioni.some((i) => /\/(domain|infrastructure)\//.test(i)))
      .map((f) => f.rel);
    expect(v).toEqual([]);
  });

  it('Ogni codice d errore è unico e scritto in ERROR_CODES.md, e viceversa', () => {
    const nelCodice = tutti.flatMap((f) => [...f.testo.matchAll(/appError\(\s*'([A-Z]{3}_\d{3})'/g)].map((m) => m[1]!));
    const nelRegistro = [...readFileSync(join(RADICE, 'ERROR_CODES.md'), 'utf8').matchAll(/^\| ([A-Z]{3}_\d{3}) \|/gm)].map((m) => m[1]!);
    expect(new Set(nelCodice).size).toBe(nelCodice.length);
    expect([...nelCodice].sort()).toEqual([...nelRegistro].sort());
  });
});
