import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TrascrizioneChat } from '../../../src/infrastructure/Sessioni/Chat/TrascrizioneChat';
import { ARGOMENTI_CHAT, ChatClaude, leggiCodaRegistro, storicoDaRegistro } from '../../../src/infrastructure/Sessioni/Chat/ChatClaude';
import type { AscoltoPilota } from '../../../src/infrastructure/Sessioni/Agenti/PilotaBrowser';
import type { EventoAgente } from '../../../src/domain/Sessioni/Policies/CicloStato';
import type { CambioSessioneChat, InfoChat, StatoChat, VoceChat } from '../../../src/application/Sessioni/IChat';

// Righe come quelle di Claude Code 2.1.353 il 2026-12-19 (stream-json e registro), scritte a mano e ridotte ai campi che contano.
const assistente = (content: object[], id = 'msg_1') => ({ type: 'assistant', message: { id, content }, parent_tool_use_id: null });
const diClaudeCode = (text: string, uuid = 'k1') => ({ type: 'assistant', uuid, message: { id: 'm-' + uuid, model: '<synthetic>', content: [{ type: 'text', text }] }, parent_tool_use_id: null });
const fineTurno = (result = 'ok') => ({ type: 'result', subtype: 'success', is_error: false, result });

function chatFinta(conversazione = 'C:/reg/c1.jsonl') {
  const scritte: Record<string, unknown>[] = [];
  const eventi: EventoAgente[] = [];
  const voci: VoceChat[] = [];
  const stati: StatoChat[] = [];
  const info: InfoChat[] = [];
  const azzerate: string[] = [];
  const sessioni: CambioSessioneChat[] = [];
  let ascolto: AscoltoPilota | undefined;
  const chat = new ChatClaude((_id, e) => eventi.push(e), (_a, _arg, _c, a) => { ascolto = a; return { scrivi: (r) => scritte.push(JSON.parse(r)), chiudi: () => undefined }; }, () => Date.parse('2026-12-19T08:00:00Z'), async () => null);
  chat.suVoce((_id, v, padre) => { if (!padre) voci.push(v); });
  chat.suStato((_id, s) => stati.push(s));
  chat.suInfo((_id, i) => info.push(i));
  chat.suAzzerata((id) => azzerate.push(id));
  // I messaggi mandati (da cui una sessione senza nome prende il suo) a parte: qui contano i cambi di conversazione e modello.
  const messaggi: string[] = [];
  chat.suSessione((_id, c) => { if (c.messaggio === undefined) sessioni.push(c); else messaggi.push(c.messaggio); });
  chat.avvia('s1', { programma: 'claude.exe', argomenti: [...ARGOMENTI_CHAT, '--session-id', 'c1'], cartella: 'C:/p', ambiente: {}, conversazione }, () => undefined);
  const riga = (m: object) => ascolto!.riga(JSON.stringify(m));
  const sottotipo = (s: Record<string, unknown>) => (s['request'] as { subtype?: string } | undefined)?.subtype;
  const ultima = (quale: string) => scritte.findLast((s) => sottotipo(s) === quale);
  /** Claude Code risponde bene all'ultima richiesta di questo tipo. */
  const conferma = (quale: string, response: object) => riga({ type: 'control_response', response: { subtype: 'success', request_id: ultima(quale)!['request_id'], response } });
  const rifiuta = (quale: string, error: string) => riga({ type: 'control_response', response: { subtype: 'error', request_id: ultima(quale)!['request_id'], error } });
  /** Il processo di Claude Code finisce. */
  const fine = () => ascolto!.fine('', 0);
  return { chat, scritte, eventi, voci, stati, info, azzerate, sessioni, messaggi, riga, sottotipo, ultima, conferma, rifiuta, fine };
}

