import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TrascrizioneChat } from '../../../src/infrastructure/Sessioni/Chat/TrascrizioneChat';
import { ARGOMENTI_CHAT, ChatClaude, percorsoRegistro, storicoDaRegistro, type LeggiFile } from '../../../src/infrastructure/Sessioni/Chat/ChatClaude';
import { dopoLaModifica, fileScritto, MAX_RIGHE_MODIFICA, modificaDaPatch, modificaDaTesti } from '../../../src/infrastructure/Sessioni/Chat/ModificheChat';
import type { AscoltoPilota } from '../../../src/infrastructure/Sessioni/Agenti/PilotaBrowser';
import type { EventoAgente } from '../../../src/domain/Sessioni/Policies/CicloStato';
import type { InfoChat, VoceChat } from '../../../src/application/Sessioni/IChat';

// Righe come quelle di Claude Code 2.1.352 (stream-json), ridotte ai campi che contano.
const pezzo = (event: object, msg = 'msg_1') => ({ type: 'stream_event', event, api_message_id: msg, parent_tool_use_id: null });
const assistente = (content: object[], id = 'msg_1') => ({ type: 'assistant', message: { id, content }, parent_tool_use_id: null });
const risultato = (id: string, content: string, is_error = false) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] }, parent_tool_use_id: null });

describe('Trascrizione della chat', () => {
  it('Il testo a pezzi diventa una voce, confermata dal messaggio completo senza doppioni', () => {
    const t = new TrascrizioneChat();
    t.riga(pezzo({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }));
    t.riga(pezzo({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Cia' } }));
    t.riga(pezzo({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'o!' } }));
    expect(t.elenco()).toEqual([{ tipo: 'assistente', id: 'a-msg_1:0', testo: 'Ciao!', inCorso: true }]);
    t.riga(assistente([{ type: 'text', text: 'Ciao!' }]));
    expect(t.elenco()).toEqual([{ tipo: 'assistente', id: 'a-msg_1:0', testo: 'Ciao!', inCorso: false }]);
  });

  it('Uno strumento passa da in corso a concluso col suo risultato', () => {
    const t = new TrascrizioneChat();
    t.riga(assistente([{ type: 'tool_use', id: 'toolu_1', name: 'Bash', input: { command: 'echo a > a.txt', description: 'Scrive a' } }]));
    expect(t.trova('toolu_1')).toMatchObject({ tipo: 'strumento', nome: 'Bash', sintesi: 'echo a > a.txt', stato: 'in-corso', dettaglio: { tipo: 'comando', comando: 'echo a > a.txt' } });
    t.riga(risultato('toolu_1', '(Bash completed with no output)'));
    expect(t.trova('toolu_1')).toMatchObject({ stato: 'ok', uscita: '(Bash completed with no output)' });
  });

  it('Una modifica mostra il prima e il dopo', () => {
    const t = new TrascrizioneChat();
    t.riga(assistente([{ type: 'tool_use', id: 'toolu_2', name: 'Edit', input: { file_path: 'C:/x/a.ts', old_string: 'a', new_string: 'b' } }]));
    expect(t.trova('toolu_2')).toMatchObject({ sintesi: 'C:/x/a.ts', dettaglio: { tipo: 'modifica', file: 'C:/x/a.ts', pezzi: [{ daPrima: 0, righe: ['-a', '+b'] }] } });
  });

  it('Le voci dei subagent restano fuori; l interruzione diventa un avviso', () => {
    const t = new TrascrizioneChat();
    t.riga({ ...assistente([{ type: 'text', text: 'dal subagent' }]), parent_tool_use_id: 'toolu_9' });
    t.riga({ type: 'user', message: { content: [{ type: 'text', text: '[Request interrupted by user for tool use]' }] }, parent_tool_use_id: null });
    expect(t.elenco()).toMatchObject([{ tipo: 'avviso', codice: 'interrotto' }]);
  });

  it('Lo storico dal registro: richieste dell utente sì, messaggi di servizio no', () => {
    const righe = [
      { type: 'user', uuid: 'u1', message: { role: 'user', content: 'Ciao' } },
      { type: 'user', uuid: 'u2', isMeta: true, message: { role: 'user', content: 'meta' } },
      { type: 'user', uuid: 'u3', message: { role: 'user', content: '<system-reminder>promemoria</system-reminder>' } },
      { type: 'assistant', uuid: 'a1', message: { id: 'm1', content: [{ type: 'text', text: 'Salve' }] } },
      { type: 'assistant', uuid: 'a2', isSidechain: true, message: { id: 'm2', content: [{ type: 'text', text: 'altro' }] } },
    ].map((r) => JSON.stringify(r));
    expect(storicoDaRegistro(['{rotta', ...righe])).toEqual([
      { tipo: 'utente', id: 'u-u1', testo: 'Ciao' },
      { tipo: 'assistente', id: 'a-a1', testo: 'Salve', inCorso: false },
    ]);
  });
});

function chatFinta(conversazione?: string, leggi?: LeggiFile) {
  const scritte: Record<string, unknown>[] = [];
  const eventi: EventoAgente[] = [];
  const voci: VoceChat[] = [];
  const stati: boolean[] = [];
  const figli: { padre: string; voce: VoceChat }[] = [];
  const info: InfoChat[] = [];
  let ora = Date.parse('2026-12-19T08:00:00Z');
  let ascolto: AscoltoPilota | undefined;
  let argomenti: readonly string[] = [];
  let chiuso = false;
  const chat = new ChatClaude((_id, e) => eventi.push(e), (_a, arg, _c, a) => { ascolto = a; argomenti = arg; return { scrivi: (r) => scritte.push(JSON.parse(r)), chiudi: () => { chiuso = true; } }; }, () => ora, leggi ?? (async () => null));
  chat.suVoce((_id, v, padre) => { if (padre) figli.push({ padre, voce: v }); else voci.push(v); });
  chat.suStato((_id, s) => stati.push(s.occupato));
  chat.suInfo((_id, i) => info.push(i));
  const uscite: (number | null)[] = [];
  chat.avvia('s1', { programma: 'claude.exe', argomenti: [...ARGOMENTI_CHAT, '--session-id', 'c1'], cartella: 'C:/p', ambiente: {}, ...(conversazione ? { conversazione } : {}) }, (c) => uscite.push(c));
  const riga = (m: object) => ascolto!.riga(JSON.stringify(m));
  return { chat, scritte, eventi, voci, stati, figli, info, avanza: (ms: number) => { ora += ms; }, riga, uscite, fine: (c: number) => ascolto!.fine('', c), argomenti: () => argomenti, chiuso: () => chiuso };
}

const RIFIUTO = { type: 'result', subtype: 'error_during_execution', is_error: true, num_turns: 0, errors: ['Error: could not verify worktree C:\\p\\w for this resume'], startup_failure_reason: 'worktree_unverified' };

describe('Avvio rifiutato da Claude Code', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('Il worktree non controllato si ritenta da solo, e ciò che si era scritto arriva al processo nuovo', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'Ciao');
    const prima = f.scritte.length;
    f.riga(RIFIUTO);
    f.fine(1);
    expect(f.uscite).toEqual([]);
    expect(f.chat.eVivo('s1')).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(f.scritte.slice(prima)).toEqual(f.scritte.slice(0, prima));
    f.riga({ type: 'control_response', response: { subtype: 'success', request_id: 'x', response: {} } });
    expect(f.chat.storico('s1').voci.some((v) => v.tipo === 'avviso')).toBe(false);
    f.fine(0);
    expect(f.uscite).toEqual([0]);
  });

  it('Dopo due tentativi si arrende e dice il motivo', () => {
    const f = chatFinta();
    for (const ms of [2000, 6000]) { f.riga(RIFIUTO); f.fine(1); vi.advanceTimersByTime(ms); }
    f.riga(RIFIUTO);
    expect(f.chat.storico('s1').voci.at(-1)).toMatchObject({ tipo: 'avviso', codice: 'non-partito', dettaglio: 'could not verify worktree C:\\p\\w for this resume' });
    f.fine(1);
    expect(f.uscite).toEqual([1]);
  });

  it('Fermata mentre aspetta di ritentare: finisce lì', () => {
    const f = chatFinta();
    f.riga(RIFIUTO);
    f.fine(1);
    f.chat.chiudi('s1');
    expect(f.uscite).toEqual([null]);
    const scritte = f.scritte.length;
    vi.advanceTimersByTime(60000);
    expect(f.scritte.length).toBe(scritte);
  });

  it('Gli altri motivi non si ritentano, e si leggono', () => {
    const f = chatFinta();
    f.riga({ ...RIFIUTO, startup_failure_reason: 'resume_target_not_found', errors: ['No conversation found'] });
    expect(f.chat.storico('s1').voci.at(-1)).toMatchObject({ codice: 'non-partito', dettaglio: 'No conversation found' });
    f.fine(1);
    expect(f.uscite).toEqual([1]);
  });

  it('Il registro si trova anche se la conversazione si è spostata in un altro worktree', () => {
    const radice = mkdtempSync(join(tmpdir(), 'ailab-reg-'));
    try {
      const altrove = join(radice, 'projects', 'C--p--claude-worktrees-w');
      mkdirSync(altrove, { recursive: true });
      writeFileSync(join(altrove, 'conv-1.jsonl'), '');
      const env = { CLAUDE_CONFIG_DIR: radice };
      expect(percorsoRegistro('C:\\p', 'conv-1', env)).toBe(join(altrove, 'conv-1.jsonl'));
      expect(percorsoRegistro('C:\\p', 'conv-2', env)).toBe(join(radice, 'projects', 'C--p', 'conv-2.jsonl'));
    } finally { rmSync(radice, { recursive: true, force: true }); }
  });
});

