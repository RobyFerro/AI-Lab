import { describe, expect, it } from 'vitest';
import { differenza, leggiPasso, parole, usaRef } from '../../../src/presentation/browser/Passi';
import { eLocale, eSegreto, rischioDi, type InfoBersaglio } from '../../../src/presentation/browser/Rischio';

const info = (x: Partial<InfoBersaglio>): InfoBersaglio => ({ ruolo: 'button', nome: '', tag: 'button', tipo: 'button', autocomplete: '', inModulo: false, invioModulo: '', moduloConPassword: false, multiriga: false, host: 'example.com', ...x });

describe('Passi di browser_act', () => {
  it('Legge i comandi con ref, coordinate e testo fra virgolette', () => {
    expect(leggiPasso('click ref_12')).toEqual({ verbo: 'click', bersaglio: { ref: 'ref_12' }, volte: 1, tasto: 'left' });
    expect(leggiPasso('click 340,120 right x2')).toEqual({ verbo: 'click', bersaglio: { x: 340, y: 120 }, volte: 2, tasto: 'right' });
    expect(leggiPasso('type ref_7 "Jev \\"il\\" primo\\n"')).toEqual({ verbo: 'type', bersaglio: { ref: 'ref_7' }, testo: 'Jev "il" primo\n' });
    expect(leggiPasso('type "ciao"')).toEqual({ verbo: 'type', testo: 'ciao' });
    expect(leggiPasso('press ctrl+a')).toEqual({ verbo: 'press', tasti: 'ctrl+a', volte: 1 });
    expect(leggiPasso('press "shift+Tab Tab" x3')).toEqual({ verbo: 'press', tasti: 'shift+Tab Tab', volte: 3 });
    expect(leggiPasso('select ref_3 "Italia"')).toEqual({ verbo: 'select', ref: 'ref_3', valore: 'Italia' });
    expect(leggiPasso('scroll down 5 ref_9')).toEqual({ verbo: 'scroll', direzione: 'down', quanto: 5, bersaglio: { ref: 'ref_9' } });
    expect(leggiPasso('scroll up')).toEqual({ verbo: 'scroll', direzione: 'up', quanto: 3 });
    expect(leggiPasso('wait 99999')).toEqual({ verbo: 'wait', ms: 5000 });
    expect(leggiPasso('wait_for "Risultati"')).toEqual({ verbo: 'wait_for', testo: 'Risultati', ms: 15000 });
    expect(leggiPasso('navigate https://example.com')).toEqual({ verbo: 'navigate', url: 'https://example.com' });
  });
  it('Rifiuta le righe che non capisce, senza indovinare', () => {
    for (const r of ['', 'click', 'click Cerca', 'type ref_1', 'select 10,10 "x"', 'scroll sideways', 'wait due', 'fly ref_1', 'type "aperta', 'press x3']) expect(leggiPasso(r)).toHaveProperty('errore');
    expect(parole('a "b c" d')).toEqual(['a', 'b c', 'd']);
  });
  it('Sa quali passi usano un ref (da non eseguire dopo un cambio di pagina)', () => {
    expect(usaRef(leggiPasso('click ref_1') as never)).toBe(true);
    expect(usaRef(leggiPasso('check ref_1') as never)).toBe(true);
    expect(usaRef(leggiPasso('click 10,10') as never)).toBe(false);
    expect(usaRef(leggiPasso('wait_for "x"') as never)).toBe(false);
  });
});

describe('Cosa è cambiato dopo i passi', () => {
  const i = (url: string, righe: string[]) => ({ url, titolo: 'T', righe });
  it('Pagina nuova: tutti gli elementi; stessa pagina: solo i nuovi o cambiati', () => {
    expect(differenza(i('a', ['x']), i('b', ['y', 'z']))).toContain('(new page)\nInteractive elements:\ny\nz');
    const d = differenza(i('a', ['button "A" [ref_1]', 'textbox "Q" [ref_2]']), i('a', ['button "A" [ref_1]', 'textbox "Q" [ref_2] value="Jev"', 'link "R" [ref_3]']));
    expect(d).toContain('(same page)');
    expect(d).toContain('textbox "Q" [ref_2] value="Jev"\nlink "R" [ref_3]');
    expect(d).toContain('1 element(s) gone or changed.');
    expect(differenza(i('a', ['x']), i('a', ['x']))).toContain('No change');
    expect(differenza(i('a', []), null)).toContain('read_page');
  });
  it('Dice anche cosa si legge: l inizio di una pagina nuova, e il testo comparso sulla stessa', () => {
    const con = (url: string, righe: string[], testo: string) => ({ ...i(url, righe), testo });
    const nuova = differenza(con('a', ['x'], 'vecchio'), con('b', ['y'], 'Iscrizione confermata\nCodice: BDC-1'));
    expect(nuova).toContain('(new page)\nText:\nIscrizione confermata\nCodice: BDC-1\nInteractive elements:\ny');
    expect(differenza(con('a', [], ''), con('b', [], 'x'.repeat(2000)))).toContain('[cut: get_page_text has the rest]');
    const stessa = differenza(con('a', ['x'], 'Modulo\nNome'), con('a', ['x'], 'Modulo\nNome\nDevi accettare il regolamento.'));
    expect(stessa).toContain('No change in the interactive elements.\nNew text on the page:\nDevi accettare il regolamento.');
    expect(differenza(con('a', ['x'], 'Modulo'), con('a', ['x'], 'Modulo'))).not.toContain('New text');
    // Senza il testo di prima non si può dire cosa è comparso: meglio tacere che elencare tutta la pagina.
    expect(differenza(i('a', ['x']), con('a', ['x'], 'Modulo'))).not.toContain('New text');
  });
});

