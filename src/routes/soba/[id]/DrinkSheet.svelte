<script lang="ts">
  import { api, message_of } from '#lib/api.ts';
  import Dialog from '#lib/Dialog.svelte';
  import { CATEGORIES, fmt_volume, normalize, WATER, type Category, type Drink, type DrinkType } from '#lib/drinks.ts';
  import { shrink } from '#lib/photo.ts';
  import type { RoomPlayer } from '#lib/server/rooms.ts';
  import { toast } from '#lib/toast.svelte.ts';

  let { open = $bindable(), photo = $bindable(), preset, players, drinks, types, room_id, me_id, stage, thirsty, onlog }: {
    open: boolean;
    photo: string | null;
    /** Null asks who the drink is for first. */
    preset: string[] | null;
    players: RoomPlayer[];
    drinks: Drink[];
    types: DrinkType[];
    room_id: string;
    me_id: string;
    stage: number;
    thirsty: boolean;
    onlog: (type: DrinkType, players: string[]) => void;
  } = $props();

  let picked = $state<string[]>([]);
  let choosing_who = $state(false);
  let show_all = $state(false);
  let adding_guest = $state(false);
  let guest_name = $state('');

  $effect(() => {
    if (!open) return;
    picked = preset ?? [];
    choosing_who = preset === null;
    show_all = false;
    adding_guest = false;
  });

  const QUICK = [6, 4, 2];
  /** The drinker's own favourites first, then what the room drinks, then the defaults. */
  const favourites = $derived.by(() => {
    const own = new Map<string, number>();
    const room = new Map<string, number>();
    for (const d of drinks) {
      const name = normalize(d.name);
      room.set(name, (room.get(name) ?? 0) + 1);
      if (picked.includes(d.player_id)) own.set(name, (own.get(name) ?? 0) + 1);
    }
    const score = (t: DrinkType) => {
      const name = normalize(t.name);
      const personal = t.owners?.some((o) => picked.includes(o)) ? 2 : 0;
      return (own.get(name) ?? 0) * 100 + personal * 50 + (room.get(name) ?? 0);
    };
    return types
      .filter((t) => t.id !== WATER.id)
      .map((t, i) => ({ t, i, score: score(t) }))
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .slice(0, QUICK[stage])
      .map(({ t }) => t);
  });

  const name_of = (id: string) => (id === me_id ? 'ti' : (players.find((p) => p.id === id)?.name ?? ''));
  const title = $derived(
    choosing_who ? 'Kdo pije?' : picked.length === 1 && picked[0] === me_id ? 'Kaj piješ?' : `Pijača: ${picked.map(name_of).join(', ')}`
  );
  const others_first = $derived([...players].sort((a, b) => Number(a.id === me_id) - Number(b.id === me_id)));

  function toggle(id: string) {
    picked = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
  }

  async function add_guest(event: SubmitEvent) {
    event.preventDefault();
    try {
      const { id } = await api<{ id: string }>('POST', `/api/soba/${room_id}/clan`, { guest_name });
      picked = [...picked, id];
      guest_name = '';
      adding_guest = false;
    } catch (error) {
      toast.show(message_of(error));
    }
  }

  async function take_photo(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    try {
      photo = await shrink(file);
    } catch {
      toast.show('Te slike ne znam odpreti.');
    }
  }
</script>

