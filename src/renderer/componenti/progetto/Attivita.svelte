<script lang="ts">
  import type { AttivitaDto, ProgettoDto, SessioneDto } from '../../../presentation/contracts/api';
  import IconaStato from '../IconaStato.svelte';
  import { agente, apri, etichettaStato, ui } from '../../stato.svelte';
  import { giornoLocale, minuti, orario, quando, token, trascorso } from '../../formati';
  import { t } from '../../i18n.svelte';

  let { progetto, sessioni }: { progetto: ProgettoDto; sessioni: SessioneDto[] } = $props();
  let dati = $state<AttivitaDto | null>(null);
  const idP = $derived(progetto.id);

  async function carica(id: string) {
    const r = await window.ade.consumi.attivita(id, giornoLocale());
    if (r.ok && id === progetto.id) dati = r.valore;
  }
  $effect(() => { const id = idP; dati = null; void carica(id); const t = setInterval(() => void carica(id), 10000); return () => clearInterval(t); });

  const riga = (id: string) => dati?.oggi.find((r) => r.idSessione === id);
  const ordinate = $derived([...sessioni].sort((a, b) => (riga(b.id)?.token ?? -1) - (riga(a.id)?.token ?? -1) || b.statoDal.localeCompare(a.statoDal)));
  const picco = $derived(dati ? Math.max(1, ...dati.settimana.map((g) => g.token)) : 1);
  const totaleSettimana = $derived(dati ? dati.settimana.reduce((a, g) => a + g.token, 0) : 0);
  const daRiprendere = $derived(sessioni.filter((s) => s.stato === 'da-riprendere' && s.riprendibile));
  const oggi = giornoLocale();
  const etichettaGiorno = (g: string) => (g === oggi ? t('progetto:attivita.oggiBreve') : String(Number(g.slice(8))));
  const durata = (ms: number | null) => (ms == null ? '—' : ms >= 3_600_000 ? t('formati.oreMinuti', { h: Math.floor(ms / 3_600_000), m: Math.round((ms % 3_600_000) / 60000) }) : minuti(Math.round(ms / 60000)));
  function statoBreve(s: SessioneDto): string {
    if (s.stato === 'al-lavoro' || s.stato === 'ti-aspetta') return t('progetto:generale.statoDa', { stato: etichettaStato(s.stato), tempo: trascorso(s.statoDal, ui.adesso) });
    if (s.stato === 'turno-concluso') return t('progetto:generale.turnoConclusoAlle', { ora: orario(s.statoDal) });
    if (s.stato === 'da-riprendere') return t('progetto:attivita.daRiprendere', { quando: quando(s.statoDal, ui.adesso) });
    return etichettaStato(s.stato);
  }
  function riprendi(s: SessioneDto) { ui.daAvviare[s.id] = true; apri(s.id); }
</script>

<div class="intesta">
  <h2>{t('progetto:sezioni.attivita')}</h2>
  <p class="secondario">{t('progetto:attivita.descrizione')}</p>
</div>