describe('Cancello del browser', () => {
  it('Chiede prima di inviare, cancellare, pagare, uscire, in più lingue', () => {
    expect(rischioDi('click', info({ nome: 'Invia' }))?.rischio).toBe('invio');
    expect(rischioDi('click', info({ nome: 'Send now' }))?.rischio).toBe('invio');
    expect(rischioDi('click', info({ ruolo: 'link', tag: 'a', nome: 'Elimina definitivamente' }))?.rischio).toBe('eliminazione');
    expect(rischioDi('click', info({ nome: 'Löschen' }))?.rischio).toBe('eliminazione');
    expect(rischioDi('click', info({ nome: 'Acquista ora' }))?.rischio).toBe('pagamento');
    expect(rischioDi('click', info({ nome: 'Place order' }))?.rischio).toBe('pagamento');
    expect(rischioDi('click', info({ ruolo: 'menuitem', tag: 'div', nome: 'Sign out' }))?.rischio).toBe('account');
  });
  it('Lascia passare i pulsanti innocui e le parole che si somigliano', () => {
    for (const nome of ['Cerca', 'Search', 'Ordina per data', 'Posts', 'Sender settings', 'Annulla', 'Cancel', 'Remote', 'Paging', 'Next']) expect(rischioDi('click', info({ nome }))).toBeNull();
    expect(rischioDi('click', info({ ruolo: 'heading', tag: 'h2', tipo: '', nome: 'Delete your data' }))).toBeNull();
  });
  it('Invio in un campo vale come premere il pulsante del modulo', () => {
    expect(rischioDi('enter', info({ ruolo: 'textbox', tag: 'input', tipo: 'text', inModulo: true, invioModulo: 'Invia messaggio' }))?.rischio).toBe('invio');
    expect(rischioDi('enter', info({ ruolo: 'searchbox', tag: 'input', tipo: 'search', inModulo: true, invioModulo: 'Cerca' }))).toBeNull();
    expect(rischioDi('enter', info({ ruolo: 'textbox', tag: 'textarea', inModulo: true, invioModulo: 'Invia', multiriga: true }))).toBeNull();
    expect(rischioDi('enter', info({ ruolo: 'textbox', tag: 'input', tipo: 'text', inModulo: true, moduloConPassword: true }))?.rischio).toBe('credenziali');
  });
  it('Le credenziali: scrivere in un campo password e inviare un modulo di accesso', () => {
    expect(rischioDi('type', info({ ruolo: 'textbox', tag: 'input', tipo: 'password' }))?.rischio).toBe('credenziali');
    expect(rischioDi('type', info({ ruolo: 'textbox', tag: 'input', tipo: 'text', autocomplete: 'one-time-code' }))?.rischio).toBe('credenziali');
    expect(rischioDi('type', info({ ruolo: 'textbox', tag: 'input', tipo: 'text' }))).toBeNull();
    expect(rischioDi('click', info({ nome: 'Accedi', tipo: 'submit', inModulo: true, moduloConPassword: true }))?.rischio).toBe('credenziali');
    expect(rischioDi('click', info({ nome: 'Mostra', tipo: 'button', inModulo: true, moduloConPassword: true }))).toBeNull();
    expect(eSegreto({ tipo: 'text', autocomplete: 'username current-password' })).toBe(true);
    expect(eSegreto({ tipo: 'text', autocomplete: 'username' })).toBe(false);
  });
  it('Sulle pagine del computer stesso (server di sviluppo) non chiede', () => {
    for (const host of ['localhost', 'app.localhost', '127.0.0.1', '[::1]']) expect(eLocale(host)).toBe(true);
    expect(eLocale('localhost.example.com')).toBe(false);
    expect(rischioDi('click', info({ nome: 'Delete', host: 'localhost' }))).toBeNull();
  });
});