describe('Comandi con la barra nella chat', () => {
  it('Ciò che Claude Code risponde a un comando non è parola di Claude: è una voce a parte', () => {
    const t = new TrascrizioneChat();
    t.utente('/model');
    t.riga(diClaudeCode('Current model: `Haiku 5.5`'));
    expect(t.elenco()).toMatchObject([{ tipo: 'utente', testo: '/model' }, { tipo: 'comando', id: 'c-k1', testo: 'Current model: `Haiku 5.5`' }]);
  });

  it('Ciò che un comando risponde senza un messaggio (la conversazione compattata, il modello cambiato) si vede lo stesso', () => {
    const t = new TrascrizioneChat();
    t.riga({ type: 'user', uuid: 'r1', isReplay: true, message: { role: 'user', content: '<local-command-stdout>Compacted </local-command-stdout>' }, parent_tool_use_id: null });
    t.riga({ type: 'user', uuid: 'r2', message: { role: 'user', content: '<local-command-stdout></local-command-stdout>' }, parent_tool_use_id: null });
    expect(t.elenco()).toEqual([{ tipo: 'comando', id: 'c-r1', testo: 'Compacted' }]);
  });

  it('Dal registro: il comando com’è stato scritto, ciò che ha risposto, e quello che Claude Code non ha eseguito', () => {
    const righe = [
      { type: 'user', uuid: 'u0', isMeta: true, message: { role: 'user', content: '<local-command-caveat>avvertenza</local-command-caveat>' } },
      // La conversazione nata da /clear comincia con quel comando: non si mostra, come quando è appena successo.
      { type: 'user', uuid: 'u9', message: { role: 'user', content: '<command-name>/clear</command-name>\n            <command-message>clear</command-message>\n            <command-args></command-args>' } },
      { type: 'user', uuid: 'u1', message: { role: 'user', content: '<command-name>/model</command-name>\n            <command-message>model</command-message>\n            <command-args>sonnet</command-args>' } },
      { type: 'system', subtype: 'local_command', uuid: 's1', content: '<local-command-stdout>Set model to `Sonnet 5.5` for this session only</local-command-stdout>' },
      { type: 'user', uuid: 'u2', message: { role: 'user', content: '<command-message>riassunto</command-message>\n<command-name>/riassunto</command-name>' } },
      { type: 'system', subtype: 'local_command', uuid: 's2', content: '/help' },
      { type: 'system', subtype: 'local_command', uuid: 's3', content: '<local-command-stdout>/help isn\'t available in this environment.</local-command-stdout>' },
      { type: 'system', subtype: 'local_command', uuid: 's4', content: '<local-command-stdout></local-command-stdout>' },
      { type: 'user', uuid: 'u5', message: { role: 'user', content: '<system-reminder>promemoria</system-reminder>' } },
    ].map((r) => JSON.stringify(r));
    expect(storicoDaRegistro(righe)).toEqual([
      { tipo: 'utente', id: 'u-u1', testo: '/model sonnet' },
      { tipo: 'comando', id: 'c-s1', testo: 'Set model to `Sonnet 5.5` for this session only' },
      { tipo: 'utente', id: 'u-u2', testo: '/riassunto' },
      { tipo: 'utente', id: 'u-s2', testo: '/help' },
      { tipo: 'comando', id: 'c-s3', testo: '/help isn\'t available in this environment.' },
    ]);
  });

  it('La conversazione compattata si segnala, da quanti a quanti token; dal vivo e dal registro', () => {
    const t = new TrascrizioneChat();
    t.riga({ type: 'system', subtype: 'compact_boundary', uuid: 'b1', compact_metadata: { trigger: 'manual', pre_tokens: 74916, post_tokens: 19116 } });
    expect(t.elenco()).toEqual([{ tipo: 'avviso', id: 'x-b1', codice: 'compattata', dettaglio: '75k → 19k' }]);
    expect(storicoDaRegistro([JSON.stringify({ type: 'system', subtype: 'compact_boundary', uuid: 'b2', compactMetadata: { trigger: 'auto', preTokens: 180000 } })])).toEqual([{ tipo: 'avviso', id: 'x-b2', codice: 'compattata', dettaglio: '180k' }]);
  });

  const PRESENTAZIONE = { type: 'control_response', response: { subtype: 'success', request_id: 'ailab-init', response: {
    commands: [
      { name: 'compact', description: 'Free up context   by summarizing', argumentHint: '<optional instructions>', builtin: true },
      { name: 'usage', description: 'Show usage', argumentHint: '', aliases: ['cost', 'stats'] },
      { name: 'color', description: 'Set the prompt bar color' },
      { name: 'con spazi', description: 'nome non valido' },
      { description: 'senza nome' },
    ],
  } } };

  it('I comandi sono quelli che Claude Code elenca, tolti quelli che dichiara solo per il terminale; l’elenco si aggiorna', () => {
    const f = chatFinta();
    expect(f.chat.comandi('s1')).toEqual([]);
    f.riga(PRESENTAZIONE);
    f.riga({ type: 'system', subtype: 'init', session_id: 'c1', terminal_slash_commands: ['color', 'doctor'] });
    expect(f.chat.comandi('s1')).toEqual([
      { nome: 'compact', descrizione: 'Free up context by summarizing', argomenti: '<optional instructions>', alias: [] },
      { nome: 'usage', descrizione: 'Show usage', argomenti: '', alias: ['cost', 'stats'] },
    ]);
    f.riga({ type: 'system', subtype: 'commands_changed', commands: [{ name: 'mia-skill', description: 'x'.repeat(500), argumentHint: '' }] });
    expect(f.chat.comandi('s1')).toMatchObject([{ nome: 'mia-skill' }]);
    expect(f.chat.comandi('s1')[0]!.descrizione).toHaveLength(200);
    expect(f.chat.comandi('nessuna')).toEqual([]);
  });

  it('Un comando è un messaggio come gli altri: va a Claude Code com’è scritto, e il suo risultato chiude il turno', () => {
    const f = chatFinta();
    expect(f.chat.invia('s1', '/context')).toBe(true);
    expect(f.scritte.at(-1)).toEqual({ type: 'user', message: { role: 'user', content: '/context' } });
    f.riga(diClaudeCode('## Context Usage'));
    f.riga({ ...fineTurno('## Context Usage'), num_turns: 0 });
    expect(f.chat.storico('s1')).toMatchObject({ occupato: false, voci: [{ tipo: 'utente', testo: '/context' }, { tipo: 'comando', testo: '## Context Usage' }] });
  });

  it('/clear: la conversazione ricomincia vuota, e la sessione segue quella nuova', () => {
    const f = chatFinta();
    f.riga({ type: 'system', subtype: 'init', session_id: 'c1' });
    expect(f.sessioni).toEqual([]);
    f.chat.invia('s1', 'prima');
    f.riga(fineTurno());
    f.chat.invia('s1', '/clear');
    // La riga che annuncia il nuovo inizio porta l'id dell'evento e la conversazione di prima: quella nuova la dice init.
    f.riga({ type: 'conversation_reset', new_conversation_id: 'evento-9', uuid: 'evento-9', trigger: 'clear', session_id: 'c1' });
    expect(f.azzerate).toEqual(['s1']);
    expect(f.sessioni).toEqual([]);
    expect(f.chat.storico('s1').voci).toEqual([]);
    f.riga({ type: 'system', subtype: 'init', session_id: 'c2' });
    expect(f.sessioni).toEqual([{ idConversazione: 'c2' }]);
    f.riga({ ...fineTurno(''), num_turns: 0 });
    expect(f.sessioni).toHaveLength(1);
    expect(f.chat.storico('s1')).toMatchObject({ occupato: false, voci: [] });
    f.chat.invia('s1', 'dopo');
    expect(f.chat.storico('s1').voci).toMatchObject([{ tipo: 'utente', testo: 'dopo' }]);
    expect(f.voci.at(-1)).toMatchObject({ tipo: 'utente', testo: 'dopo' });
  });

  it('Se Claude Code dà alla conversazione un id diverso da quello chiesto, la sessione lo segue; uno malformato no', () => {
    const f = chatFinta();
    f.riga({ type: 'system', subtype: 'init', session_id: '../altrove' });
    expect(f.sessioni).toEqual([]);
    f.riga({ type: 'system', subtype: 'init', session_id: 'c9' });
    expect(f.sessioni).toEqual([{ idConversazione: 'c9' }]);
  });

  it('Mentre Claude Code riassume la conversazione lo stato lo dice, e poi smette', () => {
    const f = chatFinta();
    f.chat.invia('s1', '/compact');
    f.riga({ type: 'system', subtype: 'status', status: 'compacting' });
    expect(f.stati.at(-1)).toMatchObject({ occupato: true, compatta: true });
    expect(f.chat.storico('s1').compatta).toBe(true);
    f.riga({ type: 'system', subtype: 'status', status: null, compact_result: 'success' });
    expect(f.stati.at(-1)).toMatchObject({ compatta: false });
  });
});

