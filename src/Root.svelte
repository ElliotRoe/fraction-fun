<script lang="ts">
  // Picks the page for the address (lib/route.ts).
  import About from './pages/About.svelte'
  import Editor from './pages/Editor.svelte'
  import Home from './pages/Home.svelte'
  import Privacy from './pages/Privacy.svelte'
  import Settings from './pages/Settings.svelte'
  import Student from './pages/Student.svelte'
  import type { Route } from './lib/route'

  let { route }: { route: Route } = $props()
</script>

{#if route.page === 'home'}
  <Home />
{:else if route.page === 'edit'}
  <Editor id={route.id} />
{:else if route.page === 'activity'}
  <Student />
{:else if route.page === 'settings'}
  <Settings />
{:else if route.page === 'about'}
  <About />
{:else if route.page === 'privacy'}
  <Privacy />
{/if}
