<script lang="ts">
  import Chips from '#lib/Chips.svelte';
  import { clean_ratio } from '#lib/drinks.ts';

  let { label, note, options, value, onpick }: {
    label: string;
    note?: string;
    options: string[];
    /** Null when the drinkers of a round each have their own. */
    value: string | null;
    onpick: (ratio: string) => void;
  } = $props();

  const OTHER = 'Drugo';
  let typing = $state(false);
  let strong = $state<number | null>(null);
  let soft = $state<number | null>(null);
  const custom = $derived(typing || (value !== null && !options.includes(value)));

  function pick(option: string) {
    typing = option === OTHER;
    if (typing) [strong, soft] = (value ?? '1:1').split(':').map(Number);
    else onpick(option);
  }
  function typed() {
    const ratio = clean_ratio(`${strong}:${soft}`);
    if (ratio) onpick(ratio);
  }
</script>

<Chips {label} {note} options={[...options, OTHER]} value={custom ? OTHER : value} onpick={pick} columns={options.length === 4 ? 5 : 4} text={(o) => (o === OTHER && custom && !typing ? value! : o)} />
{#if typing}
  <div class="parts">
    <input type="number" inputmode="numeric" min="1" max="20" required aria-label="Prvi del razmerja" bind:value={strong} oninput={typed} />
    <b>:</b>
    <input type="number" inputmode="numeric" min="1" max="20" required aria-label="Drugi del razmerja" bind:value={soft} oninput={typed} />
  </div>
{/if}

<style>
  .parts {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.5rem;
  }
  input {
    width: 100%;
    min-height: 3.25rem;
    border: 3px solid var(--line);
    border-radius: 1rem;
    background: var(--bg);
    color: var(--foam);
    font: inherit;
    font-weight: 750;
    text-align: center;
  }
  input:invalid {
    border-color: var(--doom);
  }
</style>
