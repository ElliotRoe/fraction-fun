<!--
  The teacher.dev mark in the top-left corner (the same pattern as Timer Toolbox).
  It opens to the credit and links to the About and Privacy pages, so the activity
  itself carries no footer to distract a student or take height from the donut.
-->
<script lang="ts">
  import { ownKeys } from '../lib/ownKeys'

  let pinned = $state(false)

  let menu: HTMLDivElement
  let trigger = $state<HTMLButtonElement>()

  const open = $derived(pinned)

  function close() {
    pinned = false
  }

  /** On a scrolling page: scroll away with the content instead of staying put. */
  let { scrolls = false }: { scrolls?: boolean } = $props()
</script>

<!-- iOS Safari does not focus a tapped button, so a tap elsewhere never blurs
     the menu; close it on any press outside instead. -->
<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && open) {
      const wasInside = menu.contains(document.activeElement)
      close()
      if (wasInside) trigger?.focus()
    }
  }}
  onpointerdown={(event) => {
    if (!menu.contains(event.target as Node)) close()
  }}
/>

<div
  bind:this={menu}
  class="brand"
  class:scrolls
  role="presentation"
  onfocusout={(event) => {
    if (!menu.contains(event.relatedTarget as Node | null)) pinned = false
  }}
  {@attach ownKeys}
>
  <button
    bind:this={trigger}
    type="button"
    class="logo"
    aria-expanded={open}
    aria-controls="brand-menu-panel"
    aria-label="teacher.dev: about and privacy"
    onclick={() => (pinned = !pinned)}
  >
    <img src="/teacher-dev-logo.svg" alt="" width="30" height="30" />
  </button>

  {#if open}
    <div id="brand-menu-panel" class="panel">
      <div class="card">
        <a class="credit" href="https://teacher.dev" target="_blank" rel="noopener noreferrer">
          <img src="/teacher-dev-logo.svg" alt="" width="24" height="24" />
          Built by teacher.dev
        </a>
        <p class="links">
          <a href="/about">About</a>
          <span aria-hidden="true">·</span>
          <a href="/privacy">Privacy</a>
        </p>
      </div>
    </div>
  {/if}
</div>


<style>
  .brand.scrolls {
    position: absolute;
  }

  .brand {
    position: fixed;
    top: 18px;
    left: 18px;
    z-index: 6;
  }

  .logo {
    width: 52px;
    height: 52px;
    padding: 0;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 4px 16px #2b2b3a1f;
    cursor: pointer;
  }

  .panel {
    position: absolute;
    top: 100%;
    left: 0;
    padding-top: 8px;
  }

  .card {
    width: max-content;
    max-width: calc(100vw - 36px);
    display: grid;
    gap: 6px;
    padding: 12px 18px;
    border-radius: 18px;
    background: #fff;
    box-shadow: 0 6px 24px #2b2b3a26;
    font: 400 16px/1.3 var(--font-text);
  }

  .credit {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--ink);
    text-decoration: none;
  }

  .links {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    color: #2b2b3a40;
  }

  .links a {
    color: var(--ink-soft);
    text-decoration: none;
  }

  .credit:hover,
  .links a:hover {
    color: var(--accent);
    text-decoration: underline;
    text-underline-offset: 3px;
  }


</style>
