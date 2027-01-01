<script lang="ts">
  import { count_drinks, fmt, plural } from '#lib/drinks.ts';
  import Face from '#lib/Face.svelte';
  import { toast } from '#lib/toast.svelte.ts';
  import { draw_card } from './card.ts';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const w = $derived(data.wrapped);
  const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const MONTH_NAMES = ['januar', 'februar', 'marec', 'april', 'maj', 'junij', 'julij', 'avgust', 'september', 'oktober', 'november', 'december'];

  type Slide = 'intro' | 'total' | 'top' | 'doom' | 'months' | 'people' | 'photos' | 'persona' | 'end';
  const slides = $derived<Slide[]>(
    w
      ? [
          'intro',
          'total',
          'top',
          'doom',
          'months',
          ...(w.friend ? (['people'] as const) : []),
          ...(w.photos.length ? (['photos'] as const) : []),
          'persona',
          'end',
        ]
      : []
  );
  let index = $state(0);
  const slide = $derived(slides[index]);

  const night = (date: string) =>
    new Date(`${date}T12:00:00`).toLocaleDateString('sl-SI', { weekday: 'long', day: 'numeric', month: 'long' });
  const clock = (ts: number) => new Date(ts).toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' });
  const go = (step: number) => (index = Math.max(0, Math.min(slides.length - 1, index + step)));

  async function share() {
    const file = await draw_card(w!, data.me);
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    toast.show('Slika je shranjena med prenose.');
  }
</script>

<svelte:head><title>Tuga Wrapped {data.year}</title></svelte:head>
<svelte:window onkeydown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }} />

