<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  const chiudi = () => (ui.dialogo = null);
  const GRUPPI: [string, [string, string][]][] = [
    ['Generali', [['Ctrl+Shift+P', 'Cerca sessioni, progetti e comandi'], ['Ctrl+Shift+O', 'Aggiungi un progetto'], ['Ctrl+Shift+N', 'Nuova sessione'], ['Ctrl+Shift+A', 'Vai alla sessione che aspetta da più tempo'], ['Ctrl+Alt+S', 'Impostazioni di AI Lab'], ['Alt', 'Menu principale']]],
    ['Pannelli', [['F6 / Maiusc+F6', 'Pannello successivo / precedente'], ['Alt+1', 'Mostra o nascondi i progetti'], ['Alt+2', 'File della sessione'], ['Alt+4', 'Report della sessione'], ['Alt+9', 'Cronologia Git'], ['Alt+3', 'Git del progetto'], ['Alt+0', 'Casa del progetto']]],
    ['File', [['Ctrl+S', 'Salva il file che stai modificando']]],
    ['Casa del progetto', [['Alt+5 … Alt+8', 'Riepilogo, Harness, Worktree, Attività, Impostazioni']]],
  ];
</script>

<Dialogo titolo="Scorciatoie da tastiera" {chiudi}>
  {#each GRUPPI as [titolo, righe] (titolo)}
    <h3>{titolo}</h3>
    <dl>{#each righe as [tasto, cosa] (tasto)}<dt><kbd>{tasto}</kbd></dt><dd>{cosa}</dd>{/each}</dl>
  {/each}
</Dialogo>

<style>
  h3 { margin: 0 0 6px; font-size: 13px; font-weight: 600; }
  dl { display: grid; grid-template-columns: 150px 1fr; gap: 6px 12px; margin: 0 0 14px; }
  dt, dd { margin: 0; }
  kbd { padding: 1px 6px; border: 1px solid var(--line); border-radius: 4px; font: 12px/16px var(--mono); color: var(--text2); }
</style>
