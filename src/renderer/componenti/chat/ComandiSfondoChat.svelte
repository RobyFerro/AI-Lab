<script lang="ts">
  import type { ComandoSfondoChatDto } from '../../../presentation/contracts/api';
  import { ui } from '../../stato.svelte';
  import { trascorso } from '../../formati';
  import { t } from '../../i18n.svelte';
  import Icona from '../Icona.svelte';

  /**
   * I comandi di shell che Claude ha lasciato in background (un server, una build che osserva i file):
   * che cosa sono, da quanto girano, che cosa stanno scrivendo, e il tasto per fermarne uno senza fermare il resto.
   */
  let { idSessione, comandi, chiudi, incassato = false }: {
    idSessione: string; comandi: readonly ComandoSfondoChatDto[]; chiudi?: () => void;
    /** Dentro il pannello di destra: senza cornice né testata (la dà il pannello). */
    incassato?: boolean;
  } = $props();

  /** Il comando di cui si guarda l'uscita; se ne guarda uno per volta. */
  let aperto = $state('');
  /** undefined: non ancora letta; null: non c'è più. */
  let uscita = $state<string | null | undefined>(undefined);
  let riquadro = $state<HTMLPreElement>();

  // L'uscita di un comando che gira cambia: si rilegge ogni tanto finché la si guarda, restando in fondo se lì si era.
  $effect(() => {
    const id = aperto;
    if (!id) return;
    let vivo = true;
    const leggi = async () => {
      const u = await window.ade.chat.uscitaComando(idSessione, id);
      if (!vivo) return;
      const el = riquadro;
      const inFondo = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 24;
      // Molti comandi cominciano con una riga vuota: non la si mostra.
      uscita = u?.replace(/^(\s*\n)+/, '') ?? u;
      if (inFondo) queueMicrotask(() => { if (riquadro) riquadro.scrollTop = riquadro.scrollHeight; });
    };
    void leggi();
    const tic = setInterval(() => void leggi(), 2000);
    return () => { vivo = false; clearInterval(tic); };
  });
  // Il comando che si guardava è finito: il suo posto nell'elenco non c'è più.
  $effect(() => { if (aperto && !comandi.some((c) => c.id === aperto)) aperto = ''; });

  function guarda(id: string) {
    uscita = undefined;
    aperto = aperto === id ? '' : id;
  }
  const nome = (c: ComandoSfondoChatDto) => c.descrizione || c.comando || c.id;
  const daQuanto = (c: ComandoSfondoChatDto) => (ui.adesso - Date.parse(c.avviatoIl) < 60000 ? t('chat:sfondo.appena') : t('chat:sfondo.da', { tempo: trascorso(c.avviatoIl, ui.adesso) }));
</script>

<section class="sfondo" class:incassato aria-label={t('chat:sfondo.titolo')}>
  {#if !incassato}
  <header>
    <h3>{t('chat:sfondo.titolo')}</h3>
    <button class="chiudi" aria-label={t('chat:sfondo.chiudi')} title={t('chat:sfondo.chiudi')} onclick={chiudi}><Icona nome="chiudi" dim={12} /></button>
  </header>
  {/if}
  <ul>
    {#each comandi as c (c.id)}
      <li>
        <div class="capo">
          <span class="punto" aria-hidden="true"></span>
          <span class="chi">
            <span class="nome">{nome(c)}</span>
            {#if c.comando && c.comando !== nome(c)}<code class="riga-comando" title={c.comando}>{c.comando}</code>{/if}
          </span>
          {#if c.avviatoIl}<span class="da secondario">{daQuanto(c)}</span>{/if}
          <button class="azione" aria-expanded={aperto === c.id} onclick={() => guarda(c.id)}>{aperto === c.id ? t('chat:sfondo.nascondiUscita') : t('chat:sfondo.mostraUscita')}</button>
          <button class="azione ferma" aria-label={t('chat:sfondo.fermaAiuto', { nome: nome(c) })} title={t('chat:sfondo.fermaAiuto', { nome: nome(c) })} onclick={() => window.ade.chat.fermaComando(idSessione, c.id)}>{t('chat:sfondo.ferma')}</button>
        </div>
        {#if aperto === c.id}
          {#if uscita === undefined}<p class="vuoto secondario">{t('chat:sfondo.leggo')}</p>
          {:else if uscita === null}<p class="vuoto secondario">{t('chat:sfondo.persa')}</p>
          {:else if !uscita.trim()}<p class="vuoto secondario">{t('chat:sfondo.nessunaUscita')}</p>
          {:else}<!-- svelte-ignore a11y_no_noninteractive_tabindex --><pre bind:this={riquadro} tabindex="0" aria-label={t('chat:sfondo.uscitaDi', { nome: nome(c) })}>{uscita}</pre>{/if}
        {/if}
      </li>
    {/each}
  </ul>
</section>

<style>
  .sfondo { border: 1px solid var(--line); border-radius: 12px; background: var(--panel); overflow: hidden; }
  .sfondo.incassato { border-radius: 6px; background: var(--bg); }
  .incassato ul { padding: 0; }
  .incassato li { padding: 8px 10px; }
  .incassato pre { margin: 0; }
  header { display: flex; align-items: center; gap: 8px; padding: 8px 8px 6px 14px; }
  h3 { flex: 1; margin: 0; font-size: 12px; font-weight: 600; color: var(--text2); }
  .chiudi { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--text2); cursor: pointer; }
  .chiudi:hover { background: var(--hover); color: var(--text); }
  ul { display: grid; margin: 0; padding: 0 0 6px; list-style: none; max-height: 46vh; overflow: auto; }
  li { display: grid; gap: 6px; padding: 6px 8px 6px 14px; }
  li + li { border-top: 1px solid var(--line); }
  /* Stretto (il pannello di destra) i tasti vanno sotto il nome invece di spingerlo fuori. */
  .capo { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-width: 0; }
  .punto { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--claude); animation: pulsa 1.2s ease-in-out infinite; }
  @keyframes pulsa { 50% { opacity: .3; } }
  @media (prefers-reduced-motion: reduce) { .punto { animation: none; } }
  .chi { flex: 1 1 140px; display: grid; min-width: 0; }
  .nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .riga-comando { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 11.5px/16px var(--mono); color: var(--text2); }
  .da { flex: none; font-size: 12px; font-variant-numeric: tabular-nums; }
  .azione { flex: none; height: 24px; padding: 0 9px; border: 1px solid var(--ctl); border-radius: 6px; background: transparent; font-size: 12px; cursor: pointer; }
  .azione:hover { background: var(--hover); }
  .azione.ferma:hover { border-color: var(--red); color: var(--red); }
  pre { margin: 0 6px 4px 17px; padding: 7px 10px; max-height: 220px; overflow: auto; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font: 12px/18px var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
  .vuoto { margin: 0 0 4px 17px; font-size: 12px; }
</style>
