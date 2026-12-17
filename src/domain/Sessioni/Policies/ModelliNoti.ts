/**
 * I modelli che AI Lab propone per ogni agente, come alias che l'agente stesso accetta
 * (Claude Code: --model; Codex: -m). Non è un elenco chiuso: chi vuole un modello nuovo
 * lo scrive a mano con «Altro…».
 */
const MODELLI: Readonly<Record<string, readonly string[]>> = {
  claude: ['opus', 'sonnet', 'haiku', 'opusplan', 'opus[1m]', 'sonnet[1m]'],
  codex: ['gpt-5', 'gpt-5-codex'],
};

export function modelliNoti(agente: string): readonly string[] {
  return MODELLI[agente] ?? [];
}

/** Tutti gli agenti che hanno modelli noti, col loro elenco. */
export function tuttiIModelliNoti(): Readonly<Record<string, readonly string[]>> {
  return MODELLI;
}
