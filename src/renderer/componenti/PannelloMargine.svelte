<script lang="ts">
  import { tick } from 'svelte';
  import { misure } from '../misure.svelte';
  import Icona from './Icona.svelte';
  import TestoChat from './chat/TestoChat.svelte';
  import { eViva, inChat, ui } from '../stato.svelte';
  import { chiediAMargine, margine, riprovaAMargine, svuotaMargine, type VoceMargine } from '../margine.svelte';
  import { MARGINE_CHAT } from '../../presentation/contracts/api';
  import { t } from '../i18n.svelte';

  /**
   * Le domande a margine (/btw) della sessione che si sta guardando: Claude risponde guardando la conversazione, anche mentre lavora,
   * e né la domanda né la risposta entrano nella conversazione. Si fanno da qui o dalla chat con «/btw domanda».
   */
  const s = $derived(ui.sessioni.find((x) => x.id === ui.attiva));
  const attiva = $derived(!!s && inChat(s) && eViva(s));
  const voci = $derived(s ? margine.di[s.id] ?? [] : []);
  let testo = $state('');
  let elenco = $state<HTMLDivElement>();

  // Una domanda nuova (anche dalla chat) porta in fondo all'elenco.
  $effect(() => {
    void voci.length;
    void tick().then(() => elenco?.scrollTo({ top: elenco.scrollHeight }));
  });

  function chiedi() {
    if (!s || !attiva || !testo.trim()) return;
    chiediAMargine(s.id, testo);
    testo = '';
  }
  function tasti(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); chiedi(); }
  }
  function errore(v: VoceMargine): string {
    if (v.esito === 'occupato') return t('chat:margine.occupato');
    if (v.esito === 'tempo') return t('chat:margine.tempo');
    return v.motivo ? t('chat:margine.erroreMotivo', { motivo: v.motivo }) : t('chat:margine.errore');
  }
</script>

<aside data-pannello class="pannello" aria-label={t('chat:margine.etichetta')} style:width="{misure.destro}px">
  <header>
    <h2>{t('chat:margine.titolo')}</h2>
    {#if s}<span class="secondario tronca piccolo">{s.nome}</span>{/if}
    <span class="spazio"></span>
    {#if s && voci.some((v) => v.stato !== 'attesa')}<button class="icona" aria-label={t('chat:margine.svuota')} title={t('chat:margine.svuota')} onclick={() => svuotaMargine(s.id)}><Icona nome="chiudi" /></button>{/if}
    <button class="icona" aria-label={t('chat:margine.nascondi')} title={t('chat:margine.nascondi')} onclick={() => (ui.destro = null)}><Icona nome="nascondi" /></button>
  </header>
  <div class="corpo" bind:this={elenco}>
    {#if !s}
      <p class="secondario">{t('chat:margine.scegliSessione')}</p>
    {:else}
      {#if !voci.length}<p class="secondario piccolo">{t('chat:margine.spiegazione')}</p>{/if}
      {#each voci as v (v.id)}
        <div class="voce">
          <p class="domanda">{v.domanda}</p>
          {#if v.stato === 'attesa'}
            <p class="secondario piccolo" role="status">{t('chat:margine.attesa')}</p>
          {:else if v.stato === 'errore'}
            <p class="errore piccolo" role="alert">{errore(v)} {#if attiva}<button class="btn piccolo" onclick={() => riprovaAMargine(s.id, v.id)}>{t('chat:margine.riprova')}</button>{/if}</p>
          {:else}
            <div class="risposta"><TestoChat testo={v.risposta} sessione={s} /></div>
            {#if v.sintetica}<p class="secondario piccolo">{t('chat:margine.sintetica')}</p>{/if}
          {/if}
        </div>
      {/each}
    {/if}
  </div>
  {#if s}
    <div class="piede">
      {#if !attiva}
        <p class="secondario piccolo">{t('chat:margine.soloChat')}</p>
      {:else}
        <textarea rows="2" maxlength={MARGINE_CHAT.domanda} placeholder={t('chat:margine.segnaposto')} aria-label={t('chat:margine.segnaposto')} bind:value={testo} onkeydown={tasti}></textarea>
        <button class="btn piccolo primario" disabled={!testo.trim()} title={t('chat:margine.chiediAiuto')} onclick={chiedi}>{t('chat:margine.chiedi')}</button>
      {/if}
    </div>
  {/if}
</aside>

<style>
  .pannello { flex: none; background: var(--panel); border-left: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; }
  header { height: 36px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; }
  h2 { margin: 0; font-size: 13px; font-weight: 600; }
  .spazio { flex: 1; }
  .corpo { flex: 1; min-height: 0; overflow: auto; padding: 0 12px 12px; display: flex; flex-direction: column; gap: 14px; }
  .voce { display: grid; gap: 6px; }
  .domanda { margin: 0; padding: 6px 10px; border-radius: 6px; background: var(--raised); border: 1px solid var(--line); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; }
  .risposta { padding: 0 2px; }
  .errore { margin: 0; color: var(--red, #e06c75); display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .piede { flex: none; display: flex; gap: 8px; align-items: flex-end; padding: 8px 12px 12px; border-top: 1px solid var(--line); }
  .piede p { margin: 0; }
  textarea { flex: 1; resize: none; min-height: 40px; max-height: 160px; padding: 6px 8px; border: 1px solid var(--ctl); border-radius: 6px; background: var(--bg); color: var(--text); font: inherit; font-size: 13px; }
  textarea:focus { outline: none; border-color: var(--blue); }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piccolo { font-size: 12px; }
  p { margin: 0; }
  .icona { width: 28px; height: 28px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--text2); cursor: pointer; }
  .icona:hover { background: var(--hover); color: var(--text); }
</style>
