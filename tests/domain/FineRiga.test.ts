import { describe, expect, it } from 'vitest';
import { adattaAlFile } from '../../src/domain/File/Policies/FineRiga';

const BOM = String.fromCharCode(0xfeff);

describe('Fine riga e BOM al salvataggio', () => {
  it('Un file con CRLF resta con CRLF anche se l editor scrive LF', () => {
    expect(adattaAlFile('a\nb\nc', 'x\r\ny\r\n')).toBe('a\r\nb\r\nc');
  });
  it('Un file con LF resta con LF anche se arriva testo con CRLF', () => {
    expect(adattaAlFile('a\r\nb', 'x\ny\n')).toBe('a\nb');
  });
  it('Con a capo misti vince quello prevalente', () => {
    expect(adattaAlFile('a\nb', 'x\r\ny\r\nz\nw')).toBe('a\r\nb');
    expect(adattaAlFile('a\nb', 'x\ny\nz\r\nw')).toBe('a\nb');
  });
  it('Il BOM del file si conserva; un file senza BOM non lo acquista', () => {
    expect(adattaAlFile('a', BOM + 'x')).toBe(BOM + 'a');
    expect(adattaAlFile(BOM + 'a', 'x')).toBe('a');
    expect(adattaAlFile(BOM + 'a\nb', BOM + 'x\r\n')).toBe(BOM + 'a\r\nb');
  });
  it('Un file di una riga sola, senza a capo, riceve LF', () => {
    expect(adattaAlFile('a\nb', 'x')).toBe('a\nb');
  });
});
