import { locale, t } from './i18n.svelte';

// Numeri e tempi nella lingua in uso: separatori da Intl, «k» e «M» per i token.
const numero = (n: number, d: number) => new Intl.NumberFormat(locale(), { minimumFractionDigits: 0, maximumFractionDigits: d }).format(Number(n.toFixed(d)));

export function token(n: number | null | undefined): string {
  if (n == null) return t('formati.nonDisponibile');
  if (n >= 1e6) return numero(n / 1e6, 2) + ' M';
  if (n >= 1000) return numero(n / 1000, 1) + ' k';
  return String(n);
}

export function minuti(m: number): string {
  if (m < 1) return t('formati.minuti', { m: 0 });
  return m >= 60 ? t('formati.oreMinuti', { h: Math.floor(m / 60), m: m % 60 }) : t('formati.minuti', { m });
}

/** Tempo trascorso, compatto per l'albero: «2 min», «1 h». */
export function trascorso(iso: string, adesso: number): string {
  const m = Math.max(0, Math.floor((adesso - Date.parse(iso)) / 60000));
  if (m < 1) return t('formati.ora');
  if (m < 60) return t('formati.minuti', { m });
  const h = Math.floor(m / 60);
  return h < 24 ? t('formati.ore', { h }) : t('formati.giorni', { g: Math.floor(h / 24) });
}

/** Quando: l'ora se è oggi, «ieri», altrimenti giorno e mese. */
export function quando(iso: string, adesso: number): string {
  const d = new Date(iso), oggi = new Date(adesso);
  if (Number.isNaN(d.getTime())) return '';
  const g = (x: Date) => x.getFullYear() * 10000 + x.getMonth() * 100 + x.getDate();
  if (g(d) === g(oggi)) return orario(iso);
  const ieri = new Date(adesso - 86400000);
  if (g(d) === g(ieri)) return t('formati.ieri');
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}

export function orario(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
}

/** Una scadenza: l'ora se cade oggi, altrimenti giorno, mese e ora. */
export function scadenza(iso: string, adesso: number): string {
  const d = new Date(iso), oggi = new Date(adesso);
  if (Number.isNaN(d.getTime())) return '';
  const stessoGiorno = d.getFullYear() === oggi.getFullYear() && d.getMonth() === oggi.getMonth() && d.getDate() === oggi.getDate();
  return stessoGiorno ? orario(iso) : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) + ', ' + orario(iso);
}

export function giornoLocale(adesso = Date.now()): string {
  const d = new Date(adesso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function percento(parte: number, tutto: number): number {
  return tutto > 0 ? Math.min(100, Math.round((parte / tutto) * 100)) : 0;
}
