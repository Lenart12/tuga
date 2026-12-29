<script lang="ts">
  import { refreshAll } from '$app/navigation';
  import { api, message_of } from '#lib/api.ts';
  import { CATEGORIES, DEFAULT_TYPES, fmt, fmt_volume, units_of, type Category, type DrinkType } from '#lib/drinks.ts';
  import Ratio from '#lib/Ratio.svelte';
  import { toast } from '#lib/toast.svelte.ts';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  const USUAL: Record<Category, { ml: number; abv: number }> = {
    pivo: { ml: 500, abv: 5 },
    vino: { ml: 100, abv: 12 },
    kratko: { ml: 30, abv: 40 },
    mesano: { ml: 250, abv: 7 },
    brez: { ml: 250, abv: 0 },
  };
  const EMOJI = ['🍺', '🍷', '🥃', '🍹', '🍸', '🍾', '🧉', '🍯', '🍒', '🍐', '🌶️', '💀', '🥛', '🫖', '🧃', '💧'];
  const empty = () => ({ name: '', emoji: EMOJI[0], category: 'pivo' as Category, ...USUAL.pivo });

  let editing = $state<string | null>(null);
  let form = $state(empty());
  let problem = $state('');

  function choose(category: Category) {
    Object.assign(form, { category, emoji: CATEGORIES[category].emoji, ...USUAL[category] });
  }

  function edit(type: DrinkType) {
    editing = type.id;
    const { name, emoji, category, ml, abv } = type;
    form = { name, emoji, category, ml, abv };
    scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reset() {
    editing = null;
    form = empty();
    problem = '';
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    try {
      if (editing) await api('PUT', `/api/vrste/${editing}`, form);
      else await api('POST', '/api/vrste', form);
      reset();
      await refreshAll();
    } catch (error) {
      problem = message_of(error);
    }
  }

  async function set_ratio(type: DrinkType, ratio: string) {
    try {
      await api('PUT', '/api/mesanice', { type_id: type.id, ratio });
      await refreshAll();
    } catch (error) {
      toast.show(message_of(error));
    }
  }

  async function remove() {
    try {
      await api('DELETE', `/api/vrste/${editing}`);
      reset();
      await refreshAll();
    } catch (error) {
      problem = message_of(error);
    }
  }
</script>

<svelte:head><title>Moje pijače | Tuga</title></svelte:head>

<main class="page">
  <a class="btn quiet" href={data.back}>← {data.back === '/' ? 'Na začetek' : 'Nazaj na žurko'}</a>
  <h1>Moje pijače</h1>
  <p>Kar dodaš tukaj, se na žurki pridruži skupnemu seznamu in lahko izbere vsak.</p>

  <details class="panel mixes">
    <summary>Moja razmerja mešanic</summary>
    <p class="dim">Tako se zapišejo tvoje mešanice. Pri vsaki pijači lahko razmerje še spremeniš.</p>
    {#each DEFAULT_TYPES as type (type.id)}
      {#if type.mix}
        <h3>{type.emoji} {type.name}</h3>
        <Ratio mix={type.mix} value={data.mixes[type.id] ?? type.mix.usual} onpick={(ratio) => set_ratio(type, ratio)} />
      {/if}
    {/each}
  </details>

  <form class="panel stack" onsubmit={save}>
    <h2>{editing ? 'Popravi pijačo' : 'Nova pijača'}</h2>
    <div class="choices" role="group" aria-label="Vrsta">
      {#each Object.entries(CATEGORIES) as [id, category] (id)}
        <button type="button" aria-pressed={form.category === id} onclick={() => choose(id as Category)}>{category.emoji} {category.label}</button>
      {/each}
    </div>
    <label class="field">Ime<input bind:value={form.name} maxlength="24" placeholder="Dedkov šnops" required /></label>
    <div class="two">
      <label class="field">Količina (ml)<input type="number" inputmode="numeric" bind:value={form.ml} min="5" max="2000" required /></label>
      <label class="field">Alkohol (%)<input type="number" inputmode="decimal" step="0.1" bind:value={form.abv} min="0" max="96" required /></label>
    </div>
    <p class="dim">To je {fmt(units_of(form))} enote alkohola.</p>
    <div class="emoji" role="group" aria-label="Sličica">
      {#each EMOJI as emoji (emoji)}
        <button type="button" aria-label="Sličica {emoji}" aria-pressed={form.emoji === emoji} onclick={() => (form.emoji = emoji)}>{emoji}</button>
      {/each}
    </div>
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    <button class="btn">{editing ? 'Shrani' : 'Dodaj'}</button>
    {#if editing}
      <button class="btn quiet" type="button" onclick={reset}>Prekliči</button>
      <button class="btn danger" type="button" onclick={remove}>Odstrani s seznama</button>
    {/if}
  </form>

  {#if data.types.length}
    <ul>
      {#each data.types as type (type.id)}
        <li>
          <span class="big">{type.emoji}</span>
          <span><strong>{type.name}</strong><br /><span class="dim">{fmt_volume(type.ml)}, {fmt(type.abv)} %</span></span>
          <button class="btn quiet" aria-label="Popravi {type.name}" onclick={() => edit(type)}>Popravi</button>
        </li>
      {/each}
    </ul>
  {/if}

  <details class="panel">
    <summary>Že na vsaki žurki ({DEFAULT_TYPES.length})</summary>
    <p>{DEFAULT_TYPES.map((t) => `${t.emoji} ${t.name}`).join(', ')}</p>
  </details>
</main>

<style>
  .choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }
  .choices button,
  .emoji button {
    min-height: 3.6rem;
    border: 4px solid transparent;
    border-radius: 1rem;
    background: var(--panel-2);
    font-weight: 700;
  }
  .emoji {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(3.6rem, 1fr));
    gap: 0.6rem;
  }
  .emoji button {
    font-size: 1.6rem;
  }
  button[aria-pressed='true'] {
    border-color: var(--beer);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.9rem;
  }
  ul {
    display: grid;
    gap: 0.6rem;
  }
  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 1rem;
    padding: 0.7rem 0.8rem;
    border-radius: 1rem;
    background: var(--panel);
    overflow-wrap: anywhere;
  }
  li .btn {
    font-size: 1.1rem;
    min-height: 3.4rem;
  }
  .big {
    font-size: 2rem;
  }
  .mixes h3 {
    margin: 1.2rem 0 0.3rem;
  }
  summary {
    min-height: 2.5rem;
    font-weight: 700;
    cursor: pointer;
  }
</style>
