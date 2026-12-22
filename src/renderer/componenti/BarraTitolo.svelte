<script lang="ts">
  import Icona from './Icona.svelte';
  import IconaStato from './IconaStato.svelte';
  import { apri, apriMenuRami, apriProgetto, copiaInVista, SOLO, ui } from '../stato.svelte';
  import { trascorso } from '../formati';
  import { t } from '../i18n.svelte';

  let { apriPalette }: { apriPalette: () => void } = $props();

  const attiva = $derived(ui.sessioni.find((s) => s.id === ui.attiva));
  const idProgetto = $derived(ui.vista.tipo === 'progetto' ? ui.vista.id : attiva?.idProgetto);
  const progetto = $derived(idProgetto ? ui.progetti.find((p) => p.id === idProgetto) : undefined);
  const inCasa = $derived(ui.vista.tipo === 'progetto');
  // Nella casa del progetto il ramo è quello della cartella principale.
  const copia = $derived(copiaInVista());
  const dove = $derived(copia ? (copia.principale ? copia.ramo : `${copia.nome} · ${copia.ramo}`) : '');
  const daGuardare = $derived(ui.sessioni.filter((s) => s.stato === 'ti-aspetta' || s.stato === 'errore').sort((a, b) => a.statoDal.localeCompare(b.statoDal)));
  const inAttesa = $derived(daGuardare.filter((s) => s.stato === 'ti-aspetta').length);
  // Il menu principale: solo azioni che esistono già altrove (ognuna col suo tasto).
  const progettoPerSessione = $derived(idProgetto ?? ui.progetti[0]?.id);
  const vociMenu = $derived([
    { titolo: t('app:menu.aggiungiProgetto'), tasto: 'Ctrl+Shift+O', disattiva: !!SOLO, esegui: () => (ui.dialogo = { tipo: 'progetto' }) },
    { titolo: t('app:menu.nuovaSessione'), tasto: 'Ctrl+Shift+N', disattiva: !progettoPerSessione || !!SOLO, esegui: () => { if (progettoPerSessione) ui.dialogo = { tipo: 'sessione', idProgetto: progettoPerSessione }; } },
    { titolo: t('app:menu.cerca'), tasto: 'Ctrl+Shift+P', esegui: apriPalette },
    { titolo: t('app:menu.impostazioni'), tasto: 'Ctrl+Alt+S', separa: true, esegui: () => (ui.dialogo = { tipo: 'preferenze' }) },
    { titolo: t('app:menu.scorciatoie'), esegui: () => (ui.dialogo = { tipo: 'scorciatoie' }) },
    { titolo: t('app:menu.informazioni'), esegui: () => (ui.dialogo = { tipo: 'informazioni' }) },
    { titolo: t('app:menu.esci'), tasto: 'Alt+F4', separa: true, esegui: () => window.ade.sistema.finestra('chiudi') },
  ] as { titolo: string; tasto?: string; separa?: boolean; disattiva?: boolean; esegui: () => void }[]);
  let menu = $state<HTMLDivElement>();
  // Aperto, il menu prende il fuoco; chiuso senza scegliere, lo rende a chi l'aveva (spesso il terminale).
  let primaDelMenu: HTMLElement | null = null;
  $effect(() => {
    if (ui.menuAperto) { primaDelMenu = document.activeElement as HTMLElement | null; menu?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus(); }
    else if (primaDelMenu) { const p = primaDelMenu; primaDelMenu = null; if (p.isConnected && !ui.dialogo) p.focus(); }
  });
  function tastoMenu(e: KeyboardEvent) {
    const voci = [...(menu?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const i = voci.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') { e.preventDefault(); ui.menuAperto = false; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); voci[(i + 1) % voci.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); voci[(i - 1 + voci.length) % voci.length]?.focus(); }
  }
  const etichettaCampanella = $derived(inAttesa ? t('app:barraTitolo.notificheAttese', { count: inAttesa }) : t('app:barraTitolo.notifiche'));
</script>

<header class="titolo">
  <div class="sx">
    <button class="icona" aria-label={t('app:barraTitolo.menu')} title={t('app:barraTitolo.menuTitolo')} aria-haspopup="menu" aria-expanded={ui.menuAperto} onclick={() => (ui.menuAperto = !ui.menuAperto)}><Icona nome="menu" /></button>
    <span class="logo" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 512 512"><defs><linearGradient id="ailab-u"><stop stop-color="#28deb8"/><stop offset="1" stop-color="#16aac8"/></linearGradient><linearGradient id="ailab-v"><stop stop-color="#5c92ff"/><stop offset="1" stop-color="#4260f5"/></linearGradient><linearGradient id="ailab-w"><stop stop-color="#c454f0"/><stop offset="1" stop-color="#803ceb"/></linearGradient><mask id="ailab-f"><path fill="#fff" d="M0 0H512V512H0Z"/><circle cx="256" cy="256" r="90"/></mask><clipPath id="ailab-m"><path transform="rotate(-15 256 256)" d="M0 -60H256V256H0Z"/></clipPath></defs><g mask="url(#ailab-f)"><circle cx="256" cy="124" r="116" fill="url(#ailab-u)" transform="rotate(-15 256 256)"/><circle cx="256" cy="124" r="116" fill="url(#ailab-v)" transform="rotate(45 256 256)"/><circle cx="256" cy="124" r="116" fill="url(#ailab-w)" transform="rotate(105 256 256)"/><circle cx="256" cy="124" r="116" fill="url(#ailab-u)" transform="rotate(165 256 256)"/><circle cx="256" cy="124" r="116" fill="url(#ailab-v)" transform="rotate(225 256 256)"/><circle cx="256" cy="124" r="116" fill="url(#ailab-w)" transform="rotate(285 256 256)"/><g clip-path="url(#ailab-m)"><circle cx="256" cy="124" r="116" fill="url(#ailab-u)" transform="rotate(-15 256 256)"/></g></g></svg>
    </span>
    <span class="marchio">AI Lab</span>
    {#if progetto}
      <span class="sep" aria-hidden="true"></span>
      <button class="voce progetto" class:premuto={inCasa} aria-pressed={inCasa} title={t('app:barraTitolo.casa')} onclick={() => progetto && apriProgetto(progetto.id)}><Icona nome="strati" /><span class="tronca">{progetto.nome}</span></button>
      {#if dove}
        <button class="voce" data-rami title={t('git:rami.titolo')} aria-haspopup="dialog" aria-expanded={!!ui.menuRami} onclick={(e) => progetto && copia && apriMenuRami(e.currentTarget, progetto.id, copia.percorso)}><Icona nome="ramo" /><span class="tronca">{dove}</span>{#if copia?.indietro}<span class="secondario">↓{copia.indietro}</span>{/if}{#if copia?.avanti}<span class="secondario">↑{copia.avanti}</span>{/if}<Icona nome="freccia" dim={12} /></button>
      {/if}
    {/if}
  </div>
  <button class="cerca" aria-label={t('app:barraTitolo.cerca')} title={t('app:barraTitolo.cercaTitolo')} onclick={apriPalette}>
    <Icona nome="cerca" /><span class="tronca">{t('app:barraTitolo.cerca')}</span><kbd>Ctrl+Shift+P</kbd>
  </button>
  <div class="dx">
    <button class="icona" aria-label={etichettaCampanella} title={etichettaCampanella} aria-haspopup="dialog" aria-expanded={ui.notificheAperte} onclick={() => (ui.notificheAperte = !ui.notificheAperte)}>
      <Icona nome="campanella" />
      {#if inAttesa}<span class="pallino" aria-hidden="true">{inAttesa}</span>{/if}
    </button>
    <button class="icona" aria-label={t('app:barraTitolo.impostazioni')} title={t('app:barraTitolo.impostazioniTitolo')} onclick={() => (ui.dialogo = { tipo: 'preferenze' })}><Icona nome="ingranaggio" /></button>
  </div>
  <button class="fin" aria-label={t('app:barraTitolo.riduci')} title={t('app:barraTitolo.riduci')} onclick={() => window.ade.sistema.finestra('minimizza')}><Icona nome="riduci" /></button>
  <button class="fin" aria-label={ui.massimizzata ? t('app:barraTitolo.ripristina') : t('app:barraTitolo.ingrandisci')} title={ui.massimizzata ? t('app:barraTitolo.ripristina') : t('app:barraTitolo.ingrandisci')} onclick={() => window.ade.sistema.finestra('massimizza')}><Icona nome={ui.massimizzata ? 'ripristina' : 'ingrandisci'} /></button>
  <button class="fin chiudi" aria-label={t('app:barraTitolo.chiudi')} title={t('app:barraTitolo.chiudi')} onclick={() => window.ade.sistema.finestra('chiudi')}><Icona nome="chiudi" /></button>
</header>

{#if ui.menuAperto}
  <div class="velo-menu" role="presentation" onclick={() => (ui.menuAperto = false)}></div>
  <div class="menu" role="menu" aria-label={t('app:barraTitolo.menu')} tabindex="-1" onkeydown={tastoMenu} bind:this={menu}>
    {#each vociMenu as v, i (v.titolo)}
      {#if v.separa && i > 0}<div class="separatore" role="separator"></div>{/if}
      <button role="menuitem" class="voce-menu" disabled={v.disattiva} onclick={() => { ui.menuAperto = false; v.esegui(); }}><span>{v.titolo}</span>{#if v.tasto}<kbd>{v.tasto}</kbd>{/if}</button>
    {/each}
  </div>
{/if}

{#if ui.notificheAperte}
  <div class="pop" role="dialog" aria-label={t('app:barraTitolo.notifiche')}>
    <div class="pop-testa"><h2>{t('app:barraTitolo.notifiche')}</h2><span class="secondario piccolo">{daGuardare.length ? t('app:barraTitolo.daGuardare', { count: daGuardare.length }) : t('app:barraTitolo.nessuna')}</span></div>
    {#each daGuardare as s (s.id)}
      <button class="voce-pop" onclick={() => { apri(s.id); ui.notificheAperte = false; }}>
        <span class="ic"><IconaStato stato={s.stato} /></span>
        <span class="corpo"><span class="tronca forte">{s.nome}</span><span class="secondario piccolo">{s.stato === 'ti-aspetta' ? (s.motivo ?? t('app:barraTitolo.tiAspetta')) : t('app:barraTitolo.terminataErrore')}</span></span>
        <span class="secondario piccolo">{trascorso(s.statoDal, ui.adesso)}</span>
      </button>
    {:else}
      <p class="secondario vuoto">{t('app:barraTitolo.nessunaAttesa')}</p>
    {/each}
  </div>
{/if}

<style>
  .titolo { height: 40px; flex: none; display: flex; align-items: center; background: var(--panel); border-bottom: 1px solid var(--line); -webkit-app-region: drag; }
  button, .voce { -webkit-app-region: no-drag; }
  .sx { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0 8px 0 6px; }
  .logo { display: flex; }
  .marchio { font-weight: 600; }
  .sep { flex: none; width: 1px; height: 16px; margin: 0 4px; background: var(--line); }
  .voce { flex: 0 1 auto; min-width: 0; max-width: 260px; height: 28px; display: flex; align-items: center; gap: 6px; padding: 0 8px; border-radius: 6px; }
  button.voce { border: 0; background: transparent; cursor: pointer; }
  button.voce:hover { background: var(--hover); }
  .progetto { font-weight: 500; flex: none; color: var(--text); }
  .progetto.premuto { background: var(--raised); }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cerca { width: 420px; height: 28px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 8px; border: 1px solid var(--ctl); border-radius: 6px; background: var(--bg); color: var(--text2); text-align: left; cursor: pointer; }
  .cerca span { flex: 1; }
  .cerca:hover { border-color: var(--text2); }
  kbd { flex: none; font: 12px/16px var(--ui); color: var(--text2); }
  .dx { flex: 1; display: flex; justify-content: flex-end; gap: 2px; padding: 0 6px; }
  .icona { position: relative; }
  .pallino { position: absolute; top: -3px; right: -3px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: var(--orange); color: var(--bg); font: 600 12px/16px var(--ui); text-align: center; }
  .fin { width: 46px; height: 40px; flex: none; display: grid; place-items: center; padding: 0; border: 0; background: transparent; color: var(--text); cursor: pointer; }
  .fin:hover { background: var(--hover); }
  .fin.chiudi:hover { background: #c42b1c; color: #fff; }
  .velo-menu { position: fixed; inset: 0; z-index: 19; }
  .menu { position: absolute; top: 40px; left: 6px; z-index: 20; min-width: 280px; padding: 4px; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: var(--ombra); }
  .voce-menu { width: 100%; height: 28px; display: flex; align-items: center; gap: 12px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; color: var(--text); text-align: left; cursor: pointer; }
  .voce-menu span { flex: 1; }
  .voce-menu:hover:not(:disabled), .voce-menu:focus-visible { background: var(--sel); outline: none; }
  .voce-menu:disabled { color: var(--text2); cursor: default; }
  .separatore { height: 1px; margin: 4px 0; background: var(--line); }
  .pop { position: absolute; top: 44px; right: 150px; z-index: 20; width: 380px; padding: 4px; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: var(--ombra); }
  .pop-testa { display: flex; align-items: baseline; gap: 8px; padding: 8px 8px 6px; }
  .pop-testa h2 { margin: 0; font-size: 13px; font-weight: 600; }
  .voce-pop { width: 100%; display: flex; align-items: flex-start; gap: 10px; padding: 6px 8px; border: 0; border-radius: 4px; background: transparent; text-align: left; cursor: pointer; }
  .voce-pop:hover, .voce-pop:focus-visible { background: var(--sel); outline: none; }
  .ic { display: flex; padding-top: 1px; }
  .corpo { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .forte { font-weight: 500; }
  .piccolo { font-size: 12px; }
  .vuoto { margin: 0; padding: 6px 8px; }
</style>