describe('Modalità, modello ed effort dalla chat', () => {
  const PRESENTAZIONE = { type: 'control_response', response: { subtype: 'success', request_id: 'ailab-init', response: {
    models: [
      { value: 'default', resolvedModel: 'claude-opus-5-5', displayName: 'Default (recommended)', supportsEffort: true, supportedEffortLevels: ['low', 'medium', 'high'], supportsAutoMode: true },
      { value: 'sonnet', resolvedModel: 'claude-sonnet-5-5', displayName: 'Sonnet 5.5', supportsEffort: true, supportedEffortLevels: ['low', 'medium'], supportsAutoMode: true },
      { value: 'claude-haiku-4-5', resolvedModel: 'claude-haiku-4-5', displayName: 'Haiku 4.5', overflow: true },
    ],
    current_permission_mode: 'default', claude_code_version: '2.1.353',
  } } };
  const pronta = () => { const f = chatFinta(); f.riga(PRESENTAZIONE); return f; };

  it('La barra sa fra quali modelli scegliere, coi livelli di effort di ognuno', () => {
    const f = pronta();
    expect(f.info.at(-1)!.modelli).toEqual([
      { valore: 'default', id: 'claude-opus-5-5', nome: 'Default (recommended)', effort: ['low', 'medium', 'high'], auto: true, passato: false },
      { valore: 'sonnet', id: 'claude-sonnet-5-5', nome: 'Sonnet 5.5', effort: ['low', 'medium'], auto: true, passato: false },
      { valore: 'claude-haiku-4-5', id: 'claude-haiku-4-5', nome: 'Haiku 4.5', effort: [], auto: false, passato: true },
    ]);
  });

  it('La modalità si cambia con una richiesta, anche a turno in corso; quella senza permessi e quelle sconosciute non si chiedono', () => {
    const f = pronta();
    f.chat.invia('s1', 'lavora');
    f.chat.imposta('s1', { tipo: 'modalita', valore: 'plan' });
    expect(f.ultima('set_permission_mode')).toMatchObject({ type: 'control_request', request: { subtype: 'set_permission_mode', mode: 'plan' } });
    // La barra dice subito ciò che si è scelto: Claude Code può metterci qualche secondo a rispondere.
    expect(f.info.at(-1)!.modalita).toBe('plan');
    f.conferma('set_permission_mode', { mode: 'plan' });
    expect(f.info.at(-1)!.modalita).toBe('plan');
    const scritte = f.scritte.length;
    f.chat.imposta('s1', { tipo: 'modalita', valore: 'bypassPermissions' });
    f.chat.imposta('s1', { tipo: 'modalita', valore: 'inventata' });
    f.chat.imposta('s1', { tipo: 'modalita', valore: 'plan' });
    f.chat.imposta('nessuna', { tipo: 'modalita', valore: 'auto' });
    expect(f.scritte.slice(scritte).filter((s) => f.sottotipo(s) === 'set_permission_mode')).toEqual([]);
  });

  it('Il modello scelto vale da subito, e la sessione lo ricorda per il prossimo avvio; il predefinito si ricorda come «nessuno»', () => {
    const f = pronta();
    f.chat.imposta('s1', { tipo: 'modello', valore: 'sonnet' });
    expect(f.ultima('set_model')).toMatchObject({ request: { subtype: 'set_model', model: 'sonnet' } });
    expect(f.info.at(-1)).toMatchObject({ modello: 'claude-sonnet-5-5', nomeModello: 'Sonnet 5.5' });
    expect(f.sessioni).toEqual([]);
    // Una lettura partita prima del cambio dice ancora il modello di prima: non lo riporta indietro.
    f.conferma('get_settings', { applied: { model: 'claude-opus-5-5', effort: 'high' } });
    expect(f.info.at(-1)).toMatchObject({ modello: 'claude-sonnet-5-5' });
    const prima = f.scritte.length;
    f.conferma('set_model', { model: 'claude-sonnet-5-5' });
    expect(f.info.at(-1)).toMatchObject({ modello: 'claude-sonnet-5-5', nomeModello: 'Sonnet 5.5' });
    expect(f.sessioni).toEqual([{ modello: 'sonnet' }]);
    // Ciò che ne consegue si rilegge.
    expect(f.scritte.slice(prima).map((s) => f.sottotipo(s))).toEqual(['get_settings', 'get_context_usage']);
    f.chat.imposta('s1', { tipo: 'modello', valore: 'default' });
    f.conferma('set_model', { model: 'claude-opus-5-5' });
    expect(f.sessioni.at(-1)).toEqual({ modello: '' });
    const scritte = f.scritte.length;
    f.chat.imposta('s1', { tipo: 'modello', valore: 'non-in-elenco' });
    expect(f.scritte).toHaveLength(scritte);
  });

  it('L’effort è un’impostazione della sessione: solo i livelli del modello in uso, o vuoto per tornare al predefinito', () => {
    const f = pronta();
    f.conferma('get_settings', { applied: { model: 'claude-sonnet-5-5', effort: 'medium' } });
    f.chat.imposta('s1', { tipo: 'effort', valore: 'low' });
    expect(f.ultima('apply_flag_settings')).toMatchObject({ request: { subtype: 'apply_flag_settings', settings: { effortLevel: 'low' } } });
    expect(f.info.at(-1)!.effort).toBe('low');
    f.conferma('apply_flag_settings', {});
    f.conferma('get_settings', { applied: { model: 'claude-sonnet-5-5', effort: 'low' } });
    expect(f.info.at(-1)!.effort).toBe('low');
    const scritte = f.scritte.length;
    // «high» è del modello predefinito, non di quello in uso.
    f.chat.imposta('s1', { tipo: 'effort', valore: 'high' });
    expect(f.scritte).toHaveLength(scritte);
    f.chat.imposta('s1', { tipo: 'effort', valore: '' });
    expect(f.scritte.at(-1)).toMatchObject({ request: { subtype: 'apply_flag_settings', settings: { effortLevel: null } } });
  });

  it('Un cambio che Claude Code rifiuta resta com’era, e si dice perché', () => {
    const f = pronta();
    f.chat.imposta('s1', { tipo: 'modalita', valore: 'auto' });
    expect(f.info.at(-1)!.modalita).toBe('auto');
    f.rifiuta('set_permission_mode', 'Cannot set permission mode to auto');
    expect(f.info.at(-1)!.modalita).toBe('default');
    expect(f.voci.at(-1)).toMatchObject({ tipo: 'avviso', codice: 'non-cambiato', dettaglio: 'Cannot set permission mode to auto' });
    expect(f.sessioni).toEqual([]);
  });
});

