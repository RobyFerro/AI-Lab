<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import OpzioniAmbiente from './OpzioniAmbiente.svelte';
  import { ui } from '../stato.svelte';
  import type { LivelloAmbienteDto } from '../../presentation/contracts/api';

  /** Le opzioni di Claude Code di un progetto o di una sessione (quelle di tutto AI Lab stanno nelle impostazioni). */
  let { livello, nome }: { livello: LivelloAmbienteDto; nome: string } = $props();
  const chiudi = () => (ui.dialogo = null);
</script>

<Dialogo titolo="Opzioni di Claude · {nome}" {chiudi} largo>
  <OpzioniAmbiente {livello} {chiudi} />
</Dialogo>
