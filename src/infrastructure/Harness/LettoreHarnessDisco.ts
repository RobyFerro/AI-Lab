import { cartellaClaude, cartellaCodex, fileConfigClaude } from '../Common/CartelleAgenti';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import type { ILettoreHarness, LetturaHarness } from '../../application/Harness/ILettoreHarness';
import type { AmbitoHarness, CategoriaHarness, VoceHarness } from '../../domain/Harness/Voce';
import { testoCodificato, type TestoCodificato } from '../../domain/Shared/TestoCodificato';
import { leggiFrontmatter } from './Frontmatter';

type Illeggibile = { percorso: string; motivo: TestoCodificato };

/** Una descrizione scritta da AI Lab: il testo di riferimento e il codice per tradurlo. */
const scritta = (t: TestoCodificato) => ({ descrizione: t.testo, descrizioneCodificata: t });

const leggi = (f: string) => { try { return readFileSync(f, 'utf8'); } catch { return undefined; } };
const cartelle = (d: string) => { try { return readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name); } catch { return []; } };
const files = (d: string, estensione: string, ricorsivo = false): string[] => {
  let out: string[] = [];
  try {
    for (const x of readdirSync(d, { withFileTypes: true })) {
      if (x.isFile() && x.name.toLowerCase().endsWith(estensione)) out.push(join(d, x.name));
      else if (ricorsivo && x.isDirectory()) out = out.concat(files(join(d, x.name), estensione, true));
    }
  } catch { /* cartella assente */ }
  return out;
};
const modificato = (f: string) => { try { return statSync(f).mtime.toISOString(); } catch { return undefined; } };

function json(f: string, illeggibili: Illeggibile[]): Record<string, unknown> | undefined {
  const t = leggi(f);
  if (t === undefined) return undefined;
  try { return JSON.parse(t) as Record<string, unknown>; } catch (e) { const dettaglio = e instanceof Error ? e.message : String(e); illeggibili.push({ percorso: f, motivo: testoCodificato('harness.jsonNonValido', 'JSON non valido: ' + dettaglio, { dettaglio }) }); return undefined; }
}

/** Le cartelle sopra quella del progetto, fino alla radice del disco (esclusa la home, che è «personale»). */
function superiori(cartella: string, casa: string): string[] {
  const out: string[] = [];
  const h = resolve(casa).toLowerCase();
  let c = dirname(resolve(cartella));
  while (c !== dirname(c)) { if (c.toLowerCase() !== h) out.push(c); c = dirname(c); }
  return out;
}

/** Il trasporto di un server MCP, senza argomenti né variabili d'ambiente (possono contenere segreti). */
function tipoMcp(v: unknown): string {
  const o = (v ?? {}) as { type?: string; command?: string; url?: string };
  if (o.url) { try { return `${o.type ?? 'http'} · ${new URL(o.url).host}`; } catch { return o.type ?? 'http'; } }
  if (o.command) return `stdio · ${basename(String(o.command))}`;
  return o.type ?? '';
}

/** Legge dal disco ciò che Claude Code e Codex caricano: file di istruzioni, skill, agenti, comandi, impostazioni. Mai i valori di «env». */
export class LettoreHarnessDisco implements ILettoreHarness {
  constructor(
    private readonly casa = homedir(),
    private readonly dirClaude = casa === homedir() ? cartellaClaude() : join(casa, '.claude'),
    private readonly configClaude = casa === homedir() ? fileConfigClaude() : join(casa, '.claude.json'),
    private readonly dirCodex = casa === homedir() ? cartellaCodex() : join(casa, '.codex'),
  ) {}

  async leggi(agente: 'claude' | 'codex', cartella: string): Promise<LetturaHarness> {
    return agente === 'claude' ? this.claude(cartella) : this.codex(cartella);
  }

  async anteprima(percorso: string, righe: number): Promise<string | undefined> {
    try { return (await readFile(percorso, 'utf8')).split(/\r?\n/).slice(0, righe).join('\n'); } catch { return undefined; }
  }

  private istruzione(f: string, ambito: AmbitoHarness, voci: VoceHarness[]) {
    const t = leggi(f);
    if (t === undefined) return;
    voci.push({ categoria: 'istruzioni', ambito, nome: basename(f), ...scritta(testoCodificato('harness.righe', `${t.split(/\r?\n/).length} righe`, { count: t.split(/\r?\n/).length })), percorso: f, caratteriAllAvvio: t.length, modificato: modificato(f) });
  }

