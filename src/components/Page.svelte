<!--
  The frame for a teacher page (Home, the editor, Settings, About, Privacy): it scrolls,
  unlike the student page, with the Fraction Fun box linking home and the teacher.dev
  corners scrolling with it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import BrandBox from './BrandBox.svelte'
  import SiteChrome from './SiteChrome.svelte'

  let { title, wide = false, children }: { title: string; wide?: boolean; children: Snippet } = $props()
</script>

<svelte:head>
  <title>{title}</title>
</svelte:head>

<div class="scroller">
  <div class="page">
    <BrandBox href="/" scrolls />
    <main class:wide>
      {@render children()}
    </main>
    <SiteChrome scrolls />
  </div>
</div>

<style>
  /* Teacher pages read in a plain sans: the playful Fredoka stays with students. */
  .scroller {
    --font: var(--sans);
    --font-text: var(--sans);
    font-family: var(--sans);
    height: 100dvh;
    overflow-y: auto;
    user-select: text;
    -webkit-user-select: text;
  }

  /* The corner buttons sit on this, so they scroll with the page. */
  .page {
    position: relative;
    min-height: 100%;
  }

  main {
    max-width: 820px;
    margin: 0 auto;
    padding: 96px 20px 88px;
    display: grid;
    gap: 20px;
    align-content: start;
  }

  main.wide {
    max-width: 1120px;
  }

  @media (max-width: 520px) {
    main {
      padding-inline: 16px;
    }
  }
</style>
