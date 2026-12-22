<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { RamiDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import type { NomeIcona } from '../icone';
  import { caricaCopie, SOLO, ui, type AperturaRami } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  /**
   * Il menu dei rami, come negli IDE JetBrains: ricerca in alto, azioni sul remoto, poi i rami. Scegliere un ramo apre le sue azioni.
   * Il fuoco resta nella ricerca: frecce per muoversi, Invio o destra per aprire, sinistra o Esc per tornare indietro.
   */
  let { m: apertura }: { m: AperturaRami } = $props();
  // Si fissa all'apertura (ogni apertura è un componente nuovo): chiuso il menu, la prop non c'è più.
  const m = untrack(() => apertura);
  const uid = $props.id();
  const LARGO = 340, LARGO_AZIONI = 280;
  const bersaglio = $derived({ idProgetto: m.idProgetto, percorso: m.percorso });
  const copia = $derived((ui.copie[m.idProgetto] ?? []).find((c) => c.percorso.toLowerCase() === m.percorso.toLowerCase()));
  const alLavoro = $derived(ui.sessioni.filter((s) => copia?.sessioni.includes(s.id) && s.stato === 'al-lavoro').map((s) => s.nome));
  let dati = $state<RamiDto | null>(null);
  let filtro = $state('');
  let attiva = $state(0);
  let chiusi = $state<Record<string, boolean>>({});
  let corso = $state('');
  let esito = $state('');
  let errore = $state('');
  let campo = $state<HTMLInputElement>();
  let elenco = $state<HTMLDivElement>();
  let azioni = $state<{ ramo: string; remoto: boolean; occupato: string | null; x: number; y: number; scelta: number } | null>(null);

  type Voce = { chiave: string; testo: string; icona: NomeIcona | null; gruppo?: 'locali' | 'remoti'; ramo?: string; remoto?: boolean; occupato?: string | null; nota?: string; esegui?: () => void };
  const combacia = (s: string) => s.toLowerCase().includes(filtro.trim().toLowerCase());
  const comandi = $derived<Voce[]>([
    { chiave: 'pull', testo: t('git:rami.pull'), icona: 'scarica' as const, nota: copia?.indietro ? '↓' + copia.indietro : '', esegui: chiediPull },
    { chiave: 'fetch', testo: t('git:rami.fetch'), icona: 'aggiorna' as const, esegui: () => void remoto('scarica') },
  ].filter((v) => combacia(v.testo)));
  const locali = $derived<Voce[]>((dati?.locali ?? []).filter((r) => combacia(r.nome)).map((r) => ({ chiave: 'l:' + r.nome, testo: r.nome, icona: 'ramo', ramo: r.nome, remoto: false, occupato: r.occupato, nota: r.occupato ? t('git:rami.occupato', { copia: r.occupato }) : '' })));
  const remoti = $derived<Voce[]>((dati?.soloRemoti ?? []).filter(combacia).map((r) => ({ chiave: 'r:' + r, testo: r, icona: 'ramo', ramo: r, remoto: true, occupato: null })));
  // Con una ricerca in corso i gruppi si mostrano sempre aperti: un ramo trovato non può restare nascosto.
  const aperto = (g: string) => !!filtro.trim() || !chiusi[g];
  const gruppo = (g: 'locali' | 'remoti', voci: Voce[]): Voce[] => voci.length ? [{ chiave: g, testo: t(`git:rami.${g}`), icona: null, gruppo: g, esegui: () => (chiusi[g] = !chiusi[g]) }, ...(aperto(g) ? voci : [])] : [];
  const voci = $derived([...comandi, ...gruppo('locali', locali), ...gruppo('remoti', remoti)]);
  const vociAzioni = $derived(azioni ? [
    { testo: 'Checkout', nota: azioni.occupato ? t('git:rami.occupato', { copia: azioni.occupato }) : '', spenta: azioni.ramo === dati?.corrente || !!azioni.occupato, esegui: () => chiediCheckout(azioni!.ramo) },
    { testo: t('git:rami.nuovaSessione', { ramo: azioni.ramo }), nota: '', spenta: !!SOLO, esegui: () => { const a = azioni!; chiudi(false); ui.dialogo = { tipo: 'sessione', idProgetto: m.idProgetto, partiDa: { ramo: a.ramo, daRemoto: a.remoto } }; } },
  ] : []);

  const leggi = async () => { const r = await window.ade.versioni.rami($state.snapshot(bersaglio)); if (r.ok) dati = r.valore; else errore = r.errore.messaggio; };
  $effect(() => { campo?.focus(); });
  // Riaperto dopo una conferma: l'operazione confermata parte subito, e il suo esito si legge qui.
  let partito = false;
  $effect(() => { if (partito) return; partito = true; void leggi(); if (m.avvia === 'pull') void remoto('aggiorna'); else if (m.avvia === 'fetch') void remoto('scarica'); else if (m.avvia === 'chiedi-pull') chiediPull(); else if (m.avvia) void checkout(m.avvia.ramo); });
  $effect(() => { const cerca = filtro.trim(); attiva = cerca ? Math.max(0, untrack(() => voci).findIndex((v) => v.ramo)) : 0; azioni = null; });

  function chiudi(fuoco = true) { ui.menuRami = null; if (fuoco && m.ritorno?.isConnected) m.ritorno.focus(); }
  const detto = (e: { messaggio: string; descrizione?: string | undefined }) => e.messaggio + (e.descrizione ? '\n' + e.descrizione : '');

  async function esegui(testo: string, azione: () => ReturnType<typeof window.ade.versioni.scarica>, bene: string): Promise<boolean> {
    if (corso) return false;
    corso = testo; esito = ''; errore = ''; azioni = null;
    const r = await azione();
    corso = '';
    ui.versioneGit++;
    await Promise.all([caricaCopie(), leggi()]);
    if (r.ok) esito = bene; else errore = detto(r.errore);
    return r.ok;
  }
  const remoto = (quale: 'aggiorna' | 'scarica') => esegui(t(quale === 'aggiorna' ? 'git:rami.corso.pull' : 'git:rami.corso.fetch'), () => window.ade.versioni[quale]($state.snapshot(bersaglio)), t(quale === 'aggiorna' ? 'git:commit.aggiornato' : 'git:commit.scaricato'));
  async function checkout(ramo: string) {
    if (await esegui(t('git:rami.corso.checkout', { ramo }), () => window.ade.versioni.cambiaRamo($state.snapshot(bersaglio), ramo), '') && ui.menuRami === m) chiudi();
  }
  // Se un agente sta scrivendo in quella cartella si chiede prima; altrimenti si fa e basta, come in un IDE.
  function chiediPull() {
    if (!alLavoro.length) { void remoto('aggiorna'); return; }
    chiudi(false);
    ui.dialogo = { tipo: 'pull', ramo: copia?.ramo || 'HEAD', altre: alLavoro, conferma: () => (ui.menuRami = { ...m, avvia: 'pull' }) };
  }
  function chiediCheckout(ramo: string) {
    if (!alLavoro.length) { void checkout(ramo); return; }
    chiudi(false);
    ui.dialogo = { tipo: 'conferma', titolo: t('git:rami.conferma.titolo', { ramo }), testo: alLavoro.length === 1 ? t('git:dialogoPull.altraAlLavoro', { nome: alLavoro[0] }) : t('git:dialogoPull.altreAlLavoro', { count: alLavoro.length }), pulsante: 'Checkout', conferma: () => (ui.menuRami = { ...m, avvia: { ramo } }) };
  }

  function apriAzioni(i: number) {
    const v = voci[i], riga = elenco?.querySelector<HTMLElement>(`[data-i="${i}"]`);
    if (!v?.ramo || !riga) return;
    const r = riga.getBoundingClientRect();
    const x = r.right + LARGO_AZIONI + 4 <= window.innerWidth ? r.right + 4 : Math.max(4, r.left - LARGO_AZIONI - 4);
    azioni = { ramo: v.ramo, remoto: !!v.remoto, occupato: v.occupato ?? null, x, y: Math.min(r.top - 4, window.innerHeight - 80), scelta: 0 };
    azioni.scelta = Math.max(0, vociAzioni.findIndex((a) => !a.spenta));
  }
  function prendi(i: number) {
    attiva = i;
    const v = voci[i];
    if (!v || corso) return;
    if (v.ramo) { if (azioni?.ramo === v.ramo) azioni = null; else apriAzioni(i); } else { azioni = null; v.esegui?.(); }
    campo?.focus();
  }
  function tasti(e: KeyboardEvent) {
    const giu = e.key === 'ArrowDown', su = e.key === 'ArrowUp';
    if (e.key === 'Escape' || (e.key === 'ArrowLeft' && azioni)) { if (azioni) azioni = null; else chiudi(); }
    else if (e.key === 'Tab') chiudi();
    else if (azioni && (giu || su)) { const n = vociAzioni.length; let s = azioni.scelta; do s = (s + (giu ? 1 : n - 1)) % n; while (vociAzioni[s]!.spenta && s !== azioni.scelta); azioni.scelta = s; }
    else if (azioni && e.key === 'Enter') { const a = vociAzioni[azioni.scelta]; if (a && !a.spenta) a.esegui(); }
    else if ((giu || su) && voci.length) { attiva = (attiva + (giu ? 1 : voci.length - 1)) % voci.length; void tick().then(() => elenco?.querySelector('.attiva')?.scrollIntoView({ block: 'nearest' })); }
    else if (e.key === 'Enter') prendi(attiva);
    else if (e.key === 'ArrowRight' && voci[attiva]?.ramo && campo?.selectionStart === filtro.length) apriAzioni(attiva);
    else return;
    e.preventDefault(); e.stopPropagation();
  }
</script>

<div class="cattura-rami" role="presentation" onpointerdown={() => chiudi()}></div>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="rami" role="dialog" tabindex="-1" aria-label={t('git:rami.etichetta')} style:left="{Math.max(4, Math.min(m.x, window.innerWidth - LARGO - 4))}px" style:top="{m.y}px" style:width="{LARGO}px" style:max-height="min(520px, calc(100vh - {m.y + 12}px))" onkeydown={tasti}>
  <div class="ricerca"><Icona nome="cerca" /><input bind:this={campo} bind:value={filtro} placeholder={t('git:rami.cerca')} aria-label={t('git:rami.cerca')} role="combobox" aria-expanded="true" aria-controls="{uid}-elenco" aria-activedescendant="{uid}-{attiva}" /></div>
  <div class="elenco" id="{uid}-elenco" role="listbox" aria-label={t('git:rami.etichetta')} bind:this={elenco} onscroll={() => (azioni = null)}>
    {#each voci as v, i (v.chiave)}
      {#if v.gruppo && i > 0 && !voci[i - 1]!.ramo && !voci[i - 1]!.gruppo}<div class="linea" role="separator"></div>{/if}
      <div id="{uid}-{i}" data-i={i} class="voce" class:attiva={i === attiva} class:testa={!!v.gruppo} class:ramo={!!v.ramo} role="option" tabindex="-1" aria-selected={i === attiva} onclick={() => prendi(i)} onpointermove={() => { if (!azioni) attiva = i; }}>
        {#if v.gruppo}<span class="verso" class:chiuso={!aperto(v.gruppo)}><Icona nome="freccia" dim={12} /></span>{:else if v.icona}<Icona nome={v.icona} />{/if}
        <span class="tronca" class:corrente={!!v.ramo && v.ramo === dati?.corrente} title={v.testo}>{v.testo}</span>
        {#if v.ramo && v.ramo === dati?.corrente}<span class="nota">{t('git:rami.corrente')}</span>{:else if v.nota}<span class="nota">{v.nota}</span>{/if}
        {#if v.ramo}<span class="oltre"><Icona nome="freccia" dim={12} /></span>{/if}
      </div>
    {/each}
    {#if dati && !voci.length}<p class="vuoto">{t('git:rami.nessuno')}</p>{/if}
    {#if !dati && !errore}<p class="vuoto">{t('git:lettura')}</p>{/if}
  </div>
  {#if corso || esito || errore}<p class="piede" class:male={!!errore && !corso} role="status">{corso || errore || esito}</p>{/if}
</div>
{#if azioni}
  <div class="rami azioni" role="menu" tabindex="-1" aria-label={azioni.ramo} style:left="{azioni.x}px" style:top="{azioni.y}px" style:width="{LARGO_AZIONI}px">
    {#each vociAzioni as a, i (i)}
      <button role="menuitem" tabindex="-1" class="voce" class:attiva={i === azioni.scelta && !a.spenta} disabled={a.spenta} title={a.testo} onpointermove={() => { if (azioni) azioni.scelta = i; }} onclick={a.esegui}><span class="tronca">{a.testo}</span>{#if a.nota}<span class="nota">{a.nota}</span>{/if}</button>
    {/each}
  </div>
{/if}

<style>
  .cattura-rami { position: fixed; inset: 0; z-index: 59; -webkit-app-region: no-drag; }
  .rami { position: fixed; z-index: 60; display: flex; flex-direction: column; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: var(--ombra); outline: none; -webkit-app-region: no-drag; }
  .ricerca { flex: none; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border-bottom: 1px solid var(--line); color: var(--text2); }
  .ricerca input { flex: 1; min-width: 0; height: 28px; padding: 0; border: 0; background: transparent; outline: none; }
  .elenco { flex: 1; min-height: 0; overflow: auto; padding: 4px; }
  .azioni { padding: 4px; }
  .voce { display: flex; align-items: center; gap: 8px; width: 100%; height: 28px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; color: var(--text); text-align: left; cursor: pointer; }
  .voce.attiva { background: var(--sel); }
  .voce:disabled { opacity: .55; cursor: default; }
  .voce.ramo { padding-left: 24px; }
  .testa { color: var(--text2); font-weight: 600; font-size: 12px; }
  .verso, .oltre { display: grid; flex: none; color: var(--text2); }
  .verso.chiuso, .oltre { transform: rotate(-90deg); }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .corrente { font-weight: 600; }
  .nota { flex: none; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--text2); }
  .linea { height: 1px; margin: 4px 0; background: var(--line); }
  .vuoto { margin: 6px 8px; color: var(--text2); }
  .piede { flex: none; margin: 0; padding: 8px 12px; border-top: 1px solid var(--line); font-size: 12px; color: var(--text2); white-space: pre-wrap; overflow-wrap: anywhere; max-height: 130px; overflow: auto; }
  .male { color: var(--red); }
</style>
