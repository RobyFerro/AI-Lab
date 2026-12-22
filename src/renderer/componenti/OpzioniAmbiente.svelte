<script lang="ts">
  import type { AmbienteDto, LivelloAmbienteDto, OpzioneClaudeDto } from '../../presentation/contracts/api';
  import { t } from '../i18n.svelte';

  /**
   * Le opzioni di Claude Code date con variabili d'ambiente, per un livello: AI Lab, un progetto o una sessione.
   * Ogni livello sovrascrive quelli sopra; ciò che resta su «Eredita» arriva da sopra o dal predefinito di Claude Code.
   */
  let { livello, incorporato = false, chiudi, modificato = $bindable(false), salva = $bindable(), scarta = $bindable(), applicate = $bindable(false) }: {
    livello: LivelloAmbienteDto;
    /** Dentro le impostazioni di AI Lab: «Applica» salva e resta sulla pagina. */
    incorporato?: boolean;
    chiudi?: () => void;
    /** Ci sono modifiche non ancora salvate. */
    modificato?: boolean;
    /** Per chi ospita la pagina: salva le modifiche (true se riuscito). */
    salva?: () => Promise<boolean>;
    /** Per chi ospita la pagina: torna a ciò che è salvato. */
    scarta?: () => void;
    /** Le ultime modifiche sono state applicate (per il messaggio di chi ospita). */
    applicate?: boolean;
  } = $props();
  const EREDITA = '__eredita__';
  /** Il livello può arrivare da uno stato reattivo: verso il processo principale va una copia semplice, clonabile. */
  const livelloSemplice = () => $state.snapshot(livello) as LivelloAmbienteDto;

  let dati = $state<AmbienteDto | null>(null);
  let valori = $state<Record<string, string | null>>({});
  let altre = $state<{ nome: string; valore: string }[]>([]);
  let errore = $state('');
  let filtro = $state('');
  let salvando = $state(false);
  /** Ciò che è salvato, per sapere se ci sono modifiche. */
  let originale = $state('');
  const impronta = () => JSON.stringify({ v: valori, a: altre.filter((x) => x.nome.trim()) });
  $effect(() => { modificato = !!dati && impronta() !== originale; if (modificato) applicate = false; });

  function rileggi() {
    void window.ade.ambiente.leggi(livelloSemplice()).then((r) => {
      if (!r.ok) { errore = r.errore.messaggio; return; }
      dati = r.valore;
      const noti = new Set(r.valore.catalogo.map((o) => o.nome));
      valori = Object.fromEntries(Object.entries(r.valore.valori).filter(([k]) => noti.has(k)));
      altre = Object.entries(r.valore.valori).filter(([k]) => !noti.has(k)).map(([k, v]) => ({ nome: k, valore: v ?? '' }));
      originale = impronta();
    });
  }
  $effect(() => { rileggi(); });

  const sopra = $derived(livello.tipo === 'ailab' ? 'ailab' : livello.tipo === 'progetto' ? 'progetto' : 'sessione');
  const gruppi = $derived.by(() => {
    const f = filtro.trim().toLowerCase();
    const m = new Map<string, OpzioneClaudeDto[]>();
    for (const o of dati?.catalogo ?? []) {
      if (f && !(o.etichetta + ' ' + o.nome + ' ' + o.descrizione).toLowerCase().includes(f)) continue;
      m.set(o.gruppo, [...(m.get(o.gruppo) ?? []), o]);
    }
    return [...m];
  });
  const quante = $derived(Object.keys(valori).length + altre.filter((a) => a.nome.trim()).length);

  function leggibile(o: OpzioneClaudeDto | undefined, v: string | null): string {
    if (v === null) return t('impostazioni:ambiente.tolta');
    if (o?.tipo === 'interruttore') return v === o.acceso ? t('impostazioni:ambiente.acceso') : v === o.spento ? t('impostazioni:ambiente.spento') : v;
    return v;
  }
  function eredita(o: OpzioneClaudeDto | undefined, nomeVar: string): string {
    const e = dati?.ereditati[nomeVar];
    if (e) return t(e.da === 'progetto' ? 'impostazioni:ambiente.ereditatoProgetto' : 'impostazioni:ambiente.ereditatoAilab', { valore: leggibile(o, e.valore) });
    return o?.predefinito ? t('impostazioni:ambiente.predefinito', { valore: o.predefinito }) : t('impostazioni:ambiente.predefinitoClaude');
  }
  function imposta(nomeVar: string, v: string | null | undefined) {
    const nuovi = { ...valori };
    if (v === undefined) delete nuovi[nomeVar]; else nuovi[nomeVar] = v;
    valori = nuovi;
  }
  /** Interruttore: '' eredita, 'si' acceso, 'no' spento. */
  const statoInterruttore = (o: OpzioneClaudeDto) => (!(o.nome in valori) ? '' : valori[o.nome] === o.acceso ? 'si' : 'no');

  async function salvaOra(): Promise<boolean> {
    errore = '';
    const tutti: Record<string, string | null> = { ...valori };
    for (const a of altre) {
      const n = a.nome.trim();
      if (!n) continue;
      if (n.toUpperCase() in tutti) { errore = t('impostazioni:ambiente.doppia', { nome: n }); return false; }
      // Nell'area libera un valore vuoto toglie la variabile.
      tutti[n] = a.valore.trim() === '' ? null : a.valore;
    }
    salvando = true;
    const r = await window.ade.ambiente.imposta(livelloSemplice(), $state.snapshot(tutti));
    salvando = false;
    if (!r.ok) { errore = r.errore.messaggio; return false; }
    if (incorporato) { applicate = true; rileggi(); } else chiudi?.();
    return true;
  }
  salva = salvaOra;
  scarta = rileggi;
