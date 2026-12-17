<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  import type { AmbienteDto, LivelloAmbienteDto, OpzioneClaudeDto } from '../../presentation/contracts/api';

  /**
   * Le opzioni di Claude Code date con variabili d'ambiente, per un livello: AI Lab, un progetto o una sessione.
   * Ogni livello sovrascrive quelli sopra; ciò che resta su «Eredita» arriva da sopra o dal predefinito di Claude Code.
   */
  let { livello, nome }: { livello: LivelloAmbienteDto; nome: string } = $props();
  const chiudi = () => (ui.dialogo = null);
  const EREDITA = '__eredita__';
  /** ui.dialogo è uno stato reattivo: verso il processo principale va una copia semplice, clonabile. */
  const livelloSemplice = () => $state.snapshot(livello) as LivelloAmbienteDto;

  let dati = $state<AmbienteDto | null>(null);
  let valori = $state<Record<string, string | null>>({});
  let altre = $state<{ nome: string; valore: string }[]>([]);
  let errore = $state('');
  let filtro = $state('');
  let salvando = $state(false);

  $effect(() => {
    void window.ade.ambiente.leggi(livelloSemplice()).then((r) => {
      if (!r.ok) { errore = r.errore.messaggio; return; }
      dati = r.valore;
      const noti = new Set(r.valore.catalogo.map((o) => o.nome));
      valori = Object.fromEntries(Object.entries(r.valore.valori).filter(([k]) => noti.has(k)));
      altre = Object.entries(r.valore.valori).filter(([k]) => !noti.has(k)).map(([k, v]) => ({ nome: k, valore: v ?? '' }));
    });
  });

  const sopra = $derived(livello.tipo === 'ailab' ? 'dal predefinito di Claude Code' : livello.tipo === 'progetto' ? 'da AI Lab' : 'dal progetto o da AI Lab');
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
    if (v === null) return 'tolta';
    if (o?.tipo === 'interruttore') return v === o.acceso ? 'acceso' : v === o.spento ? 'spento' : v;
    return v;
  }
  function eredita(o: OpzioneClaudeDto | undefined, nomeVar: string): string {
    const e = dati?.ereditati[nomeVar];
    if (e) return `${leggibile(o, e.valore)} (da ${e.da})`;
    return o?.predefinito ? `predefinito: ${o.predefinito}` : 'predefinito di Claude Code';
  }
  function imposta(nomeVar: string, v: string | null | undefined) {
    const nuovi = { ...valori };
    if (v === undefined) delete nuovi[nomeVar]; else nuovi[nomeVar] = v;
    valori = nuovi;
  }
  /** Interruttore: '' eredita, 'si' acceso, 'no' spento. */
  const statoInterruttore = (o: OpzioneClaudeDto) => (!(o.nome in valori) ? '' : valori[o.nome] === o.acceso ? 'si' : 'no');

  async function salva() {
    errore = '';
    const tutti: Record<string, string | null> = { ...valori };
    for (const a of altre) {
      const n = a.nome.trim();
      if (!n) continue;
      if (n.toUpperCase() in tutti) { errore = `«${n}» compare due volte.`; return; }
      // Nell'area libera un valore vuoto toglie la variabile.
      tutti[n] = a.valore.trim() === '' ? null : a.valore;
    }
    salvando = true;
    const r = await window.ade.ambiente.imposta(livelloSemplice(), $state.snapshot(tutti));
    salvando = false;
    if (r.ok) chiudi(); else errore = r.errore.messaggio;
  }
</script>

