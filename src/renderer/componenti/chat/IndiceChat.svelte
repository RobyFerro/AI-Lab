<script lang="ts">
  import { t } from '../../i18n.svelte';

  /** Le tue richieste in un colpo d'occhio, accanto alla conversazione: un trattino per ognuna, e passandoci sopra il testo. Un clic ci porta lì. */
  let { richieste, corrente, vai }: { richieste: readonly { readonly id: string; readonly testo: string }[]; /** L'id del turno a schermo. */ corrente: string; vai: (id: string) => void } = $props();
  let elenco = $state<HTMLElement>();
  function mostraCorrente() { elenco?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }
</script>

<nav class="indice" style:--n={richieste.length} aria-label={t('chat:indice')} bind:this={elenco} onpointerenter={mostraCorrente}>
  {#each richieste as r (r.id)}
    <button aria-current={r.id === corrente ? 'true' : undefined} aria-label={r.testo} onclick={() => vai(r.id)}><span class="testo">{r.testo}</span><span class="tratto" aria-hidden="true"></span></button>
  {/each}
</nav>

<style>
  .indice { position: absolute; top: 48px; right: 16px; z-index: 5; display: flex; flex-direction: column; align-items: stretch; max-height: 60%; padding: 6px; border-radius: 8px; overflow: hidden; }
  button { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex: none; height: clamp(4px, calc(44vh / var(--n)), 18px); padding: 0 4px; border: 0; border-radius: 4px; background: none; color: var(--text2); font-size: 12px; cursor: pointer; }
  .tratto { flex: none; width: 14px; height: 2px; border-radius: 1px; background: var(--spento); }
  [aria-current] .tratto { width: 20px; background: var(--text); }
  .testo { display: none; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .indice:hover, .indice:focus-within { overflow: auto; background: var(--panel); box-shadow: var(--ombra); }
  .indice:hover button, .indice:focus-within button { height: 26px; }
  .indice:hover .testo, .indice:focus-within .testo { display: block; }
  button:hover, [aria-current] { color: var(--text); }
  button:hover { background: var(--hover); }
  button:focus-visible { outline-offset: -2px; }
</style>
