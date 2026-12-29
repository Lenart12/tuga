<script lang="ts">
  import { fmt } from '#lib/drinks.ts';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  const TABS = [
    { id: 'xp', label: 'Level' },
    { id: 'parties', label: 'Žurke' },
    { id: 'units', label: 'Enote' },
    { id: 'drinks', label: 'Pijače' },
  ] as const;
  let tab = $state<(typeof TABS)[number]['id']>('xp');
  const ranked = $derived([...data.people].sort((a, b) => b[tab] - a[tab] || a.name.localeCompare(b.name, 'sl')));
</script>

<svelte:head><title>Lestvica | Tuga</title></svelte:head>

<main class="page">
  <a class="btn quiet" href="/">← Na začetek</a>
  <h1>Lestvica</h1>
  <p class="dim">Ti in vsi, s katerimi si že žural/a. {tab === 'xp' ? 'Level šteje za vedno.' : `Samo leto ${data.year}.`}</p>
  <div class="tabs" role="group" aria-label="Razvrsti po">
    {#each TABS as { id, label } (id)}
      <button aria-pressed={tab === id} onclick={() => (tab = id)}>{label}</button>
    {/each}
  </div>
  <ol>
    {#each ranked as p, i (p.id)}
      <li class={{ me: p.id === data.me_id }}>
        <span class="rank">{i + 1}</span>
        <span class="emoji">{p.emoji}</span>
        <span><strong>{p.name}</strong><br /><span class="dim">{tab === 'xp' ? p.title : `LVL ${p.level}`}</span></span>
        <span class="value">{tab === 'xp' ? p.level : fmt(p[tab])}</span>
      </li>
    {/each}
  </ol>
</main>

<style>
  .tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.4rem;
  }
  .tabs button {
    min-height: 3.2rem;
    padding: 0;
    border: 0;
    border-bottom: 5px solid var(--line);
    background: none;
    font-weight: 700;
    color: var(--dim);
  }
  .tabs button[aria-pressed='true'] {
    border-color: var(--beer);
    color: var(--foam);
  }
  ol {
    display: grid;
    gap: 0.5rem;
  }
  li {
    display: grid;
    grid-template-columns: 2.4rem auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.8rem;
    padding: 0.7rem 0.9rem;
    border-radius: 1rem;
    background: var(--panel);
    overflow-wrap: anywhere;
  }
  .me {
    box-shadow: inset 0 0 0 3px var(--beer);
  }
  .rank,
  .value {
    font: 400 1.5rem/1 var(--display);
  }
  .emoji {
    font-size: 1.8rem;
  }
</style>
