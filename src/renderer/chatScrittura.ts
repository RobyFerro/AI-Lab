import type { ComandoChatDto, InfoChatDto, ModelloChatDto } from '../presentation/contracts/api';

// Ciò che serve mentre si scrive a Claude: i comandi con la barra, i file citati, il modello in uso. Niente pagina qui: si prova da solo.

/** Il nome del comando che si sta scrivendo (ciò che segue la barra, finché non c'è uno spazio); null se non si sta scrivendo un comando. */
export function comandoInScrittura(testo: string): string | null {
  const m = /^\/([^\s/]*)$/.exec(testo);
  return m ? m[1]! : null;
}

/**
 * I comandi che corrispondono a ciò che si è scritto: prima quello che si chiama proprio così, poi quelli che cominciano così, poi quelli di un plugin
 * («plugin:comando») o con un altro nome che comincia così, poi quelli che lo contengono. A parità, nell'ordine di Claude Code.
 */
export function filtraComandi(comandi: readonly ComandoChatDto[], cerca: string, massimo = 200): ComandoChatDto[] {
  const q = cerca.toLowerCase();
  if (!q) return comandi.slice(0, massimo);
  const posto = (c: ComandoChatDto): number => {
    const nome = c.nome.toLowerCase();
    if (nome === q) return -1;
    if (nome.startsWith(q)) return 0;
    if (nome.split(':').some((p) => p.startsWith(q)) || c.alias.some((a) => a.toLowerCase().startsWith(q))) return 1;
    return nome.includes(q) ? 2 : 3;
  };
  return comandi.map((c, i) => ({ c, p: posto(c), i })).filter((x) => x.p < 3).sort((a, b) => a.p - b.p || a.i - b.i).slice(0, massimo).map((x) => x.c);
}

const piatto = (p: string) => p.replace(/\\/g, '/');

/**
 * Un file (o una cartella) citato nel messaggio, come lo vuole Claude Code: «@percorso».
 * Dentro la cartella della sessione si dice da lì in giù; fuori, o se nel percorso ci sono spazi, intero e fra virgolette.
 */
export function menzione(percorso: string, cartella: string): string {
  const base = piatto(cartella).replace(/\/+$/, '');
  const p = piatto(percorso);
  const dentro = base && p.toLowerCase().startsWith(base.toLowerCase() + '/') ? p.slice(base.length + 1) : '';
  return dentro && !/[\s"]/.test(dentro) ? '@' + dentro : '@"' + percorso.replace(/"/g, '') + '"';
}

/** La voce dell'elenco dei modelli che corrisponde a quello in uso (più voci possono portare allo stesso modello: «default» è l'ultima scelta). */
export function modelloInUso(info: Pick<InfoChatDto, 'modello' | 'modelli'>): ModelloChatDto | undefined {
  return info.modelli.find((m) => m.id === info.modello && m.valore !== 'default') ?? info.modelli.find((m) => m.id === info.modello);
}

/** I livelli di effort fra cui scegliere: quelli del modello in uso. */
export function livelliEffort(info: Pick<InfoChatDto, 'modello' | 'modelli'>): readonly string[] {
  return modelloInUso(info)?.effort ?? [];
}

/** Le modalità dei permessi fra cui scegliere: «auto» solo se il modello la regge; quella in uso c'è sempre, anche se non si può scegliere di nuovo. */
export function modalitaOfferte(info: Pick<InfoChatDto, 'modello' | 'modelli' | 'modalita'>, tutte: readonly string[]): string[] {
  const auto = modelloInUso(info)?.auto === true;
  const lista = tutte.filter((m) => m !== 'auto' || auto || info.modalita === 'auto');
  return info.modalita && !lista.includes(info.modalita) ? [...lista, info.modalita] : lista;
}

/**
 * Ciò che risponde un comando di Claude Code è a volte Markdown (/context: titoli e tabelle), più spesso testo da terminale
 * (/config: una riga per impostazione, rientri allineati): quello va mostrato com'è, a capo e spazi compresi, non come un paragrafo solo.
 */
export function rispostaInMarkdown(testo: string): boolean {
  return /^#{1,6} \S|^\s*\|.*\|\s*$|```|\*\*\S/m.test(testo);
}
