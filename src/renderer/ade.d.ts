import type { AdeApi } from '../presentation/contracts/api';

declare global {
  interface Window { ade: AdeApi; }
}
export {};
