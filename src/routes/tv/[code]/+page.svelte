<script lang="ts">
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import QRCode from 'qrcode';
  import { api } from '#lib/api.ts';
  import { fmt } from '#lib/drinks.ts';
  import Face from '#lib/Face.svelte';
  import { keep_awake, watch } from '#lib/live.ts';
  import type { TvState } from '#lib/server/rooms.ts';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  const BOARDS = [
    { id: 'units', label: 'Enote', seconds: 24 },
    { id: 'drinks', label: 'Pijače', seconds: 10 },
    { id: 'room_xp', label: 'XP nocoj', seconds: 10 },
  ] as const;
  const ROWS = 8;
  const BANNER_MS = 6_000;
  const INCIDENT_MS = 12_000;
  const VIDEO_MS = 45_000;

  interface Banner {
    emoji: string;
    title: string;
    text: string;
    incident?: TvState['incidents'][number];
  }

  // svelte-ignore state_referenced_locally
  let live = $state.raw<TvState>(data.state);
  let board_index = $state(0);
  let page_index = $state(0);
  let banners = $state.raw<Banner[]>([]);
  let qr = $state('');
  let address = $state('');
  let idle = $state(false);

  const board = $derived(BOARDS[board_index]);
  const sort = (state: TvState, key: (typeof BOARDS)[number]['id']) =>
    [...state.players].sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name, 'sl'));
  const ranked = $derived(sort(live, board.id));
  const pages = $derived(Math.max(1, Math.ceil(ranked.length / ROWS)));
  const start = $derived(Math.min(page_index, pages - 1) * ROWS);
  const rows = $derived(ranked.slice(start, start + ROWS));
  const top_value = $derived(Math.max(1e-9, ranked[0]?.[board.id] ?? 0));
  const last = $derived(live.drinks[0]);
  const person = (id?: string) => live.players.find((p) => p.id === id);
  const banner = $derived(banners[0]);
  const next_banner = () => (banners = banners.slice(1));
  const is_video = (incident: Banner['incident']) => Boolean(incident?.media && incident.media_type?.startsWith('video'));
  const crowd_mood = $derived(
    [0.01, 2, 4, 7].filter((limit) => live.totals.units / Math.max(1, live.players.length) >= limit).length
  );

  function announce_changes(before: TvState, after: TvState) {
    const news: Banner[] = [];
    for (const p of after.players) {
      const old = before.players.find((o) => o.id === p.id);
      if (old && p.is_driver && !old.is_driver) news.push({ emoji: '🚗', title: 'Voznik!', text: p.name });
      if (!old || p.level <= old.level) continue;
      if (p.title !== old.title) news.push({ emoji: p.emoji, title: `${p.title}!`, text: `${p.name}, level ${p.level}` });
      else news.push({ emoji: p.emoji, title: `Level ${p.level}`, text: `${p.name}, ${p.title}` });
    }
    const leader = sort(after, 'units')[0];
    const old_leader = sort(before, 'units')[0];
    if (leader && old_leader && old_leader.units > 0 && leader.id !== old_leader.id && leader.units > old_leader.units)
      news.push({ emoji: leader.emoji, title: 'Novo vodstvo', text: leader.name });
    const seen = Math.max(0, ...before.incidents.map((i) => i.ts));
    for (const incident of after.incidents.filter((i) => i.ts > seen).reverse())
      news.push({ emoji: '🚨', title: 'Incident', text: `Poroča ${after.players.find((p) => p.id === incident.player_id)?.name ?? 'neznanec'}`, incident });
    banners = [...banners, ...news];
  }

  let request = 0;
  async function reload() {
    const mine = ++request;
    const next = await api<TvState>('GET', `/api/tv/${live.room.tv_code}`).catch(() => null);
    if (!next || mine !== request) return;
    announce_changes(live, next);
    live = next;
  }

  $effect(() => {
    if (!banner) return;
    const { incident } = banner;
    const timer = setTimeout(next_banner, is_video(incident) ? VIDEO_MS : incident ? INCIDENT_MS : BANNER_MS);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    const timer = setTimeout(() => {
      if (page_index + 1 < pages) page_index++;
      else {
        page_index = 0;
        board_index = (board_index + 1) % BOARDS.length;
      }
    }, board.seconds * 1000);
    return () => clearTimeout(timer);
  });

  onMount(() => {
    const url = `${location.origin}/soba/${live.room.id}`;
    address = location.host;
    QRCode.toDataURL(url, { width: 600, margin: 2, color: { dark: '#17100cff', light: '#fff1d0ff' } }).then((src) => (qr = src));
    const stop_watch = watch(`tv:${live.room.tv_code}`, reload);
    const stop_lock = keep_awake();
    let hide: ReturnType<typeof setTimeout>;
    const moved = () => {
      idle = false;
      clearTimeout(hide);
      hide = setTimeout(() => (idle = true), 3_000);
    };
    moved();
    window.addEventListener('pointermove', moved);
    return () => {
      stop_watch();
      stop_lock();
      clearTimeout(hide);
      window.removeEventListener('pointermove', moved);
    };
  });
