// Numeri e tempi scritti come nel prototipo: separatori italiani, «k» e «M» per i token.
const it = (n: number, d: number) => {
  const [a, b] = n.toFixed(d).split('.');
  return a!.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (b ? ',' + b : '');
};

export function token(n: number | null | undefined): string {
  if (n == null) return 'non disponibile';
  if (n >= 1e6) return it(n / 1e6, 2) + ' M';
  if (n >= 1000) return it(n / 1000, 1) + ' k';
  return String(n);
}

export function minuti(m: number): string {
  if (m < 1) return '0 min';
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}

/** Tempo trascorso, compatto per l'albero: «2 min», «1 h». */
export function trascorso(iso: string, adesso: number): string {
  const m = Math.max(0, Math.floor((adesso - Date.parse(iso)) / 60000));
  if (m < 1) return 'ora';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} g`;
}

/** Quando: l'ora se è oggi, «ieri», altrimenti giorno e mese. */
export function quando(iso: string, adesso: number): string {
  const d = new Date(iso), oggi = new Date(adesso);
  if (Number.isNaN(d.getTime())) return '';
  const g = (x: Date) => x.getFullYear() * 10000 + x.getMonth() * 100 + x.getDate();
  if (g(d) === g(oggi)) return orario(iso);
  const ieri = new Date(adesso - 86400000);
  if (g(d) === g(ieri)) return 'ieri';
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}

export function orario(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

export function giornoLocale(adesso = Date.now()): string {
  const d = new Date(adesso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function percento(parte: number, tutto: number): number {
  return tutto > 0 ? Math.min(100, Math.round((parte / tutto) * 100)) : 0;
}
