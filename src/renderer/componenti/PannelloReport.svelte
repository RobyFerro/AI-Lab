<script lang="ts">
  import { misure } from '../misure.svelte';
  import Icona from './Icona.svelte';
  import IconaStato from './IconaStato.svelte';
  import { etichettaStato, ui } from '../stato.svelte';
  import { minuti, orario, percento, token, trascorso } from '../formati';
  import { t, tPezzi } from '../i18n.svelte';

  const s = $derived(ui.sessioni.find((x) => x.id === ui.attiva));
  const r = $derived(ui.report);
  const picco = $derived(r && r.perTurno.length ? Math.max(...r.perTurno) : 0);
  const barre = $derived(r ? r.perTurno.slice(-24) : []);
  const primoTurno = $derived(r ? Math.max(1, r.perTurno.length - barre.length + 1) : 1);
  /** Il testo di una chiave diviso nei suoi segnaposti, per dare a questi un markup proprio: l'ordine delle parole resta quello del catalogo. */
</script>

<aside data-pannello class="pannello" aria-label={t('report:etichetta')} style:width="{misure.destro}px">
  <header>
    <h2>{t('report:titolo')}</h2>
    {#if s}<span class="secondario tronca piccolo">{s.nome}</span>{/if}
    <span class="spazio"></span>
    <button class="icona" aria-label={t('report:nascondi')} title={t('report:nascondiSpiegazione')} onclick={() => (ui.destro = null)}><Icona nome="nascondi" /></button>
  </header>
  <div class="corpo">
    {#if !s}
      <p class="secondario">{t('report:scegliSessione')}</p>
    {:else}
      <div class="stato"><IconaStato stato={s.stato} /><span class="forte">{s.stato === 'al-lavoro' || s.stato === 'ti-aspetta' ? t('report:statoDa', { stato: etichettaStato(s.stato), tempo: trascorso(s.statoDal, ui.adesso) }) : etichettaStato(s.stato)}</span></div>
      {#if !r || !r.disponibile}
        <p class="secondario">{r?.motivo ?? t('report:lettura')}</p>
      {:else}
        <p class="secondario piccolo riga-info">
          {[r.inizio ? t('report:info.avviata', { ora: orario(r.inizio) }) : null, r.durataTotale ? t('report:info.lavoro', { durata: minuti(Math.round(r.durataTotale / 60000)) }) : null, t('report:info.turni', { count: r.turni }), r.rispostaMedia != null ? t('report:info.risposta', { secondi: Math.round(r.rispostaMedia / 1000) }) : null].filter(Boolean).join(' · ')}
        </p>
        <div class="tessere">
          <div class="tessera"><span class="secondario piccolo">{t('report:tessere.ingresso')}</span><span class="cifra">{token(r.ingresso)}</span></div>
          <div class="tessera"><span class="secondario piccolo">{t('report:tessere.uscita')}</span><span class="cifra">{token(r.uscita)}</span></div>
          <div class="tessera"><span class="secondario piccolo">{t('report:tessere.cacheLetta')}</span><span class="cifra">{token(r.cacheLetta)}</span></div>
          <div class="tessera"><span class="secondario piccolo">{t('report:tessere.cacheScritta')}</span><span class="cifra">{token(r.cacheScritta)}</span></div>
        </div>
        {#if r.subagenti.numero}<p class="secondario piccolo riga-info">{t('report:subagenti', { count: r.subagenti.numero, token: token(r.subagenti.token) })}</p>{/if}

        <h3>{t('report:contesto')}</h3>
        <div class="misura"><span>{t('report:finestraUsata')}</span><span class="secondario">{t('report:finestraValore', { percento: percento(r.contesto, r.finestra), totale: token(r.finestra) })}</span></div>
        <div class="barra" role="meter" aria-label={t('report:finestraUsata')} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percento(r.contesto, r.finestra)}><span style:width="{percento(r.contesto, r.finestra)}%"></span></div>

        {#if barre.length}
          <div class="misura titolo"><h3>{t('report:perTurno')}</h3><span class="secondario piccolo">{t('report:picco', { token: token(picco) })}</span></div>
          <div class="grafico" role="img" aria-label={t('report:grafico', { count: barre.length, picco: token(picco) })}>
            {#each barre as v, i (i)}<span class="colonna" style:height="{Math.max(4, Math.round((v / (picco || 1)) * 100))}%" title={t('report:colonna', { n: primoTurno + i, token: token(v) })}></span>{/each}
          </div>
          <div class="misura piccolo secondario"><span>{t('report:turno', { n: primoTurno })}</span><span>{t('report:turno', { n: r.perTurno.length })}</span></div>
        {/if}

        {#if r.commit}<p class="piccolo">{#each tPezzi('report:commitSessione', { commit: t('report:commit', { count: r.commit }), filtro: t('git:cronologia.soloSessione') }, ['commit']) as p, i (i)}{#if p.segnaposto}<span class="forte5">{p.testo}</span>{:else if p.testo}<span class="secondario">{p.testo}</span>{/if}{/each}</p>{/if}

        {#if r.azioni.length}
          <h3>{t('report:ultimeAzioni')}</h3>
          <ul class="azioni">
            {#each r.azioni as a, i (i)}<li><span class="mono secondario">{orario(a.ora)}</span><span class="forte5">{a.strumento}</span><span class="mono secondario tronca">{a.dettaglio}</span></li>{/each}
          </ul>
        {/if}
        <p class="secondario piccolo nota">{t('report:nota')}</p>
      {/if}
    {/if}
  </div>
</aside>

<style>
  .pannello { flex: none; background: var(--panel); border-left: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; }
  header { height: 36px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; }
  h2 { margin: 0; font-size: 13px; font-weight: 600; }
  h3 { margin: 16px 0 8px; font-size: 12px; font-weight: 600; color: var(--text2); }
  .titolo h3 { margin: 0; }
  .spazio { flex: 1; }
  .corpo { flex: 1; min-height: 0; overflow: auto; padding: 0 12px 16px; }
  .stato { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
  .riga-info { margin: 4px 0 12px; }
  .tessere { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .tessera { display: flex; flex-direction: column; gap: 4px; padding: 10px; border: 1px solid var(--line); border-radius: 6px; }
  .cifra { font-size: 20px; line-height: 26px; font-weight: 600; }
  .misura { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 6px; }
  .misura.titolo { margin-top: 16px; margin-bottom: 8px; }
  .barra { height: 4px; border-radius: 2px; background: var(--line); overflow: hidden; }
  .barra span { display: block; height: 100%; background: var(--blue); }
  .grafico { height: 64px; display: flex; align-items: flex-end; gap: 3px; margin-bottom: 6px; }
  .colonna { flex: 1; min-width: 2px; background: var(--blue); border-radius: 1px 1px 0 0; }
  .azioni { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .azioni li { display: grid; grid-template-columns: 44px 72px 1fr; gap: 0 8px; align-items: baseline; }
  .mono { font-family: var(--mono); font-size: 12px; }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .forte { font-weight: 600; }
  .forte5 { font-weight: 500; }
  .piccolo { font-size: 12px; }
  .nota { margin-top: 16px; }
  .icona { width: 28px; height: 28px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--text2); cursor: pointer; }
  .icona:hover { background: var(--hover); color: var(--text); }
</style>