  private markdown(categoria: CategoriaHarness, f: string, ambito: AmbitoHarness, voci: VoceHarness[], nomeDaCartella: boolean, plugin?: string) {
    const t = leggi(f);
    if (t === undefined) return;
    const fm = leggiFrontmatter(t);
    const nome = fm.name ?? (nomeDaCartella ? basename(dirname(f)) : basename(f).replace(/\.md$/i, ''));
    const descrizione = fm.description ?? '';
    // A ogni avvio l'agente vede solo nome e descrizione; il resto lo legge quando serve.
    voci.push({ categoria, ambito, nome: plugin ? `${plugin.split('@')[0]}:${nome}` : nome, descrizione, percorso: f, caratteriAllAvvio: nome.length + descrizione.length, plugin, modificato: modificato(f) });
  }

  private contenuti(base: string, ambito: AmbitoHarness, voci: VoceHarness[], plugin?: string) {
    for (const s of cartelle(join(base, 'skills'))) { const f = join(base, 'skills', s, 'SKILL.md'); if (existsSync(f)) this.markdown('skill', f, ambito, voci, true, plugin); }
    for (const f of files(join(base, 'agents'), '.md')) this.markdown('agenti', f, ambito, voci, false, plugin);
    for (const f of files(join(base, 'commands'), '.md', true)) this.markdown('comandi', f, ambito, voci, false, plugin);
  }

  private impostazioni(f: string, ambito: AmbitoHarness, voci: VoceHarness[], illeggibili: Illeggibile[]): Record<string, boolean> {
    const s = json(f, illeggibili);
    if (!s) return {};
    const hooks = (s.hooks ?? {}) as Record<string, { matcher?: string; hooks?: { command?: string }[] }[]>;
    for (const [evento, gruppi] of Object.entries(hooks)) {
      for (const g of Array.isArray(gruppi) ? gruppi : []) {
        for (const h of g.hooks ?? []) voci.push({ categoria: 'hook', ambito, nome: evento + (g.matcher ? ` · ${g.matcher}` : ''), descrizione: String(h.command ?? '').slice(0, 200), percorso: f, caratteriAllAvvio: 0 });
      }
    }
    const permessi = (s.permissions ?? {}) as Record<string, unknown>;
    for (const tipo of ['allow', 'ask', 'deny'] as const) {
      const elenco = Array.isArray(permessi[tipo]) ? (permessi[tipo] as unknown[]) : [];
      for (const regola of elenco) voci.push({ categoria: 'permessi', ambito, nome: String(regola), ...scritta(tipo === 'allow' ? testoCodificato('harness.permesso.allow', 'consentito senza chiedere') : tipo === 'ask' ? testoCodificato('harness.permesso.ask', 'chiede sempre') : testoCodificato('harness.permesso.deny', 'vietato')), percorso: f, caratteriAllAvvio: 0 });
    }
    const mcp = (s.mcpServers ?? {}) as Record<string, unknown>;
    for (const nome of Object.keys(mcp)) voci.push({ categoria: 'mcp', ambito, nome, descrizione: tipoMcp(mcp[nome]), percorso: f, caratteriAllAvvio: 0 });
    return (s.enabledPlugins ?? {}) as Record<string, boolean>;
  }

