<script lang="ts">
  import { onMount } from 'svelte';
  import { SvelteDate } from 'svelte/reactivity';
  import { flip } from 'svelte/animate';
  import { api, ApiError, message_of } from '#lib/api.ts';
  import Camera from '#lib/Camera.svelte';
  import Dialog from '#lib/Dialog.svelte';
  import { fmt, fmt_volume, normalize, units_of, type MenuDrink } from '#lib/drinks.ts';
  import Face from '#lib/Face.svelte';
  import { watch } from '#lib/live.ts';
  import { queue, type Pending } from '#lib/queue.svelte.ts';
  import type { RoomState } from '#lib/server/rooms.ts';
  import { toast } from '#lib/toast.svelte.ts';
  import { XP_RULES } from '#lib/xp.ts';
  import DrinkSheet from './DrinkSheet.svelte';
  import Incident from './Incident.svelte';
  import IncidentSheet from './IncidentSheet.svelte';
  import Menu from './Menu.svelte';
  import People from './People.svelte';

  let { initial, me_id }: { initial: RoomState; me_id: string } = $props();

  type Mode = 'auto' | 'on' | 'off';
  const TABS = [
    { id: 'units', label: 'Enote' },
    { id: 'drinks', label: 'Pijače' },
    { id: 'room_xp', label: 'XP' },
  ] as const;

  // svelte-ignore state_referenced_locally
  let live = $state.raw(initial);
  let tab = $state<(typeof TABS)[number]['id']>('units');
  let sheet_for = $state<string[] | null>(null);
  let sheet_open = $state(false);
  let menu_open = $state(false);
  let incident_open = $state(false);
  let incident_progress = $state<number | null>(null);
  let logged = $state.raw<Pending[]>([]);
  let logged_open = $state(false);
  let camera_open = $state(false);
  let logged_xp = $state(0);
  /** Who went to get what was just logged, and whether that is being chosen right now. */
  let logged_barman = $state<string | null>(null);
  let crediting = $state(false);
  let level_up = $state.raw<{ level: number; title: string } | null>(null);
  let detail_id = $state<string | null>(null);
  let first_photo = $state.raw<string | null>(null);
  let mode = $state<Mode>('auto');
  const now = new SvelteDate();
  // Waits until the confirmation is closed, so two full-screen messages never compete.
  const level_open = $derived(level_up !== null && !logged_open && !sheet_open && !incident_open);

  const me = $derived(live.players.find((p) => p.id === me_id)!);
  const player = (id: string) => live.players.find((p) => p.id === id);
  const waiting = $derived(queue.items.filter((i) => i.room_id === live.room.id && !i.sent));
  const ranked = $derived([...live.players].sort((a, b) => b[tab] - a[tab] || a.name.localeCompare(b.name, 'sl')));
  const top_value = $derived(Math.max(1e-9, ranked[0]?.[tab] ?? 0));

  const recent_units = $derived.by(() => {
    const since = now.getTime() - 4 * 3_600_000;
    const own = live.drinks.filter((d) => d.player_id === me_id && d.ts > since);
    return own.reduce((sum, d) => sum + units_of(d), 0);
  });
  const mood = $derived([0.01, 3, 6, 10].filter((limit) => recent_units >= limit).length);
  const stage = $derived(mode === 'on' ? 2 : mode === 'off' ? 0 : recent_units >= 8 ? 2 : recent_units >= 4 ? 1 : 0);

  const feed = $derived(
    [
      ...live.drinks.map((drink) => ({ id: drink.id, ts: drink.ts, drink, incident: null })),
      ...live.incidents.map((incident) => ({ id: incident.id, ts: incident.ts, drink: null, incident })),
    ].sort((a, b) => b.ts - a.ts)
  );

  const detail = $derived(live.drinks.find((d) => d.id === detail_id));
  const compressing = $derived(live.processing.filter((i) => i.player_id === me_id));
  /** Anybody can bring a drink to somebody else, so only the drinker of a single drink is left out. */
  const barmen = $derived(live.players.filter((p) => logged.some((d) => d.player_id !== p.id)));

  let loading = false;
  let again = false;
  async function reload() {
    if (loading) {
      again = true;
      return;
    }
    loading = true;
    try {
      const before = me;
      live = await api<RoomState>('GET', `/api/soba/${live.room.id}`);
      if (me.level > before.level) level_up = { level: me.level, title: me.title };
      else if (level_up && me.level < level_up.level) level_up = null;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) location.href = '/';
      else if (error instanceof ApiError && error.status < 500) location.reload();
    }
    loading = false;
    if (again) {
      again = false;
      await reload();
    }
  }

  onMount(() => {
    mode = (localStorage.getItem('tuga-nacin') as Mode | null) ?? 'auto';
    const stop_queue = queue.start((xp) => (logged_xp += xp));
    const stop_watch = watch(live.room.id, async (event) => {
      await reload();
      if (event.kind === 'incident' && event.player_id !== me_id)
        toast.show(`🚨 Nov incident! Poroča ${player(event.player_id!)!.name}.`);
      if (event.kind === 'barman' && event.player_id === me_id && event.logged_by !== me_id)
        toast.show(`🤵 Barman! ${player(event.logged_by!)?.name ?? 'Nekdo'} ti da ${XP_RULES.barman} XP.`);
      if (event.kind !== 'drink' || event.player_id !== me_id || event.logged_by === me_id) return;
      const drink = live.drinks.find((d) => d.id === event.drink_id);
      if (!drink) return;
      toast.show(`${player(drink.logged_by)!.name} zapisuje tebi: ${drink.emoji} ${drink.name}, ${fmt_volume(drink.ml)}`, {
        label: 'Ni res',
        run: () => undo([drink.id]),
      });
    });
    const clock = setInterval(() => now.setTime(Date.now()), 30_000);
    return () => {
      stop_queue();
      stop_watch();
      clearInterval(clock);
    };
  });

  function set_mode(next: Mode) {
    mode = next;
    localStorage.setItem('tuga-nacin', next);
  }

  function open_sheet(players: string[] | null) {
    sheet_for = players;
    first_photo = null;
    now.setTime(Date.now());
    sheet_open = true;
  }

  function log(drink: MenuDrink, players: string[], ml: number | null, ratio: string | null) {
    const ts = Date.now();
    const usual = (id: string) => player(id)?.usual[normalize(drink.name)];
    const drinks = players.map((player_id) => ({
      id: crypto.randomUUID(),
      room_id: live.room.id,
      player_id,
      menu_id: drink.id,
      ml: ml ?? usual(player_id)?.glasses[0] ?? drink.ml,
      mix: drink.mixer ? (ratio ?? usual(player_id)?.ratio ?? drink.ratio) : null,
      name: drink.name,
      emoji: drink.emoji,
      ts,
      photo: first_photo ?? undefined,
    }));
    navigator.vibrate?.(60);
    logged = drinks;
    logged_xp = 0;
    logged_barman = null;
    crediting = false;
    sheet_open = false;
    logged_open = true;
    queue.add(drinks);
  }

  async function undo(ids: string[]) {
    logged_open = false;
    try {
      await queue.undo(ids);
      toast.show('Izbrisano.');
    } catch (error) {
      toast.show(message_of(error));
    }
    await reload();
  }

  function credit(barman: string | null) {
    queue.credit(logged, barman);
    logged_barman = barman;
    crediting = false;
  }

  function add_photo(url: string) {
    queue.add_photo(logged, url);
    logged_open = false;
    toast.show('Slika je dodana.');
  }

  async function remove_incident(id: string) {
    asking = null;
    try {
      await api('DELETE', `/api/incident/${id}`);
      toast.show('Izbrisano.');
    } catch (error) {
      toast.show(message_of(error));
    }
    await reload();
  }

  const time = (ts: number) => new Date(ts).toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' });
  const day_time = (ts: number) => new Date(ts).toLocaleString('sl-SI', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
  const can_undo = (d: { player_id: string; logged_by: string }) =>
    d.player_id === me_id || d.logged_by === me_id || live.room.host_id === me_id;
  let asking = $state<string | null>(null);
</script>

<div class="party stage-{stage}">
  <header>
    <a class="square" href="/" aria-label="Na začetek">←</a>
    <h1>{live.room.title}</h1>
    <button class="square" aria-label="Povabi in nastavitve" onclick={() => (menu_open = true)}>☰</button>
  </header>

  <main>
    <div class="tabs" role="group" aria-label="Lestvica po">
      {#each TABS as { id, label } (id)}
        <button aria-pressed={tab === id} onclick={() => (tab = id)}>{label}</button>
      {/each}
    </div>

    <ol class="board">
      {#each ranked as p, i (p.id)}
        <li class={{ me: p.id === me_id }} animate:flip={{ duration: 400 }}>
          <span class="rank">{i + 1}</span>
          <span class="emoji">{p.emoji}</span>
          <span class="name">{p.name}<small>LVL {p.level}{p.is_driver ? ', 🚗 voznik' : ''}</small></span>
          <span class="value">{fmt(p[tab])}</span>
          <span class={['bar', { xp: tab === 'room_xp' }]}><i style:width="{(p[tab] / top_value) * 100}%"></i></span>
        </li>
      {/each}
    </ol>
    {#if live.players.length === 1}
      <button class="btn outline" onclick={() => (menu_open = true)}>Povabi ekipo</button>
    {/if}

    <h2>Dogajanje</h2>
    {#if feed.length === 0 && waiting.length === 0 && compressing.length === 0}
      <p class="dim">Še vsi trezni.</p>
    {/if}
    <ul class="feed">
      {#each compressing as { id } (id)}
        <li>
          <span class="emoji">🎬</span>
          <span class="name">Tvoj video se stiska<small>Objavil se bo sam</small></span>
          <button class="undo" onclick={() => remove_incident(id)}>Izbriši</button>
        </li>
      {/each}
      {#each waiting as d (d.id)}
        <li>
          <span class="emoji">{d.emoji}</span>
          <span class="name">{player(d.player_id)?.name}: {d.name}<small>Čaka na signal</small></span>
          <button class="undo" onclick={() => undo([d.id])}>Izbriši</button>
        </li>
      {/each}
      {#each feed as { id, drink: d, incident } (id)}
        {#if incident}
          <Incident {incident} reporter={player(incident.player_id)!.name} time={time(incident.ts)}>
            {#if incident.player_id === me_id || live.room.host_id === me_id}
              {#if asking === id}
                <button class="undo sure" onclick={() => remove_incident(id)}>Res?</button>
              {:else}
                <button class="undo" onclick={() => (asking = id)}>Izbriši</button>
              {/if}
            {/if}
          </Incident>
        {:else if d}
          <li>
            <button class="open" onclick={() => (detail_id = d.id)}>
              {#if d.photo}
                <img class="thumb" src="/slika/{d.photo}" alt="" loading="lazy" />
              {:else}
                <span class="emoji">{d.emoji}</span>
              {/if}
              <span class="name">
                {player(d.player_id)!.name}: {d.name}
                <small>{fmt_volume(d.ml)}{d.mix ? `, ${d.mix}` : ''}, {time(d.ts)}{d.logged_by === d.player_id ? '' : `, zapis: ${player(d.logged_by)!.name}`}{d.barman && player(d.barman) ? `, barman: ${player(d.barman)!.name}` : ''}</small>
              </span>
            </button>
            {#if can_undo(d)}
              {#if asking === d.id}
                <button class="undo sure" onclick={() => { asking = null; undo([d.id]); }}>Res?</button>
              {:else}
                <button class="undo" onclick={() => (asking = d.id)}>Izbriši</button>
              {/if}
            {/if}
          </li>
        {/if}
      {/each}
    </ul>
  </main>

  <footer>
    <div class="hud">
      <div><b>{fmt(me.units)}</b><span>Enote</span></div>
      <div><b>{me.drinks}</b><span>Pijače</span></div>
      <Face {mood} size="3.8rem" />
      <div class="xp"><b>{me.room_xp}</b><span>XP</span></div>
      <div class="lvl"><b>{me.level}</b><span>Level</span></div>
    </div>
    <div class="actions">
      <button class="btn" onclick={() => open_sheet([me_id])}>Zame</button>
      <button class="btn outline" onclick={() => open_sheet(null)}>Za druge</button>
      <button class="btn danger incident" aria-label="Incident reportaža" onclick={() => (incident_open = true)}>
        {#if incident_progress === null}
          🚨<span class="long">Incident reportaža</span>
        {:else}
          <span class="long">Nalaganje incidenta,</span>{Math.round(incident_progress * 100)} %
        {/if}
      </button>
    </div>
  </footer>
</div>

<DrinkSheet
  bind:open={sheet_open}
  bind:photo={first_photo}
  preset={sheet_for}
  players={live.players}
  menu={live.menu}
  logged={[...live.drinks, ...waiting]}
  now={now.getTime()}
  room_id={live.room.id}
  {me_id}
  {stage}
  onlog={log}
/>

{#snippet take_back()}
  {#if !crediting}<button class="btn quiet" onclick={() => undo(logged.map((d) => d.id))}>Razveljavi</button>{/if}
{/snippet}

<Dialog bind:open={logged_open} footer={take_back} title={crediting ? 'Kdo je šel po pijačo?' : 'Na zdravje!'} close="V redu" primary_close>
  {#if logged.length && crediting}
    <p>Barman dobi {XP_RULES.barman} XP za vsako pijačo, ki jo prinese komu drugemu.</p>
    <People players={barmen} {me_id} picked={logged_barman === null ? [] : [logged_barman]} onpick={credit}>
      <button onclick={() => (logged_barman === null ? (crediting = false) : credit(null))}><span>🚫</span>Nihče</button>
    </People>
  {:else if logged.length}
    <div class="logged">
      <span class="huge">{logged[0].emoji}</span>
      <p class="what">{logged[0].name}, {fmt_volume(logged[0].ml)}</p>
      {#if logged.some((d) => d.player_id !== me_id)}
        <p>{logged.map((d) => (d.player_id === me_id ? 'Ti' : player(d.player_id)!.name)).join(', ')}</p>
      {/if}
      {#if logged[0].mix && logged.every((d) => d.mix === logged[0].mix)}<p>Razmerje {logged[0].mix}</p>{/if}
      {#if logged_xp > 0}<p class="gain">+{logged_xp} XP</p>{/if}
    </div>
    {#if !logged[0].photo}
      <button class="btn outline" onclick={() => (camera_open = true)}>📷 Dodaj sliko</button>
    {/if}
    {#if barmen.length}
      <button class="btn outline" onclick={() => (crediting = true)}>
        🤵 {logged_barman === null ? 'Kdo je šel po pijačo?' : `Barman: ${logged_barman === me_id ? 'ti' : player(logged_barman)?.name}`}
      </button>
    {/if}
  {/if}
</Dialog>

<Camera bind:open={camera_open} onphoto={add_photo} />

<Dialog bind:open={() => level_open, (open) => { if (!open) level_up = null; }} title={level_up?.level === 100 ? 'Pitje boss!' : 'Nov level!'} close="Na zdravje">
  {#if level_up}
    <div class="logged">
      <Face mood={1} size="11rem" />
      <p class="gain big">{level_up.level}</p>
      <p class="what">{level_up.title}</p>
    </div>
  {/if}
</Dialog>

{#snippet erase()}
  {#if detail && can_undo(detail)}
    {const id = $derived(detail.id)}
    <button class={['btn quiet', { sure: asking === id }]} onclick={() => { if (asking === id) { asking = null; undo([id]); } else asking = id; }}>
      {asking === id ? 'Res izbrišem?' : 'Izbriši'}
    </button>
  {/if}
{/snippet}

<Dialog
  bind:open={() => detail !== undefined, (open) => { if (!open) detail_id = asking = null; }}
  title={detail ? `${detail.emoji} ${detail.name}` : ''}
  footer={erase}
>
  {#if detail}
    {#if detail.photo}<img class="full" src="/slika/{detail.photo}" alt="Pijača" />{/if}
    <dl class="details">
      <dt>Pije</dt><dd>{player(detail.player_id)!.name}</dd>
      <dt>Količina</dt><dd>{fmt_volume(detail.ml)}</dd>
      {#if detail.mix}<dt>Razmerje</dt><dd>{detail.mix}</dd>{/if}
      <dt>Alkohol</dt><dd>{fmt(detail.abv)} %</dd>
      <dt>Enote</dt><dd>{fmt(units_of(detail))}</dd>
      <dt>Čas</dt><dd>{day_time(detail.ts)}</dd>
      <dt>Zapis</dt><dd>{player(detail.logged_by)!.name}</dd>
      {#if detail.barman}<dt>Barman</dt><dd>{player(detail.barman)!.name}</dd>{/if}
      {#if detail.photo_by}<dt>Slika</dt><dd>{player(detail.photo_by)!.name}</dd>{/if}
    </dl>
  {/if}
</Dialog>

<Menu bind:open={menu_open} state={live} empty={feed.length + live.processing.length + waiting.length === 0} {me_id} {mode} onmode={set_mode} />
<IncidentSheet bind:open={incident_open} bind:progress={incident_progress} room_id={live.room.id} onsent={reload} />

<style>
  .party {
    max-width: 34rem;
    min-height: 100dvh;
    margin: 0 auto;
    display: grid;
    grid-template-rows: auto 1fr auto;
  }
  header {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 0.75rem;
    padding: calc(0.75rem + env(safe-area-inset-top)) 1rem 0.75rem;
  }
  header h1 {
    font-size: 1.1rem;
    overflow-wrap: break-word;
    min-width: 0;
  }
  .square {
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border: 0;
    border-radius: 1rem;
    background: var(--panel-2);
    color: var(--foam);
    font-size: 1.7rem;
    text-decoration: none;
  }
  main {
    padding: 0 1rem 1.5rem;
    display: grid;
    gap: 1rem;
    align-content: start;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.4rem;
  }
  .tabs button {
    min-height: 3rem;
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

  .board,
  .feed {
    display: grid;
    gap: 0.5rem;
  }
  .board li {
    display: grid;
    grid-template-columns: 1.6rem auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.3rem 0.7rem;
    padding: 0.5rem 0.8rem 0.6rem;
    border-radius: 1rem;
    background: var(--panel);
  }
  .board .me {
    background: var(--panel-2);
    box-shadow: inset 0 0 0 3px var(--beer);
  }
  .board .name {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 0.6rem;
  }
  .rank {
    font: 400 1.4rem/1 var(--display);
    color: var(--dim);
  }
  .board li:first-child .rank {
    color: var(--beer);
  }
  .emoji {
    font-size: 1.8rem;
    line-height: 1.1;
  }
  .name {
    font-weight: 750;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .name small {
    display: block;
    font-size: 1rem;
    font-weight: 500;
    color: var(--dim);
  }
  .value {
    font: 400 1.8rem/1 var(--display);
  }
  .bar {
    grid-column: 1 / -1;
    height: 0.5rem;
    border-radius: 0.25rem;
    background: var(--bg);
    overflow: hidden;
  }
  .bar i {
    display: block;
    height: 100%;
    background: var(--beer);
    transition: width 0.5s;
  }
  .bar.xp i {
    background: var(--xp);
  }

  .feed li {
    display: grid;
    grid-template-columns: 3.6rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.7rem;
    min-height: 4rem;
  }
  .feed .emoji {
    text-align: center;
  }
  .open {
    display: grid;
    grid-column: 1 / 3;
    grid-template-columns: 3.6rem minmax(0, 1fr);
    align-items: center;
    gap: 0.7rem;
    min-height: 4rem;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
  }
  .thumb {
    width: 3.6rem;
    height: 3.6rem;
    border-radius: 0.8rem;
    object-fit: cover;
  }
  .undo {
    min-height: 3.2rem;
    padding: 0 0.9rem;
    border: 0;
    border-radius: 0.8rem;
    background: var(--panel);
    font-size: 1.05rem;
    font-weight: 700;
  }
  .undo.sure,
  .btn.sure {
    background: var(--doom);
    color: var(--bg);
  }

  footer {
    position: sticky;
    bottom: 0;
    padding-bottom: max(0.8rem, env(safe-area-inset-bottom));
    background: var(--bg);
  }
  .hud {
    display: grid;
    grid-template-columns: 1fr 1fr auto 1fr 1fr;
    align-items: center;
    gap: 0.3rem;
    padding: 0.35rem 0.4rem;
    border-block: 4px solid var(--line);
    background: var(--panel-2);
  }
  .hud div {
    display: grid;
    justify-items: center;
    padding: 0.3rem 0;
    border-radius: 0.6rem;
  }
  .hud b {
    font: 400 1.5rem/1.1 var(--display);
    color: var(--doom);
  }
  .hud .xp b,
  .hud .lvl b {
    color: var(--xp);
  }
  .hud span {
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
  }
  .actions {
    display: grid;
    grid-template-columns: 1.25fr 1fr;
    gap: 0.8rem;
    padding: 0.7rem 1rem 0;
  }
  .actions .btn {
    min-height: 4rem;
  }
  .actions .btn:first-child {
    font: 400 1.7rem/1 var(--display);
  }
  .actions .incident {
    grid-column: 1 / -1;
    min-height: 3rem;
    font-size: 1.05rem;
  }
  .logged {
    display: grid;
    justify-items: center;
    gap: 0.4rem;
    padding: 1rem 0;
    text-align: center;
    font-size: 1.3rem;
  }
  .huge {
    font-size: 6rem;
    line-height: 1.1;
  }
  .what {
    font: 400 1.9rem/1.1 var(--display);
  }
  .gain {
    font: 400 2rem/1.1 var(--display);
    color: var(--xp);
  }
  .gain.big {
    font-size: 6rem;
  }
  .full {
    width: 100%;
    max-height: 55vh;
    border-radius: 1rem;
    object-fit: contain;
  }
  .details {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.4rem 1.2rem;
    font-size: 1.15rem;
  }
  .details dt {
    color: var(--dim);
  }
  .details dd {
    font-weight: 750;
    overflow-wrap: anywhere;
  }

  /* A short phone needs the room for the leaderboard, so the incident button joins the row above. */
  @media (max-height: 720px) {
    .hud {
      padding-block: 0;
    }
    .actions {
      grid-template-columns: 1.25fr 1fr auto;
      gap: 0.6rem;
    }
    .actions .incident {
      grid-column: auto;
      min-width: 4rem;
      padding-inline: 0.5rem;
      font-size: 1.5rem;
    }
    .long {
      display: none;
    }
    .huge {
      font-size: 4rem;
    }
    .logged {
      padding: 0;
    }
  }
  /* A phone on its side. */
  @media (max-height: 450px) {
    .hud {
      display: none;
    }
  }
</style>
