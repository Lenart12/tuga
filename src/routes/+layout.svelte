<script lang="ts">
  import '@fontsource/bungee/latin.css';
  import '@fontsource/bungee/latin-ext.css';
  import '@fontsource-variable/atkinson-hyperlegible-next';
  import '../app.css';
  import Toast from '#lib/Toast.svelte';

  let { children } = $props();
</script>

<svelte:head><title>Tuga counter of doom</title></svelte:head>

{@render children()}

<Toast />
