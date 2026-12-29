<script lang="ts">
  let { player }: { player: { level: number; title: string; into: number; missing: number; xp: number } } = $props();
</script>

<div class="level">
  <div class="row"><strong>LVL {player.level}</strong><span>{player.title}</span></div>
  <div class="bar"><div style:width="{player.into * 100}%"></div></div>
  <p class="dim">{player.missing ? `${player.xp} XP, do naslednjega levela še ${player.missing}` : `${player.xp} XP. Višje ne gre.`}</p>
</div>

<style>
  .level {
    display: grid;
    gap: 0.4rem;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0 1rem;
    font-weight: 700;
  }
  strong {
    font: 400 1.6rem/1.1 var(--display);
    color: var(--xp);
  }
  .bar {
    height: 1.1rem;
    border-radius: 0.55rem;
    background: var(--bg);
    overflow: hidden;
  }
  .bar div {
    height: 100%;
    background: var(--xp);
    transition: width 0.6s;
  }
</style>
