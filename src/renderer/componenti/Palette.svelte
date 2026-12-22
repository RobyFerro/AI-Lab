<script lang="ts">
  import IconaStato from './IconaStato.svelte';
  import TesseraAgente from './TesseraAgente.svelte';
  import Icona from './Icona.svelte';
  import { apri, apriMenuRami, apriProgetto, browser, copiaInVista, pannelloSessione, progettoInVista, ui, type AperturaRami, type SezioneProgetto } from '../stato.svelte';
  import { t } from '../i18n.svelte';
  import { comandiEstensioni, eseguiComandoEstensione } from '../estensioni.svelte';

  let { chiudi }: { chiudi: () => void } = $props();
  let testo = $state('');
  let scelta = $state(0);
  let campo: HTMLInputElement;

  type Voce = { chiave: string; titolo: string; dettaglio: string; esegui: () => void; sessione?: (typeof ui.sessioni)[number] };
  /** I pannelli, coi loro tasti: il comando li mostra o li nasconde, come il tasto. */
  const DESTRI = [['commit', 'Ctrl+K'], ['file', 'Alt+2'], ['report', 'Alt+4'], ['sfondo', ''], ['note', ''], ['margine', '']] as const;
  const SEZIONI: readonly (readonly [SezioneProgetto, string])[] = [['riepilogo', 'Alt+0'], ['note', ''], ['git', 'Alt+3'], ['harness', 'Alt+5'], ['worktree', 'Alt+6'], ['attivita', 'Alt+7'], ['impostazioni', 'Alt+8']];
  function pannelli(): Voce[] {
    const v = (chiave: string, dettaglio: string, esegui: () => void): Voce => ({ chiave: 'p:' + chiave, titolo: t('app:palette.pannello', { nome: t('app:palette.pannelli.' + chiave) }), dettaglio, esegui });
    const s = ui.attiva;
    return [
      v('albero', 'Alt+1', () => (ui.sinistro = !ui.sinistro)),
      ...DESTRI.map(([p, tasto]) => v(p, tasto, () => pannelloSessione(p))),
      v('cronologia', 'Alt+9', () => pannelloSessione('cronologia')),
      ...(s && !ui.staccate[s] ? [v('browser', 'Ctrl+Shift+B', () => { const inCasa = ui.vista.tipo === 'progetto'; if (inCasa) ui.vista = { tipo: 'sessioni' }; browser.aperti[s] = inCasa || !browser.aperti[s]; })] : []),
    ];
  }
  function git(): Voce[] {
    const p = progettoInVista(), c = copiaInVista();
    const v = (chiave: 'rami' | 'pull' | 'fetch', avvia?: AperturaRami['avvia']): Voce => ({ chiave: 'g:' + chiave, titolo: t('app:palette.' + chiave), dettaglio: c?.ramo ?? '', esegui: () => { const sotto = document.querySelector<HTMLElement>('[data-rami]'); if (p && c && sotto) apriMenuRami(sotto, p.id, c.percorso, avvia); } });
    return [
      ...(p && c?.ramo ? [v('rami'), v('pull', 'chiedi-pull'), v('fetch', 'fetch')] : []),
      ...ui.progetti.filter((x) => x.haGit).map((x) => ({ chiave: 'g:w:' + x.id, titolo: t('app:palette.nuovoWorktreeIn', { progetto: x.nome }), dettaglio: '', esegui: () => (ui.dialogo = { tipo: 'worktree', idProgetto: x.id }) })),
    ];
  }
  function sezioni(): Voce[] {
    const p = progettoInVista() ?? ui.progetti[0];
    return p ? SEZIONI.map(([s, tasto]) => ({ chiave: 's:' + s, titolo: t('app:palette.progetto', { sezione: s === 'git' ? 'Git' : t('progetto:sezioni.' + s) }), dettaglio: tasto ? p.nome + '  ' + tasto : p.nome, esegui: () => apriProgetto(p.id, s) })) : [];
  }
  const voci = $derived.by((): Voce[] => {
    const q = testo.trim().toLowerCase();
    const nomeProgetto = (id: string) => ui.progetti.find((p) => p.id === id)?.nome ?? '';
    const sessioni: Voce[] = ui.sessioni.map((s) => ({ chiave: s.id, titolo: s.nome, dettaglio: nomeProgetto(s.idProgetto), esegui: () => apri(s.id), sessione: s }));
    const comandi: Voce[] = [
      { chiave: 'c:progetto', titolo: t('app:palette.aggiungiProgetto'), dettaglio: 'Ctrl+Shift+O', esegui: () => (ui.dialogo = { tipo: 'progetto' }) },
      ...ui.progetti.map((p) => ({ chiave: 'c:s:' + p.id, titolo: t('app:palette.nuovaSessioneIn', { progetto: p.nome }), dettaglio: 'Ctrl+Shift+N', esegui: () => (ui.dialogo = { tipo: 'sessione', idProgetto: p.id }) })),
      ...git(),
      ...pannelli(),
      ...sezioni(),
      { chiave: 'c:preferenze', titolo: t('app:palette.impostazioni'), dettaglio: 'Ctrl+Alt+S', esegui: () => (ui.dialogo = { tipo: 'preferenze' }) },
      { chiave: 'c:scorciatoie', titolo: t('app:palette.scorciatoie'), dettaglio: '', esegui: () => (ui.dialogo = { tipo: 'scorciatoie' }) },
    ];
    // I comandi delle estensioni, col nome dell'estensione a destra.
    const diEstensioni: Voce[] = comandiEstensioni().map((c) => ({ chiave: 'e:' + c.comando, titolo: c.titolo, dettaglio: c.estensione, esegui: () => void eseguiComandoEstensione(c.comando) }));
    const tutte = [...sessioni, ...comandi, ...diEstensioni];
    // Ogni parola cercata deve esserci, in qualunque ordine: «pannello commit» e «commit pannello» trovano la stessa voce.
    const parole = q.split(/\s+/).filter(Boolean);
    return tutte.filter((v) => { const dove = (v.titolo + ' ' + v.dettaglio).toLowerCase(); return parole.every((p) => dove.includes(p)); });
  });

  $effect(() => { campo.focus(); });
  $effect(() => { void testo; scelta = 0; });
  let elenco = $state<HTMLUListElement>();
  $effect(() => { elenco?.children[scelta]?.scrollIntoView({ block: 'nearest' }); });

  function tasto(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); chiudi(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); scelta = Math.min(voci.length - 1, scelta + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); scelta = Math.max(0, scelta - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); const v = voci[scelta]; if (v) { chiudi(); v.esegui(); } }
  }
