/**
 * Il cancello del browser: quali gesti dell'agente chiedono prima il consenso della persona
 * (inviare, cancellare, pagare, credenziali, account), come in Freefall. Funzioni pure.
 */
export type Rischio = 'invio' | 'eliminazione' | 'pagamento' | 'credenziali' | 'account';
export type Gesto = 'click' | 'type' | 'enter';

/** Ciò che la pagina dice dell'elemento su cui l'agente sta per agire. */
export interface InfoBersaglio {
  readonly ruolo: string;
  readonly nome: string;
  readonly tag: string;
  /** type dell'input o del button (password, submit, button…), vuoto per gli altri elementi. */
  readonly tipo: string;
  readonly autocomplete: string;
  /** Sta dentro un modulo. */
  readonly inModulo: boolean;
  /** Il nome del pulsante che invia quel modulo (vuoto se non c'è). */
  readonly invioModulo: string;
  /** Il modulo ha un campo password: inviarlo è un accesso. */
  readonly moduloConPassword: boolean;
  /** Un campo dove Invio va a capo e non invia (textarea, contenteditable). */
  readonly multiriga: boolean;
  readonly host: string;
}

const normale = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const parole = (l: readonly string[]) => new RegExp('(?:^|[^\\p{L}\\p{N}])(?:' + l.join('|') + ')(?=$|[^\\p{L}\\p{N}])', 'u');

const PAROLE: readonly (readonly [Rischio, RegExp])[] = [
  ['account', parole(['sign out', 'log out', 'logout', 'signout', 'esci', 'disconnetti', 'delete account', 'elimina account', 'change password', 'cambia password', 'se deconnecter', 'abmelden', 'cerrar sesion'])],
  ['pagamento', parole(['pay', 'pay now', 'buy', 'buy now', 'purchase', 'checkout', 'check out', 'place order', 'order now', 'submit order', 'complete order', 'confirm order', 'subscribe', 'donate',
    'paga', 'pagare', 'paga ora', 'acquista', 'acquista ora', 'compra', 'compra ora', 'conferma ordine', 'invia ordine', 'ordina ora', 'abbonati', 'dona',
    'payer', 'acheter', 'commander', 'bezahlen', 'kaufen', 'jetzt kaufen', 'bestellen', 'pagar', 'comprar'])],
  ['eliminazione', parole(['delete', 'remove', 'trash', 'erase', 'discard', 'empty trash', 'move to trash', 'destroy',
    'elimina', 'eliminare', 'cancella', 'cancellare', 'rimuovi', 'rimuovere', 'svuota', 'cestina', 'sposta nel cestino',
    'supprimer', 'effacer', 'loschen', 'entfernen', 'eliminar', 'borrar', 'quitar'])],
  ['invio', parole(['send', 'send now', 'submit', 'post', 'publish', 'tweet', 'reply all',
    'invia', 'inviare', 'invia ora', 'spedisci', 'pubblica', 'rispondi a tutti',
    'envoyer', 'publier', 'senden', 'absenden', 'veroffentlichen', 'enviar', 'publicar'])],
];

const AZIONABILI = new Set(['button', 'link', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'tab', 'switch']);
const ETICHETTE: Record<Rischio, string> = {
  invio: 'send or submit', eliminazione: 'delete', pagamento: 'pay or buy', credenziali: 'enter credentials', account: 'change the account',
};

/** Pagine sul computer stesso (il server di sviluppo dell'agente): lì i pulsanti sono prove, non azioni sul mondo. */
export function eLocale(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h.endsWith('.localhost') || h === '::1' || /^127\.\d+\.\d+\.\d+$/.test(h);
}

/** Un campo il cui valore non deve mai uscire, né verso l'agente né nel registro. */
export function eSegreto(b: { readonly tipo: string; readonly autocomplete: string }): boolean {
  return b.tipo === 'password' || /(?:^|\s)(?:current-password|new-password|one-time-code|cc-number|cc-csc)(?:$|\s)/.test(b.autocomplete.toLowerCase());
}

function daParole(testo: string): Rischio | null {
  const t = normale(testo);
  if (!t) return null;
  for (const [r, re] of PAROLE) if (re.test(t)) return r;
  return null;
}

/** null se il gesto può andare; altrimenti il rischio e la frase da mostrare alla persona. */
export interface RischioTrovato {
  readonly rischio: Rischio;
  /** Per l'agente, in inglese come gli strumenti. */
  readonly motivo: string;
  readonly gesto: Gesto;
  /** Il nome dell'elemento (o del pulsante che invia il modulo), per chi deve decidere. */
  readonly nome: string;
}

export function rischioDi(g: Gesto, b: InfoBersaglio): RischioTrovato | null {
  if (eLocale(b.host)) return null;
  const nome = b.nome.slice(0, 80);
  const esito = (rischio: Rischio, cosa: string, chi = nome) => ({ rischio, motivo: ETICHETTE[rischio] + ': ' + cosa, gesto: g, nome: chi });
  if (g === 'type') return eSegreto(b) ? esito('credenziali', 'type into ' + (b.tipo === 'password' ? 'a password field' : 'a protected field') + (nome ? ' "' + nome + '"' : '')) : null;
  if (g === 'enter') {
    if (b.multiriga || !b.inModulo) return null;
    if (b.moduloConPassword) return esito('credenziali', 'press Enter in a sign-in form');
    const r = daParole(b.invioModulo);
    return r ? esito(r, 'press Enter, which submits "' + b.invioModulo.slice(0, 80) + '"', b.invioModulo.slice(0, 80)) : null;
  }
  const pulsante = b.tag === 'button' || (b.tag === 'input' && ['submit', 'image', 'button'].includes(b.tipo));
  if (!AZIONABILI.has(b.ruolo) && !pulsante) return null;
  const r = daParole(b.nome);
  if (r) return esito(r, 'click "' + nome + '"');
  if (pulsante && b.inModulo && b.moduloConPassword && b.tipo === 'submit') return esito('credenziali', 'click "' + nome + '" in a sign-in form');
  return null;
}
