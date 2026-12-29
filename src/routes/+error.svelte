<script lang="ts">
  import { page } from '$app/state';
  import Face from '#lib/Face.svelte';
</script>

<main class="page">
  <Face mood={4} size="7rem" />
  <h1>{page.error?.message ?? 'Nekaj se je polilo.'}</h1>
  <a class="btn" href="/">Na začetek</a>
</main>
