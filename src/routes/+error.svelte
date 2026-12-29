<script lang="ts">
  import { page } from '$app/state';
  import Face from '#lib/Face.svelte';
</script>

<main class="page">
  <Face mood={4} size="7rem" />
  <h1>{page.error?.message ?? 'Napaka. Poskusi znova.'}</h1>
  <a class="btn" href="/">Na začetek</a>
</main>
