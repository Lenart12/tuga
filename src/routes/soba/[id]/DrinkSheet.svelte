<script lang="ts">
  import { api, message_of } from '#lib/api.ts';
  import Camera from '#lib/Camera.svelte';
  import Dialog from '#lib/Dialog.svelte';
  import { fmt_volume, glass_choices, GLASSES, is_glass, MAX_ML, MIN_ML, normalize, parts_of, ratio_choices, type MenuDrink } from '#lib/drinks.ts';
  import type { RoomPlayer } from '#lib/server/rooms.ts';
  import { toast } from '#lib/toast.svelte.ts';
  import DrinkForm from './DrinkForm.svelte';
  import People from './People.svelte';
  import RatioPick from './RatioPick.svelte';

  let { open = $bindable(), photo = $bindable(), preset, players, menu, logged, now, room_id, me_id, stage, onlog }: {
    open: boolean;
    photo: string | null;
    /** Null asks who the drink is for first. */
    preset: string[] | null;
    players: RoomPlayer[];
    menu: MenuDrink[];
    /** What is already on the log, also what still waits for signal. */
    logged: { name: string; player_id: string; ts: number }[];
    now: number;
    room_id: string;
    me_id: string;
    stage: number;
    /** Null leaves everybody their own usual glass or ratio. */
    onlog: (drink: MenuDrink, players: string[], ml: number | null, ratio: string | null) => void;
  } = $props();

  type Step = 'who' | 'drink' | 'all' | 'glass' | 'form';
  let step = $state<Step>('drink');
  let picked = $state<string[]>([]);
  let adding_guest = $state(false);
  let guest_name = $state('');
  let camera_open = $state(false);
  /** On the full list, tapping a drink changes it instead of logging it. */
  let editing = $state(false);
  /** The drink whose glass is being chosen, or which is being changed. */
  let current = $state.raw<MenuDrink | null>(null);
  let ratio = $state<string | null>(null);
  let all_glasses = $state(false);
  let own_ml = $state<number | null>(null);
  let shown_since = 0;

  $effect(() => {
    if (!open) return;
    picked = preset ?? [];
    step = preset === null ? 'who' : 'drink';
    adding_guest = editing = false;
    current = null;
  });

  const QUICK = [7, 4, 2];
  const usual_of = (id: string, drink: MenuDrink) => players.find((p) => p.id === id)?.usual[normalize(drink.name)];
  /** The drinkers' own favourites first, then the order of the menu. */
  const sorted = $derived.by(() => {
    const count = (drink: MenuDrink) => picked.reduce((sum, id) => sum + (usual_of(id, drink)?.count ?? 0), 0);
    return menu.map((drink) => ({ drink, count: count(drink) })).sort((a, b) => b.count - a.count).map(({ drink }) => drink);
  });
  const strong = $derived(sorted.filter((d) => d.abv > 0));
  const soft = $derived(sorted.filter((d) => d.abv === 0));

  /** One value when all the drinkers share it, otherwise null. */
  const shared = <T,>(values: T[]) => (new Set(values).size === 1 ? values[0] : null);
  const usual_glass = (drink: MenuDrink) => shared(picked.map((id) => usual_of(id, drink)?.glasses[0] ?? drink.ml));
  const usual_ratio = (drink: MenuDrink) => shared(picked.map((id) => usual_of(id, drink)?.ratio ?? drink.ratio));

  const glasses = $derived.by(() => {
    if (!current) return [];
    const first = usual_glass(current) ?? current.ml;
    const own = picked.length === 1 ? (usual_of(picked[0], current)?.glasses ?? []) : [];
    const list = [...new Set([first, ...(stage === 2 ? own : []), ...(all_glasses ? GLASSES : glass_choices(first))])];
    return stage === 2 && !all_glasses ? list.slice(0, 2) : list;
  });

  /** A hint against logging the same glass twice: when one of the drinkers last got this drink, if that was just now. */
  function just_had(drink: MenuDrink) {
    const same = logged.filter((d) => picked.includes(d.player_id) && normalize(d.name) === normalize(drink.name));
    const minutes = Math.max(0, Math.floor((now - Math.max(...same.map((d) => d.ts))) / 60_000));
    return minutes >= 5 ? null : minutes === 0 ? 'pravkar' : `pred ${minutes} min`;
  }

  const name_of = (id: string) => (id === me_id ? 'ti' : players.find((p) => p.id === id)!.name);
  const only_me = $derived(picked.length === 1 && picked[0] === me_id);
  const title = $derived(
    step === 'who' ? 'Kdo pije?'
    : step === 'form' ? (current ? 'Uredi pijačo' : 'Nova pijača')
    : step === 'glass' && current ? `${current.emoji} ${current.name}`
    : editing ? 'Uredi meni'
    : only_me ? 'Kaj piješ?'
    : `Pijača: ${picked.map(name_of).join(', ')}`
  );

  function choose(drink: MenuDrink, shortcut: boolean) {
    if (editing) {
      current = drink;
      step = 'form';
    } else if (drink.abv === 0 || (shortcut && drink.at_once)) onlog(drink, picked, null, null);
    else {
      current = drink;
      ratio = null;
      all_glasses = false;
      own_ml = null;
      shown_since = Date.now();
      step = 'glass';
    }
  }
  /** The glasses appear under the finger, so the second half of a double tap must not pick one. */
  const settled = () => Date.now() - shown_since > 400;

  function saved(drink: MenuDrink | null, log: boolean) {
    if (drink && log) return onlog(drink, picked, drink.ml, drink.ratio);
    current = null;
    step = 'all';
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

{#snippet tile(drink: MenuDrink, shortcut: boolean)}
  <button class={['tile', { editing }]} onclick={() => choose(drink, shortcut)}>
    <span class="emoji">{drink.emoji}</span>
    <span class="label">{drink.name}
      {#if editing}
        <small>uredi</small>
      {:else if (shortcut && drink.at_once) || just_had(drink)}
        <small>
          {#if shortcut && drink.at_once}{fmt_volume(usual_glass(drink) ?? drink.ml)}{/if}
          {#if just_had(drink)}<b>{just_had(drink)}</b>{/if}
        </small>
      {/if}
    </span>
  </button>
{/snippet}

{#snippet next()}
  {#if step === 'who' && !adding_guest}
    <button class="btn" disabled={picked.length === 0} onclick={() => (step = 'drink')}>
      {picked.length > 1 ? `Runda za ${picked.length}` : 'Naprej'}
    </button>
  {/if}
{/snippet}

<Dialog bind:open {title} footer={next}>
  {#if step === 'who' && adding_guest}
    <form class="stack" onsubmit={add_guest}>
      <label class="field">
        Ime (za nekoga brez telefona)
        <input bind:value={guest_name} maxlength="20" required />
      </label>
      <button class="btn">Dodaj</button>
      <button class="btn quiet" type="button" onclick={() => (adding_guest = false)}>Prekliči</button>
    </form>
  {:else if step === 'who'}
    <p>Za rundo izberi več ljudi.</p>
    <People {players} {me_id} {picked} onpick={toggle}>
      <button onclick={() => (adding_guest = true)}><span>➕</span>Nekdo drug</button>
    </People>
  {:else if step === 'form'}
    <DrinkForm drink={current} {room_id} onsaved={saved} oncancel={() => saved(null, false)} />
  {:else if step === 'glass' && current}
    {const drink = $derived(current)}
    {#if just_had(drink)}<p class="again">Že zapisano {just_had(drink)}.</p>{/if}
    {#if drink.mixer}
      <RatioPick
        label={parts_of(drink)}
        note={ratio === null && usual_ratio(drink) === null ? 'vsak po svoje' : undefined}
        options={ratio_choices(usual_ratio(drink) ?? drink.ratio!)}
        value={ratio ?? usual_ratio(drink)}
        onpick={(r) => { if (settled()) ratio = r; }}
      />
    {/if}
    <div class={['glasses', { drunk: stage === 2 }]}>
      {#each glasses as ml (ml)}
        <button class={['glass', { usual: ml === usual_glass(drink) }]} onclick={() => { if (settled()) onlog(drink, picked, ml, ratio); }}>
          {fmt_volume(ml)}{#if ml === usual_glass(drink)}<small>običajno</small>{/if}
        </button>
      {/each}
    </div>
    {#if all_glasses}
      <form class="own" onsubmit={(event) => { event.preventDefault(); onlog(drink, picked, own_ml, ratio); }}>
        <label class="field">
          Po meri (ml)
          <input type="number" inputmode="numeric" min={MIN_ML} max={MAX_ML} required bind:value={own_ml} />
        </label>
        <button class="btn">{is_glass(own_ml) ? `Zapiši ${fmt_volume(own_ml)}` : 'Zapiši'}</button>
      </form>
    {:else}
      <button class="btn quiet" onclick={() => (all_glasses = true)}>Drug kozarec</button>
    {/if}
    <button class="btn quiet" onclick={() => (step = 'drink')}>Druga pijača</button>
  {:else if step === 'all'}
    <button class="btn" onclick={() => { current = null; step = 'form'; }}>+ Nova pijača</button>
    <div class="grid">
      {#each [...strong, ...soft] as drink (drink.id)}{@render tile(drink, false)}{/each}
    </div>
    <button class="btn quiet" onclick={() => (editing = !editing)}>{editing ? 'Končaj urejanje' : 'Uredi meni'}</button>
  {:else}
    <div class="grid stage-{stage}">
      {#each strong.slice(0, QUICK[stage]) as drink (drink.id)}{@render tile(drink, true)}{/each}
      {#if stage === 0}
        <button class="tile" onclick={() => (step = 'all')}>
          <span class="emoji">📋</span><span class="label">Vse pijače</span>
        </button>
      {/if}
    </div>
    {#if photo}
      <img class="preview" src={photo} alt="Tvoja slika" />
      <p>Kaj je na sliki?</p>
    {:else if stage < 2}
      <button class="btn quiet" onclick={() => (camera_open = true)}>📷 Najprej slikaj</button>
    {/if}
    {#if stage > 0}
      <button class="btn quiet" onclick={() => (step = 'all')}>Vse pijače</button>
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
  .tile.editing {
    border: 4px dashed var(--beer);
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
  .again,
  .label b {
    color: var(--beer);
  }
  .tile:active b {
    color: inherit;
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
  .glasses {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.9rem;
  }
  .glass:first-child,
  .drunk .glass {
    grid-column: 1 / -1;
  }
  .own {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: end;
    gap: 0.6rem;
  }
  .glass {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 4.2rem;
    padding: 0.5rem 1.2rem;
    border: 4px solid var(--line);
    border-radius: 1.2rem;
    background: var(--panel);
    font-size: 1.5rem;
    font-weight: 750;
  }
  .glass:active {
    background: var(--beer);
    color: var(--bg);
  }
  .glass small {
    font-size: 1rem;
    font-weight: 500;
  }
  .drunk .glass {
    min-height: 7rem;
    font-size: 2rem;
  }
  .usual {
    border-color: var(--beer);
    background: var(--panel-2);
  }
  .preview {
    width: 100%;
    max-height: 30vh;
    object-fit: cover;
    border-radius: 1rem;
  }

  @media (max-height: 720px) {
    .grid:not(.stage-1, .stage-2) {
      gap: 0.6rem;
    }
    .grid:not(.stage-1, .stage-2) .tile {
      gap: 0.1rem;
      min-height: 4.7rem;
      padding: 0.2rem 0.4rem;
    }
    .grid:not(.stage-1, .stage-2) .emoji {
      font-size: 1.9rem;
    }
    .stage-1 .tile {
      min-height: 7rem;
    }
    .glasses {
      gap: 0.6rem;
    }
    .glass {
      min-height: 3.7rem;
    }
    .drunk .glass {
      min-height: 6rem;
    }
  }
</style>
