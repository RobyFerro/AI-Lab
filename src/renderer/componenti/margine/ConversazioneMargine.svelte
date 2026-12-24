<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { ChatMargineDto, DomandaMargineDto, SessioneDto } from '../../../presentation/contracts/api';
  import { t } from '../../i18n.svelte';
  import { erroreMargine, prendiFuoco, togliDallaFila } from '../../margine.svelte';
  import { copiaTesto } from '../../menuContesto.svelte';
  import { ui } from '../../stato.svelte';
  import Icona from '../Icona.svelte';
  import TestoChat from '../chat/TestoChat.svelte';

  /** Le domande di una chat a margine e le loro risposte, con l'aspetto della conversazione. */
  let { sessione, chat, attiva }: { sessione: SessioneDto; chat: ChatMargineDto; /** La sessione può ancora rispondere. */ attiva: boolean } = $props();
  let corpo = $state<HTMLDivElement>();
  let copiata = $state('');
  /** Si sta guardando la fine: una risposta che arriva si porta in vista, altrimenti si lascia leggere. */
  let inFondo = true;

  /** L'ultimo scambio in vista; se è più alto del pannello, dal suo inizio. */
  function inVista() {
    const ultimo = corpo?.lastElementChild as HTMLElement | null | undefined;
    if (corpo && ultimo) corpo.scrollTop = Math.min(corpo.scrollHeight - corpo.clientHeight, ultimo.offsetTop - 12);
  }
  // A ogni cambiamento la chat è un oggetto nuovo: gli effetti guardano questi due valori, che cambiano solo quando serve.
  const quante = $derived(chat.domande.length);
  const statoUltima = $derived(chat.domande.at(-1)?.stato);
  $effect(() => { void quante; inFondo = true; void tick().then(inVista); });
  $effect(() => { void statoUltima; if (inFondo) void tick().then(inVista); });
  // Se la sessione sta in una finestra sua, la si guarda là: qui la risposta resta da leggere.
  $effect(() => { if (chat.daLeggere && !ui.staccate[sessione.id]) window.ade.margine.letta(sessione.id, chat.id); });
  // A sessione ferma non c'è un campo in cui scrivere: il fuoco va alla conversazione, che così scorre con le frecce.
  onMount(() => { if (!attiva && prendiFuoco()) corpo?.focus(); });

  let poi: ReturnType<typeof setTimeout> | undefined;
  function copia(d: DomandaMargineDto) {
    copiaTesto(d.risposta);
    copiata = d.id;
    clearTimeout(poi);
    poi = setTimeout(() => (copiata = ''), 1500);
  }
</script>

{#snippet riprova(d: DomandaMargineDto)}
  {#if attiva}<button class="azione" onclick={() => window.ade.margine.riprova(sessione.id, chat.id, d.id)}>{t('chat:margine.riprova')}</button>{/if}
{/snippet}

<div class="corpo" tabindex="-1" bind:this={corpo} onscroll={() => { if (corpo) inFondo = corpo.scrollHeight - corpo.scrollTop - corpo.clientHeight < 40; }}>
  {#each chat.domande as d (d.id)}
    <div class="scambio">
      <div class="domanda">{d.domanda}</div>
      {#if d.stato === 'attesa'}
        <p class="stato" role="status"><span class="punto" aria-hidden="true"></span>{t('chat:margine.attesa')}</p>
      {:else if d.stato === 'in-fila'}
        <p class="stato" title={t('chat:margine.inFilaAiuto')}><span class="punto fermo" aria-hidden="true"></span>{t('chat:margine.inFila')}<button class="azione" onclick={() => togliDallaFila(sessione.id, chat, d.id)}>{t('chat:margine.togliDallaFila')}</button></p>
      {:else if d.stato === 'errore'}
        <p class="stato errore" role="alert"><span>{erroreMargine(d)}</span>{@render riprova(d)}</p>
      {:else if d.sintetica}
        <p class="stato errore" role="alert"><span>{erroreMargine(d)}</span>{@render riprova(d)}</p>
        {#if d.risposta}<p class="stato">{d.risposta}</p>{/if}
      {:else}
        <div class="risposta">
          <TestoChat testo={d.risposta} {sessione} />
          <button class="icona copia" aria-label={copiata === d.id ? t('chat:margine.copiata') : t('chat:margine.copia')} title={t('chat:margine.copia')} onclick={() => copia(d)}><Icona nome={copiata === d.id ? 'spunta' : 'copia'} dim={14} /></button>
        </div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .corpo { outline: none; position: relative; flex: 1; min-height: 0; overflow: auto; padding: 12px 12px 4px; display: flex; flex-direction: column; gap: 18px; }
  .scambio { flex: none; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .domanda { align-self: flex-end; max-width: 92%; padding: 7px 12px; border-radius: 8px; background: var(--panel); line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
  .risposta { min-width: 0; }
  .stato { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 0; color: var(--text2); font-size: 12px; overflow-wrap: anywhere; }
  .stato > span:not(.punto) { min-width: 0; }
  .errore { color: var(--red); }
  .punto { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--claude); animation: pulsa 1.2s ease-in-out infinite; }
  .punto.fermo { border: 1.5px solid var(--text2); background: none; animation: none; }
  @keyframes pulsa { 50% { opacity: .3; } }
  @media (prefers-reduced-motion: reduce) { .punto { animation: none; } }
  .azione { height: 22px; padding: 0 8px; border: 1px solid var(--ctl); border-radius: 6px; background: transparent; color: var(--text); font-size: 12px; cursor: pointer; }
  .azione:hover { background: var(--hover); }
  .copia { width: 24px; height: 24px; margin: 2px 0 0 -5px; }
</style>