{#if !dati}
  <p class="secondario">{t('progetto:attivita.lettura')}</p>
{:else}
  <div class="due">
    <section class="scheda tabella">
      <p class="titolo"><span class="forte">{t('progetto:attivita.oggi')}</span> <span class="secondario">{t('progetto:attivita.unaRigaPerSessione')}</span></p>
      <table>
        <thead><tr><th>{t('progetto:attivita.colonne.sessione')}</th><th class="n">{t('progetto:attivita.colonne.turni')}</th><th class="n">{t('progetto:attivita.colonne.tempo')}</th><th class="n">{t('progetto:attivita.colonne.token')}</th><th class="n">{t('progetto:attivita.colonne.daCache')}</th></tr></thead>
        <tbody>
          {#each ordinate as s (s.id)}
            {@const r = riga(s.id)}
            {@const a = agente(s.agente)}
            <tr>
              <td><div class="sess"><IconaStato stato={s.stato} /><div><span class="nome"><button class="link" onclick={() => apri(s.id)}>{s.nome}</button><span class="tessera" style="background: {a.colore}">{a.lettera}</span></span><span class="secondario piccolo">{statoBreve(s)}</span></div></div></td>
              <td class="n">{r?.turni ?? '—'}</td>
              <td class="n">{durata(r?.durata ?? null)}</td>
              <td class="n">{r?.token != null ? token(r.token) : '—'}</td>
              <td class="n secondario">{r?.cacheLetta != null ? token(r.cacheLetta) : '—'}</td>
            </tr>
          {:else}
            <tr><td colspan="5" class="secondario">{t('progetto:generale.nessunaSessione')}</td></tr>
          {/each}
        </tbody>
        <tfoot><tr><td class="forte">{t('progetto:attivita.totaleOggi')}</td><td class="n forte">{dati.totale.turni}</td><td class="n forte">{durata(dati.totale.durata)}</td><td class="n forte">{token(dati.totale.token)}</td><td class="n forte">{token(dati.totale.cacheLetta)}</td></tr></tfoot>
      </table>
    </section>

    <div class="colonna">
      <section class="scheda">
        <p class="titolo"><span class="forte">{t('progetto:attivita.ultimi7Giorni')}</span><span class="spazio"></span><span class="secondario">{t('progetto:generale.token', { token: token(totaleSettimana) })}</span></p>
        <div class="grafico" role="img" aria-label={t('progetto:attivita.grafico', { valori: dati.settimana.map((g) => `${etichettaGiorno(g.giorno)} ${token(g.token)}`).join(', ') })}>
          {#each dati.settimana as g (g.giorno)}
            <div class="col" title={t('progetto:attivita.colonnaGiorno', { giorno: g.giorno, token: token(g.token) })}><div class="barra" class:oggi={g.giorno === oggi} style="height: {Math.max(g.token ? 4 : 1, (g.token / picco) * 64)}px"></div><span class="secondario piccolo">{etichettaGiorno(g.giorno)}</span></div>
          {/each}
        </div>
      </section>
      <section class="scheda">
        <p class="titolo forte">{t('progetto:attivita.perAgente')}</p>
        {#each dati.perAgente as p (p.agente)}
          {@const a = agente(p.agente)}
          <div class="agente"><span class="tessera" style="background: {a.colore}">{a.lettera}</span><span>{a.nome}</span><span class="secondario piccolo">{t('progetto:generale.sessioni', { count: p.sessioni })}</span><span class="spazio"></span><span>{p.token != null ? t('progetto:generale.token', { token: token(p.token) }) : '—'}</span></div>
        {/each}
      </section>
      {#if daRiprendere.length}
        <section class="scheda">
          <p class="titolo forte">{t('progetto:attivita.conversazioniDaRiprendere')}</p>
          {#each daRiprendere as s (s.id)}
            <div class="riprendi"><div><span>{s.nome}</span><span class="secondario piccolo">{quando(s.statoDal, ui.adesso)}</span></div><button class="btn" onclick={() => riprendi(s)}>{t('progetto:generale.riprendi')}</button></div>
          {/each}
        </section>
      {/if}
    </div>
  </div>
  <p class="secondario nota">{t('progetto:attivita.nota')}</p>
{/if}

<style>
  .intesta { display: flex; align-items: baseline; gap: 12px; }
  h2 { margin: 0; font-size: 16px; font-weight: 600; }
  .intesta p { margin: 0; }
  .due { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; margin-top: 16px; align-items: start; }
  .colonna { display: flex; flex-direction: column; gap: 12px; }
  .scheda { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); padding: 12px 16px; }
  .scheda.tabella { padding: 0; overflow: hidden; }
  .titolo { display: flex; align-items: baseline; gap: 8px; margin: 0 0 10px; font-size: 12px; }
  .tabella .titolo { padding: 12px 12px 0; }
  .forte { font-weight: 600; }
  .piccolo { font-size: 12px; }
  .spazio { flex: 1; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-weight: 400; color: var(--text2); font-size: 12px; padding: 6px 12px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  td { padding: 8px 12px; border-bottom: 1px solid var(--line); }
  tfoot td { border-bottom: 0; border-top: 1px solid var(--ctl); }
  .n { text-align: right; white-space: nowrap; width: 1%; }
  th.n { padding-left: 24px; }
  .sess { display: flex; gap: 8px; align-items: flex-start; }
  .sess > div { display: flex; flex-direction: column; }
  .nome { display: flex; align-items: center; gap: 8px; }
  .link { border: 0; background: transparent; padding: 0; color: var(--text); cursor: pointer; text-align: left; }
  .link:hover { text-decoration: underline; }
  .tessera { width: 16px; height: 16px; flex: none; border-radius: 4px; color: #1e1f22; font: 600 12px/16px var(--ui); text-align: center; }
  .grafico { display: flex; align-items: flex-end; gap: 8px; height: 90px; }
  .col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .barra { width: 100%; background: #6f737a; border-radius: 2px 2px 0 0; }
  .barra.oggi { background: var(--blue); }
  .agente { display: flex; align-items: center; gap: 8px; height: 28px; }
  .riprendi { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .riprendi > div { display: flex; flex-direction: column; }
  .riprendi + .riprendi { margin-top: 8px; }
  .nota { margin: 16px 0 0; font-size: 12px; }
</style>