describe('Chat di Claude Code', () => {
  it('Parte in modalità programmatica e si presenta con initialize', () => {
    const f = chatFinta();
    expect(f.argomenti()).toEqual(expect.arrayContaining(['-p', '--input-format', 'stream-json', '--permission-prompt-tool', 'stdio', '--session-id', 'c1']));
    expect(f.scritte[0]).toMatchObject({ type: 'control_request', request: { subtype: 'initialize' } });
  });

  it('Un messaggio va a Claude, la sessione lavora, il risultato chiude il turno', () => {
    const f = chatFinta();
    expect(f.chat.invia('s1', 'Ciao')).toBe(true);
    expect(f.scritte.at(-1)).toEqual({ type: 'user', message: { role: 'user', content: 'Ciao' } });
    expect(f.eventi).toEqual([{ tipo: 'prompt' }]);
    expect(f.chat.storico('s1')).toMatchObject({ occupato: true, voci: [{ tipo: 'utente', testo: 'Ciao' }] });
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'ok' });
    expect(f.eventi.at(-1)).toEqual({ tipo: 'fine-turno' });
    expect(f.stati).toEqual([true, false]);
  });

  it('Il permesso aspetta l utente; la risposta torna a Claude con l input originale', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'scrivi un file');
    const input = { command: 'echo a > a.txt' };
    f.riga({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Bash', input, permission_suggestions: [{ type: 'addRules', rules: [{ toolName: 'Bash', ruleContent: 'echo *' }], behavior: 'allow', destination: 'localSettings' }] } });
    expect(f.eventi.at(-1)).toEqual({ tipo: 'attesa', motivo: 'ailab:permesso:Bash' });
    expect(f.voci.at(-1)).toMatchObject({ tipo: 'permesso', id: 'r1', strumento: 'Bash', sempre: 'regola', stato: 'in-attesa' });
    f.chat.rispondi('s1', 'r1', { tipo: 'consenti', sempre: true });
    expect(f.scritte.at(-1)).toEqual({ type: 'control_response', response: { subtype: 'success', request_id: 'r1', response: { behavior: 'allow', updatedInput: input, updatedPermissions: [{ type: 'addRules', rules: [{ toolName: 'Bash', ruleContent: 'echo *' }], behavior: 'allow', destination: 'localSettings' }] } } });
    expect(f.voci.at(-1)).toMatchObject({ id: 'r1', stato: 'consentito-sempre' });
    expect(f.eventi.at(-1)).toEqual({ tipo: 'strumento' });
  });

  it('Rifiutare manda il motivo; una domanda torna con le risposte', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'x');
    f.riga({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Write', input: { file_path: 'a', content: 'b' } } });
    f.chat.rispondi('s1', 'r1', { tipo: 'nega', messaggio: 'usa un altro nome' });
    expect(f.scritte.at(-1)).toMatchObject({ response: { request_id: 'r1', response: { behavior: 'deny', message: expect.stringMatching(/^The user doesn't want to proceed[^]*the user said:\nusa un altro nome$/) } } });
    const q = { questions: [{ question: 'Colore?', header: 'Colore', multiSelect: false, options: [{ label: 'Blu', description: '' }] }] };
    f.riga({ type: 'control_request', request_id: 'r2', request: { subtype: 'can_use_tool', tool_name: 'AskUserQuestion', input: q } });
    expect(f.voci.at(-1)).toMatchObject({ tipo: 'domanda', domande: [{ domanda: 'Colore?', titolo: 'Colore', opzioni: [{ etichetta: 'Blu' }] }] });
    f.chat.rispondi('s1', 'r2', { tipo: 'rispondi', risposte: { 'Colore?': 'Blu' } });
    expect(f.scritte.at(-1)).toMatchObject({ response: { request_id: 'r2', response: { behavior: 'allow', updatedInput: { ...q, answers: { 'Colore?': 'Blu' } } } } });
  });

  it('Ferma interrompe il turno, annulla le richieste aperte e non mostra errori', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'x');
    f.riga({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Bash', input: { command: 'ping' } } });
    f.chat.ferma('s1');
    expect(f.scritte.at(-1)).toMatchObject({ type: 'control_request', request: { subtype: 'interrupt' } });
    expect(f.voci.at(-1)).toMatchObject({ id: 'r1', stato: 'annullato' });
    f.riga({ type: 'result', subtype: 'error_during_execution', is_error: true });
    expect(f.chat.storico('s1').voci.some((v) => v.tipo === 'avviso' && v.codice === 'errore')).toBe(false);
  });

  it('Le richieste che AI Lab non conosce ricevono subito un errore', () => {
    const f = chatFinta();
    f.riga({ type: 'control_request', request_id: 'r9', request: { subtype: 'hook_callback' } });
    expect(f.scritte.at(-1)).toEqual({ type: 'control_response', response: { subtype: 'error', request_id: 'r9', error: 'Not supported by AI Lab' } });
  });

  it('Il processo che finisce chiude la conversazione col suo codice', () => {
    const f = chatFinta();
    f.fine(0);
    expect(f.uscite).toEqual([0]);
    expect(f.chat.eVivo('s1')).toBe(false);
    expect(f.chat.invia('s1', 'x')).toBe(false);
  });

  const PRESENTAZIONE = { type: 'control_response', response: { subtype: 'success', request_id: 'ailab-init', response: {
    account: { email: 'a@b.it', organization: 'Org', subscriptionType: 'Claude Team', apiProvider: 'firstParty' },
    models: [{ value: 'default', resolvedModel: 'claude-opus-5-5', displayName: 'Default (recommended)' }, { value: 'fable', resolvedModel: 'claude-fable-5-2', displayName: 'Fable 5.2' }],
    current_permission_mode: 'auto', claude_code_version: '2.1.352',
  } } };
  const CONSUMI = { behaviors: { day: { request_count: 2779 } }, rate_limits: { meter: { show_from: 70, warning: 75, critical: 90 }, limits: [
    { kind: 'session', percent: 16, percent_precise: 15.1, resets_at: '2026-12-19T12:50:00+00:00', scope: null },
    { kind: 'weekly_all', percent: 92, percent_precise: 91.6, resets_at: '2026-12-24T12:00:00+00:00', scope: null },
    { kind: 'weekly_scoped', percent: 31, percent_precise: 30.2, resets_at: '2026-12-24T12:00:00+00:00', scope: { model: { id: null, display_name: 'Fable' }, surface: null }, scope_key: 'fable' },
  ] } };
  const lettureChieste = (f: ReturnType<typeof chatFinta>, da: number) => f.scritte.slice(da).filter((s) => s['type'] === 'control_request').map((s) => (s['request'] as { subtype: string }).subtype);
  const idLettura = (f: ReturnType<typeof chatFinta>, sottotipo: string) => String(f.scritte.findLast((s) => (s['request'] as { subtype?: string } | undefined)?.subtype === sottotipo)!['request_id']);
  const rispondi = (f: ReturnType<typeof chatFinta>, sottotipo: string, response: object) => f.riga({ type: 'control_response', response: { subtype: 'success', request_id: idLettura(f, sottotipo), response } });

  it('La barra informativa: account, modello, effort, contesto e consumi, e nient altro di ciò che Claude Code risponde', () => {
    const f = chatFinta();
    f.riga(PRESENTAZIONE);
    expect(lettureChieste(f, 1)).toEqual(['get_settings', 'get_context_usage', 'get_usage']);
    rispondi(f, 'get_settings', { effective: { env: { CHIAVE: 'segreto-123' } }, sources: [{ settings: { env: { CHIAVE: 'segreto-123' } } }], applied: { model: 'claude-fable-5-2', effort: 'xhigh', advisor: 'altro' } });
    rispondi(f, 'get_context_usage', { percentage: 12, totalTokens: 47688, maxTokens: 400000, model: 'claude-fable-5-2', memoryFiles: [{ path: 'C:/segreto-123' }] });
    rispondi(f, 'get_usage', CONSUMI);
    const attesa: InfoChat = {
      modello: 'claude-fable-5-2', nomeModello: 'Fable 5.2', effort: 'xhigh', modalita: 'auto',
      contesto: { percento: 12, token: 47688, finestra: 400000 },
      account: { email: 'a@b.it', organizzazione: 'Org', piano: 'Claude Team' },
      limiti: [
        { tipo: 'sessione', nome: '', percento: 15, scade: '2026-12-19T12:50:00.000Z', gravita: 'normale' },
        { tipo: 'settimana', nome: '', percento: 92, scade: '2026-12-24T12:00:00.000Z', gravita: 'critico' },
        { tipo: 'modello', nome: 'Fable', percento: 30, scade: '2026-12-24T12:00:00.000Z', gravita: 'normale' },
      ],
      modelli: [
        { valore: 'default', id: 'claude-opus-5-5', nome: 'Default (recommended)', effort: [], auto: false, passato: false },
        { valore: 'fable', id: 'claude-fable-5-2', nome: 'Fable 5.2', effort: [], auto: false, passato: false },
      ],
      avviataIl: '2026-12-19T08:00:00.000Z', versione: '2.1.352', mcp: [], consumiSessione: null,
    };
    expect(f.info.at(-1)).toEqual(attesa);
    expect(f.chat.storico('s1').info).toEqual(attesa);
    expect(JSON.stringify(f.info)).not.toContain('segreto-123');
    expect(JSON.stringify(f.info)).not.toContain('2779');
  });

  it('A ogni chiamata le finestre di 5 ore e 7 giorni si aggiornano; quella del modello resta', () => {
    const f = chatFinta();
    f.riga(PRESENTAZIONE);
    rispondi(f, 'get_usage', CONSUMI);
    f.riga({ type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { five_hour: { utilization: 0.8, resetsAt: 1797684600 }, seven_day: { utilization: 0.46, resetsAt: 1798113600 } }, usageScopes: { others: { '264d05e766ec': { utilization: 0.99 } } } } });
    expect(f.info.at(-1)!.limiti).toEqual([
      { tipo: 'sessione', nome: '', percento: 80, scade: new Date(1797684600000).toISOString(), gravita: 'attenzione' },
      { tipo: 'settimana', nome: '', percento: 46, scade: new Date(1798113600000).toISOString(), gravita: 'normale' },
      { tipo: 'modello', nome: 'Fable', percento: 30, scade: '2026-12-24T12:00:00.000Z', gravita: 'normale' },
    ]);
  });

  it('A fine turno i dati si rileggono, account compreso: i consumi al più una volta al minuto', () => {
    const f = chatFinta();
    f.riga(PRESENTAZIONE);
    for (const s of ['get_settings', 'get_context_usage']) rispondi(f, s, {});
    rispondi(f, 'get_usage', CONSUMI);
    let da = f.scritte.length;
    f.chat.invia('s1', 'Ciao');
    expect(f.scritte.at(-1)).toMatchObject({ type: 'user' });
    f.riga({ type: 'result', subtype: 'success', is_error: false });
    expect(lettureChieste(f, da)).toEqual(['get_settings', 'get_context_usage', 'initialize']);
    rispondi(f, 'initialize', PRESENTAZIONE.response.response);
    expect(lettureChieste(f, da)).toEqual(['get_settings', 'get_context_usage', 'initialize']);
    for (const s of ['get_settings', 'get_context_usage']) rispondi(f, s, {});
    f.avanza(61_000);
    da = f.scritte.length;
    f.chat.invia('s1', 'Ancora');
    f.riga({ type: 'result', subtype: 'success', is_error: false });
    // I consumi aspettano l'account: devono andare a quello giusto.
    expect(lettureChieste(f, da)).toEqual(['get_settings', 'get_context_usage', 'initialize']);
    rispondi(f, 'initialize', PRESENTAZIONE.response.response);
    expect(lettureChieste(f, da)).toEqual(['get_settings', 'get_context_usage', 'initialize', 'get_usage']);
    expect(f.info.at(-1)!.account).toEqual({ email: 'a@b.it', organizzazione: 'Org', piano: 'Claude Team' });
  });

  it('L account cambiato a sessione aperta (ccswap): la barra lo segue e i consumi di prima non restano', () => {
    const f = chatFinta();
    f.riga(PRESENTAZIONE);
    for (const s of ['get_settings', 'get_context_usage']) rispondi(f, s, {});
    rispondi(f, 'get_usage', CONSUMI);
    f.chat.invia('s1', 'Ciao');
    // Il turno è già andato sull'account nuovo: le sue finestre finiscono per ora sotto quello vecchio.
    f.riga({ type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { five_hour: { utilization: 0.03, resetsAt: 1797684600 } } } });
    const da = f.scritte.length;
    f.riga({ type: 'result', subtype: 'success', is_error: false });
    rispondi(f, 'initialize', { account: { email: 'c@d.it', organization: 'Altra', subscriptionType: 'Claude Max' } });
    expect(f.info.at(-1)).toMatchObject({ account: { email: 'c@d.it', organizzazione: 'Altra', piano: 'Claude Max' }, limiti: [] });
    expect(lettureChieste(f, da)).toEqual(['get_settings', 'get_context_usage', 'initialize', 'get_usage']);
    rispondi(f, 'get_usage', { rate_limits: { limits: [{ kind: 'session', percent: 3, resets_at: '2026-12-19T12:50:00+00:00' }] } });
    expect(f.info.at(-1)!.limiti).toEqual([{ tipo: 'sessione', nome: '', percento: 3, scade: '2026-12-19T12:50:00.000Z', gravita: 'normale' }]);
  });

  it('Se l account cambia in una sessione, le altre si rileggono subito', () => {
    const scritte: Record<string, unknown>[][] = [];
    const ascolti: AscoltoPilota[] = [];
    const info: Record<string, InfoChat> = {};
    const chat = new ChatClaude(() => {}, (_a, _arg, _c, a) => { const mie: Record<string, unknown>[] = []; scritte.push(mie); ascolti.push(a); return { scrivi: (r) => mie.push(JSON.parse(r)), chiudi: () => {} }; }, () => Date.parse('2026-12-19T08:00:00Z'), async () => null);
    chat.suInfo((id, i) => { info[id] = i; });
    const avvia = (id: string) => chat.avvia(id, { programma: 'claude.exe', argomenti: [...ARGOMENTI_CHAT], cartella: 'C:/p', ambiente: {} }, () => {});
    const conto = (email: string) => ({ account: { email, organization: 'Org', subscriptionType: 'Claude Team' } });
    const rileggeAccount = (i: number) => scritte[i]!.filter((s) => String(s['request_id']).startsWith('ailab-account-')).map((s) => String(s['request_id']));
    const rispondiA = (i: number, id: string, response: object) => ascolti[i]!.riga(JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: id, response } }));
    avvia('s1'); avvia('s2');
    rispondiA(0, 'ailab-init', conto('a@b.it'));
    rispondiA(1, 'ailab-init', conto('a@b.it'));
    // Il cambio visto da s1 a fine turno: s2, ferma, si rilegge senza aspettare un suo turno.
    chat.invia('s1', 'x');
    ascolti[0]!.riga(JSON.stringify({ type: 'result', subtype: 'success', is_error: false }));
    expect(rileggeAccount(0)).toHaveLength(1);
    expect(rileggeAccount(1)).toHaveLength(0);
    rispondiA(0, rileggeAccount(0)[0]!, conto('c@d.it'));
    expect(info['s1']!.account?.email).toBe('c@d.it');
    expect(rileggeAccount(1)).toHaveLength(1);
    rispondiA(1, rileggeAccount(1)[0]!, conto('c@d.it'));
    expect(info['s2']!.account?.email).toBe('c@d.it');
    // Una sessione nuova che parte su un altro account fa rileggere le altre.
    avvia('s3');
    rispondiA(2, 'ailab-init', conto('e@f.it'));
    expect(rileggeAccount(0)).toHaveLength(2);
    expect(rileggeAccount(1)).toHaveLength(2);
  });

  it('Una lettura che Claude Code non serve lascia il dato vuoto e non si chiede più', () => {
    const f = chatFinta();
    f.riga({ type: 'control_response', response: { subtype: 'error', request_id: 'ailab-init', error: 'no' } });
    expect(lettureChieste(f, 1)).toEqual(['get_settings', 'get_context_usage', 'get_usage']);
    for (const s of ['get_settings', 'get_context_usage', 'get_usage']) f.riga({ type: 'control_response', response: { subtype: 'error', request_id: idLettura(f, s), error: 'Unknown subtype' } });
    const da = f.scritte.length;
    f.avanza(120_000);
    f.chat.invia('s1', 'Ciao');
    f.riga({ type: 'system', subtype: 'init', model: 'claude-haiku-5-5', permissionMode: 'default', claude_code_version: '2.1.352' });
    f.riga({ type: 'result', subtype: 'success', is_error: false });
    expect(lettureChieste(f, da)).toEqual([]);
    expect(f.info.at(-1)).toEqual({ modello: 'claude-haiku-5-5', nomeModello: 'Haiku 5.5', effort: '', modalita: 'default', contesto: null, account: null, limiti: [], modelli: [], avviataIl: '2026-12-19T08:00:00.000Z', versione: '2.1.352', mcp: [], consumiSessione: null });
  });

  it('Uno strumento rifiutato o fermato da te non è un errore: resta il tuo motivo, non il testo di servizio', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'x');
    const uso = (id: string) => f.riga({ type: 'assistant', message: { id: 'm-' + id, content: [{ type: 'tool_use', id, name: 'Bash', input: { command: 'echo a', description: 'Scrive a' } }] } });
    const esito = (id: string, content: string) => f.riga({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error: true, content }] } });
    const voce = (id: string) => f.chat.storico('s1').voci.find((v) => v.id === id);
    uso('t1');
    f.riga({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Bash', tool_use_id: 't1', input: { command: 'echo a' } } });
    f.chat.rispondi('s1', 'r1', { tipo: 'nega', messaggio: ' usa un altro nome ' });
    esito('t1', (f.scritte.at(-1)!['response'] as { response: { message: string } }).response.message);
    expect(voce('t1')).toMatchObject({ stato: 'fermato', uscita: 'usa un altro nome', dettaglio: { descrizione: 'Scrive a' } });
    uso('t2');
    esito('t2', "The user doesn't want to proceed with this tool use. The tool use was rejected. STOP what you are doing.");
    expect(voce('t2')).toMatchObject({ stato: 'fermato', uscita: '' });
    uso('t3');
    esito('t3', 'exit code 1');
    expect(voce('t3')).toMatchObject({ stato: 'errore', uscita: 'exit code 1' });
  });

  it('«Sempre» dice cosa propone Claude Code: una regola per i comandi, le modifiche libere per la sessione sui file', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'x');
    const chiedi = (id: string, permission_suggestions?: unknown) => { f.riga({ type: 'control_request', request_id: id, request: { subtype: 'can_use_tool', tool_name: 'Edit', input: { file_path: 'a.ts', old_string: 'a', new_string: 'b' }, permission_suggestions } }); return f.voci.at(-1); };
    const modo = [{ type: 'setMode', mode: 'acceptEdits', destination: 'session' }];
    expect(chiedi('r1')).toMatchObject({ sempre: '' });
    expect(chiedi('r2', [{ type: 'addRules', rules: [], behavior: 'allow', destination: 'localSettings' }])).toMatchObject({ sempre: 'regola' });
    expect(chiedi('r3', modo)).toMatchObject({ sempre: 'modifiche' });
    expect(chiedi('r4', [{ type: 'addDirectories', directories: ['C:/x'], destination: 'session' }])).toMatchObject({ sempre: 'altro' });
    f.chat.rispondi('s1', 'r3', { tipo: 'consenti', sempre: true });
    expect(f.scritte.at(-1)).toMatchObject({ response: { request_id: 'r3', response: { behavior: 'allow', updatedPermissions: modo } } });
    f.riga({ type: 'system', subtype: 'status', permissionMode: 'acceptEdits' });
    expect(f.info.at(-1)).toMatchObject({ modalita: 'acceptEdits' });
  });

  it('Nello storico una domanda già risposta torna con la risposta, e un piano col suo esito', () => {
    const domanda = (id: string) => ({ type: 'assistant', uuid: 'a-' + id, message: { id: 'm-' + id, content: [{ type: 'tool_use', id, name: 'AskUserQuestion', input: { questions: [{ question: 'Rosso o blu?', header: 'Colore', multiSelect: false, options: [{ label: 'Rosso', description: '' }, { label: 'Blu', description: '' }] }] } }] } });
    const detto = 'Your questions have been answered: "Rosso o blu?"="Blu". You can now continue with these answers in mind.';
    const voci = storicoDaRegistro([
      domanda('q1'),
      { type: 'user', uuid: 'u1', message: { content: [{ type: 'tool_result', tool_use_id: 'q1', content: detto }] }, toolUseResult: { answers: { 'Rosso o blu?': 'Blu' } } },
      domanda('q2'),
      { type: 'user', uuid: 'u2', message: { content: [{ type: 'tool_result', tool_use_id: 'q2', content: detto }] } },
      { type: 'assistant', uuid: 'a3', message: { id: 'm3', content: [{ type: 'tool_use', id: 'p1', name: 'ExitPlanMode', input: { plan: '# Piano' } }] } },
      { type: 'user', uuid: 'u3', message: { content: [{ type: 'tool_result', tool_use_id: 'p1', is_error: true, content: "The user doesn't want to proceed with this tool use." }] } },
    ].map((r) => JSON.stringify(r)));
    expect(voci.filter((v) => v.tipo === 'domanda')).toMatchObject([
      { idStrumento: 'q1', stato: 'risposta', risposte: { 'Rosso o blu?': 'Blu' } },
      { idStrumento: 'q2', stato: 'risposta', risposte: { 'Rosso o blu?': 'Blu' } },
    ]);
    expect(voci.find((v) => v.tipo === 'piano')).toMatchObject({ idStrumento: 'p1', testo: '# Piano', stato: 'respinto' });
  });
});

