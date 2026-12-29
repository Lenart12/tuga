<script lang="ts">
  import Dialog from '#lib/Dialog.svelte';

  let { open = $bindable() }: { open: boolean } = $props();
</script>

<Dialog bind:open title="Nekdo ni v redu">
  <a class="btn danger" href="tel:112">Pokliči 112</a>
  <p><strong>Takoj pokliči, če</strong> ga ne moreš zbuditi, diha počasi ali neenakomerno, je moder ali leden, ima krče ali je padel na glavo.</p>
  <ol class="stack">
    <li><b>1</b> Ne puščaj ga samega.</li>
    <li><b>2</b> Če spi in diha, ga obrni na bok, da se ne zaduši.</li>
    <li><b>3</b> Pokrij ga in vsakih nekaj minut preveri, ali diha.</li>
    <li><b>4</b> Če ne diha normalno, pokliči 112 in začni oživljati. Po telefonu ti povedo, kako.</li>
  </ol>
  <p>Ne sili ga bruhati. Kava in mrzel tuš ne pomagata.</p>
  <p class="dim">Nihče od vas danes ne vozi. Pokličite taksi ali nekoga, ki ni pil.</p>
</Dialog>

<style>
  .btn {
    min-height: 6rem;
    font: 400 1.8rem/1 var(--display);
  }
  li {
    display: grid;
    grid-template-columns: 2.4rem 1fr;
    align-items: baseline;
    font-size: 1.3rem;
    font-weight: 700;
  }
  b {
    font: 400 1.6rem/1 var(--display);
    color: var(--doom);
  }
</style>