describe('Comandi di shell in background nella chat', () => {
  const lanciato = (riga: (m: object) => void, uscita = 'C:/t/tasks/bk1.output') => {
    riga(assistente([{ type: 'tool_use', id: 'toolu_B', name: 'Bash', input: { command: 'npm run dev', description: 'Avvia il server', run_in_background: true } }]));
    riga({ type: 'system', subtype: 'task_started', task_id: 'bk1', tool_use_id: 'toolu_B', description: 'Avvia il server', task_type: 'local_bash', is_backgrounded: true });
    riga({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_B', content: 'Command running in background with ID: bk1. Output is being written to: ' + uscita, is_error: false }] }, tool_use_result: { stdout: '', backgroundTaskId: 'bk1', backgroundOutputPath: uscita }, parent_tool_use_id: null });
  };

  it('Un comando lasciato in background lo dice, senza il testo di servizio; poi si sa com’è finito', () => {
    const t = new TrascrizioneChat();
    lanciato((m) => t.riga(m as Record<string, unknown>));
    expect(t.trova('toolu_B')).toMatchObject({ stato: 'ok', uscita: '', sfondo: { id: 'bk1', stato: 'in-corso' } });
    t.riga({ type: 'system', subtype: 'task_updated', task_id: 'bk1', patch: { status: 'completed' } });
    t.riga({ type: 'system', subtype: 'task_notification', task_id: 'bk1', tool_use_id: 'toolu_B', status: 'completed', summary: 'Background command completed' });
    expect(t.trova('toolu_B')).toMatchObject({ sfondo: { id: 'bk1', stato: 'finito' } });
    // Una notizia in ritardo non lo rimette al lavoro, e non ne cambia la fine.
    t.riga({ type: 'system', subtype: 'task_updated', task_id: 'bk1', patch: { is_backgrounded: true } });
    t.riga({ type: 'system', subtype: 'task_updated', task_id: 'bk1', patch: { status: 'killed' } });
    expect(t.trova('toolu_B')).toMatchObject({ sfondo: { stato: 'finito' } });
  });

  it('Un comando in primo piano non è in background, finché non ci passa', () => {
    const t = new TrascrizioneChat();
    t.riga(assistente([{ type: 'tool_use', id: 'toolu_F', name: 'Bash', input: { command: 'npm test' } }]));
    t.riga({ type: 'system', subtype: 'task_started', task_id: 'bk2', tool_use_id: 'toolu_F', task_type: 'local_bash', is_backgrounded: false });
    expect(t.trova('toolu_F')).not.toHaveProperty('sfondo');
    t.riga({ type: 'system', subtype: 'task_notification', task_id: 'bk2', tool_use_id: 'toolu_F', status: 'completed' });
    expect(t.trova('toolu_F')).not.toHaveProperty('sfondo');
    t.riga({ type: 'system', subtype: 'task_updated', task_id: 'bk2', patch: { is_backgrounded: true } });
    expect(t.trova('toolu_F')).toMatchObject({ sfondo: { id: 'bk2', stato: 'in-corso' } });
    t.riga({ type: 'system', subtype: 'task_updated', task_id: 'bk2', patch: { status: 'killed' } });
    expect(t.trova('toolu_F')).toMatchObject({ sfondo: { stato: 'fermato' } });
  });

  it('Dal registro: il comando in background torna con com’è finito; quello rimasto a metà risulta fermato', () => {
    const coppia = (idStrumento: string, idLavoro: string) => [
      { type: 'assistant', uuid: 'a-' + idLavoro, message: { id: 'm-' + idLavoro, content: [{ type: 'tool_use', id: idStrumento, name: 'Bash', input: { command: 'ping', run_in_background: true } }] } },
      { type: 'user', uuid: 'r-' + idLavoro, message: { content: [{ type: 'tool_result', tool_use_id: idStrumento, content: 'Command running in background with ID: ' + idLavoro }] }, toolUseResult: { backgroundTaskId: idLavoro } },
    ];
    const righe = [
      ...coppia('toolu_1', 'bk1'), ...coppia('toolu_2', 'bk2'),
      { type: 'user', uuid: 'n1', message: { role: 'user', content: '<task-notification>\n<task-id>bk1</task-id>\n<tool-use-id>toolu_1</tool-use-id>\n<status>completed</status>\n<summary>fatto</summary>\n</task-notification>' } },
    ].map((r) => JSON.stringify(r));
    expect(storicoDaRegistro(righe)).toMatchObject([
      { id: 'toolu_1', uscita: '', sfondo: { id: 'bk1', stato: 'finito' } },
      { id: 'toolu_2', uscita: '', sfondo: { id: 'bk2', stato: 'fermato' } },
    ]);
  });

  it('La chat elenca i comandi in background col loro comando, li ferma uno per uno e ne legge l’uscita', () => {
    const cartella = mkdtempSync(join(tmpdir(), 'ailab-chat-sfondo-'));
    try {
      const f = chatFinta();
      const uscita = join(cartella, 'bk1.output');
      writeFileSync(uscita, 'riga 1\nriga 2\n');
      f.chat.invia('s1', 'avvia il server');
      f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'bk1', task_type: 'local_bash', description: 'Avvia  il server', start_time: Date.parse('2026-12-19T08:00:05Z') }, { task_id: '../x', task_type: 'local_bash' }] });
      lanciato(f.riga, uscita);
      f.riga(fineTurno('lanciato'));
      // Non tiene la sessione al lavoro, ma si vede.
      expect(f.chat.storico('s1')).toMatchObject({ occupato: false, inSfondo: 0, comandi: [{ id: 'bk1', descrizione: 'Avvia il server', comando: 'npm run dev', avviatoIl: '2026-12-19T08:00:05.000Z' }] });
      expect(f.chat.storico('s1').comandi).toHaveLength(1);
      expect(f.stati.at(-1)!.comandi).toMatchObject([{ id: 'bk1', comando: 'npm run dev' }]);
      expect(f.eventi.at(-1)).toEqual({ tipo: 'fine-turno' });
      expect(f.chat.uscitaComando('s1', 'bk1')).toBe('riga 1\nriga 2\n');
      expect(f.chat.uscitaComando('s1', 'altro')).toBeNull();
      const scritte = f.scritte.length;
      f.chat.fermaComando('s1', 'altro');
      expect(f.scritte).toHaveLength(scritte);
      f.chat.fermaComando('s1', 'bk1');
      expect(f.scritte.at(-1)).toMatchObject({ type: 'control_request', request: { subtype: 'stop_task', task_id: 'bk1' } });
      f.riga({ type: 'system', subtype: 'task_updated', task_id: 'bk1', patch: { status: 'killed' } });
      f.riga({ type: 'system', subtype: 'background_tasks_changed', tasks: [] });
      expect(f.stati.at(-1)!.comandi).toEqual([]);
      expect(f.chat.storico('s1').voci.at(-1)).toMatchObject({ id: 'toolu_B', sfondo: { stato: 'fermato' } });
      // L'uscita resta leggibile anche a comando finito.
      expect(f.chat.uscitaComando('s1', 'bk1')).toBe('riga 1\nriga 2\n');
    } finally { rmSync(cartella, { recursive: true, force: true }); }
  });

  it('Dell’uscita si prende per buono solo il file che porta il nome del comando, e se ne legge la fine', () => {
    const cartella = mkdtempSync(join(tmpdir(), 'ailab-chat-sfondo-'));
    try {
      const f = chatFinta();
      const altro = join(cartella, 'segreto.txt');
      writeFileSync(altro, 'non per la chat');
      f.riga({ type: 'user', message: { content: [] }, tool_use_result: { backgroundTaskId: 'bk1', backgroundOutputPath: altro }, parent_tool_use_id: null });
      f.riga({ type: 'system', subtype: 'task_notification', task_id: 'bk1', status: 'completed', output_file: altro });
      expect(f.chat.uscitaComando('s1', 'bk1')).toBeNull();
      const giusto = join(cartella, 'bk1.output');
      writeFileSync(giusto, 'x'.repeat(40_000) + '\nfine\n');
      f.riga({ type: 'system', subtype: 'task_notification', task_id: 'bk1', status: 'completed', output_file: giusto });
      const letta = f.chat.uscitaComando('s1', 'bk1')!;
      expect(letta.length).toBeLessThan(40_000);
      expect(letta.startsWith('…')).toBe(true);
      expect(letta.endsWith('fine\n')).toBe(true);
    } finally { rmSync(cartella, { recursive: true, force: true }); }
  });
});

