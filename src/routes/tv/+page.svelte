<script lang="ts">
  import { goto } from '$app/navigation';
  import Face from '#lib/Face.svelte';

  let code = $state('');
</script>

<svelte:head><title>Projektor | Tuga</title></svelte:head>

<main class="page">
  <Face mood={1} size="7rem" />
  <h1>Projektor</h1>
  <p>Kodo najdeš na telefonu: v sobi pritisni ☰.</p>
  <form class="stack" onsubmit={(event) => { event.preventDefault(); goto(`/tv/${encodeURIComponent(code.trim().toUpperCase())}`); }}>
    <label class="field">
      Koda žurke
      <input class="code" bind:value={code} maxlength="6" autocapitalize="characters" autocomplete="off" required />
    </label>
    <button class="btn">Pokaži lestvico</button>
  </form>
  <a class="btn quiet" href="/">Na začetek</a>
</main>

<style>
  .code {
    text-transform: uppercase;
    letter-spacing: 0.2em;
  }
</style>
