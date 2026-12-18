// Il bundler (Vite/Vitest) risolve import.meta.glob a tempo di build: qui basta la firma.
interface ImportMeta {
  glob<T>(pattern: string, opzioni: { eager: true; import?: string }): Record<string, T>;
}
