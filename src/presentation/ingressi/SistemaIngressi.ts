import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { extname, isAbsolute, join, resolve } from 'node:path';
import { Canali, type ComandoFinestra } from '../contracts/api';
import { t } from '../lingua/i18n';

// Immagini incollate nel terminale: l'agente le riceve come percorso di un file, come quando lo si trascina.
const ESTENSIONI: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const MASSIMO_IMMAGINE = 20 * 1024 * 1024;
const ID_SESSIONE = /^[A-Za-z0-9-]{1,80}$/;
const TIPI_ANTEPRIMA: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp', '.svg': 'image/svg+xml' };
const VITA_IMMAGINI = 7 * 24 * 3600 * 1000;
const cartellaImmagini = () => join(app.getPath('temp'), 'ailab-immagini');

/** All'avvio toglie le immagini incollate più vecchie di una settimana. */
async function pulisciImmagini(): Promise<void> {
  const cartella = cartellaImmagini();
  const nomi = await readdir(cartella).catch(() => [] as string[]);
  const limite = Date.now() - VITA_IMMAGINI;
  for (const n of nomi) {
    const p = join(cartella, n);
    const s = await stat(p).catch(() => null);
    if (s?.isFile() && s.mtimeMs < limite) await unlink(p).catch(() => {});
  }
}

/** Finestre del sistema operativo: non sono casi d'uso, non toccano dati. */
/** confermaChiusura: la chiusura della finestra è confermata (della principale: di tutto AI Lab). nonSalvati: per finestra, dall'id di chi lo dice. */
export function registraIngressiSistema(confermaChiusura: (f: BrowserWindow) => void, nonSalvati: (idMittente: number, quanti: number) => void, finestre: { stacca(idSessione: string): void; riporta(idSessione: string): void }): void {
  ipcMain.on(Canali.finestraNonSalvati, (e, quanti: unknown) => nonSalvati(e.sender.id, typeof quanti === 'number' && quanti > 0 ? Math.floor(quanti) : 0));
  ipcMain.on(Canali.finestraStacca, (_e, id: unknown) => { if (typeof id === 'string' && ID_SESSIONE.test(id)) finestre.stacca(id); });
  ipcMain.on(Canali.finestraRiporta, (_e, id: unknown) => { if (typeof id === 'string' && ID_SESSIONE.test(id)) finestre.riporta(id); });
  ipcMain.handle(Canali.sistemaScegliCartella, async (e, titolo: unknown) => {
    const finestra = BrowserWindow.fromWebContents(e.sender);
    const opzioni = { title: typeof titolo === 'string' && titolo ? titolo.slice(0, 120) : t('sistema.scegliCartella'), properties: ['openDirectory' as const] };
    const r = finestra ? await dialog.showOpenDialog(finestra, opzioni) : await dialog.showOpenDialog(opzioni);
    return r.canceled ? null : (r.filePaths[0] ?? null);
  });
  ipcMain.handle(Canali.sistemaScegliProgramma, async (e, titolo: unknown) => {
    const finestra = BrowserWindow.fromWebContents(e.sender);
    const opzioni = { title: typeof titolo === 'string' ? titolo.slice(0, 120) : t('sistema.scegliProgramma'), properties: ['openFile' as const], filters: [{ name: t('sistema.programmi'), extensions: ['exe', 'cmd', 'bat', 'com'] }] };
    const r = finestra ? await dialog.showOpenDialog(finestra, opzioni) : await dialog.showOpenDialog(opzioni);
    return r.canceled ? null : (r.filePaths[0] ?? null);
  });
  ipcMain.handle(Canali.sistemaVersione, () => app.getVersion());
  ipcMain.handle(Canali.sistemaSalvaImmagine, async (_e, dati: unknown, tipo: unknown) => {
    const estensione = typeof tipo === 'string' ? ESTENSIONI[tipo] : undefined;
    if (!estensione || !(dati instanceof Uint8Array) || dati.byteLength === 0 || dati.byteLength > MASSIMO_IMMAGINE) return null;
    const cartella = cartellaImmagini();
    await mkdir(cartella, { recursive: true });
    const percorso = join(cartella, `incollata-${new Date().toISOString().replace(/[:.]/g, '-')}.${estensione}`);
    await writeFile(percorso, dati);
    return percorso;
  });
  // Anteprima delle immagini citate nel terminale: solo file con estensione d'immagine, mai altro.
  ipcMain.handle(Canali.sistemaLeggiImmagine, async (_e, percorso: unknown, cartella: unknown) => {
    if (typeof percorso !== 'string' || percorso.length > 1000) return null;
    const pulito = percorso.replace(/^["']|["']$/g, '');
    const completo = isAbsolute(pulito) ? pulito : typeof cartella === 'string' && cartella ? resolve(cartella, pulito) : null;
    const tipo = completo ? TIPI_ANTEPRIMA[extname(completo).toLowerCase()] : undefined;
    if (!completo || !tipo) return null;
    const s = await stat(completo).catch(() => null);
    if (!s?.isFile() || s.size > MASSIMO_IMMAGINE) return null;
    const dati = await readFile(completo);
    return { url: `data:${tipo};base64,${dati.toString('base64')}`, percorso: completo };
  });
  void pulisciImmagini();
  ipcMain.on(Canali.finestraFuoco, (e) => { if (!e.sender.isFocused()) e.sender.focus(); });
  ipcMain.on(Canali.finestraComando, (e, comando: ComandoFinestra) => {
    const f = BrowserWindow.fromWebContents(e.sender);
    if (!f) return;
    if (comando === 'minimizza') f.minimize();
    else if (comando === 'massimizza') { if (f.isMaximized()) f.unmaximize(); else f.maximize(); }
    else if (comando === 'chiudi') f.close();
    else if (comando === 'chiudi-confermato') { confermaChiusura(f); f.close(); }
  });
}