<Dialogo titolo="Opzioni di Claude · {nome}" {chiudi} largo>
  <p class="nota">Variabili d'ambiente passate a Claude Code all'avvio. Ciò che lasci su «Eredita» arriva {sopra}. Le sessioni già avviate le prendono al prossimo avvio. Le credenziali non si salvano qui: AI Lab le terrebbe in chiaro.</p>
  {#if !dati}
    <p class="secondario">{errore || 'Lettura…'}</p>
  {:else}
    <div class="barra">
      <input type="search" placeholder="Cerca un'opzione" aria-label="Cerca un'opzione" bind:value={filtro} />
      <span class="secondario">{quante === 0 ? 'Nessuna impostata qui' : quante === 1 ? 'Una impostata qui' : `${quante} impostate qui`}</span>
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
                  <option value="">Eredita: {eredita(o, o.nome)}</option>
                  <option value="si">Acceso</option>
                  <option value="no">Spento</option>
                </select>
              {:else if o.tipo === 'scelta'}
                <select aria-label={o.etichetta} value={o.nome in valori ? (valori[o.nome] ?? EREDITA) : EREDITA} onchange={(e) => { const v = e.currentTarget.value; imposta(o.nome, v === EREDITA ? undefined : v); }}>
                  <option value={EREDITA}>Eredita: {eredita(o, o.nome)}</option>
                  {#each o.valori ?? [] as v (v)}<option value={v}>{v}</option>{/each}
                </select>
              {:else}
                <input type={o.tipo === 'numero' ? 'number' : 'text'} min={o.minimo} max={o.massimo} aria-label={o.etichetta}
                  placeholder="Eredita: {eredita(o, o.nome)}" value={valori[o.nome] ?? ''}
                  oninput={(e) => { const v = e.currentTarget.value.trim(); imposta(o.nome, v === '' ? undefined : v); }} />
              {/if}
            </div>
          </div>
        {/each}
      {/each}
      {#if !filtro}
        <h3>Altre variabili</h3>
        <p class="nota">Qualunque altra variabile di Claude Code (elenco completo nella documentazione, pagina env-vars). Valore vuoto: la variabile viene tolta anche se arriva {sopra}.</p>
        {#each altre as a, i (i)}
          <div class="libera">
            <input class="mono" placeholder="NOME_VARIABILE" aria-label="Nome della variabile" bind:value={a.nome} />
            <span>=</span>
            <input placeholder={a.nome && dati.ereditati[a.nome.trim().toUpperCase()] ? `ora: ${eredita(undefined, a.nome.trim().toUpperCase())}` : 'valore'} aria-label="Valore di {a.nome || 'questa variabile'}" bind:value={a.valore} />
            <button class="btn" aria-label="Togli la riga {a.nome}" onclick={() => (altre = altre.filter((_, j) => j !== i))}>Togli</button>
          </div>
        {/each}
        <button class="btn" onclick={() => (altre = [...altre, { nome: '', valore: '' }])}>Aggiungi una variabile</button>
      {/if}
    </div>
    {#if errore}<p class="errore" role="alert">{errore}</p>{/if}
    <div class="azioni">
      <button class="btn" onclick={() => { valori = {}; altre = []; }} disabled={quante === 0}>Eredita tutto</button>
      <span class="spazio"></span>
      <button class="btn primario" disabled={salvando} onclick={() => void salva()}>{salvando ? 'Salvo…' : 'Salva'}</button>
      <button class="btn" onclick={chiudi}>Annulla</button>
    </div>
  {/if}
</Dialogo>

<style>
  .nota { margin: 0 0 12px; color: var(--text2); font-size: 12px; }
  .barra { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
  .barra input { flex: 1; }
  .elenco { max-height: 56vh; overflow: auto; padding-right: 4px; }
  h3 { margin: 16px 0 6px; font-size: 13px; font-weight: 600; }
  .riga { display: flex; gap: 16px; align-items: center; padding: 6px 8px; border-radius: 6px; }
  .riga.impostata { background: rgba(111, 158, 250, .08); box-shadow: inset 2px 0 0 var(--blue); }
  .testo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .controllo { width: 280px; flex: none; }
  .controllo select, .controllo input { width: 100%; }
  .piccolo { font-size: 11px; }
  .mono { font-family: var(--mono); }
  .forte { font-weight: 600; }
  .libera { display: flex; gap: 8px; align-items: center; margin-bottom: 6px; }
  .libera input:first-child { width: 280px; }
  .libera input:nth-child(3) { flex: 1; }
  .errore { color: var(--red); margin: 8px 0 0; }
  .azioni { display: flex; gap: 8px; margin-top: 16px; }
  .spazio { flex: 1; }
</style>