</script>

<svelte:head><title>{live.room.title} | Tuga projektor</title></svelte:head>

<main class={['tv', { idle }]}>
  <header>
    <h1>{live.room.title}</h1>
    <p>{board.label}{pages > 1 ? `, mesta ${start + 1}–${Math.min(start + ROWS, ranked.length)}` : ''}</p>
  </header>

  <ol class="board">
    {#each rows as p, i (p.id)}
      <li class={{ first: start + i === 0 && p[board.id] > 0 }} animate:flip={{ duration: 700 }}>
        <span class="rank">{start + i + 1}</span>
        <span class="emoji">{p.emoji}</span>
        <span class="who">
          <span class="name">{p.name}{p.is_driver ? ' 🚗' : ''}</span>
          <span class="level">LVL {p.level} {p.title}</span>
        </span>
        <span class="value">{fmt(p[board.id])}</span>
        <span class="bar {board.id}"><i style:width="{(p[board.id] / top_value) * 100}%"></i></span>
      </li>
    {/each}
  </ol>

  <aside>
    {#if last}
      {#key last.id}
        <figure>
          {#if last.photo}
            <img src="/slika/{last.photo}?tv={live.room.tv_code}" alt="" />
          {:else}
            <span class="big">{last.emoji}</span>
          {/if}
          <figcaption>
            <strong>{person(last.player_id)?.name ?? 'Nekdo'}</strong>
            {last.emoji} {last.name}
          </figcaption>
        </figure>
      {/key}
    {:else}
      <figure><span class="big">🍻</span><figcaption><strong>Šank je odprt</strong> Skeniraj in zapiši.</figcaption></figure>
    {/if}
    <div class="join">
      {#if qr}<img src={qr} alt="QR koda za vstop" />{/if}
      <p><strong>Pridruži se</strong>Skeniraj s kamero<br />{address}</p>
    </div>
  </aside>

  <footer>
    <div><b>{fmt(live.totals.units)}</b><span>Enot skupaj</span></div>
    <div><b>{live.totals.drinks}</b><span>Pijač</span></div>
    <Face mood={crowd_mood} size="7.5em" />
    <div><b>{fmt(live.totals.litres)}</b><span>Litrov</span></div>
    <div><b>{live.totals.incidents}</b><span>Incidentov</span></div>
  </footer>

  <button class="fullscreen" onclick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>
    Celozaslonsko
  </button>

  {#if banner}
    {#key banner}
      {#if banner.incident}
        {const { media, text } = $derived(banner.incident)}
        <div class={['news', { words: !media }]} role="status">
          <header><strong>🚨 Izredna novica</strong><span>{banner.text}</span></header>
          {#if media && is_video(banner.incident)}
            <video src="/incident/{media}?tv={live.room.tv_code}" autoplay muted playsinline onended={next_banner} onerror={next_banner}></video>
          {:else if media}
            <img src="/incident/{media}?tv={live.room.tv_code}" alt="Incident" />
          {/if}
          {#if text}<p>{text}</p>{:else if !media}<p>Posnetek je samo na telefonih.</p>{/if}
        </div>
      {:else}
        <div class="banner" role="status">
          <span class="big">{banner.emoji}</span>
          <p><strong>{banner.title}</strong>{banner.text}</p>
        </div>
      {/if}
    {/key}
  {/if}
</main>

<style>
  /* One unit scales everything, so 720p projectors and 4K televisions look the same. */
  .tv {
    font-size: min(1.12vw, 2vh);
    position: fixed;
    inset: 0;
    display: grid;
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr) 27em;
    gap: 1.2em 2.4em;
    padding: 1.6em 2.4em 0;
    overflow: hidden;
    background: var(--bg);
  }
  .idle {
    cursor: none;
  }
  header {
    grid-column: 1 / -1;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 2em;
  }
  h1 {
    font-size: 3.2em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  header p {
    flex: none;
    font: 400 2.4em/1.1 var(--display);
    color: var(--beer);
  }

  .board {
    display: grid;
    grid-template-rows: repeat(8, minmax(0, 1fr));
    gap: 0.6em;
    min-height: 0;
  }
  li {
    position: relative;
    display: grid;
    grid-template-columns: 2.6em 3em minmax(0, 1fr) auto;
    align-items: center;
    gap: 1em;
    padding: 0 1.4em 0.5em;
    border-radius: 1em;
    background: var(--panel);
    overflow: hidden;
  }
  li.first {
    background: var(--beer);
    color: var(--bg);
  }
  .rank,
  .value {
    font: 400 2.5em/1 var(--display);
  }
  .rank {
    width: 1em;
  }
  .emoji {
    font-size: 2.4em;
    line-height: 1;
  }
  .who {
    display: flex;
    align-items: baseline;
    gap: 1.2em;
    min-width: 0;
    white-space: nowrap;
  }
  .name {
    font-size: 2.3em;
    font-weight: 800;
    line-height: 1.2;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .level {
    font-size: 1.4em;
    opacity: 0.85;
  }
  .bar {
    position: absolute;
    inset: auto 0 0;
    height: 0.6em;
  }
  .bar i {
    display: block;
    height: 100%;
    background: var(--doom);
    transition: width 0.8s;
  }
  .bar.room_xp i {
    background: var(--xp);
  }
  .first .bar i {
    background: #c97e00;
  }

  aside {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: 1.2em;
    min-height: 0;
  }
  figure {
    margin: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    min-height: 0;
    border-radius: 1.2em;
    background: var(--panel-2);
    overflow: hidden;
    animation: arrive 0.6s cubic-bezier(0.2, 1.4, 0.4, 1);
  }
  figure img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  figure .big {
    display: grid;
    place-items: center;
    font-size: 9em;
    line-height: 1;
  }
  figcaption {
    padding: 0.6em 0.9em 0.8em;
    font-size: 1.7em;
    line-height: 1.25;
  }
  figcaption strong,
  .join strong {
    display: block;
    font-size: 1.25em;
    font-weight: 800;
  }
  .join {
    display: grid;
    grid-template-columns: 10.5em 1fr;
    align-items: center;
    gap: 1.2em;
  }
  .join img {
    width: 100%;
    display: block;
    border-radius: 0.8em;
  }
  .join p {
    font-size: 1.5em;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  footer {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 1fr 1fr auto 1fr 1fr;
    align-items: center;
    margin: 0 -2.4em;
    padding: 0.5em 2.4em;
    border-top: 0.4em solid var(--line);
    background: var(--panel-2);
    text-align: center;
  }
  footer b {
    display: block;
    font: 400 3.6em/1.05 var(--display);
    color: var(--doom);
  }
  footer span {
    font-size: 1.6em;
    font-weight: 700;
  }

  .fullscreen {
    position: absolute;
    top: 5em;
    right: 2.6em;
    padding: 0.7em 1.4em;
    border: 0;
    border-radius: 0.8em;
    background: var(--beer);
    color: var(--bg);
    font-size: 1.4em;
    font-weight: 800;
    transition: opacity 0.3s;
  }
  .idle .fullscreen:not(:focus-visible) {
    opacity: 0;
    pointer-events: none;
  }

  .banner {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 1em;
    background: var(--doom);
    color: var(--bg);
    text-align: center;
    animation: arrive 0.5s cubic-bezier(0.2, 1.3, 0.4, 1);
  }
  .banner .big {
    font-size: 14em;
    line-height: 1;
  }
  .banner p {
    font-size: 3.4em;
    font-weight: 800;
  }
  .banner strong {
    display: block;
    font: 400 2.6em/1 var(--display);
  }
  .news {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    animation: arrive 0.5s cubic-bezier(0.2, 1.3, 0.4, 1);
  }
  .news header {
    align-items: center;
    padding: 1em 2.4em;
    background: var(--doom);
    color: var(--bg);
  }
  .news strong {
    font: 400 4em/1 var(--display);
  }
  .news header span {
    font-size: 2.4em;
    font-weight: 800;
  }
  .news img,
  .news video {
    flex: 1;
    width: 100%;
    min-height: 0;
    object-fit: contain;
  }
  .news p {
    padding: 0.5em 1.2em 0.6em;
    font-size: 2.8em;
    font-weight: 800;
    line-height: 1.2;
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .news.words p {
    margin: auto;
    font-size: 5em;
  }
  @keyframes arrive {
    from {
      transform: scale(0.85);
      opacity: 0;
    }
  }
</style>