describe('Immagini allegate nella chat', () => {
  const PNG = 'iVBORw0KGgo=';

  it('Un messaggio con immagini va a Claude come testo più immagini, e nella conversazione le mostra in piccolo', () => {
    const f = chatFinta();
    f.chat.usaMiniatura((tipo, dati) => 'mini:' + tipo + ':' + dati.length);
    expect(f.chat.invia('s1', 'cosa vedi?', [{ tipo: 'image/png', dati: PNG }, { tipo: 'image/jpeg', dati: 'AAAA' }])).toBe(true);
    expect(f.scritte.at(-1)).toEqual({ type: 'user', message: { role: 'user', content: [
      { type: 'text', text: 'cosa vedi?' },
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: PNG } },
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } },
    ] } });
    expect(f.voci.at(-1)).toMatchObject({ tipo: 'utente', testo: 'cosa vedi?', immagini: ['mini:image/png:12', 'mini:image/jpeg:4'] });
    expect(f.eventi).toEqual([{ tipo: 'prompt' }]);
  });

  it('Un’immagine sola basta a fare un messaggio; senza testo né immagini non parte nulla; i tipi sconosciuti si scartano', () => {
    const f = chatFinta();
    expect(f.chat.invia('s1', '  ', [{ tipo: 'image/png', dati: PNG }])).toBe(true);
    expect(f.scritte.at(-1)).toEqual({ type: 'user', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: PNG } }] } });
    const scritte = f.scritte.length;
    expect(f.chat.invia('s1', '', [])).toBe(false);
    expect(f.chat.invia('s1', '', [{ tipo: 'image/bmp' as 'image/png', dati: PNG }])).toBe(false);
    expect(f.scritte).toHaveLength(scritte);
  });

  it('Senza immagini il messaggio resta il suo testo, com’era', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'solo testo');
    expect(f.scritte.at(-1)).toEqual({ type: 'user', message: { role: 'user', content: 'solo testo' } });
    expect(f.voci.at(-1)).toEqual({ tipo: 'utente', id: expect.any(String), testo: 'solo testo' });
  });

  it('Chi rimpicciolisce le immagini può non riuscirci: il messaggio parte lo stesso', () => {
    const f = chatFinta();
    f.chat.usaMiniatura(() => { throw new Error('immagine illeggibile'); });
    expect(f.chat.invia('s1', 'x', [{ tipo: 'image/png', dati: PNG }])).toBe(true);
    expect(f.voci.at(-1)).toMatchObject({ tipo: 'utente', immagini: [''] });
  });

  it('Dal registro: un messaggio con immagini è una voce sola, col testo e le immagini in piccolo', () => {
    const righe = [
      { type: 'user', uuid: 'u1', message: { role: 'user', content: [{ type: 'text', text: 'guarda' }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } }, { type: 'text', text: 'e dimmi' }] } },
      { type: 'user', uuid: 'u2', isMeta: true, message: { role: 'user', content: [{ type: 'text', text: '[Image: source: C:/t/img.png]' }] } },
      { type: 'user', uuid: 'u3', message: { role: 'user', content: [{ type: 'image', source: { type: 'url', url: 'https://example.com/a.png' } }] } },
    ].map((r) => JSON.stringify(r));
    expect(storicoDaRegistro(righe, '', (tipo) => 'mini:' + tipo)).toEqual([
      { tipo: 'utente', id: 'u-u1', testo: 'guarda\ne dimmi', immagini: ['mini:image/jpeg'] },
      { tipo: 'utente', id: 'u-u3', testo: '', immagini: [''] },
    ]);
  });

  it('Le righe pesanti del registro (le immagini) non mangiano lo storico: la lettura si allarga', () => {
    const cartella = mkdtempSync(join(tmpdir(), 'ailab-chat-coda-'));
    try {
      const registro = join(cartella, 'c1.jsonl');
      const leggera = (n: number) => JSON.stringify({ type: 'user', uuid: 'u' + n, message: { role: 'user', content: 'messaggio ' + n + ' ' + 'x'.repeat(180) } });
      const pesante = JSON.stringify({ type: 'user', uuid: 'img', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'A'.repeat(100_000) } }] } });
      writeFileSync(registro, [...Array.from({ length: 40 }, (_x, n) => leggera(n)), pesante, pesante, leggera(40)].join('\n') + '\n');
      // Con una coda di 8 KB le due immagini da sole la riempirebbero: si risale finché c'è abbastanza conversazione.
      const voci = storicoDaRegistro(leggiCodaRegistro(registro, 8 * 1024));
      expect(voci.filter((v) => v.tipo === 'utente' && v.testo.startsWith('messaggio')).length).toBeGreaterThan(15);
      expect(voci.at(-1)).toMatchObject({ testo: expect.stringMatching(/^messaggio 40 /) });
      // Il tetto ferma la crescita: non si rilegge un registro intero.
      expect(leggiCodaRegistro(registro, 8 * 1024, 8 * 1024).length).toBeLessThan(3);
    } finally { rmSync(cartella, { recursive: true, force: true }); }
  });
});

