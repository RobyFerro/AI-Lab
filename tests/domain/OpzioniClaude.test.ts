import { describe, expect, it } from 'vitest';
import { ambienteDaTesto, ambientePerImpostazioni, applicaAmbiente, CATALOGO, componiAmbiente, normalizzaAmbiente, ambienteDiServizio, ambientePerChat } from '../../src/domain/Ambiente/Policies/OpzioniClaude';

describe('Opzioni di Claude a livelli', () => {
  it('La sessione sovrascrive il progetto, che sovrascrive AI Lab; ciò che un livello non dice si eredita', () => {
    const r = componiAmbiente({ A: '1', B: '2', DISABLE_TELEMETRY: '1' }, { B: '3' }, { DISABLE_TELEMETRY: null }, undefined);
    expect(r).toEqual({ A: '1', B: '3', DISABLE_TELEMETRY: null });
  });
  it('Una variabile tolta sparisce dall ambiente anche se ereditata da Windows con altre maiuscole', () => {
    const env = applicaAmbiente({ Path: 'C:\\x', disable_telemetry: '1', B: 'vecchio' }, { DISABLE_TELEMETRY: null, B: 'nuovo' });
    expect(env).toEqual({ Path: 'C:\\x', B: 'nuovo' });
    expect(ambientePerImpostazioni({ DISABLE_TELEMETRY: null, B: 'nuovo' })).toEqual({ DISABLE_TELEMETRY: '', B: 'nuovo' });
  });
  it('Controlla i valori col catalogo e normalizza i nomi', () => {
    expect(normalizzaAmbiente({ ' claude_code_effort_level ': 'high', MAX_THINKING_TOKENS: ' 0 ', MIA: 'x y' })).toEqual({ ok: true, valori: { CLAUDE_CODE_EFFORT_LEVEL: 'high', MAX_THINKING_TOKENS: '0', MIA: 'x y' } });
    const no = (v: object) => { const e = normalizzaAmbiente(v); return e.ok ? 'ok' : e.nome; };
    expect(no({ CLAUDE_CODE_EFFORT_LEVEL: 'altissimo' })).toBe('CLAUDE_CODE_EFFORT_LEVEL');
    expect(no({ CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: '101' })).toBe('CLAUDE_AUTOCOMPACT_PCT_OVERRIDE');
    expect(no({ BASH_MAX_OUTPUT_LENGTH: 'tanto' })).toBe('BASH_MAX_OUTPUT_LENGTH');
    expect(no({ CLAUDE_CODE_DISABLE_CRON: 'forse' })).toBe('CLAUDE_CODE_DISABLE_CRON');
    expect(no({ '1ABC': 'x' })).toBe('1ABC');
    expect(no({ X: 'a\nb' })).toBe('X');
    expect(no({ a: '1', A: '2' })).toBe('A');
  });
  it('Rifiuta credenziali, variabili di AI Lab e quelle che romperebbero report, ripresa o hook', () => {
    for (const n of ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'AWS_BEARER_TOKEN_BEDROCK', 'MCP_CLIENT_SECRET', 'ANTHROPIC_CUSTOM_HEADERS', 'ADE_PIPE', 'CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_SKIP_PROMPT_HISTORY', 'CLAUDE_CODE_SIMPLE']) {
      expect(normalizzaAmbiente({ [n]: '1' }).ok, n).toBe(false);
    }
    expect(normalizzaAmbiente({ MAX_MCP_OUTPUT_TOKENS: '1000' }).ok).toBe(true);
  });
  it('Il catalogo non ha doppioni e ogni voce ha valori coerenti', () => {
    expect(new Set(CATALOGO.map((o) => o.nome)).size).toBe(CATALOGO.length);
    for (const o of CATALOGO) {
      if (o.tipo === 'interruttore') expect(normalizzaAmbiente({ [o.nome]: o.acceso }).ok, o.nome).toBe(true);
      expect(normalizzaAmbiente({ [o.nome]: null }).ok, o.nome).toBe(true);
    }
  });
  it('Dal database: un testo guasto vale come nessuna impostazione', () => {
    expect(ambienteDaTesto('{rotto')).toEqual({});
    expect(ambienteDaTesto('{"ANTHROPIC_API_KEY":"x"}')).toEqual({});
    expect(ambienteDaTesto('{"A":null}')).toEqual({ A: null });
  });

  it('Un Claude Code di servizio (il pilota del browser) tiene account, rete e funzioni spente, non le opzioni del modello', () => {
    const base = { PATH: 'x', HTTPS_PROXY: 'http://p:8080', Claude_Code_Experimental_Code_Mode: '1', MAX_THINKING_TOKENS: '9000', DISABLE_TELEMETRY: '1' };
    const a = ambienteDiServizio(base, { CLAUDE_CODE_EFFORT_LEVEL: 'max', ENABLE_TOOL_SEARCH: 'true', API_TIMEOUT_MS: '120000', CLAUDE_CONFIG_DIR: 'C:\\conf', PATH: null });
    expect(a).toEqual({ HTTPS_PROXY: 'http://p:8080', DISABLE_TELEMETRY: '1', API_TIMEOUT_MS: '120000', CLAUDE_CONFIG_DIR: 'C:\\conf' });
  });
  it('In chat gli artefatti sono accesi, a meno che un livello o il sistema dica altro', () => {
    expect(ambientePerChat({ PATH: 'x' }, {})).toEqual({ PATH: 'x', CLAUDE_CODE_ARTIFACT: '1' });
    expect(ambientePerChat({ CLAUDE_CODE_ARTIFACT: '0' }, { CLAUDE_CODE_ARTIFACT: '0' })).toEqual({ CLAUDE_CODE_ARTIFACT: '0' });
    expect(ambientePerChat({ claude_code_artifact: '0' }, {})).toEqual({ claude_code_artifact: '0' });
    expect(ambientePerChat({}, { CLAUDE_CODE_ARTIFACT: null })).toEqual({});
  });
});
