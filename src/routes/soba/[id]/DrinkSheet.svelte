<script lang="ts">
  import { api, message_of } from '#lib/api.ts';
  import Camera from '#lib/Camera.svelte';
  import Dialog from '#lib/Dialog.svelte';
  import { CATEGORIES, fmt_volume, MAIN_IDS, normalize, sizes_of, type Category, type Drink, type DrinkType } from '#lib/drinks.ts';
  import Ratio from '#lib/Ratio.svelte';
  import type { RoomPlayer } from '#lib/server/rooms.ts';
  import { toast } from '#lib/toast.svelte.ts';

  let { open = $bindable(), photo = $bindable(), preset, players, drinks, types, room_id, me_id, stage, onlog }: {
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
    onlog: (type: DrinkType, ml: number, players: string[], ratio: string | null) => void;
  } = $props();

  let picked = $state<string[]>([]);
  let choosing_who = $state(false);
  let show_all = $state(false);
  let adding_guest = $state(false);
  let guest_name = $state('');
  let sizing = $state.raw<DrinkType | null>(null);
  let sizing_since = 0;
  /** Set only when changed for this one drink. Otherwise everybody gets their own usual ratio. */
  let ratio = $state<string | null>(null);
  let camera_open = $state(false);

  $effect(() => {
    if (!open) return;
    picked = preset ?? [];
    choosing_who = preset === null;
    show_all = false;
    adding_guest = false;
    sizing = null;
  });

  const QUICK = [7, 4, 2];
  /** The drinker's own favourites, then our main drinks, then what the room drinks. Soft drinks are only on the full list. */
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
      return (own.get(name) ?? 0) * 1e6 + personal * 1e5 + (MAIN_IDS.has(t.id) ? 1e4 : 0) + (room.get(name) ?? 0);
    };
    return types
      .filter((t) => t.category !== 'brez')
      .map((t, i) => ({ t, i, score: score(t) }))
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .slice(0, QUICK[stage])
      .map(({ t }) => t);
  });

  const name_of = (id: string) => (id === me_id ? 'ti' : (players.find((p) => p.id === id)?.name ?? ''));
  const title = $derived(
    sizing ? 'Koliko?' : choosing_who ? 'Kdo pije?' : picked.length === 1 && picked[0] === me_id ? 'Kaj piješ?' : `Pijača: ${picked.map(name_of).join(', ')}`
  );
  const others_first = $derived([...players].sort((a, b) => Number(a.id === me_id) - Number(b.id === me_id)));

  function choose(type: DrinkType) {
    if (sizes_of(type).length === 1) return onlog(type, type.ml, picked, null);
    sizing = type;
    ratio = null;
    sizing_since = Date.now();
  }

  function choose_size(ml: number) {
    // The amounts appear under the finger, so the second half of a double tap must not pick one.
    if (Date.now() - sizing_since > 400) onlog(sizing!, ml, picked, ratio);
  }

  const usual = $derived([...new Set(picked.map((id) => players.find((p) => p.id === id)?.mixes[sizing?.id ?? ''] ?? sizing?.mix?.usual))]);
  const shown_ratio = $derived(ratio ?? (usual.length === 1 ? (usual[0] ?? null) : null));
  const only_me = $derived(picked.length === 1 && picked[0] === me_id);

  async function remember(type_id: string) {
    try {
      await api('PUT', '/api/mesanice', { type_id, ratio });
    } catch (error) {
      toast.show(message_of(error));
    }
  }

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
</script>

{#snippet tile(type: DrinkType)}
  <button class="tile" onclick={() => choose(type)}>
    <span class="emoji">{type.emoji}</span>
    <span class="label">{type.name}{#if type.owners}<small>{fmt_volume(type.ml)}</small>{/if}</span>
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
  {:else if sizing}
    {#if sizing.mix}
      <Ratio mix={sizing.mix} value={shown_ratio} onpick={(picked_ratio) => { if (Date.now() - sizing_since > 400) ratio = picked_ratio; }} />
    {/if}
    <div class="grid stage-2">
      {#each sizes_of(sizing) as { label, ml } (ml)}
        <button class="tile" onclick={() => choose_size(ml)}>
          <span class="emoji">{sizing.emoji}</span>
          <span class="label">{label}<small>{sizing.name}, {fmt_volume(ml)}</small></span>
        </button>
      {/each}
    </div>
    {#if ratio && only_me && ratio !== usual[0]}
      <button class="btn quiet" onclick={() => remember(sizing!.id)}>Zapomni si {ratio} kot moje običajno</button>
    {:else if ratio && only_me}
      <p class="dim">{ratio} je tvoje običajno razmerje.</p>
    {/if}
    <button class="btn quiet" onclick={() => (sizing = null)}>Druga pijača</button>
  {:else}
    {#if !show_all}
      <div class="grid stage-{stage}">
        {#each favourites as type (type.id)}
          {#if type.direct}
            <button class="tile" onclick={() => onlog(type, type.ml, picked, null)}>
              <span class="emoji">{type.emoji}</span><span class="label">{type.direct}</span>
            </button>
          {:else}
            {@render tile(type)}
          {/if}
        {/each}
        {#if stage === 0}
          <button class="tile" onclick={() => (show_all = true)}>
            <span class="emoji">📋</span><span class="label">Vse pijače</span>
          </button>
        {/if}
      </div>
    {/if}

    {#if photo}
      <img class="preview" src={photo} alt="Tvoja slika" />
      <p>Slika je pripravljena. Izberi, kaj je na njej.</p>
    {:else if stage < 2 && !show_all}
      <button class="btn quiet" onclick={() => (camera_open = true)}>📷 Najprej slikaj</button>
    {/if}

    {#if show_all}
      {#each Object.entries(CATEGORIES) as [id, category] (id)}
        <h2>{category.label}</h2>
        <div class="grid">
          {#each types.filter((t) => t.category === (id as Category)) as type (type.id)}{@render tile(type)}{/each}
        </div>
      {/each}
      <a class="btn quiet" href="/pijace?nazaj=/soba/{room_id}">Dodaj svojo pijačo</a>
    {:else if stage > 0}
      <button class="btn quiet" onclick={() => (show_all = true)}>Vse pijače</button>
    {/if}
  {/if}
</Dialog>

<Camera bind:open={camera_open} onphoto={(url) => (photo = url)} />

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
    min-height: 5.5rem;
    padding: 0.4rem;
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
    font-size: 2.3rem;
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
  .stage-2 .tile {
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
</style>
