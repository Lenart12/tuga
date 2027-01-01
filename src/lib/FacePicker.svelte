<script lang="ts" module>
  export const FACES = [
    '🐻', '🦊', '🐷', '🐸', '🦄', '🐙', '🦉', '🐺', '🐔', '🦖', '🐝', '🐌',
    '🐲', '🐉', '🦕', '🐵', '🦍', '🦥', '🐼', '🐨', '🐯', '🦁', '🐮', '🐗',
    '🐴', '🦌', '🐐', '🐑', '🦙', '🦘', '🐘', '🦏', '🦛', '🐪', '🐶', '🐱',
    '🐭', '🐹', '🐰', '🦝', '🦨', '🦡', '🦔', '🦇', '🐧', '🦆', '🦅', '🦜',
    '🦩', '🦚', '🐢', '🐍', '🦎', '🐊', '🦈', '🐬', '🐳', '🐡', '🦀', '🦞',
    '🦂', '🐞', '🦋', '👻', '👽', '🤖', '💀', '🤡', '👹', '🧛', '🧙', '🧟',
  ];
</script>

<script lang="ts">
  let { value = $bindable() }: { value: string } = $props();
</script>

<fieldset>
  <legend>Izberi obraz</legend>
  <div class="faces">
    {#each FACES as face (face)}
      <button type="button" aria-label="Obraz {face}" aria-pressed={value === face} onclick={() => (value = face)}>{face}</button>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: 0.4rem;
    font-weight: 700;
  }
  /* The cut-off fourth row shows that there is more to scroll to. */
  .faces {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 0.4rem;
    max-height: 13.4rem;
    overflow: hidden auto;
  }
  button {
    min-height: 3.4rem;
    padding: 0;
    border: 4px solid transparent;
    border-radius: 1rem;
    background: var(--panel-2);
    font-size: 1.7rem;
  }
  button[aria-pressed='true'] {
    border-color: var(--beer);
  }

  @media (max-height: 620px) {
    .faces {
      max-height: 9.6rem;
    }
  }
</style>
