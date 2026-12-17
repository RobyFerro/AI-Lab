import { homedir } from 'node:os';
import { join } from 'node:path';

/** Dove Claude Code tiene impostazioni e registri: CLAUDE_CONFIG_DIR se impostata, come fa Claude Code stesso, altrimenti ~/.claude. */
export function cartellaClaude(env: NodeJS.ProcessEnv = process.env): string {
  return env.CLAUDE_CONFIG_DIR?.trim() || join(homedir(), '.claude');
}

/** Il file di stato di Claude Code (fiducia nelle cartelle, server MCP): dentro CLAUDE_CONFIG_DIR, o ~/.claude.json. */
export function fileConfigClaude(env: NodeJS.ProcessEnv = process.env): string {
  const dir = env.CLAUDE_CONFIG_DIR?.trim();
  return dir ? join(dir, '.claude.json') : join(homedir(), '.claude.json');
}

/** Dove Codex tiene le sue impostazioni: CODEX_HOME se impostata, altrimenti ~/.codex. */
export function cartellaCodex(env: NodeJS.ProcessEnv = process.env): string {
  return env.CODEX_HOME?.trim() || join(homedir(), '.codex');
}
