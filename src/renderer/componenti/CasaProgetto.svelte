<script lang="ts">
  import type { ConsumiProgettoDto, CopiaDto, HarnessDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import Riepilogo from './progetto/Riepilogo.svelte';
  import Worktree from './progetto/Worktree.svelte';
  import Harness from './progetto/Harness.svelte';
  import Impostazioni from './progetto/Impostazioni.svelte';
  import Attivita from './progetto/Attivita.svelte';
  import Git from './progetto/Git.svelte';
  import Note from './progetto/Note.svelte';
  import { esito, sessioniDi, ui, type SezioneProgetto } from '../stato.svelte';
  import { giornoLocale } from '../formati';
  import { t } from '../i18n.svelte';

  let { id, sezione }: { id: string; sezione: SezioneProgetto } = $props();
  const progetto = $derived(ui.progetti.find((p) => p.id === id));
  const sessioni = $derived(ui.sessioni.filter((s) => s.idProgetto === id));
  // Anche le conversazioni avviate da un terminale qualsiasi: si mostrano come le altre.
  const voci = $derived(sessioniDi(id).filter((s) => !s.archiviata));
  // Le archiviate restano fuori anche dal riepilogo: si ritrovano nell'albero col filtro «Archiviate».
  let copie = $state<CopiaDto[]>([]);
  /** La prima lettura con il dettaglio è arrivata (anche se fallita): da lì «0 copie» è un dato, non un'attesa. */
  let letto = $state(false);
  let consumi = $state<ConsumiProgettoDto | null>(null);
  let harness = $state<HarnessDto | null>(null);
  // La lettura leggera (ui.copie) arriva prima di quella con il dettaglio: una copia che non c'è più sparisce subito.
  const visibili = $derived(ui.copie[progetto.id]?.length ? copie.filter((c) => ui.copie[progetto.id]!.some((x) => x.percorso === c.percorso)) : copie);
  const base = $derived(visibili.find((c) => c.base)?.base ?? null);

  async function aggiorna() {
    const [c, k] = await Promise.all([window.ade.versioni.copie(id, true), window.ade.consumi.progetto(id, giornoLocale())]);
    if (c.ok) copie = c.valore;
    letto = true;
    if (k.ok) consumi = k.valore;
  }

  let ultimoId = '';
  $effect(() => {
    void ui.copie[id]; void sessioni.length;
    if (id !== ultimoId) { copie = []; letto = false; consumi = null; harness = null; ultimoId = id; void window.ade.harness.leggi(id, 'claude').then((r) => { if (r.ok) harness = r.valore; }); }
    void aggiorna();
    const t = setInterval(() => void aggiorna(), 5000);
    return () => clearInterval(t);
  });

  const SEZIONI = $derived<{ id: SezioneProgetto; nome: string; tasto: string }[]>([
    { id: 'riepilogo', nome: t('progetto:sezioni.riepilogo'), tasto: 'Alt+0' },
    { id: 'note', nome: t('progetto:sezioni.note'), tasto: '' },
    { id: 'harness', nome: t('progetto:sezioni.harness'), tasto: 'Alt+5' },
    { id: 'git', nome: 'Git', tasto: 'Alt+3' },
    { id: 'worktree', nome: t('progetto:sezioni.worktree'), tasto: 'Alt+6' },
    { id: 'attivita', nome: t('progetto:sezioni.attivita'), tasto: 'Alt+7' },
    { id: 'impostazioni', nome: t('progetto:sezioni.impostazioni'), tasto: 'Alt+8' },
  ]);
  const vai = (s: SezioneProgetto) => (ui.vista = { tipo: 'progetto', id, sezione: s });
</script>

{#if progetto}
  <section class="casa" aria-label={t('progetto:casa.etichetta', { nome: progetto.nome })}>
    <header>
      <div class="testa">
        <span class="ic" aria-hidden="true"><Icona nome="strati" dim={20} /></span>
        <div class="titoli">
          <h1>{progetto.nome}</h1>
          <p class="secondario">{[progetto.cartella, base ? t('progetto:casa.ramoBase', { ramo: base }) : progetto.haGit ? null : t('progetto:casa.senzaGit'), visibili.length > 1 ? t('progetto:generale.copie', { count: visibili.length }) : null, t('progetto:generale.sessioni', { count: voci.length })].filter(Boolean).join(' · ')}</p>
        </div>
        <span class="spazio"></span>
        <button class="btn primario grande" onclick={() => (ui.dialogo = { tipo: 'sessione', idProgetto: id })}><Icona nome="piu" />{t('progetto:generale.nuovaSessione')}</button>
      </div>
      <div class="sezioni" role="tablist" aria-label={t('progetto:casa.sezioni')}>
        {#each SEZIONI as s (s.id)}
          <button role="tab" aria-selected={sezione === s.id} class:sel={sezione === s.id} title={s.tasto ? `${s.nome} (${s.tasto})` : s.nome} onclick={() => vai(s.id)}>{s.nome}</button>
        {/each}
      </div>
    </header>
    <div class="contenuto" class:pieno={sezione === 'git' || sezione === 'note'}>
      {#if sezione === 'riepilogo'}
        <Riepilogo {progetto} sessioni={voci} copie={visibili} {consumi} {harness} />
      {:else if sezione === 'attivita'}
        <Attivita {progetto} {sessioni} />
      {:else if sezione === 'impostazioni'}
        <Impostazioni {progetto} />
      {:else if sezione === 'git'}
        <Git {progetto} copie={ui.copie[progetto.id]?.length ? ui.copie[progetto.id]! : visibili} />
      {:else if sezione === 'note'}
        <Note {progetto} />
      {:else if sezione === 'harness'}
        <Harness {progetto} />
      {:else}
        <Worktree {progetto} {sessioni} copie={visibili} {letto} />
      {/if}
    </div>
  </section>
{/if}

<style>
  .casa { flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--bg); }
  header { flex: none; background: var(--panel); border-bottom: 1px solid var(--line); padding: 0 24px; }
  .testa { display: flex; align-items: center; gap: 12px; padding: 14px 0 8px; }
  .ic { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 8px; background: var(--raised); color: var(--text); }
  .titoli { min-width: 0; }
  h1 { margin: 0; font-size: 20px; line-height: 26px; font-weight: 600; }
  .titoli p { margin: 0; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .spazio { flex: 1; }
  .grande { display: inline-flex; align-items: center; gap: 6px; }
  .sezioni { display: flex; gap: 4px; }
  .sezioni button { height: 32px; padding: 0 10px; border: 0; background: transparent; color: var(--text2); cursor: pointer; box-shadow: inset 0 -2px 0 transparent; }
  .sezioni button:hover { color: var(--text); }
  .sezioni button.sel { color: var(--text); font-weight: 600; box-shadow: inset 0 -2px 0 var(--tab); }
  .contenuto { flex: 1; min-height: 0; overflow: auto; padding: 16px 24px 24px; }
  .contenuto.pieno { padding: 0; overflow: hidden; }
</style>
