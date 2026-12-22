<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { VoceChatDto } from '../../../presentation/contracts/api';
  import type { Lavoro } from '../../chatTurni';
  import { t } from '../../i18n.svelte';
  import Icona from '../Icona.svelte';

  /** I passaggi di Claude raccolti in una riga: quanti e di che genere, e quello in corso. Aperta, li mostra uno per uno. */
  let { lavoro, passo, breve }: { lavoro: Lavoro; /** Come si disegna un passaggio. */ passo: Snippet<[VoceChatDto]>; /** Un percorso detto dalla cartella della sessione. */ breve: (testo: string) => string } = $props();
  let aperto = $state(false);
  const sunto = $derived(lavoro.conti.map((c) => t('chat:lavoro.' + c.categoria, { count: c.n })).join(', '));
  // Un passaggio solo, o quello in corso, si può dire per intero: a cosa serve se Claude l'ha scritto, altrimenti su cosa lavora.
  const solo = $derived(lavoro.adesso ?? (lavoro.passi.length === 1 ? lavoro.passi[0] : undefined));
  const cosa = $derived(!solo ? '' : solo.dettaglio.tipo === 'comando' && solo.dettaglio.descrizione ? solo.dettaglio.descrizione : breve(solo.sintesi));
</script>

<div class="lavoro">
  <button class="testa" aria-expanded={aperto} title={t('chat:lavoro.aiuto')} onclick={() => (aperto = !aperto)}>
    {#if lavoro.adesso}<span class="vivo" aria-hidden="true"></span>{:else}<span class="verso" class:giu={aperto} aria-hidden="true"><Icona nome="freccia" dim={12} /></span>{/if}
    {#if lavoro.adesso}<span class="adesso">{lavoro.adesso.nome}</span>{:else}<span class="sunto">{sunto}</span>{/if}
    {#if cosa}<span class="cosa">{cosa}</span>{/if}
    {#if lavoro.errori}<span class="errori">{t('chat:lavoro.errori', { count: lavoro.errori })}</span>{/if}
  </button>
  {#if aperto}<div class="passi">{#each lavoro.passi as p (p.id)}{@render passo(p)}{/each}</div>{/if}
</div>

<style>
  .lavoro { min-width: 0; }
  .testa { display: flex; align-items: center; gap: 8px; max-width: calc(100% + 6px); min-height: 26px; margin-left: -6px; padding: 2px 6px; border: 0; border-radius: 4px; background: none; color: var(--text2); text-align: left; cursor: pointer; }
  .testa:hover { background: var(--hover); color: var(--text); }
  .verso { display: grid; flex: none; transform: rotate(-90deg); }
  .verso.giu { transform: none; }
  .vivo { flex: none; width: 7px; height: 7px; margin: 0 3px 0 2px; border-radius: 50%; background: var(--claude); animation: pulsa 1.2s ease-in-out infinite; }
  @keyframes pulsa { 50% { opacity: .3; } }
  @media (prefers-reduced-motion: reduce) { .vivo { animation: none; } }
  .sunto, .adesso, .errori { flex: none; }
  .adesso { color: var(--text); font-weight: 500; }
  .cosa { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .errori { color: var(--red); font-size: 12px; }
  .passi { display: flex; flex-direction: column; gap: 8px; margin: 6px 0 2px; padding-left: 14px; border-left: 1px solid var(--line); }
</style>