  private claude(cartella: string): LetturaHarness {
    const voci: VoceHarness[] = [];
    const illeggibili: Illeggibile[] = [];
    const personale = this.dirClaude;
    this.istruzione(join(cartella, 'CLAUDE.md'), 'progetto', voci);
    this.istruzione(join(cartella, '.claude', 'CLAUDE.md'), 'progetto', voci);
    this.istruzione(join(cartella, 'CLAUDE.local.md'), 'locale', voci);
    for (const c of superiori(cartella, this.casa)) this.istruzione(join(c, 'CLAUDE.md'), 'superiore', voci);
    this.istruzione(join(personale, 'CLAUDE.md'), 'personale', voci);
    this.contenuti(join(cartella, '.claude'), 'progetto', voci);
    this.contenuti(personale, 'personale', voci);
    const attivi: Record<string, boolean> = {
      ...this.impostazioni(join(personale, 'settings.json'), 'personale', voci, illeggibili),
      ...this.impostazioni(join(cartella, '.claude', 'settings.json'), 'progetto', voci, illeggibili),
      ...this.impostazioni(join(cartella, '.claude', 'settings.local.json'), 'locale', voci, illeggibili),
    };
    const mcpProgetto = json(join(cartella, '.mcp.json'), illeggibili);
    for (const [nome, v] of Object.entries((mcpProgetto?.mcpServers ?? {}) as Record<string, unknown>)) voci.push({ categoria: 'mcp', ambito: 'progetto', nome, descrizione: tipoMcp(v), percorso: join(cartella, '.mcp.json'), caratteriAllAvvio: 0 });
    const config = json(this.configClaude, illeggibili);
    for (const [nome, v] of Object.entries((config?.mcpServers ?? {}) as Record<string, unknown>)) voci.push({ categoria: 'mcp', ambito: 'personale', nome, descrizione: tipoMcp(v), percorso: this.configClaude, caratteriAllAvvio: 0 });
    const progetti = (config?.projects ?? {}) as Record<string, { mcpServers?: Record<string, unknown> }>;
    const chiave = Object.keys(progetti).find((k) => resolve(k).toLowerCase() === resolve(cartella).toLowerCase());
    for (const [nome, v] of Object.entries((chiave ? progetti[chiave]?.mcpServers : undefined) ?? {})) voci.push({ categoria: 'mcp', ambito: 'locale', nome, descrizione: tipoMcp(v), percorso: this.configClaude, caratteriAllAvvio: 0 });
    const installati = (json(join(personale, 'plugins', 'installed_plugins.json'), illeggibili)?.plugins ?? {}) as Record<string, { installPath?: string }[]>;
    for (const [plugin, attivo] of Object.entries(attivi)) {
      if (!attivo) continue;
      const dove = installati[plugin]?.[0]?.installPath;
      const manifesto = dove ? (json(join(dove, '.claude-plugin', 'plugin.json'), []) ?? json(join(dove, 'plugin.json'), [])) : undefined;
      voci.push({ categoria: 'plugin', ambito: 'personale', nome: plugin, ...(manifesto?.description === undefined && !dove ? scritta(testoCodificato('harness.nonInstallato', 'attivo ma non installato su questo PC')) : { descrizione: String(manifesto?.description ?? '').slice(0, 300) }), percorso: dove ?? join(personale, 'settings.json'), caratteriAllAvvio: 0 });
      if (dove) {
        this.contenuti(dove, 'plugin', voci, plugin);
        const mcp = json(join(dove, '.mcp.json'), []);
        const server = (mcp?.mcpServers ?? mcp ?? {}) as Record<string, unknown>;
        for (const [nome, v] of Object.entries(server)) if (v && typeof v === 'object') voci.push({ categoria: 'mcp', ambito: 'plugin', nome, descrizione: tipoMcp(v), percorso: join(dove, '.mcp.json'), caratteriAllAvvio: 0, plugin });
      }
    }
    return { voci, illeggibili };
  }

  private codex(cartella: string): LetturaHarness {
    const voci: VoceHarness[] = [];
    const illeggibili: Illeggibile[] = [];
    const personale = this.dirCodex;
    this.istruzione(join(cartella, 'AGENTS.md'), 'progetto', voci);
    this.istruzione(join(cartella, 'AGENTS.override.md'), 'locale', voci);
    for (const c of superiori(cartella, this.casa)) this.istruzione(join(c, 'AGENTS.md'), 'superiore', voci);
    this.istruzione(join(personale, 'AGENTS.md'), 'personale', voci);
    for (const s of cartelle(join(personale, 'skills')).filter((x) => !x.startsWith('.'))) { const f = join(personale, 'skills', s, 'SKILL.md'); if (existsSync(f)) this.markdown('skill', f, 'personale', voci, true); }
    for (const f of files(join(personale, 'prompts'), '.md')) this.markdown('comandi', f, 'personale', voci, false);
    const toml = leggi(join(personale, 'config.toml'));
    if (toml) for (const m of toml.matchAll(/^\[mcp_servers\.([^\]]+)\]/gm)) voci.push({ categoria: 'mcp', ambito: 'personale', nome: m[1]!.replace(/^"|"$/g, ''), ...scritta(testoCodificato('harness.daConfigToml', 'da config.toml')), percorso: join(personale, 'config.toml'), caratteriAllAvvio: 0 });
    return { voci, illeggibili };
  }
}
