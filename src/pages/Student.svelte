<script lang="ts">
  // The student page: an activity's problem set, worked one problem after another, then
  // an end screen. The activity comes from the student link (`/activity?a=…`), or from an
  // old one-problem link (`/?n=1&d=4&of=20`). Where the student is lives in the address:
  // `p=` is the problem (from 1, left out for the first) and `step=` the step, so a
  // reload or Back keeps their place. With Randomize per student, `s=` holds the seed
  // their set was made from, so a reload makes the same set.
  import { onMount } from 'svelte'
  import BrandBox from '../components/BrandBox.svelte'
  import Confetti from '../components/Confetti.svelte'
  import FractionProblem from '../components/FractionProblem.svelte'
  import DivisionProblem from '../components/DivisionProblem.svelte'
  import ProductProblem from '../components/ProductProblem.svelte'
  import SiteChrome from '../components/SiteChrome.svelte'
  import {
    decodeStudent,
    displayTitle,
    fromOldLink,
    isOldLink,
    itemFor,
    studentProblems,
    type Activity,
  } from '../lib/activity'
  import type { Problem } from '../lib/problem'
  import type { Division } from '../lib/division'
  import { COLOURS, type Product } from '../lib/product'
  import { newSeed, seeded } from '../lib/random'
  import { play, preloadSounds } from '../lib/sound'

  preloadSounds()

  let activity = $state<Activity | null>(null)
  let problems = $state<Problem[] | Product[] | Division[]>([])
  let broken = $state(false)
  /** The problem being worked, from 0; the set's length is the end screen. */
  let index = $state(0)
  let confetti: Confetti | undefined = $state()

  const total = $derived(problems.length)
  const finished = $derived(total > 0 && index >= total)

  onMount(async () => {
    const params = new URLSearchParams(location.search)
    const found =
      location.pathname === '/' && isOldLink(params)
        ? fromOldLink(params)
        : params.get('a')
          ? await decodeStudent(params.get('a')!)
          : null
    if (!found) {
      broken = true
      return
    }
    let random = Math.random
    if (found.perStudent) {
      const seed = Number(params.get('s')) || newSeed()
      random = seeded(seed)
      const url = new URL(location.href)
      url.searchParams.set('s', String(seed))
      history.replaceState(history.state, '', url)
    }
    problems =
      found.kind === 'dividing'
        ? studentProblems(found, random)
        : found.kind === 'multiplying'
          ? studentProblems(found, random)
          : studentProblems(found, random)
    const p = Number(params.get('p'))
    index = Number.isInteger(p) && p >= 1 ? Math.min(p - 1, problems.length) : 0
    // The end screen has its own history entry; a problem's page makes its own.
    if (index >= problems.length) history.replaceState({ p: index }, '', urlFor(index))
    activity = found
  })

  function urlFor(at: number) {
    const url = new URL(location.href)
    url.searchParams.delete('step')
    if (at === 0) url.searchParams.delete('p')
    else url.searchParams.set('p', String(at + 1))
    return url
  }

  /** On to the next problem, or the end screen after the last, as a new history entry. */
  function next() {
    index += 1
    history.pushState({ p: index, step: 'question' }, '', urlFor(index))
  }

  function onHistory(event: PopStateEvent) {
    const p = Number(event.state?.p ?? 0)
    if (p !== index) index = Math.max(0, Math.min(p, total))
  }

  function startAgain() {
    play('click')
    index = 0
    history.pushState({ p: 0, step: 'question' }, '', urlFor(0))
  }

  $effect(() => {
    if (!finished) return
    play('success')
    play('cheer', { volume: 0.7 })
    confetti?.burst({ few: matchMedia('(prefers-reduced-motion: reduce)').matches })
  })
</script>

<svelte:window onpopstate={onHistory} />

{#if activity && !finished}
  {#key index}
    {#if activity.kind === 'dividing'}
      <DivisionProblem
        problem={problems[index] as Division}
        colour={COLOURS[activity.colour].hex}
        watch={activity.mode === 'watch'}
        {index}
        {total}
        title={activity.title.trim()}
        onNext={next}
      />
    {:else if activity.kind === 'multiplying'}
      <ProductProblem
        problem={problems[index] as Product}
        colours={activity.colours}
        watch={activity.mode === 'watch'}
        {index}
        {total}
        title={activity.title.trim()}
        onNext={next}
      />
    {:else}
    <FractionProblem
      problem={problems[index] as Problem}
      item={itemFor(activity.item, index)}
      watch={activity.mode === 'watch'}
      {index}
      {total}
      title={activity.title.trim()}
      onNext={next}
    />
    {/if}
  {/key}
{:else if activity}
  <main class="end">
    <Confetti bind:this={confetti} />
    <div class="card">
      <p class="title">{displayTitle(activity)}</p>
      <h1>All done!</h1>
      <p class="lede">
        {total === 1 ? 'You worked the problem.' : `You worked all ${total} problems.`}
      </p>
      <button type="button" class="go" onclick={startAgain}>Start again</button>
    </div>
  </main>
{:else if broken}
  <main class="end">
    <div class="card">
      <h1>This link doesn’t work</h1>
      <p class="lede">
        It may have been cut short when it was copied. Ask your teacher for the link again.
      </p>
      <a class="home" href="/">Make your own activity</a>
    </div>
  </main>
{/if}

<BrandBox />
<SiteChrome />

<style>
  .end {
    height: 100dvh;
    display: grid;
    place-items: center;
    padding: 96px 16px 48px;
  }

  .card {
    display: grid;
    justify-items: center;
    gap: 14px;
    max-width: 560px;
    padding: 36px 32px;
    border-radius: 28px;
    background: #fff;
    box-shadow: 0 6px 24px #2b2b3a1a;
    text-align: center;
  }

  h1 {
    margin: 0;
    font: 700 clamp(40px, 7vw, 64px) / 1.05 var(--font);
    color: var(--accent);
  }

  .card p {
    margin: 0;
  }

  .title {
    color: var(--ink-soft);
    font: 700 20px/1.2 var(--font);
  }

  .lede {
    font: 400 clamp(18px, 2vw, 22px) / 1.4 var(--font-text);
  }

  .go {
    margin-top: 8px;
    padding: 14px 36px;
    border: none;
    border-radius: 999px;
    background: var(--go);
    color: #fff;
    font: 700 28px/1 var(--font);
    box-shadow: 0 6px 0 #00000033;
    touch-action: manipulation;
  }

  .go:active {
    transform: translateY(4px);
    box-shadow: 0 2px 0 #00000033;
  }

  .home {
    color: var(--go);
    font: 700 18px/1.2 var(--font);
  }
</style>