</script>

<div class:incorporato>

  <p class="nota">{t(`impostazioni:ambiente.nota.${sopra}`)}</p>
  {#if !dati}
    <p class="secondario">{errore || t('impostazioni:ambiente.lettura')}</p>
  {:else}
    <div class="barra">
      <input type="search" placeholder={t('impostazioni:ambiente.cerca')} aria-label={t('impostazioni:ambiente.cerca')} bind:value={filtro} />
      <span class="secondario">{quante === 0 ? t('impostazioni:ambiente.nessunaImpostata') : t('impostazioni:ambiente.impostate', { count: quante })}</span>
    </div>
    <div class="elenco">
      {#each gruppi as [gruppo, opzioni] (gruppo)}
        <h3>{gruppo}</h3>
        {#each opzioni as o (o.nome)}
          <div class="riga" class:impostata={o.nome in valori}>
            <div class="testo">
              <span class="forte">{o.etichetta}</span>
              <span class="secondario piccolo">{o.descrizione}</span>
              <span class="mono piccolo secondario">{o.nome}</span>
            </div>
            <div class="controllo">
              {#if o.tipo === 'interruttore'}
                <select aria-label={o.etichetta} value={statoInterruttore(o)} onchange={(e) => { const v = e.currentTarget.value; imposta(o.nome, v === '' ? undefined : v === 'si' ? o.acceso! : (o.spento ?? null)); }}>
                  <option value="">{t('impostazioni:ambiente.eredita', { valore: eredita(o, o.nome) })}</option>
                  <option value="si">{t('impostazioni:ambiente.accesoOpzione')}</option>
                  <option value="no">{t('impostazioni:ambiente.spentoOpzione')}</option>
                </select>
              {:else if o.tipo === 'scelta'}
                <select aria-label={o.etichetta} value={o.nome in valori ? (valori[o.nome] ?? EREDITA) : EREDITA} onchange={(e) => { const v = e.currentTarget.value; imposta(o.nome, v === EREDITA ? undefined : v); }}>
                  <option value={EREDITA}>{t('impostazioni:ambiente.eredita', { valore: eredita(o, o.nome) })}</option>
                  {#each o.valori ?? [] as v (v)}<option value={v}>{v}</option>{/each}
                </select>
              {:else}
                <input type={o.tipo === 'numero' ? 'number' : 'text'} min={o.minimo} max={o.massimo} aria-label={o.etichetta}
                  placeholder={t('impostazioni:ambiente.eredita', { valore: eredita(o, o.nome) })} value={valori[o.nome] ?? ''}
                  oninput={(e) => { const v = e.currentTarget.value.trim(); imposta(o.nome, v === '' ? undefined : v); }} />
              {/if}
            </div>
          </div>
        {/each}
      {/each}
      {#if !filtro}
        <h3>{t('impostazioni:ambiente.altre.titolo')}</h3>
        <p class="nota">{t(`impostazioni:ambiente.altre.nota.${sopra}`, { pagina: 'env-vars' })}</p>
        {#each altre as a, i (i)}
          <div class="libera">
            <input class="mono" placeholder={t('impostazioni:ambiente.altre.segnapostoNome')} aria-label={t('impostazioni:ambiente.altre.nome')} bind:value={a.nome} />
            <span>=</span>
            <input placeholder={a.nome && dati.ereditati[a.nome.trim().toUpperCase()] ? t('impostazioni:ambiente.altre.ora', { valore: eredita(undefined, a.nome.trim().toUpperCase()) }) : t('impostazioni:ambiente.altre.valore')} aria-label={a.nome ? t('impostazioni:ambiente.altre.valoreDi', { nome: a.nome }) : t('impostazioni:ambiente.altre.valoreQuesta')} bind:value={a.valore} />
            <button class="btn" aria-label={t('impostazioni:ambiente.altre.togliRiga', { nome: a.nome })} onclick={() => (altre = altre.filter((_, j) => j !== i))}>{t('impostazioni:ambiente.altre.togli')}</button>
          </div>
        {/each}
        <button class="btn" onclick={() => (altre = [...altre, { nome: '', valore: '' }])}>{t('impostazioni:ambiente.altre.aggiungi')}</button>
      {/if}
    </div>
    {#if errore}<p class="errore" role="alert">{errore}</p>{/if}
    <div class="azioni">
      <button class="btn" onclick={() => { valori = {}; altre = []; }} disabled={quante === 0}>{t('impostazioni:ambiente.ereditaTutto')}</button>
      <span class="spazio"></span>
      {#if !incorporato}
        <button class="btn primario" disabled={salvando} onclick={() => void salvaOra()}>{salvando ? t('impostazioni:ambiente.salvo') : t('impostazioni:ambiente.salva')}</button>
        <button class="btn" onclick={chiudi}>{t('impostazioni:ambiente.annulla')}</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .nota { margin: 0 0 12px; color: var(--text2); font-size: 12px; }
  .barra { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
  .barra input { flex: 1; }
  .elenco { max-height: 56vh; overflow: auto; padding-right: 4px; }
  .incorporato .elenco { max-height: none; overflow: visible; }
  .azioni { align-items: center; }
  h3 { margin: 16px 0 6px; font-size: 13px; font-weight: 600; }
  .riga { display: flex; gap: 16px; align-items: center; padding: 6px 8px; border-radius: 6px; }
  .riga.impostata { background: color-mix(in srgb, var(--blue) 8%, transparent); box-shadow: inset 2px 0 0 var(--blue); }
  .testo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .controllo { width: 280px; flex: none; }
  .controllo select, .controllo input { width: 100%; }
  .piccolo { font-size: 12px; }
  .mono { font-family: var(--mono); }
  .forte { font-weight: 600; }
  .libera { display: flex; gap: 8px; align-items: center; margin-bottom: 6px; }
  .libera input:first-child { width: 280px; }
  .libera input:nth-child(3) { flex: 1; }
  .errore { color: var(--red); margin: 8px 0 0; }
  .azioni { display: flex; gap: 8px; margin-top: 16px; }
  .spazio { flex: 1; }
</style>
