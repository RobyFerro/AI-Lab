<script lang="ts">
  import { EditorView, basicSetup } from 'codemirror';
  import { Compartment, EditorState } from '@codemirror/state';
  import { keymap } from '@codemirror/view';
  import { indentWithTab } from '@codemirror/commands';
  import { LanguageDescription } from '@codemirror/language';
  import { languages } from '@codemirror/language-data';
  import { oneDark } from '@codemirror/theme-one-dark';
  import { onDestroy, onMount } from 'svelte';

  /**
   * Editor di un file di testo (CodeMirror 6). Lavora sempre con a capo LF e senza BOM: le abitudini del file
   * le rimette il salvataggio nel processo principale. Il testo vive qui; chi lo usa sa che è cambiato (onCambia),
   * riceve la richiesta di salvare (Ctrl+S, onSalva) e il testo quando l'editor sparisce (onLascia).
   */
  let { testo, percorso, riga, vaiA, onCambia, onSalva, onLascia }: { testo: string; percorso: string; riga?: number; vaiA?: number; onCambia: () => void; onSalva: () => void; onLascia?: (testo: string) => void } = $props();

  let contenitore = $state<HTMLDivElement>();
  let vista = $state.raw<EditorView>();
  const lingua = new Compartment();
  /** Le sostituzioni fatte da qui (ricarica dal disco) non sono modifiche dell'utente. */
  let daFuori = false;

  const tema = EditorView.theme({
    '&': { height: '100%', fontSize: '13px', backgroundColor: 'var(--bg)' },
    '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '20px' },
    '.cm-gutters': { backgroundColor: 'var(--bg)', borderRight: '1px solid var(--line)' },
  }, { dark: true });

  onMount(() => {
    const iniziale = untrackTesto();
    vista = new EditorView({
      parent: contenitore!,
      state: EditorState.create({
        doc: iniziale,
        extensions: [
          basicSetup,
          keymap.of([{ key: 'Mod-s', preventDefault: true, run: () => { onSalva(); return true; } }, indentWithTab]),
          oneDark, tema, lingua.of([]),
          EditorView.updateListener.of((u) => { if (u.docChanged && !daFuori) onCambia(); }),
        ],
      }),
    });
    vista.focus();
    // La grammatica si carica solo quando serve, come Shiki nella vista in lettura.
    const descr = LanguageDescription.matchFilename(languages, percorso.split('/').pop() ?? percorso);
    void descr?.load().then((l) => vista?.dispatch({ effects: lingua.reconfigure(l) })).catch(() => undefined);
  });
  // Prima di sparire (cambio di scheda o di modo) consegna il testo: la bozza sopravvive fuori dal componente.
  onDestroy(() => { if (vista) { onLascia?.(vista.state.doc.toString()); vista.destroy(); } });

  // Aperto da un link «file:riga»: il cursore va all'inizio di quella riga, in vista.
  $effect(() => {
    void vaiA;
    const v = vista, n = riga;
    if (!v || !n) return;
    const l = v.state.doc.line(Math.min(Math.max(1, n), v.state.doc.lines));
    v.dispatch({ selection: { anchor: l.from }, effects: EditorView.scrollIntoView(l.from, { y: 'center' }) });
  });

  // Il testo iniziale si legge una volta sola: dopo, il documento è dell'editor.
  function untrackTesto() { return testo; }

  /** Il testo che c'è adesso nell'editor. */
  export function contenuto(): string { return vista?.state.doc.toString() ?? testo; }
  /** Sostituisce tutto il documento (ricarica dal disco), tenendo il cursore dov'era se la riga esiste ancora. */
  export function sostituisci(nuovo: string): void {
    if (!vista || vista.state.doc.toString() === nuovo) return;
    const pos = Math.min(vista.state.selection.main.head, nuovo.length);
    daFuori = true;
    try { vista.dispatch({ changes: { from: 0, to: vista.state.doc.length, insert: nuovo }, selection: { anchor: pos } }); }
    finally { daFuori = false; }
  }
</script>

<div class="editor" bind:this={contenitore}></div>

<style>
  .editor { position: absolute; inset: 0; }
  .editor :global(.cm-editor.cm-focused) { outline: none; }
</style>