describe('Nome della sessione dal primo messaggio', () => {
  it('Ogni messaggio con del testo mandato dalla chat arriva a chi dà il nome alla sessione; un messaggio di sole immagini no', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'Sistema il login\ncon calma');
    f.chat.invia('s1', '', [{ tipo: 'image/png', dati: 'AAAA' }]);
    expect(f.messaggi).toEqual(['Sistema il login\ncon calma']);
  });
});

describe('Server MCP nella chat', () => {
  // Forma della risposta a mcp_status di Claude Code 2.1.353 (2026-12-21), scritta a mano con nomi di fantasia.
  const stato = {
    mcpServers: [
      { name: 'attrezzi', status: 'connected', serverInfo: { name: 'attrezzi', version: '1.2.0' }, config: { type: 'stdio', command: 'npx', args: ['--token', 'SEGRETO'] }, scope: 'user', source: 'user', tools: [{ name: 'a' }, { name: 'b' }] },
      { name: 'claude.ai Posta', status: 'needs-auth', config: { type: 'url', url: 'https://x.invalid/?k=SEGRETO' }, scope: 'claudeai', source: 'claudeai' },
      { name: 'plugin:p:guasto', status: 'failed', error: 'No URL configured\nfor this server', config: {}, scope: 'dynamic', source: 'plugin' },
    ],
  };

  it('All’avvio la riga init dice i server; la barra li ha senza nulla della configurazione', () => {
    const f = chatFinta();
    f.riga({ type: 'system', subtype: 'init', session_id: 'c1', mcp_servers: [{ name: 'attrezzi', status: 'pending', source: 'user' }] });
    expect(f.info.at(-1)!.mcp).toEqual([{ nome: 'attrezzi', stato: 'pending', origine: 'user', strumenti: null, versione: '', errore: '' }]);
  });

  it('Chiesto lo stato: nome, stato, origine, quanti strumenti, versione ed errore; mai comandi, argomenti o indirizzi', async () => {
    const f = chatFinta();
    const elenco = f.chat.mcp('s1');
    f.conferma('mcp_status', stato);
    const letti = await elenco;
    expect(letti).toEqual([
      { nome: 'attrezzi', stato: 'connected', origine: 'user', strumenti: 2, versione: '1.2.0', errore: '' },
      { nome: 'claude.ai Posta', stato: 'needs-auth', origine: 'claudeai', strumenti: null, versione: '', errore: '' },
      { nome: 'plugin:p:guasto', stato: 'failed', origine: 'plugin', strumenti: null, versione: '', errore: 'No URL configured for this server' },
    ]);
    expect(JSON.stringify(f.info)).not.toContain('SEGRETO');
    // Una riga init più tarda non porta gli strumenti: restano quelli già detti se lo stato è lo stesso.
    f.riga({ type: 'system', subtype: 'init', session_id: 'c1', mcp_servers: [{ name: 'attrezzi', status: 'connected', source: 'user' }] });
    expect(f.info.at(-1)!.mcp[0]).toMatchObject({ strumenti: 2, versione: '1.2.0' });
  });

  it('Riconnettere, attivare e disattivare: la richiesta giusta, l’esito, e poi si rilegge lo stato', async () => {
    const f = chatFinta();
    const elenco = f.chat.mcp('s1');
    f.conferma('mcp_status', stato);
    await elenco;
    const r = f.chat.agisciMcp('s1', 'attrezzi', 'riconnetti');
    expect(f.ultima('mcp_reconnect')!['request']).toEqual({ subtype: 'mcp_reconnect', serverName: 'attrezzi' });
    f.conferma('mcp_reconnect', {});
    expect(await r).toEqual({ esito: 'fatto', motivo: '' });
    const quante = f.scritte.filter((s) => f.sottotipo(s) === 'mcp_status').length;
    expect(quante).toBe(2);
    const d = f.chat.agisciMcp('s1', 'plugin:p:guasto', 'disattiva');
    expect(f.ultima('mcp_toggle')!['request']).toEqual({ subtype: 'mcp_toggle', serverName: 'plugin:p:guasto', enabled: false });
    f.rifiuta('mcp_toggle', 'Server not found: plugin:p:guasto');
    expect(await d).toEqual({ esito: 'errore', motivo: 'Server not found: plugin:p:guasto' });
    // Un server che la sessione non conosce non si tocca.
    expect(await f.chat.agisciMcp('s1', 'inventato', 'attiva')).toEqual({ esito: 'errore', motivo: '' });
    expect(f.scritte.filter((s) => f.sottotipo(s) === 'mcp_toggle')).toHaveLength(1);
  });

  it('Domanda a margine: la richiesta giusta con le domande di prima, e la risposta', async () => {
    const f = chatFinta();
    const r = f.chat.aMargine('s1', 'Che colore?', [{ domanda: 'Come ti chiami?', risposta: 'Claude' }]);
    expect(f.ultima('side_question')!['request']).toEqual({ subtype: 'side_question', question: 'Che colore?', history: [{ question: 'Come ti chiami?', response: 'Claude' }] });
    f.conferma('side_question', { response: 'Verde.', synthetic: false });
    expect(await r).toEqual({ esito: 'fatto', risposta: 'Verde.', sintetica: false, motivo: '' });
    // Nessun turno: la sessione non si mette al lavoro e nella conversazione non entra nulla.
    expect(f.voci).toEqual([]);
  });

  it('Domanda a margine: occupato, risposta di Claude Code, errore, sessione chiusa, domanda vuota', async () => {
    const f = chatFinta();
    let r = f.chat.aMargine('s1', 'Uno?', []);
    f.rifiuta('side_question', 'side_question_busy');
    expect(await r).toMatchObject({ esito: 'occupato' });
    r = f.chat.aMargine('s1', 'Due?', []);
    f.conferma('side_question', { response: '(No answer available for this side question.)', synthetic: true });
    expect(await r).toMatchObject({ esito: 'fatto', sintetica: true });
    r = f.chat.aMargine('s1', 'Tre?', []);
    f.rifiuta('side_question', 'side_question: question must be a string');
    expect(await r).toEqual({ esito: 'errore', risposta: '', sintetica: false, motivo: 'side_question: question must be a string' });
    const quante = f.scritte.filter((s) => f.sottotipo(s) === 'side_question').length;
    expect(await f.chat.aMargine('s1', '   ', [])).toMatchObject({ esito: 'errore' });
    expect(await f.chat.aMargine('altra', 'Quattro?', [])).toMatchObject({ esito: 'errore' });
    expect(f.scritte.filter((s) => f.sottotipo(s) === 'side_question')).toHaveLength(quante);
  });

  it('Domanda a margine rimasta senza risposta perché la sessione si è chiusa: si sa subito, senza aspettare la scadenza', async () => {
    const f = chatFinta();
    const r = f.chat.aMargine('s1', 'Uno?', []);
    f.fine();
    expect(await Promise.race([r, new Promise((ok) => setTimeout(() => ok('ancora in attesa'), 50))])).toMatchObject({ esito: 'errore' });
  });

  it('Consumi della conversazione: da modelUsage alla fine del turno, cumulativi come in /usage', () => {
    const f = chatFinta();
    f.chat.invia('s1', 'Ciao');
    f.riga({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.25, modelUsage: {
      'claude-haiku-5-5': { inputTokens: 505, outputTokens: 2025, cacheReadInputTokens: 117735, cacheCreationInputTokens: 25129, costUSD: 0.05 },
      'claude-opus-5-5': { inputTokens: 10, outputTokens: 20, cacheReadInputTokens: 30, cacheCreationInputTokens: 40, costUSD: 0.2 },
    } });
    expect(f.info.at(-1)!.consumiSessione).toEqual({ costo: 0.25, modelli: [
      { modello: 'claude-haiku-5-5', ingresso: 505, uscita: 2025, cacheLetta: 117735, cacheScritta: 25129, costo: 0.05 },
      { modello: 'claude-opus-5-5', ingresso: 10, uscita: 20, cacheLetta: 30, cacheScritta: 40, costo: 0.2 },
    ] });
    // Un turno che non li dice lascia quelli di prima.
    f.chat.invia('s1', 'Ancora');
    f.riga({ type: 'result', subtype: 'success', is_error: false });
    expect(f.info.at(-1)!.consumiSessione?.costo).toBe(0.25);
    // /clear: conversazione nuova, Claude Code ricomincia da zero.
    f.riga({ type: 'system', subtype: 'init', session_id: 'c2', model: 'claude-haiku-5-5' });
    expect(f.info.at(-1)!.consumiSessione).toBeNull();
  });

  it('Sessione non aperta in chat: nessun elenco', async () => {
    const f = chatFinta();
    expect(await f.chat.mcp('altra')).toBeNull();
  });
});
