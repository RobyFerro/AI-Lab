<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';
  const chiudi = () => (ui.dialogo = null);
  const GRUPPI: [string, [string, string][]][] = $derived([
    [t('app:scorciatoie.generali'), [['Ctrl+Shift+P', t('app:scorciatoie.cerca')], ['Ctrl+Shift+O', t('app:scorciatoie.aggiungiProgetto')], ['Ctrl+Shift+N', t('app:scorciatoie.nuovaSessione')], ['Ctrl+Shift+A', t('app:scorciatoie.vaiAttesa')], ['Ctrl+Alt+S', t('app:scorciatoie.impostazioni')], ['Alt', t('app:scorciatoie.menu')]]],
    [t('app:scorciatoie.pannelli'), [[t('app:scorciatoie.tastiPannello'), t('app:scorciatoie.pannello')], ['Alt+1', t('app:scorciatoie.progetti')], ['Alt+2', t('app:scorciatoie.fileSessione')], ['Alt+4', t('app:scorciatoie.report')], ['Ctrl+K', t('app:scorciatoie.commit')], ['Alt+9', t('app:scorciatoie.cronologia')], ['Alt+3', t('app:scorciatoie.git')], ['Alt+0', t('app:scorciatoie.casaProgetto')]]],
    [t('app:scorciatoie.elenchi'), [[t('app:scorciatoie.tastiFrecce'), t('app:scorciatoie.frecce')], [t('app:scorciatoie.tastoSpazio'), t('app:scorciatoie.spazio')], [t('app:scorciatoie.tastiMenu'), t('app:scorciatoie.menuVoce')]]],
    [t('app:scorciatoie.chat'), [['Ctrl+O', t('app:scorciatoie.vistaChat')], ['Esc', t('app:scorciatoie.fermaChat')]]],
    [t('app:scorciatoie.file'), [['Ctrl+S', t('app:scorciatoie.salva')]]],
    [t('app:scorciatoie.casa'), [['Alt+5 … Alt+8', t('app:scorciatoie.sezioni')]]],
  ]);
</script>

<Dialogo titolo={t('app:scorciatoie.titolo')} {chiudi}>
  {#each GRUPPI as [titolo, righe] (titolo)}
    <h3>{titolo}</h3>
    <dl>{#each righe as [tasto, cosa] (tasto)}<dt><kbd>{tasto}</kbd></dt><dd>{cosa}</dd>{/each}</dl>
  {/each}
</Dialogo>

<style>
  h3 { margin: 0 0 6px; font-size: 13px; font-weight: 600; }
  dl { display: grid; grid-template-columns: 170px 1fr; gap: 6px 12px; margin: 0 0 14px; }
  dt, dd { margin: 0; }
  kbd { padding: 1px 6px; border: 1px solid var(--line); border-radius: 4px; font: 12px/16px var(--mono); color: var(--text2); }
</style>