</script>

<div class="velo" role="presentation" onclick={chiudi}></div>
<div class="palette" role="dialog" aria-label={t('app:palette.etichetta')}>
  <div class="campo"><Icona nome="cerca" /><input bind:this={campo} bind:value={testo} onkeydown={tasto} placeholder={t('app:palette.segnaposto')} aria-label={t('app:palette.cerca')} role="combobox" aria-expanded="true" aria-controls="palette-elenco" /></div>
  <ul id="palette-elenco" role="listbox" bind:this={elenco}>
    {#each voci as v, i (v.chiave)}
      <li role="option" aria-selected={i === scelta}>
        <button class:scelta={i === scelta} onpointermove={() => (scelta = i)} onclick={() => { chiudi(); v.esegui(); }}>
          {#if v.sessione}<IconaStato stato={v.sessione.stato} />{:else}<span class="vuota"></span>{/if}
          <span class="tronca">{v.titolo}</span>
          <span class="secondario piccolo">{v.dettaglio}</span>
          {#if v.sessione}<TesseraAgente id={v.sessione.agente} />{/if}
        </button>
      </li>
    {:else}
      <li class="secondario nulla">{t('app:palette.nessunRisultato')}</li>
    {/each}
  </ul>
</div>

<style>
  .velo { position: fixed; inset: 0; z-index: 30; }
  .palette { position: fixed; top: 44px; left: 50%; transform: translateX(-50%); z-index: 31; width: 560px; max-height: 60vh; display: flex; flex-direction: column; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: var(--ombra); }
  .campo { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--line); color: var(--text2); }
  .campo input { flex: 1; border: 0; background: transparent; height: 24px; padding: 0; outline: none; }
  ul { list-style: none; margin: 0; padding: 4px; overflow: auto; }
  button { width: 100%; height: 28px; display: flex; align-items: center; gap: 8px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; text-align: left; cursor: pointer; }
  button.scelta { background: var(--sel); }
  .vuota { width: 16px; flex: none; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piccolo { font-size: 12px; }
  .nulla { padding: 6px 12px; }
</style>
