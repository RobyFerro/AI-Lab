<script lang="ts">
  import { misure } from '../misure.svelte';
  import Icona from './Icona.svelte';
  import ComandiSfondoChat from './chat/ComandiSfondoChat.svelte';
  import { apri, eViva, richiestaWorkflow, sfondoChat, ui, workflowChat, type WorkflowSessione } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  /**
   * Ciò che la sessione attiva ha lasciato in background, come gli altri pannelli di destra: i comandi di shell (che cosa sono,
   * da quanto girano, che cosa scrivono, il tasto per fermarne uno) e gli agenti o workflow che lavorano ancora.
   */
  const s = $derived(ui.sessioni.find((x) => x.id === ui.attiva));
  const l = $derived(s && eViva(s) ? sfondoChat.di[s.id] : undefined);
  const w = $derived(s ? (workflowChat.di[s.id] ?? []).filter((x) => x.stato === 'in-corso') : []);
  function apriWorkflow(idSessione: string, x: WorkflowSessione) {
    apri(idSessione);
    richiestaWorkflow.di = { ...x, idSessione };
  }
</script>

<aside data-pannello class="pannello" aria-label={t('chat:sfondo.pannello.titolo')} style:width="{misure.destro}px">
  <header>
    <h2>{t('chat:sfondo.pannello.titolo')}</h2>
    {#if s}<span class="secondario tronca piccolo">{s.nome}</span>{/if}
    <span class="spazio"></span>
    <button class="icona" aria-label={t('chat:sfondo.pannello.nascondi')} title={t('chat:sfondo.pannello.nascondi')} onclick={() => (ui.destro = null)}><Icona nome="nascondi" /></button>
  </header>
  <div class="corpo">
    {#if !s}
      <p class="secondario">{t('chat:sfondo.pannello.scegliSessione')}</p>
    {:else if !l}
      <p class="secondario">{t('chat:sfondo.pannello.vuoto')}</p>
    {:else}
      <section class="sessione" aria-label={s.nome}>
        {#if l.agenti}
          <div class="agenti">
            <span class="punto" aria-hidden="true"></span><span class="tronca">{t('chat:sfondo.pannello.agenti', { count: l.agenti })}</span>
            <!-- Fermare gli agenti interrompe anche il turno: lo si offre solo a sessione ferma. -->
            {#if s.stato !== 'al-lavoro'}<button class="azione" title={t('chat:fermaSfondoAiuto')} onclick={() => window.ade.chat.ferma(s.id)}>{t('chat:sfondo.ferma')}</button>{/if}
          </div>
        {/if}
        {#each w as x (x.idStrumento)}
          <button class="workflow" title={t('chat:workflow.apriAiuto', { nome: x.nome })} onclick={() => apriWorkflow(s.id, x)}>
            <span class="punto" aria-hidden="true"></span><span class="tronca">{x.nome}</span><span class="secondario">{t('chat:attivita.agenti', { count: x.agenti })}</span><span class="entra" aria-hidden="true"><Icona nome="freccia" dim={12} /></span>
          </button>
        {/each}
        {#if l.comandi.length}<ComandiSfondoChat idSessione={s.id} comandi={l.comandi} incassato />{/if}
      </section>
    {/if}
  </div>
</aside>

<style>
  .pannello { flex: none; background: var(--panel); border-left: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; min-width: 0; }
  header { height: 36px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; }
  h2 { margin: 0; font-size: 13px; font-weight: 600; }
  .spazio { flex: 1; }
  .piccolo { font-size: 12px; }
  header .tronca { min-width: 0; }
  .corpo { flex: 1; min-height: 0; overflow: auto; padding: 0 12px 16px; }
  .corpo > p { margin: 8px 0; font-size: 12.5px; }
  .sessione { display: grid; gap: 6px; margin-bottom: 14px; min-width: 0; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .agenti { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 6px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font-size: 12px; }
  .agenti .tronca { flex: 1; }
  .workflow { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 6px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--text); font: 12px var(--ui); text-align: left; cursor: pointer; }
  .workflow:hover { background: var(--hover); }
  .workflow .tronca { flex: 1; }
  .workflow .secondario { flex: none; font-size: 11.5px; }
  .entra { flex: none; display: inline-grid; place-items: center; color: var(--text2); transform: rotate(-90deg); }
  .punto { flex: none; width: 6px; height: 6px; border-radius: 50%; background: #d97757; }
  .azione { flex: none; height: 22px; padding: 0 8px; border: 1px solid var(--ctl); border-radius: 6px; background: transparent; color: var(--text); font-size: 11.5px; cursor: pointer; }
  .azione:hover { background: var(--hover); }
  .icona { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--text2); cursor: pointer; }
  .icona:hover { background: var(--hover); color: var(--text); }
</style>