// Righe come quelle viste con Claude Code 2.1.352 il 2026-12-19 (subagent, workflow, lavori in background), ridotte ai campi che contano.
const lancioAgente = (id = 'toolu_A', altro: object = {}) => assistente([{ type: 'tool_use', id, name: 'Agent', input: { description: 'Leggi note.txt', prompt: 'Leggi il file note.txt', subagent_type: 'Explore', ...altro } }], 'msg_' + id);
const delFiglio = (padre: string, m: { type: string; message: object }) => ({ ...m, parent_tool_use_id: padre, agent_id: 'aaa1' });
const lancioWorkflow = assistente([{ type: 'tool_use', id: 'toolu_W', name: 'Workflow', input: { script: "export const meta = {\n  name: 'leggi-due-file',\n  description: 'Due agenti',\n}" } }], 'msg_W');
const partitoWorkflow = { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_W', content: 'Workflow launched in background. Task ID: w1' }] }, parent_tool_use_id: null, tool_use_result: { status: 'async_launched', taskId: 'w1', taskType: 'local_workflow', workflowName: 'leggi-due-file', runId: 'wf_a6bc45e3-68d', summary: 'Due agenti in parallelo' } };
const fase = { type: 'workflow_phase', index: 1, title: 'Lettura' };
const agenteWf = (index: number, altro: object) => ({ type: 'workflow_agent', index, label: index === 1 ? 'legge note.txt' : 'legge altro.txt', phaseIndex: 1, phaseTitle: 'Lettura', model: 'claude-haiku-5-5', ...altro });
const avanza = (altro: object) => ({ type: 'system', subtype: 'task_progress', task_id: 'w1', tool_use_id: 'toolu_W', description: 'Lettura: legge note.txt', ...altro });

describe('Subagent e workflow nella chat', () => {
  it('I passi di un subagent stanno nella sua trascrizione, non nella conversazione', () => {
    const cambi: string[] = [];
    const t = new TrascrizioneChat((v, padre) => cambi.push(padre + ':' + v.tipo));
    t.riga(lancioAgente());
    t.riga(delFiglio('toolu_A', assistente([{ type: 'tool_use', id: 'toolu_R', name: 'Read', input: { file_path: 'C:/p/note.txt' } }], 'msg_2')));
    t.riga(delFiglio('toolu_A', risultato('toolu_R', '1\tdue')));
    t.riga(delFiglio('toolu_A', assistente([{ type: 'text', text: 'Contiene: due' }], 'msg_3')));
    expect(t.elenco()).toMatchObject([{ tipo: 'strumento', nome: 'Agent', sintesi: 'Leggi note.txt', attivita: { tipo: 'agente', stato: 'in-corso', inSfondo: false, nome: 'Explore', descrizione: 'Leggi note.txt', compito: 'Leggi il file note.txt' } }]);
    expect(t.figlio('toolu_A')?.elenco()).toMatchObject([{ tipo: 'strumento', nome: 'Read', stato: 'ok', uscita: '1\tdue' }, { tipo: 'assistente', testo: 'Contiene: due' }]);
    expect(cambi).toEqual([':strumento', 'toolu_A:strumento', 'toolu_A:strumento', 'toolu_A:assistente']);
  });

  it('Un subagent racconta a che punto è; alla fine resta ciò che ha riportato, senza il testo di servizio', () => {
    const t = new TrascrizioneChat();
    t.riga(lancioAgente());
    t.riga({ type: 'system', subtype: 'task_started', task_id: 'aaa1', tool_use_id: 'toolu_A', description: 'Leggi note.txt', subagent_type: 'Explore', is_backgrounded: false, task_type: 'local_agent' });
    t.riga({ type: 'system', subtype: 'task_progress', task_id: 'aaa1', tool_use_id: 'toolu_A', description: 'Reading note.txt', usage: { total_tokens: 35198, tool_uses: 1, duration_ms: 1255 }, last_tool_name: 'Read' });
    expect(t.trova('toolu_A')).toMatchObject({ attivita: { stato: 'in-corso', rif: 'aaa1', ora: 'Reading note.txt', strumenti: 1, token: 35198, durataMs: 1255 } });
    // Anche un comando lanciato dal subagent è un «lavoro» per Claude Code: si vede già come strumento, qui non conta.
    t.riga({ type: 'system', subtype: 'task_started', task_id: 'b1', tool_use_id: 'toolu_B', description: 'ping', task_type: 'local_bash', owned_by_subagent: true });
    t.riga({ type: 'system', subtype: 'task_notification', task_id: 'b1', tool_use_id: 'toolu_B', status: 'completed', summary: 'ping' });
    t.riga({ type: 'system', subtype: 'task_updated', task_id: 'aaa1', patch: { status: 'completed', end_time: 1 } });
    t.riga({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_A', content: [{ type: 'text', text: '[Subagent hand-back] The text below is the final report of a subagent…\n  Contiene: due' }] }] }, parent_tool_use_id: null, tool_use_result: { status: 'completed', agentId: 'aaa1', agentType: 'Explore', content: [{ type: 'text', text: 'Contiene: due' }], totalDurationMs: 2060, totalTokens: 46947, totalToolUseCount: 1 } });
    expect(t.trova('toolu_A')).toMatchObject({ stato: 'ok', uscita: 'Contiene: due', attivita: { stato: 'finito', rif: 'aaa1', relazione: 'Contiene: due', strumenti: 1, token: 46947, durataMs: 2060 } });
    expect(t.elenco()).toHaveLength(1);
  });

  it('Un workflow mostra i suoi agenti e come avanzano', () => {
    const t = new TrascrizioneChat();
    t.riga(lancioWorkflow);
    expect(t.trova('toolu_W')).toMatchObject({ sintesi: 'leggi-due-file', dettaglio: { tipo: 'file', file: 'leggi-due-file.js' }, attivita: { tipo: 'workflow', nome: 'leggi-due-file', inSfondo: true } });
    t.riga({ type: 'system', subtype: 'task_started', task_id: 'w1', tool_use_id: 'toolu_W', description: 'Due agenti in parallelo', task_type: 'local_workflow', workflow_name: 'leggi-due-file' });
    t.riga(partitoWorkflow);
    t.riga(avanza({ usage: { total_tokens: 0, tool_uses: 0, duration_ms: 79 }, workflow_progress: [fase, agenteWf(1, { agentId: 'aab5', state: 'start', promptPreview: 'Leggi note.txt' }), agenteWf(2, { state: 'start' })] }));
    expect(t.trova('toolu_W')).toMatchObject({ stato: 'ok', uscita: '', attivita: { stato: 'in-corso', rif: 'wf_a6bc45e3-68d', descrizione: 'Due agenti in parallelo', ora: 'Lettura: legge note.txt', agenti: [{ indice: 1, id: 'aab5', etichetta: 'legge note.txt', fase: 'Lettura', stato: 'in-corso', compito: 'Leggi note.txt' }, { indice: 2, id: '', stato: 'in-coda' }] } });
    // A volte arriva solo il conto degli strumenti di un agente: gli altri restano come sono.
    t.riga(avanza({ usage: { total_tokens: 36342, tool_uses: 1, duration_ms: 891 }, workflow_agent_tool_calls: [{ index: 1, toolCalls: 1 }] }));
    expect(t.trova('toolu_W')).toMatchObject({ attivita: { token: 36342, agenti: [{ indice: 1, strumenti: 1, etichetta: 'legge note.txt' }, { indice: 2, etichetta: 'legge altro.txt' }] } });
    t.riga({ type: 'system', subtype: 'task_notification', task_id: 'w1', tool_use_id: 'toolu_W', status: 'completed', summary: 'Dynamic workflow completed', usage: { total_tokens: 78161, tool_uses: 6, duration_ms: 3572 }, workflow_progress: [fase, agenteWf(1, { agentId: 'aab5', state: 'done', tokens: 39104, toolCalls: 3, durationMs: 3096, resultPreview: '{"content":"due"}' }), agenteWf(2, { agentId: 'a29d', state: 'done', tokens: 39057, toolCalls: 3, durationMs: 3002 })] });
    expect(t.trova('toolu_W')).toMatchObject({ attivita: { stato: 'finito', token: 78161, strumenti: 6, durataMs: 3572, relazione: '', agenti: [{ stato: 'finito', token: 39104, strumenti: 3, anteprima: '{"content":"due"}' }, { id: 'a29d', stato: 'finito' }] } });
  });

  it('Fermato a metà: il workflow e gli agenti che lavoravano risultano fermati', () => {
    const t = new TrascrizioneChat();
    t.riga(lancioWorkflow);
    t.riga({ type: 'system', subtype: 'task_started', task_id: 'w1', tool_use_id: 'toolu_W', description: 'Due agenti', task_type: 'local_workflow', workflow_name: 'leggi-due-file' });
    t.riga(partitoWorkflow);
    t.riga(avanza({ workflow_progress: [fase, agenteWf(1, { agentId: 'aab5', state: 'done' }), agenteWf(2, { agentId: 'a29d', state: 'progress', lastToolName: 'Bash' })] }));
    t.riga({ type: 'system', subtype: 'task_updated', task_id: 'w1', patch: { status: 'killed', end_time: 1 } });
    // Alla fine Claude Code dà per fallito chi stava lavorando: è stato fermato, non ha sbagliato.
    t.riga({ type: 'system', subtype: 'task_notification', task_id: 'w1', tool_use_id: 'toolu_W', status: 'stopped', summary: 'Due agenti', workflow_progress: [fase, agenteWf(1, { agentId: 'aab5', state: 'done' }), agenteWf(2, { agentId: 'a29d', state: 'failed' })] });
    expect(t.trova('toolu_W')).toMatchObject({ attivita: { stato: 'fermato', agenti: [{ stato: 'finito' }, { stato: 'fermato', ultimoStrumento: 'Bash' }] } });
  });

  it('Dal registro: il subagent torna coi suoi conti, quello in background con com è finito, ciò che era a metà risulta fermato', () => {
    const righe = [
      { type: 'assistant', uuid: 'a1', message: { id: 'm1', content: [{ type: 'tool_use', id: 't1', name: 'Agent', input: { description: 'Primo', prompt: 'p' } }] } },
      { type: 'user', uuid: 'u1', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: 'cornice di servizio' }] }] }, toolUseResult: { status: 'completed', agentId: 'ag1', agentType: 'general-purpose', content: [{ type: 'text', text: 'Fatto.' }], totalDurationMs: 2060, totalTokens: 46947, totalToolUseCount: 1 } },
      { type: 'assistant', uuid: 'a2', message: { id: 'm2', content: [{ type: 'tool_use', id: 't2', name: 'Agent', input: { description: 'Secondo', prompt: 'p', run_in_background: true } }] } },
      { type: 'user', uuid: 'u2', message: { content: [{ type: 'tool_result', tool_use_id: 't2', content: [{ type: 'text', text: 'Async agent launched successfully. agentId: ag2 (internal ID - do not mention to user.)' }] }] }, toolUseResult: { isAsync: true, status: 'async_launched', agentId: 'ag2' } },
      { type: 'user', uuid: 'u3', message: { role: 'user', content: '<task-notification>\n<task-id>ag2</task-id>\n<tool-use-id>t2</tool-use-id>\n<status>completed</status>\n<summary>Secondo</summary>\n<result>Riportato.</result>\n<usage><subagent_tokens>46508</subagent_tokens><tool_uses>2</tool_uses><duration_ms>33741</duration_ms></usage>\n</task-notification>' }, origin: { kind: 'task-notification' } },
      { type: 'assistant', uuid: 'a3', message: { id: 'm3', content: [{ type: 'tool_use', id: 't3', name: 'Agent', input: { description: 'Terzo', prompt: 'p' } }] } },
    ].map((r) => JSON.stringify(r));
    expect(storicoDaRegistro(righe)).toMatchObject([
      { id: 't1', stato: 'ok', uscita: 'Fatto.', attivita: { stato: 'finito', rif: 'ag1', nome: 'general-purpose', token: 46947, strumenti: 1 } },
      { id: 't2', stato: 'ok', uscita: '', attivita: { stato: 'finito', inSfondo: true, rif: 'ag2', relazione: 'Riportato.', token: 46508, strumenti: 2, durataMs: 33741 } },
      { id: 't3', stato: 'fermato', attivita: { stato: 'fermato' } },
    ]);
  });

  it('Dal registro: di un workflow si rilegge com è andato dal file che Claude Code gli tiene accanto', () => {
    const casa = mkdtempSync(join(tmpdir(), 'ailab-chat-'));
    try {
      mkdirSync(join(casa, 'c1', 'workflows'), { recursive: true });
      writeFileSync(join(casa, 'c1', 'workflows', 'wf_a6bc45e3-68d.json'), JSON.stringify({ runId: 'wf_a6bc45e3-68d', status: 'completed', workflowName: 'leggi-due-file', summary: 'Due agenti in parallelo', durationMs: 3572, totalTokens: 78161, totalToolCalls: 6, workflowProgress: [fase, agenteWf(1, { agentId: 'aab5', state: 'done', toolCalls: 3 }), agenteWf(2, { agentId: 'a29d', state: 'done' })] }));
      const righe = [{ ...lancioWorkflow, uuid: 'a1' }, { type: 'user', uuid: 'u1', message: partitoWorkflow.message, toolUseResult: partitoWorkflow.tool_use_result }].map((r) => JSON.stringify(r));
      // Senza la cartella degli agenti resta ciò che dice il registro: partito, e fermato perché nessuno lavora più.
      expect(storicoDaRegistro(righe)).toMatchObject([{ attivita: { tipo: 'workflow', stato: 'fermato', rif: 'wf_a6bc45e3-68d', agenti: [] } }]);
      expect(storicoDaRegistro(righe, join(casa, 'c1'))).toMatchObject([{ attivita: { stato: 'finito', nome: 'leggi-due-file', token: 78161, strumenti: 6, agenti: [{ id: 'aab5', stato: 'finito', strumenti: 3 }, { id: 'a29d', stato: 'finito' }] } }]);
    } finally {
      rmSync(casa, { recursive: true, force: true });
    }
  });

  it('Entrare in un subagent al lavoro: i passi già fatti subito, quelli nuovi man mano', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'x');
    f.riga(lancioAgente());
    f.riga(delFiglio('toolu_A', assistente([{ type: 'text', text: 'uno' }], 'msg_2')));
    // Nessuno lo guarda: i suoi passi restano nel motore.
    expect(f.figli).toEqual([]);
    expect(f.voci.at(-1)).toMatchObject({ tipo: 'strumento', nome: 'Agent' });
    // Per primo il compito che ha ricevuto, poi ciò che ha fatto.
    expect(f.chat.agente('s1', { idStrumento: 'toolu_A', idAgente: '', idCorsa: '' })).toMatchObject([{ tipo: 'utente', testo: 'Leggi il file note.txt' }, { tipo: 'assistente', testo: 'uno' }]);
    f.riga(delFiglio('toolu_A', assistente([{ type: 'text', text: 'due' }], 'msg_3')));
    expect(f.figli).toMatchObject([{ padre: 'toolu_A', voce: { tipo: 'assistente', testo: 'due' } }]);
  });

  it('I passi di un agente di workflow si rileggono dal suo registro, anche mentre cresce', () => {
    const casa = mkdtempSync(join(tmpdir(), 'ailab-chat-'));
    try {
      const f = chatFinta(join(casa, 'c0.jsonl'));
      // La conversazione ha l'id che dice Claude Code, non per forza quello chiesto.
      f.riga({ type: 'system', subtype: 'init', session_id: 'c1', model: 'claude-haiku-5-5' });
      const dir = join(casa, 'c1', 'subagents', 'workflows', 'wf_1');
      mkdirSync(dir, { recursive: true });
      const registro = join(dir, 'agent-aab5.jsonl');
      const riga = (o: object) => JSON.stringify(o) + '\n';
      writeFileSync(registro,
        riga({ parentUuid: null, isSidechain: true, agentId: 'aab5', type: 'user', message: { role: 'user', content: '[Workflow harness — computed task] The task text below was computed at runtime by a workflow script. The computed task text follows:\n  Leggi note.txt\n  e riporta.' }, uuid: 'u1' })
        + riga({ parentUuid: 'u1', isSidechain: true, agentId: 'aab5', attachment: { type: 'prompt_snapshot', systemPrompt: ['x'] }, type: 'attachment', uuid: 'x1' })
        + riga({ type: 'api-request-blob', sessionId: 'c1', agentId: 'aab5', message: { content: [{ type: 'text', text: 'servizio' }] } })
        + riga({ parentUuid: 'u1', isSidechain: true, agentId: 'aab5', message: { id: 'm1', content: [{ type: 'tool_use', id: 'toolu_R', name: 'Read', input: { file_path: 'note.txt' } }] }, type: 'assistant', uuid: 'a1' }));
      const rif = { idStrumento: 'toolu_W', idAgente: 'aab5', idCorsa: 'wf_1' };
      expect(f.chat.agente('s1', rif)).toMatchObject([{ tipo: 'utente', testo: 'Leggi note.txt\ne riporta.' }, { tipo: 'strumento', nome: 'Read', stato: 'in-corso' }]);
      appendFileSync(registro,
        riga({ parentUuid: 'a1', isSidechain: true, agentId: 'aab5', type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_R', content: '1\tdue' }] }, uuid: 'u2' })
        + riga({ parentUuid: 'u2', isSidechain: true, agentId: 'aab5', message: { id: 'm2', content: [{ type: 'text', text: 'due' }] }, type: 'assistant', uuid: 'a2' }));
      expect(f.chat.agente('s1', rif)).toMatchObject([{ tipo: 'utente' }, { tipo: 'strumento', stato: 'ok', uscita: '1\tdue' }, { tipo: 'assistente', testo: 'due' }]);
      // Gli identificativi arrivano dalla finestra: fuori dalla forma attesa non si legge nulla.
      expect(f.chat.agente('s1', { ...rif, idCorsa: '..' })).toEqual([]);
      expect(f.chat.agente('s1', { ...rif, idAgente: 'x/../y' })).toEqual([]);
      expect(f.chat.agente('s1', { ...rif, idAgente: 'manca' })).toEqual([]);
    } finally {
      rmSync(casa, { recursive: true, force: true });
    }
  });

  it('Un lavoro in background tiene viva la sessione; i suoi agenti chiedono i permessi anche a turno finito', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'lancia');
    f.riga(lancioWorkflow);
    f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'w1', task_type: 'local_workflow' }] });
    f.riga({ type: 'system', subtype: 'task_started', task_id: 'w1', tool_use_id: 'toolu_W', description: 'Due agenti', task_type: 'local_workflow', workflow_name: 'leggi-due-file' });
    f.riga(avanza({ workflow_progress: [fase, agenteWf(1, { agentId: 'aab5', state: 'start' })] }));
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'LANCIATO' });
    // Il turno è finito ma il workflow lavora: niente «turno concluso».
    expect(f.chat.storico('s1')).toMatchObject({ occupato: false, inSfondo: 1 });
    expect(f.eventi).not.toContainEqual({ tipo: 'fine-turno' });
    f.riga({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Bash', input: { command: 'ping -n 10 127.0.0.1' }, tool_use_id: 'toolu_X', agent_id: 'aab5' } });
    expect(f.eventi.slice(-2)).toEqual([{ tipo: 'strumento' }, { tipo: 'attesa', motivo: 'ailab:permesso:Bash' }]);
    expect(f.voci.at(-1)).toMatchObject({ tipo: 'permesso', chi: 'legge note.txt', stato: 'in-attesa' });
    f.chat.rispondi('s1', 'r1', { tipo: 'consenti' });
    expect(f.scritte.at(-1)).toMatchObject({ type: 'control_response', response: { request_id: 'r1', response: { behavior: 'allow' } } });
    // Finito il workflow, Claude Code riparte da solo per dirlo: quel turno si vede, e si può fermare.
    f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [] });
    f.riga({ type: 'system', subtype: 'status', status: 'requesting' });
    expect(f.chat.storico('s1')).toMatchObject({ occupato: true, inSfondo: 0 });
    f.chat.ferma('s1');
    expect(f.scritte.at(-1)).toMatchObject({ type: 'control_request', request: { subtype: 'interrupt' } });
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'FINITO', origin: { kind: 'task-notification' } });
    expect(f.chat.storico('s1')).toMatchObject({ occupato: false, inSfondo: 0 });
    expect(f.eventi.at(-1)).toEqual({ tipo: 'fine-turno' });
  });

  it('Ferma arresta i lavori in background anche a turno finito; un permesso che aspettava resta finché lavorano', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'lancia');
    f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'aaa1', task_type: 'local_agent' }] });
    f.riga({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Bash', input: { command: 'x' }, tool_use_id: 'toolu_X', agent_id: 'aaa1' } });
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'LANCIATO' });
    expect(f.chat.storico('s1').voci.at(-1)).toMatchObject({ tipo: 'permesso', chi: 'subagent', stato: 'in-attesa' });
    f.chat.ferma('s1');
    expect(f.scritte.at(-1)).toMatchObject({ type: 'control_request', request: { subtype: 'interrupt' } });
    expect(f.chat.storico('s1').voci.at(-1)).toMatchObject({ tipo: 'permesso', stato: 'annullato' });
    f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [] });
    expect(f.chat.storico('s1')).toMatchObject({ occupato: false, inSfondo: 0 });
    expect(f.eventi.at(-1)).toEqual({ tipo: 'fine-turno' });
  });

  // Righe viste con Claude Code 2.1.352 il 2026-12-19: un comando di shell in background e l'interruzione di un turno partito da solo.
  it('Un comando lasciato in background non tiene la sessione al lavoro', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'x');
    f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'b7ykvbl3f', task_type: 'local_bash', description: 'Avvia ping' }] });
    f.riga({ type: 'system', subtype: 'task_started', task_id: 'b7ykvbl3f', tool_use_id: 'toolu_B', description: 'Avvia ping', task_type: 'local_bash', is_backgrounded: true });
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'OK' });
    expect(f.chat.storico('s1')).toMatchObject({ occupato: false, inSfondo: 0 });
    expect(f.eventi.at(-1)).toEqual({ tipo: 'fine-turno' });
    // Ferma non ha nulla da fermare: l'interruzione di Claude Code non arresta i comandi in background.
    const scritte = f.scritte.length;
    f.chat.ferma('s1');
    expect(f.scritte).toHaveLength(scritte);
  });

  it('Fermato il turno partito da solo, la chat torna libera senza segnalare un errore', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'x');
    f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'aaa1', task_type: 'local_agent' }] });
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'LANCIATO' });
    f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [] });
    // Senza l'annuncio dello stato, il primo messaggio di Claude fuori da ogni turno dice che è ripartito.
    f.riga(assistente([{ type: 'tool_use', id: 'toolu_P', name: 'Bash', input: { command: 'ping -n 20 127.0.0.1' } }], 'msg_P'));
    expect(f.chat.storico('s1')).toMatchObject({ occupato: true });
    f.chat.ferma('s1');
    expect(f.scritte.at(-1)).toMatchObject({ type: 'control_request', request: { subtype: 'interrupt' } });
    f.riga({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_P', is_error: true, content: "The user doesn't want to proceed with this tool use. The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file)." }] }, parent_tool_use_id: null });
    f.riga({ type: 'user', message: { content: [{ type: 'text', text: '[Request interrupted by user for tool use]' }] }, parent_tool_use_id: null });
    f.riga({ type: 'result', subtype: 'error_during_execution', is_error: true, origin: { kind: 'task-notification', producer: 'session-task', runId: '0mxuj6tco-da9a0952' } });
    expect(f.chat.storico('s1')).toMatchObject({ occupato: false, inSfondo: 0 });
    expect(f.chat.storico('s1').voci.filter((v) => v.tipo === 'avviso')).toMatchObject([{ codice: 'interrotto' }]);
    expect(f.chat.storico('s1').voci.find((v) => v.id === 'toolu_P')).toMatchObject({ stato: 'fermato' });
    expect(f.eventi.at(-1)).toEqual({ tipo: 'fine-turno' });
  });

  it('Lo stato di un subagent lanciato da un altro arriva anche mentre si guarda dentro di lui', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'x');
    f.riga(lancioAgente());
    f.riga(delFiglio('toolu_A', assistente([{ type: 'tool_use', id: 'toolu_N', name: 'Agent', input: { description: 'Nipote', prompt: 'p' } }], 'msg_2')));
    // Si entra nel nipote: del padre non arrivano più i passi, ma lo stato del lavoro che ha lanciato sì.
    f.chat.agente('s1', { idStrumento: 'toolu_N', idAgente: '', idCorsa: '' });
    f.figli.length = 0;
    f.riga(delFiglio('toolu_A', assistente([{ type: 'text', text: 'penso' }], 'msg_3')));
    f.riga({ type: 'system', subtype: 'task_started', task_id: 'n1', tool_use_id: 'toolu_N', description: 'Nipote', task_type: 'local_agent' });
    f.riga({ type: 'system', subtype: 'task_updated', task_id: 'n1', patch: { status: 'completed', end_time: 1 } });
    expect(f.figli.some((x) => x.voce.tipo === 'assistente')).toBe(false);
    expect(f.figli.at(-1)).toMatchObject({ padre: 'toolu_A', voce: { id: 'toolu_N', attivita: { stato: 'finito', rif: 'n1' } } });
  });
});
// Come le dà Claude Code 2.1.352 col risultato di Edit e di Write (tool_use_result nel flusso, toolUseResult nel registro).
const ESEMPIO = ['// Esempio per le prove della chat.', 'export interface Punto {', '  x: number;', '  y: number;', '}', '', 'export function somma(a: number, b: number): number {', '  const risultato = a + b;', '  return risultato;', '}', '', 'export function distanza(p: Punto, q: Punto): number {', '  const dx = p.x - q.x;', '  const dy = p.y - q.y;', '  return Math.sqrt(dx * dx + dy * dy);', '}', '', 'export const ORIGINE: Punto = { x: 0, y: 0 };', ''].join('\n');
const CONTATORE = ['<script lang="ts">', '  let { passo = 1 }: { passo?: number } = $props();', '  let conta = $state(0);', '  const doppio = $derived(conta * 2);', '', '  function aumenta() {', '    conta += passo;', '  }', '</script>', '', '<button class="tasto" onclick={aumenta}>', '  Premuto {conta} volte (doppio: {doppio})', '</button>', '', '<style>', '  .tasto { padding: 4px 10px; border-radius: 6px; }', '</style>', ''].join('\n');
const INPUT_EDIT = { file_path: 'C:/p/esempio.ts', old_string: 'export function somma(a: number, b: number): number {\n  const risultato = a + b;', new_string: 'export function somma(a: number, c: number): number {\n  const risultato = a + c + 1;', replace_all: false };
const PATCH_EDIT = [{ oldStart: 4, oldLines: 8, newStart: 4, newLines: 8, lines: ['   y: number;', ' }', ' ', '-export function somma(a: number, b: number): number {', '-  const risultato = a + b;', '+export function somma(a: number, c: number): number {', '+  const risultato = a + c + 1;', '   return risultato;', ' }', ' '] }];
const esitoEdit = (id: string, chiave: 'tool_use_result' | 'toolUseResult' = 'tool_use_result') => ({ type: 'user', uuid: 'u-' + id, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'The file C:/p/esempio.ts has been updated successfully.' }] }, parent_tool_use_id: null, [chiave]: { filePath: 'C:/p/esempio.ts', oldString: INPUT_EDIT.old_string, newString: INPUT_EDIT.new_string, originalFile: ESEMPIO, structuredPatch: PATCH_EDIT, userModified: false, replaceAll: false } });

