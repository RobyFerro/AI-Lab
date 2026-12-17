<script lang="ts">
  import Divisore from '../Divisore.svelte';
  import type { CopiaDto, ProgettoDto } from '../../../presentation/contracts/api';
  import PannelloCommit from '../PannelloCommit.svelte';
  import PannelloCronologia from '../PannelloCronologia.svelte';
  import VistaFile from '../VistaFile.svelte';
  import { ui, type FileAperto } from '../../stato.svelte';

  // Git del progetto senza passare da una sessione: si sceglie la copia di lavoro (principale o worktree).
  let { progetto, copie }: { progetto: ProgettoDto; copie: CopiaDto[] } = $props();
  let scelta = $state('');
  $effect(() => { if (!copie.some((c) => c.percorso === scelta)) scelta = (copie.find((c) => c.principale) ?? copie[0])?.percorso ?? ''; });
  const sel = $derived(copie.find((c) => c.percorso === scelta));
  const copia = $derived(scelta ? { idProgetto: progetto.id, percorso: scelta } : undefined);
  let file = $state<FileAperto | null>(null);
  /** Il grafo a tutta pagina: modifiche e differenze spariscono, resta la cronologia. */
  let intero = $state(false);
  $effect(() => { void scelta; file = null; });
  function mostra(percorso: string, modo: 'file' | 'differenze') {
    file = { chiave: scelta + '|' + percorso, idSessione: '', percorso, dallaRadice: true, modo };
  }
  const nome = (c: CopiaDto) => (c.principale ? 'cartella principale' : c.nome);
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && intero && !ui.dialogo) intero = false; }} />

{#if !progetto.haGit}
  <p class="secondario vuoto">«{progetto.nome}» non è un repository Git.</p>
{:else if copie.length === 0}
  <p class="secondario vuoto">Lettura delle copie di lavoro…</p>
{:else}
  <div class="git">
    <div class="barra">
      <label>Copia di lavoro
        <select bind:value={scelta} aria-label="Copia di lavoro">
          {#each copie as c (c.percorso)}<option value={c.percorso}>{nome(c)} · {c.ramo || 'HEAD staccato'}</option>{/each}
        </select>
      </label>
      {#if sel}
        <span class="secondario tronca" title={sel.percorso}>{sel.percorso}</span>
        {#if sel.avanti}<span class="secondario" title="Commit non ancora inviati al remoto">↑{sel.avanti}</span>{/if}
        {#if sel.indietro}<span class="secondario" title="Commit del remoto non ancora presi">↓{sel.indietro}</span>{/if}
        {#if sel.sessioni.length}<span class="secondario">· {sel.sessioni.length} {sel.sessioni.length === 1 ? 'sessione lavora qui' : 'sessioni lavorano qui'}</span>{/if}
      {/if}
      <span class="spazio"></span>
      <button class="btn" aria-pressed={intero} title={intero ? 'Torna a modifiche e cronologia (Esc)' : 'Mostra il grafo dei commit a tutta pagina'} onclick={() => (intero = !intero)}>{intero ? 'Riduci il grafo' : 'Grafo a pagina intera'}</button>
    </div>
    {#if !intero}
    <div class="sopra">
      {#key scelta}<PannelloCommit {copia} suFile={mostra} />{/key}
      <Divisore nome="gitCommit" etichetta="Larghezza delle modifiche" />
      <div class="centro">
        {#if file}{#key file.chiave}<VistaFile f={file} {copia} />{/key}
        {:else}<p class="secondario vuoto">Scegli un file a sinistra per vederne le differenze.</p>{/if}
      </div>
    </div>
    <Divisore nome="gitCronologia" verticale={false} verso={-1} etichetta="Altezza della cronologia" />
    {/if}
    {#key scelta}<PannelloCronologia {copia} {intero} />{/key}
  </div>
{/if}

<style>
  .git { height: 100%; display: flex; flex-direction: column; min-height: 0; }
  .barra { flex: none; display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 16px; border-bottom: 1px solid var(--line); background: var(--panel); min-width: 0; }
  label { display: flex; align-items: center; gap: 8px; flex: none; }
  select { height: 26px; padding: 0 6px; border: 1px solid var(--ctl); border-radius: 6px; background: var(--bg); color: var(--text); font: inherit; max-width: 360px; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .sopra { flex: 1; min-height: 0; display: flex; }
  /* VistaFile si stende su tutto il contenitore posizionato più vicino: qui è il riquadro centrale. */
  .centro { position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--bg); }
  .vuoto { margin: 16px; }
  .spazio { flex: 1; }
  .btn { flex: none; }
</style>
