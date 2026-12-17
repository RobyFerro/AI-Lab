export interface IOrologio { adesso(): string; }
export interface IGeneratoreId { nuovo(): string; }
export interface ILog { info(messaggio: string, dati?: Record<string, unknown>): void; }