{#snippet tile(type: DrinkType)}
  <button class="tile" onclick={() => onlog(type, picked)}>
    <span class="emoji">{type.emoji}</span>
    <span class="label">{type.name}<small>{fmt_volume(type.ml)}</small></span>
  </button>
{/snippet}

{#snippet next()}
  {#if choosing_who && !adding_guest}
    <button class="btn" disabled={picked.length === 0} onclick={() => (choosing_who = false)}>
      {picked.length > 1 ? `Runda za ${picked.length}, naprej` : 'Naprej'}
    </button>
  {/if}
{/snippet}

<Dialog bind:open {title} footer={next}>
  {#if choosing_who}
    {#if adding_guest}
      <form class="stack" onsubmit={add_guest}>
        <label class="field">
          Ime prijatelja brez telefona
          <input bind:value={guest_name} maxlength="20" required />
        </label>
        <button class="btn">Dodaj</button>
        <button class="btn quiet" type="button" onclick={() => (adding_guest = false)}>Prekliči</button>
      </form>
    {:else}
      <p>Izberi enega ali več, če plačuješ rundo.</p>
      <div class="grid">
        {#each others_first as p (p.id)}
          <button class="tile who" aria-pressed={picked.includes(p.id)} onclick={() => toggle(p.id)}>
            <span class="emoji">{picked.includes(p.id) ? '✅' : p.emoji}</span>
            <span class="label">{p.id === me_id ? 'Jaz' : p.name}</span>
          </button>
        {/each}
        <button class="tile" onclick={() => (adding_guest = true)}>
          <span class="emoji">➕</span><span class="label">Nekdo drug</span>
        </button>
      </div>
    {/if}
  {:else}
    <button class={['tile water', { thirsty }]} onclick={() => onlog(WATER, picked)}>
      <span class="emoji">{WATER.emoji}</span>
      <span class="label">{thirsty ? 'Zdaj pa voda' : 'Voda'}<small>Tudi voda da XP</small></span>
    </button>

    <div class="grid stage-{stage}">
      {#each favourites as type (type.id)}{@render tile(type)}{/each}
    </div>

    {#if photo}
      <img class="preview" src={photo} alt="Tvoja slika" />
      <p>Slika je pripravljena. Izberi, kaj je na njej.</p>
    {:else if stage < 2}
      <label class="btn quiet">
        📷 Najprej slikaj
        <input class="file" type="file" accept="image/*" capture="environment" onchange={take_photo} />
      </label>
    {/if}

    {#if show_all}
      {#each Object.entries(CATEGORIES) as [id, category] (id)}
        <h2>{category.label}</h2>
        <div class="grid">
          {#each types.filter((t) => t.category === (id as Category)) as type (type.id)}{@render tile(type)}{/each}
        </div>
      {/each}
      <a class="btn quiet" href="/pijace?nazaj=/soba/{room_id}">Dodaj svojo pijačo</a>
    {:else}
      <button class="btn quiet" onclick={() => (show_all = true)}>Vse pijače</button>
    {/if}
  {/if}
</Dialog>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.9rem;
  }
  .grid.stage-2 {
    grid-template-columns: 1fr;
  }
  .tile {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.3rem;
    min-height: 7rem;
    padding: 0.6rem;
    border: 4px solid var(--line);
    border-radius: 1.2rem;
    background: var(--panel);
    text-align: center;
    user-select: none;
  }
  .tile:active {
    background: var(--beer);
    color: var(--bg);
  }
  .tile .emoji {
    font-size: 2.6rem;
    line-height: 1.1;
  }
  .label {
    font-size: 1.25rem;
    font-weight: 750;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  .label small {
    display: block;
    font-size: 1rem;
    font-weight: 500;
    opacity: 0.8;
  }
  .stage-1 .tile {
    min-height: 9rem;
  }
  .stage-2 .tile,
  .tile.water {
    grid-template-columns: auto 1fr;
    justify-items: start;
    align-items: center;
    gap: 1.2rem;
    padding: 0.8rem 1.4rem;
    text-align: left;
  }
  .stage-2 .tile .emoji {
    font-size: 3.6rem;
  }
  .stage-2 .label {
    font-size: 1.7rem;
  }
  .tile.water {
    min-height: 5.5rem;
    border-color: var(--water);
  }
  .tile.water.thirsty {
    background: var(--water);
    color: var(--bg);
  }
  .thirsty .emoji {
    padding: 0.3rem 0.5rem;
    border-radius: 0.8rem;
    background: var(--bg);
  }
  .who[aria-pressed='true'] {
    border-color: var(--beer);
    background: var(--panel-2);
  }
  .preview {
    width: 100%;
    max-height: 30vh;
    object-fit: cover;
    border-radius: 1rem;
  }
  .file {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
</style>
