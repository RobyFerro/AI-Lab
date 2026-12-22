<script lang="ts">
  import Divisore from '../Divisore.svelte';
  import type { CopiaDto, ProgettoDto } from '../../../presentation/contracts/api';
  import PannelloCommit from '../PannelloCommit.svelte';
  import PannelloCronologia from '../PannelloCronologia.svelte';
  import VistaFile from '../VistaFile.svelte';
  import { ui, type FileAperto } from '../../stato.svelte';
  import { t } from '../../i18n.svelte';

  // Git del progetto senza passare da una sessione: si sceglie la copia di lavoro (principale o worktree).
  let { progetto, copie }: { progetto: ProgettoDto; copie: CopiaDto[] } = $props();
  let scelta = $state('');
  $effect(() => { if (!copie.some((c) => c.percorso === scelta)) scelta = (copie.find((c) => c.principale) ?? copie[0])?.percorso ?? ''; });
  const sel = $derived(copie.find((c) => c.percorso === scelta));
  const copia = $derived(scelta ? { idProgetto: progetto.id, percorso: scelta } : undefined);
  let file = $state<FileAperto | null>(null);
  /** Il grafo a tutta pagina: modifiche e differenze spariscono, resta la cronologia. */
  let intero = $state(false);
  const ramo = $derived(sel?.ramo);
  // Cambiata la copia o il suo ramo, il file aperto non è più quello.
  $effect(() => { void scelta; void ramo; file = null; });
  function mostra(percorso: string, modo: 'file' | 'differenze') {
    file = { chiave: scelta + '|' + percorso, idSessione: '', percorso, dallaRadice: true, modo };
  }
  const nome = (c: CopiaDto) => (c.principale ? t('progetto:git.cartellaPrincipale') : c.nome);
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && intero && !ui.dialogo) intero = false; }} />

{#if !progetto.haGit}
  <p class="secondario vuoto">{t('progetto:git.nonRepository', { nome: progetto.nome })}</p>
{:else if copie.length === 0}
  <p class="secondario vuoto">{t('progetto:git.letturaCopie')}</p>
{:else}
  <div class="git">
    <div class="barra">
      <label>{t('progetto:git.copiaDiLavoro')}
        <select bind:value={scelta} aria-label={t('progetto:git.copiaDiLavoro')}>
          {#each copie as c (c.percorso)}<option value={c.percorso}>{nome(c)} · {c.ramo || t('progetto:git.headStaccato')}</option>{/each}
        </select>
      </label>
      {#if sel}
        <span class="secondario tronca" title={sel.percorso}>{sel.percorso}</span>
        {#if sel.avanti}<span class="secondario" title={t('progetto:git.avanti')}>↑{sel.avanti}</span>{/if}
        {#if sel.indietro}<span class="secondario" title={t('progetto:git.indietro')}>↓{sel.indietro}</span>{/if}
        {#if sel.sessioni.length}<span class="secondario">· {t('progetto:git.sessioniQui', { count: sel.sessioni.length })}</span>{/if}
      {/if}
      <span class="spazio"></span>
      <button class="btn" aria-pressed={intero} title={intero ? t('progetto:git.tornaModifiche') : t('progetto:git.mostraGrafo')} onclick={() => (intero = !intero)}>{intero ? t('progetto:git.riduciGrafo') : t('progetto:git.grafoIntero')}</button>
    </div>
    {#if !intero}
    <div class="sopra">
      {#key scelta}<PannelloCommit {copia} suFile={mostra} />{/key}
      <Divisore nome="gitCommit" etichetta={t('progetto:git.larghezzaModifiche')} />
      <div class="centro">
        {#if file}{#key file.chiave}<VistaFile f={file} {copia} />{/key}
        {:else}<p class="secondario vuoto">{t('progetto:git.scegliFile')}</p>{/if}
      </div>
    </div>
    <Divisore nome="gitCronologia" verticale={false} verso={-1} etichetta={t('progetto:git.altezzaCronologia')} />
    {/if}
    {#key scelta}<PannelloCronologia {copia} {intero} />{/key}
  </div>
{/if}

<style>
  .git { height: 100%; display: flex; flex-direction: column; min-height: 0; }
  .barra { flex: none; display: flex; align-items: center; gap: 10px; height: 40px; white-space: nowrap; padding: 0 16px; border-bottom: 1px solid var(--line); background: var(--panel); min-width: 0; }
  label { display: flex; align-items: center; gap: 8px; flex: none; }
  select { max-width: 360px; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .sopra { flex: 1; min-height: 0; display: flex; }
  /* VistaFile si stende su tutto il contenitore posizionato più vicino: qui è il riquadro centrale. */
  .centro { position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--bg); }
  .vuoto { margin: 16px; }
  .spazio { flex: 1; }
  .btn { flex: none; }
</style>
