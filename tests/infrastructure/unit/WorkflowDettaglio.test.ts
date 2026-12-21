import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dettaglioDaStatoWorkflow } from '../../../src/infrastructure/Sessioni/Chat/TrascrizioneChat';
import { ChatClaude, percorsoRegistro } from '../../../src/infrastructure/Sessioni/Chat/ChatClaude';

// Un file workflows/<corsa>.json come quelli di Claude Code 2.1.353 (dicembre 2026), scritto a mano e ridotto ai campi che contano.
const salvato = {
  runId: 'corsa-1', workflowName: 'revisione', status: 'killed', summary: 'Due revisori e una verifica',
  phases: [{ title: 'Revisione', detail: 'Ogni revisore legge i file cambiati' }, { title: 'Verifica', detail: '' }],
  logs: ['avvio', 'fase 1 finita'],
  result: { rilievi: [{ file: 'a.ts', riga: 3 }] },
  workflowProgress: [
    { type: 'workflow_phase', index: 0, title: 'Revisione' },
    { type: 'workflow_agent', index: 0, label: 'revisore:bug', phaseIndex: 0, phaseTitle: 'Revisione', agentId: 'a1', model: 'claude-haiku-5-5', state: 'done', tokens: 1200, toolCalls: 4, durationMs: 9000, promptPreview: 'Leggi', resultPreview: 'Nessun rilievo' },
    { type: 'workflow_agent', index: 1, label: 'verifica', phaseIndex: 1, phaseTitle: 'Verifica', state: 'queued' },
  ],
};

describe('Dettaglio di un workflow salvato', () => {
  it('Fasi con la descrizione, registro, risultato come testo, agenti, e «killed» diventa «fermato»', () => {
    const d = dettaglioDaStatoWorkflow(salvato);
    expect(d.stato).toBe('fermato');
    expect(d.riepilogo).toBe('Due revisori e una verifica');
    expect(d.fasi).toEqual([{ titolo: 'Revisione', dettaglio: 'Ogni revisore legge i file cambiati' }, { titolo: 'Verifica', dettaglio: '' }]);
    expect(d.log).toEqual(['avvio', 'fase 1 finita']);
    expect(JSON.parse(d.risultato)).toEqual(salvato.result);
    expect(d.agenti.map((a) => [a.etichetta, a.stato, a.modello])).toEqual([['revisore:bug', 'finito', 'claude-haiku-5-5'], ['verifica', 'in-coda', '']]);
  });

  it('Un file malformato non rompe nulla', () => {
    expect(dettaglioDaStatoWorkflow({ phases: 'x', logs: [1, { a: 2 }], result: null })).toEqual({ stato: null, riepilogo: '', fasi: [], log: ['1', '{"a":2}'], risultato: '', agenti: [] });
  });

  it('Da una sessione ferma si legge accanto al suo registro; id non validi e file mancanti danno null', () => {
    const casa = mkdtempSync(join(tmpdir(), 'ailab-wf-'));
    const prima = process.env['CLAUDE_CONFIG_DIR'];
    try {
      process.env['CLAUDE_CONFIG_DIR'] = casa;
      const chat = new ChatClaude(() => undefined);
      const cartella = 'C:/Lavoro/progetto';
      const progetto = join(percorsoRegistro(cartella, 'conv-1').replace(/\.jsonl$/, ''), 'workflows');
      mkdirSync(progetto, { recursive: true });
      writeFileSync(join(progetto, 'corsa-1.json'), JSON.stringify(salvato));
      const origine = { cartella, idConversazione: 'conv-1' };
      expect(chat.workflow('s1', 'corsa-1', origine)?.fasi).toHaveLength(2);
      expect(chat.workflow('s1', 'nessuna', origine)).toBeNull();
      expect(chat.workflow('s1', '../conv-1/workflows/corsa-1', origine)).toBeNull();
      expect(chat.workflow('s1', 'corsa-1')).toBeNull();
    } finally {
      if (prima === undefined) delete process.env['CLAUDE_CONFIG_DIR']; else process.env['CLAUDE_CONFIG_DIR'] = prima;
      rmSync(casa, { recursive: true, force: true });
    }
  });
});
