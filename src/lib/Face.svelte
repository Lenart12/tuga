<script lang="ts">
  /** Mood 0 is sober and sad, 4 is gone. */
  let { mood = 0, size = '4rem' }: { mood?: number; size?: string } = $props();

  const COLORS: Record<string, string> = {
    F: '#fff1d0',
    f: '#e5cf9f',
    A: '#ffb000',
    a: '#c97e00',
    K: '#17100c',
    W: '#ffffff',
    R: '#ff5a3c',
    B: '#5cc8ff',
  };
  const MUG = [
    '....FFFFFFFF....',
    '..FFFFFFFFFFFF..',
    '.FFFFFFFFFFFFFf.',
    '.FFFFFFFFFFFFFf.',
    '.aFFAAFFFAAFFAa.',
    '.aAFAAAFAAAFAAa.',
    ...Array<string>(9).fill('.aAAAAAAAAAAAAa.'),
    '..aaaaaaaaaaaa..',
  ];
  // Only the rows that differ from the empty mug, each written over it.
  const MOODS: Record<number, string>[] = [
    { 7: '....WK....WK....', 8: '....WK....WK....', 9: '...........B....', 10: '...........B....', 12: '......KKKK......', 13: '.....K....K.....' },
    { 7: '....WK....WK....', 8: '....WK....WK....', 11: '.....K....K.....', 12: '......KKKK......' },
    { 7: '....aa....aa....', 8: '....WK....WK....', 10: '..RR........RR..', 11: '.....KKKKKK.....', 12: '......KRRK......' },
    { 7: '....WW..........', 8: '....KW....KKK...', 10: '..RR........RR..', 11: '.....KKKKKK.....', 12: '.......KRR......', 13: '........RR......' },
    { 6: '...K.K....K.K...', 7: '....K......K....', 8: '...K.K....K.K...', 10: '..RR........RR..', 12: '....KK..KK..K...', 13: '......KK..KK....' },
  ];

  const pixels = $derived(
    MUG.flatMap((row, y) =>
      [...row].map((base, x) => {
        const over = MOODS[mood][y]?.[x];
        return { x, y, color: COLORS[over && over !== '.' ? over : base] };
      })
    ).filter((p) => p.color)
  );
</script>

<svg viewBox="0 0 16 16" style:width={size} style:height={size} class="mood-{mood}" shape-rendering="crispEdges" aria-hidden="true">
  {#each pixels as { x, y, color } (y * 16 + x)}
    <rect {x} {y} width="1.02" height="1.02" fill={color} />
  {/each}
</svg>

<style>
  svg {
    display: block;
    transform-origin: 50% 100%;
  }
  .mood-2 {
    animation: sway 4s ease-in-out infinite;
  }
  .mood-3 {
    animation: sway 2.6s ease-in-out infinite;
    --tilt: 7deg;
  }
  .mood-4 {
    animation: sway 1.8s ease-in-out infinite;
    --tilt: 12deg;
  }
  @keyframes sway {
    0%,
    100% {
      transform: rotate(calc(-1 * var(--tilt, 3deg)));
    }
    50% {
      transform: rotate(var(--tilt, 3deg));
    }
  }
</style>