{#if w && slide}
  <main class="story {slide}">
    <div class="progress" aria-label="{index + 1} od {slides.length}" role="img">
      {#each slides as s, i (s)}<i class={{ on: i <= index }}></i>{/each}
    </div>

    {#key slide}
      <section>
        {#if slide === 'intro'}
          <Face mood={2} size="11rem" />
          <h1>Tuga Wrapped {w.year}</h1>
          <p>{data.me.name}, preživel/a si. Poglejva, kako.</p>
        {:else if slide === 'total'}
          <p>Letos si popil/a</p>
          <p class="number">{w.count}</p>
          <h1>{plural(w.count, 'pijačo', 'pijači', 'pijače', 'pijač')}</h1>
          <p>To je {fmt(w.litres)} l tekočine in {fmt(w.units)} {plural(Math.round(w.units * 10) / 10, 'enota', 'enoti', 'enote', 'enot')} alkohola. Število žurk: {w.parties}.</p>
        {:else if slide === 'top'}
          <h1>Zvesta ljubezen</h1>
          <p class="huge">{w.top[0].emoji}</p>
          <p class="lead">{w.top[0].name}, {w.top[0].count}×</p>
          <ol>
            {#each w.top.slice(1) as kind, i (kind.name)}
              <li><b>{i + 2}</b> {kind.emoji} {kind.name}<span>{kind.count}×</span></li>
            {/each}
          </ol>
        {:else if slide === 'doom'}
          <p>Noč pogube</p>
          <h1>{night(w.doom.date)}</h1>
          <p class="lead">{w.doom.room}</p>
          <p>{count_drinks(w.doom.count)}, {fmt(w.doom.units)} {plural(Math.round(w.doom.units * 10) / 10, 'enota', 'enoti', 'enote', 'enot')}. Zadnji zapis ob {clock(w.doom.last)}.</p>
          <p>Jutro po njej je bilo dolgo.</p>
        {:else if slide === 'months'}
          {@render months(w.months)}
          <p>Najraje piješ okoli <strong>{w.peak_hour}. ure</strong>.</p>
        {:else if slide === 'people' && w.friend}
          <p>Tvoj sopivec leta</p>
          <p class="huge">{w.friend.emoji}</p>
          <h1>{w.friend.name}</h1>
          <p>Skupnih žurk: {w.friend.rooms}.</p>
          {#if w.scribe}<p>Največ tvojih pijač je namesto tebe zapisal/a {w.scribe.emoji} <strong>{w.scribe.name}</strong> ({w.scribe.count}).</p>{/if}
        {:else if slide === 'photos'}
          <h1>Dokazi</h1>
          <div class="photos">{#each w.photos as photo (photo)}<img src="/slika/{photo}" alt="" />{/each}</div>
        {:else if slide === 'persona'}
          <p>Tvoja pivska osebnost</p>
          <p class="huge">{w.persona.emoji}</p>
          <h1>{w.persona.name}</h1>
          <p>{w.persona.why}</p>
        {:else if slide === 'end'}
          <h1>{data.me.emoji} {data.me.name}, {w.year}</h1>
          <dl>
            <dt>Pijače</dt><dd>{w.count}</dd>
            <dt>Žurke</dt><dd>{w.parties}</dd>
            <dt>Najljubša</dt><dd>{w.top[0].name}</dd>
            <dt>Osebnost</dt><dd>{w.persona.name}</dd>
            <dt>Level</dt><dd>{data.me.level}, {data.me.title}</dd>
          </dl>
          <a href="/">Na začetek</a>
        {/if}
      </section>
    {/key}

    <nav>
      <button class="btn back" disabled={index === 0} onclick={() => go(-1)} aria-label="Nazaj">←</button>
      {#if index < slides.length - 1}
        <button class="btn next" onclick={() => go(1)}>Naprej</button>
      {:else}<button class="btn share" onclick={share}>Deli sliko</button>{/if}
    </nav>
  </main>
{:else}
  <main class="page">
    <Face mood={0} size="7rem" />
    <h1>Leto {data.year} je suho</h1>
    <p>Wrapped potrebuje vsaj eno zapisano pijačo.</p>
    <a class="btn" href="/">Na začetek</a>
  </main>
{/if}

{#snippet months(counts: number[])}
  {@render month_title(counts.indexOf(Math.max(...counts)))}
  <div class="chart" role="img" aria-label={counts.map((n, i) => `${MONTH_NAMES[i]}: ${n}`).join(', ')}>
    {#each counts as count, i (i)}
      <div class={{ peak: count === Math.max(...counts) }}>
        <span>{count || ''}</span>
        <i style:height="{(count / Math.max(...counts)) * 100}%"></i>
        <b>{MONTHS[i]}</b>
      </div>
    {/each}
  </div>
{/snippet}

{#snippet month_title(peak: number)}
  <h1>Tvoj mesec je bil {MONTH_NAMES[peak]}</h1>
{/snippet}

<style>
  .story {
    --back: var(--beer);
    --ink: var(--bg);
    min-height: 100dvh;
    display: grid;
    grid-template-rows: auto 1fr auto;
    padding: calc(1rem + env(safe-area-inset-top)) 1.2rem 0;
    background: var(--back);
    color: var(--ink);
    transition: background 0.4s;
  }
  .doom,
  .persona {
    --back: var(--doom);
  }
  .top,
  .people {
    --back: var(--foam);
  }
  .months,
  .photos,
  .end {
    --back: var(--bg);
    --ink: var(--foam);
  }
  .progress {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: 0.35rem;
  }
  .progress i {
    height: 0.5rem;
    border-radius: 0.25rem;
    background: var(--ink);
    opacity: 0.25;
  }
  .progress .on {
    opacity: 1;
  }
  section {
    width: 100%;
    max-width: 34rem;
    margin: 0 auto;
    padding: 1.5rem 0;
    display: grid;
    align-content: center;
    gap: 1rem;
    font-size: 1.45rem;
    font-weight: 650;
    animation: rise 0.45s cubic-bezier(0.2, 1, 0.3, 1);
  }
  h1 {
    font-size: 2.5rem;
    overflow-wrap: anywhere;
  }
  .number {
    font: 400 clamp(6rem, 34vw, 11rem) / 0.85 var(--display);
  }
  .huge {
    font-size: 8rem;
    line-height: 1.05;
  }
  .lead {
    font-size: 1.9rem;
    font-weight: 800;
    line-height: 1.2;
  }
  ol {
    display: grid;
    gap: 0.5rem;
  }
  li {
    display: flex;
    gap: 0.7rem;
    align-items: baseline;
  }
  li span {
    margin-left: auto;
  }
  li b {
    font: 400 1.3rem/1 var(--display);
  }
  .chart {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 0.3rem;
    height: 16rem;
  }
  .chart div {
    display: grid;
    grid-template-rows: auto 1fr auto;
    justify-items: center;
    font-size: 1rem;
  }
  .chart i {
    align-self: end;
    width: 100%;
    min-height: 3px;
    border-radius: 0.3rem 0.3rem 0 0;
    background: var(--line);
  }
  .chart .peak i {
    background: var(--beer);
  }
  .photos .photos {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }
  .photos img {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: 0.8rem;
  }
  dl {
    display: grid;
    gap: 0.6rem;
  }
  dt {
    font-size: 1.1rem;
    color: var(--dim);
  }
  dd {
    margin-top: -0.6rem;
    font: 400 1.6rem/1.15 var(--display);
  }
  nav {
    display: grid;
    grid-template-columns: 5rem 1fr;
    gap: 1rem;
    position: sticky;
    bottom: 0;
    width: 100%;
    max-width: 34rem;
    margin: 0 auto;
    padding: 0.6rem 0 max(1rem, env(safe-area-inset-bottom));
    background: var(--back);
    transition: background 0.4s;
  }
  nav .btn {
    min-height: 4rem;
    background: var(--ink);
    color: var(--back);
  }
  nav .share {
    background: var(--beer);
  }
  nav .back {
    background: none;
    border-color: var(--ink);
    color: var(--ink);
  }
  @media (max-height: 720px) {
    section {
      gap: 0.7rem;
      padding: 1rem 0;
      font-size: 1.25rem;
    }
    h1 {
      font-size: 2rem;
    }
    .huge {
      font-size: 5rem;
    }
    .chart {
      height: 12rem;
    }
    dl {
      grid-template-columns: auto 1fr;
      align-items: baseline;
      gap: 0.5rem 1rem;
    }
    dd {
      margin: 0;
      font-size: 1.3rem;
      overflow-wrap: anywhere;
    }
    nav .btn {
      min-height: 3.5rem;
    }
  }
  @keyframes rise {
    from {
      transform: translateY(2.5rem);
      opacity: 0;
    }
  }
</style>