describe('Modifiche ai file nella chat', () => {
  it('Prima del risultato una modifica si vede riga per riga, senza numeri', () => {
    const t = new TrascrizioneChat();
    t.riga(assistente([{ type: 'tool_use', id: 'toolu_E', name: 'Edit', input: INPUT_EDIT }]));
    expect(t.trova('toolu_E')).toMatchObject({ dettaglio: { tipo: 'modifica', file: 'C:/p/esempio.ts', aggiunte: 2, tolte: 2, altre: 0, pezzi: [{ daPrima: 0, daDopo: 0, premessa: '', righe: ['-export function somma(a: number, b: number): number {', '-  const risultato = a + b;', '+export function somma(a: number, c: number): number {', '+  const risultato = a + c + 1;'] }] } });
  });

  it('A lavoro fatto la modifica porta i numeri di riga e le righe attorno, non il file intero', () => {
    const t = new TrascrizioneChat();
    t.riga(assistente([{ type: 'tool_use', id: 'toolu_E', name: 'Edit', input: INPUT_EDIT }]));
    t.riga(esitoEdit('toolu_E'));
    const v = t.trova('toolu_E');
    expect(v).toMatchObject({ stato: 'ok', dettaglio: { tipo: 'modifica', file: 'C:/p/esempio.ts', aggiunte: 2, tolte: 2, altre: 0, pezzi: [{ daPrima: 4, daDopo: 4, premessa: '', righe: PATCH_EDIT[0]!.lines }] } });
    expect(JSON.stringify(v)).not.toContain('ORIGINE');
  });

  it('Lo storico riletto dal registro mostra le stesse modifiche', () => {
    const righe = [{ type: 'assistant', uuid: 'a1', message: { id: 'm1', content: [{ type: 'tool_use', id: 'toolu_E', name: 'Edit', input: INPUT_EDIT }] } }, esitoEdit('toolu_E', 'toolUseResult')].map((r) => JSON.stringify(r));
    expect(storicoDaRegistro(righe).find((v) => v.id === 'toolu_E')).toMatchObject({ stato: 'ok', dettaglio: { tipo: 'modifica', pezzi: [{ daPrima: 4, daDopo: 4 }] } });
  });

  it('Un file riscritto diventa una modifica; uno nuovo resta un file, detto nuovo', () => {
    const t = new TrascrizioneChat();
    t.riga(assistente([{ type: 'tool_use', id: 'toolu_W', name: 'Write', input: { file_path: 'C:/p/LEGGIMI.md', content: 'Progetto di prova\nseconda riga\n' } }]));
    expect(t.trova('toolu_W')).toMatchObject({ dettaglio: { tipo: 'file', nuovo: false, righe: 2, testo: 'Progetto di prova\nseconda riga' } });
    t.riga({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_W', content: 'updated' }] }, parent_tool_use_id: null, tool_use_result: { type: 'update', filePath: 'C:/p/LEGGIMI.md', content: 'Progetto di prova\nseconda riga\n', structuredPatch: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 2, lines: [' Progetto di prova', '+seconda riga'] }], originalFile: 'Progetto di prova\n', userModified: false } });
    expect(t.trova('toolu_W')).toMatchObject({ dettaglio: { tipo: 'modifica', file: 'C:/p/LEGGIMI.md', aggiunte: 1, tolte: 0, pezzi: [{ daPrima: 1, daDopo: 1, righe: [' Progetto di prova', '+seconda riga'] }] } });

    t.riga(assistente([{ type: 'tool_use', id: 'toolu_N', name: 'Write', input: { file_path: 'C:/p/nuovo.ts', content: 'export const A = 1;\n' } }], 'msg_2'));
    t.riga({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_N', content: 'created' }] }, parent_tool_use_id: null, tool_use_result: { type: 'create', filePath: 'C:/p/nuovo.ts', content: 'export const A = 1;\n', structuredPatch: [], originalFile: null, userModified: false } });
    expect(t.trova('toolu_N')).toMatchObject({ dettaglio: { tipo: 'file', file: 'C:/p/nuovo.ts', testo: 'export const A = 1;', nuovo: true, righe: 1 } });
  });

  it('Una modifica non riuscita resta com’era stata chiesta', () => {
    const t = new TrascrizioneChat();
    t.riga(assistente([{ type: 'tool_use', id: 'toolu_E', name: 'Edit', input: INPUT_EDIT }]));
    t.riga({ ...risultato('toolu_E', 'String to replace not found in file.', true), tool_use_result: 'Error: String to replace not found in file.' });
    expect(t.trova('toolu_E')).toMatchObject({ stato: 'errore', dettaglio: { tipo: 'modifica', pezzi: [{ daPrima: 0, daDopo: 0 }] } });
  });

  it('Di un pezzo dentro lo script di un componente si ricorda l’apertura del blocco', () => {
    const patch = [{ oldStart: 4, oldLines: 7, newStart: 4, newLines: 7, lines: ['   const doppio = $derived(conta * 2);', ' ', '   function aumenta() {', '-    conta += passo;', '+    conta += passo * 2;', '   }', ' </script>', ' '] }];
    expect(modificaDaPatch(patch, CONTATORE, 'C:/p/Contatore.svelte').pezzi[0]).toMatchObject({ daPrima: 4, premessa: '<script lang="ts">' });
    // Fuori da script e stile, o in un file che non è di marcatura, non serve.
    expect(modificaDaPatch([{ oldStart: 11, oldLines: 1, newStart: 11, newLines: 1, lines: ['-<button class="tasto" onclick={aumenta}>', '+<button class="tasto" onclick={() => aumenta()}>'] }], CONTATORE, 'C:/p/Contatore.svelte').pezzi[0]).toMatchObject({ premessa: '' });
    expect(modificaDaPatch(PATCH_EDIT, ESEMPIO, 'C:/p/esempio.ts').pezzi[0]).toMatchObject({ premessa: '' });
  });

  it('Le righe che non sono del file si scartano, i pezzi malformati pure', () => {
    const m = modificaDaPatch([{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: ['-a', '\\ No newline at end of file', '+b', '', 42] }, { oldStart: 'x', lines: ['+c'] }, 'rotto'], null, 'a.txt');
    expect(m).toEqual({ pezzi: [{ daPrima: 1, daDopo: 1, righe: ['-a', '+b', ' '], premessa: '' }], aggiunte: 1, tolte: 1, altre: 0 });
  });

  it('Due testi si confrontano riga per riga: pezzi coi numeri veri e tre righe attorno', () => {
    const prima = Array.from({ length: 30 }, (_, i) => 'riga ' + (i + 1)).join('\n') + '\n';
    const dopo = prima.replace('riga 5\n', 'riga cinque\n').replace('riga 20\n', 'riga 20\nriga in più\n');
    expect(modificaDaTesti(prima, dopo, 'a.txt')).toEqual({ aggiunte: 2, tolte: 1, altre: 0, pezzi: [
      { daPrima: 2, daDopo: 2, premessa: '', righe: [' riga 2', ' riga 3', ' riga 4', '-riga 5', '+riga cinque', ' riga 6', ' riga 7', ' riga 8'] },
      { daPrima: 18, daDopo: 18, premessa: '', righe: [' riga 18', ' riga 19', ' riga 20', '+riga in più', ' riga 21', ' riga 22', ' riga 23'] },
    ] });
    expect(modificaDaTesti(prima, prima, 'a.txt').pezzi).toEqual([]);
  });

  it('Una modifica lunghissima si taglia, ma le righe si contano tutte', () => {
    const tante = Array.from({ length: MAX_RIGHE_MODIFICA + 50 }, (_, i) => 'n' + i).join('\n');
    const m = modificaDaTesti('', tante, 'a.txt');
    expect([m.pezzi[0]!.righe.length, m.aggiunte, m.altre]).toEqual([MAX_RIGHE_MODIFICA, MAX_RIGHE_MODIFICA + 50, 50]);
  });

  it('Di un file lungo scritto per intero si tiene l’inizio, ma le righe si contano tutte', () => {
    const d = fileScritto('a.txt', Array.from({ length: 1000 }, (_, i) => 'riga ' + i).join('\r\n') + '\r\n', true);
    expect(d).toMatchObject({ tipo: 'file', nuovo: true, righe: 1000 });
    expect(d.tipo === 'file' ? d.testo.split('\n').length : 0).toBe(MAX_RIGHE_MODIFICA);
    expect(fileScritto('a.txt', '', false)).toEqual({ tipo: 'file', file: 'a.txt', testo: '', nuovo: false, righe: 0 });
  });

  it('Ciò che una richiesta farebbe al file: una sostituzione sola, tutte, o niente se non si applica', () => {
    expect(dopoLaModifica('a b a', 'Edit', { old_string: 'b', new_string: 'c' })).toBe('a c a');
    expect(dopoLaModifica('a b a', 'Edit', { old_string: 'a', new_string: 'c' })).toBeUndefined();
    expect(dopoLaModifica('a b a', 'Edit', { old_string: 'a', new_string: 'c', replace_all: true })).toBe('c b c');
    expect(dopoLaModifica('a b a', 'Edit', { old_string: 'z', new_string: 'c' })).toBeUndefined();
    expect(dopoLaModifica('a b a', 'MultiEdit', { edits: [{ old_string: 'b', new_string: 'c' }, { old_string: 'c', new_string: 'd' }] })).toBe('a d a');
    expect(dopoLaModifica('vecchio', 'Write', { content: 'nuovo\r\n' })).toBe('nuovo\n');
  });

  it('La richiesta di permesso mostra la modifica dentro il file; lo strumento in corso anche', async () => {
    const letti: string[] = [];
    const f = chatFinta(undefined, async (p) => { letti.push(p.replace(/\\/g, '/')); return ESEMPIO.replace(/\n/g, '\r\n'); });
    f.chat.invia('s1', 'cambia');
    f.riga(assistente([{ type: 'tool_use', id: 'toolu_E', name: 'Edit', input: INPUT_EDIT }]));
    f.riga({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Edit', input: INPUT_EDIT, tool_use_id: 'toolu_E' } });
    const voce = (id: string) => f.chat.storico('s1').voci.find((v) => v.id === id);
    expect(voce('r1')).toMatchObject({ tipo: 'permesso', stato: 'in-attesa', dettaglio: { tipo: 'modifica', pezzi: [{ daPrima: 0 }] } });
    await new Promise((r) => setTimeout(r, 0));
    expect(letti).toEqual(['C:/p/esempio.ts']);
    const atteso = { tipo: 'modifica', file: 'C:/p/esempio.ts', aggiunte: 2, tolte: 2, pezzi: [{ daPrima: 4, daDopo: 4, righe: PATCH_EDIT[0]!.lines }] };
    expect(voce('r1')).toMatchObject({ stato: 'in-attesa', dettaglio: atteso });
    expect(voce('toolu_E')).toMatchObject({ stato: 'in-corso', dettaglio: atteso });
  });

  it('Se la risposta arriva prima della lettura, la richiesta conclusa non cambia; un file che non c’è nasce nuovo', async () => {
    let sblocca: (t: string | undefined) => void = () => {};
    const f = chatFinta(undefined, () => new Promise((r) => { sblocca = r; }));
    f.chat.invia('s1', 'cambia');
    f.riga(assistente([{ type: 'tool_use', id: 'toolu_E', name: 'Edit', input: INPUT_EDIT }]));
    f.riga({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Edit', input: INPUT_EDIT, tool_use_id: 'toolu_E' } });
    f.chat.rispondi('s1', 'r1', { tipo: 'consenti' });
    f.riga(esitoEdit('toolu_E'));
    sblocca(ESEMPIO);
    await new Promise((r) => setTimeout(r, 0));
    const voce = (id: string) => f.chat.storico('s1').voci.find((v) => v.id === id);
    expect(voce('r1')).toMatchObject({ stato: 'consentito', dettaglio: { pezzi: [{ daPrima: 0 }] } });
    expect(voce('toolu_E')).toMatchObject({ stato: 'ok', dettaglio: { pezzi: [{ daPrima: 4 }] } });

    const input = { file_path: 'nuovo.ts', content: 'export const A = 1;\n' };
    f.riga(assistente([{ type: 'tool_use', id: 'toolu_N', name: 'Write', input }], 'msg_2'));
    f.riga({ type: 'control_request', request_id: 'r2', request: { subtype: 'can_use_tool', tool_name: 'Write', input, tool_use_id: 'toolu_N' } });
    sblocca(undefined);
    await new Promise((r) => setTimeout(r, 0));
    expect(voce('r2')).toMatchObject({ stato: 'in-attesa', dettaglio: { tipo: 'file', file: 'nuovo.ts', nuovo: true } });
  });
});

describe('Messaggi mandati mentre Claude lavora', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('Assorbiti nel turno in corso (un solo result): passato un momento, la sessione ha finito', () => {
    vi.useFakeTimers();
    const f = chatFinta();
    f.chat.invia('s1', 'Esegui sleep 8');
    f.riga({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'toolu_A', name: 'Bash', input: { command: 'sleep 8' } }] } });
    f.chat.invia('s1', 'Dopo, scrivi FINE');
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'fatto. FINE' });
    expect(f.chat.storico('s1').occupato).toBe(true);
    expect(f.eventi).not.toContainEqual({ tipo: 'fine-turno' });
    vi.advanceTimersByTime(3_000);
    expect(f.chat.storico('s1').occupato).toBe(false);
    expect(f.eventi.at(-1)).toEqual({ tipo: 'fine-turno' });
  });

  it('In coda (un turno ciascuno): il secondo turno resta al lavoro fino al suo result', () => {
    vi.useFakeTimers();
    const f = chatFinta();
    f.chat.invia('s1', 'Elenca 150 animali');
    f.chat.invia('s1', 'Poi scrivi FINE');
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: '1. Leone' });
    f.riga({ type: 'system', subtype: 'init', session_id: 'c1' });
    vi.advanceTimersByTime(5_000);
    expect(f.chat.storico('s1').occupato).toBe(true);
    expect(f.eventi).not.toContainEqual({ tipo: 'fine-turno' });
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'FINE' });
    expect(f.chat.storico('s1').occupato).toBe(false);
    expect(f.eventi.at(-1)).toEqual({ tipo: 'fine-turno' });
  });

  it('Un messaggio mandato durante l’attesa non si dà per assorbito', () => {
    vi.useFakeTimers();
    const f = chatFinta();
    f.chat.invia('s1', 'uno');
    f.chat.invia('s1', 'due');
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'uno e due' });
    vi.advanceTimersByTime(1_000);
    f.chat.invia('s1', 'tre');
    vi.advanceTimersByTime(2_000);
    expect(f.chat.storico('s1').occupato).toBe(true);
    f.riga({ type: 'system', subtype: 'init', session_id: 'c1' });
    f.riga({ type: 'result', subtype: 'success', is_error: false, result: 'tre' });
    expect(f.chat.storico('s1').occupato).toBe(false);
  });

  it('Riletto dal registro, un turno dura dalla richiesta all’ultima cosa fatta da Claude', () => {
    const u = (uuid: string, ora: string) => JSON.stringify({ type: 'user', uuid, timestamp: ora, message: { role: 'user', content: 'ciao' } });
    const a = (uuid: string, ora: string) => JSON.stringify({ type: 'assistant', uuid, timestamp: ora, message: { id: 'm' + uuid, content: [{ type: 'text', text: 'ecco' }] } });
    const voci = storicoDaRegistro([u('1', '2026-12-22T10:00:00Z'), a('2', '2026-12-22T10:00:05Z'), a('3', '2026-12-22T10:01:12Z'), u('4', '2026-12-22T12:00:00Z')]);
    expect(voci.map((v) => (v.tipo === 'turno' ? v.durataMs : v.tipo))).toEqual(['utente', 'assistente', 'assistente', 72_000, 'utente']);
  });
});
