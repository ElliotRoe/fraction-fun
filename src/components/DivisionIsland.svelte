<script lang="ts" module>
  /** Which part of the problem matters for the current step. */
  export type DivisionHighlight = 'dividend' | 'divisor' | 'divisorNumerator' | 'divisorDenominator' | null
</script>

<script lang="ts">
  // Dividing fractions' island: "What is 2 ÷ 3/4?" full screen at the start, pinned
  // top-middle as "2 ÷ 3/4" while working (the part that matters lit up), then the
  // answer line "2 ÷ 3/4 = 2 2/3".
  import { onMount } from 'svelte'
  import { formatFactor, type Factor } from '../lib/product'
  import type { Division } from '../lib/division'
  import type { IslandMode } from './Island.svelte'

  type Props = {
    problem: Division
    mode: IslandMode
    highlight?: DivisionHighlight
    /** The quotient, shown after "=" in answer mode. */
    answer?: Factor | null
  }

  let { problem, mode, highlight = null, answer = null }: Props = $props()

  let width = $state(innerWidth)
  let height = $state(innerHeight)
  let ready = $state(false)

  /** A short screen (a Chromebook's, say): a smaller island, so the bars keep the height. Matches DivisionProblem's media query. */
  const short = $derived(height <= 720)
  const fullSize = $derived(Math.min(width * 0.075, height * 0.15, 140))
  const scale = $derived(
    mode === 'pinned'
      ? Math.min(short ? 36 : 50, width * 0.075) / fullSize
      : mode === 'answer'
        ? Math.min(short ? 44 : 56, width * 0.065) / fullSize
        : 1,
  )

  /** The divisor 1/1 is just 1 to a student. */
  const divisor = $derived(problem.divisor.denominator === 1 ? { whole: 1, numerator: 0, denominator: 1 } : problem.divisor)
  const said = $derived(`${formatFactor(problem.dividend)} divided by ${formatFactor(divisor)}`)

  onMount(() => {
    const show = () => (ready = true)
    document.fonts?.ready.then(show)
    const fallback = setTimeout(show, 1200)
    return () => clearTimeout(fallback)
  })
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} />

{#snippet number(f: Factor, i: number, lit: { whole: boolean; numerator: boolean; denominator: boolean }, extra = '')}
  <span class="word number {extra}" style={`--i: ${i}`}>
    {#if f.whole}<span class="part" class:lit={lit.whole}>{f.whole}</span>{/if}
    {#if f.numerator}
      <span class="fraction">
        <span class="part" class:lit={lit.numerator}>{f.numerator}</span>
        <span class="bar"></span>
        <span class="part" class:lit={lit.denominator}>{f.denominator}</span>
      </span>
    {/if}
  </span>
{/snippet}

<h1
  class="island {mode}"
  class:ready
  style={`font-size: ${fullSize}px; --scale: ${scale}`}
  aria-label={mode === 'answer' && answer ? `${said} equals ${formatFactor(answer)}` : `What is ${said}?`}
>
  <span class="lead" aria-hidden="true">
    <span class="word" style="--i: 0">What</span>
    <span class="word" style="--i: 1">is</span>
  </span>
  <span class="sum" aria-hidden="true">
    {@render number(problem.dividend, 2, {
      whole: highlight === 'dividend',
      numerator: highlight === 'dividend',
      denominator: highlight === 'dividend',
    })}
    <span class="word" style="--i: 3">÷</span>
    {@render number(divisor, 4, {
      whole: highlight === 'divisor',
      numerator: highlight === 'divisor' || highlight === 'divisorNumerator',
      denominator: highlight === 'divisor' || highlight === 'divisorDenominator',
    })}
  </span>
  <span class="word mark" style="--i: 4" aria-hidden="true"><span class="q">?</span><span class="eq">=</span></span>
  {#if mode === 'answer' && answer}
    <span class="result" aria-hidden="true">
      {@render number(answer, 5, { whole: false, numerator: false, denominator: false })}
    </span>
  {/if}
</h1>

<style>
  .island {
    position: fixed;
    left: 50%;
    top: 42%;
    z-index: 5;
    margin: 0;
    padding: 0.12em 0.7em;
    border-radius: 999px;
    white-space: nowrap;
    font-family: var(--font);
    font-weight: 700;
    line-height: 1.15;
    color: var(--ink);
    display: flex;
    align-items: center;
    gap: 0.25em;
    opacity: 0;
    transform: translate(-50%, -50%) scale(var(--scale));
    transition:
      top 0.6s cubic-bezier(0.65, 0, 0.35, 1),
      transform 0.6s cubic-bezier(0.65, 0, 0.35, 1),
      background-color 0.4s,
      box-shadow 0.4s,
      opacity 0.3s;
  }

  .ready {
    opacity: 1;
  }

  .ready.full .word {
    animation: word-in 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) backwards;
    animation-delay: calc(var(--i) * 110ms + 150ms);
  }

  @keyframes word-in {
    from {
      opacity: 0;
      transform: translateY(-0.6em) scale(0.6);
    }
  }

  .pinned,
  .answer {
    top: 114px;
    background: #fff;
    box-shadow: 0 0.25em 1em #2b2b3a1f;
  }

  .answer {
    top: 160px;
  }

  .lead,
  .sum {
    display: inline-flex;
    align-items: center;
    gap: 0.25em;
  }

  .lead {
    max-width: 4em;
    overflow: hidden;
    transition:
      max-width 0.5s,
      opacity 0.3s,
      margin 0.5s;
  }

  /* Once pinned, only the division is left: no "What is", no "?". */
  .pinned .lead,
  .answer .lead {
    max-width: 0;
    opacity: 0;
    margin-right: -0.25em;
  }

  .number {
    display: inline-flex;
    align-items: center;
    gap: 0.08em;
  }

  .fraction {
    display: inline-grid;
    justify-items: center;
    font-size: 0.6em;
    line-height: 1;
    transition: font-size 0.5s;
  }

  .bar {
    width: 100%;
    min-width: 0.9em;
    height: 0.1em;
    margin: 0.06em 0;
    background: currentColor;
  }

  .result {
    display: inline-flex;
    color: var(--accent);
    animation: land 0.45s cubic-bezier(0.34, 1.8, 0.64, 1);
  }

  .part {
    display: inline-block;
    border-radius: 0.2em;
    transition:
      background-color 0.3s,
      box-shadow 0.3s,
      transform 0.3s;
  }

  .lit {
    background: #ffd23f;
    box-shadow:
      0.1em 0 0 #ffd23f,
      -0.1em 0 0 #ffd23f;
    transform: scale(1.12);
  }

  .mark {
    display: inline-grid;
    margin-left: -0.25em;
    max-width: 1em;
    transition:
      max-width 0.5s,
      opacity 0.3s;
  }

  .mark > span {
    grid-area: 1 / 1;
    text-align: center;
    transition:
      opacity 0.35s,
      transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .eq {
    opacity: 0;
    transform: rotate(-90deg) scale(0.4);
  }

  .answer .mark {
    margin-left: 0;
  }

  .pinned .mark {
    max-width: 0;
    opacity: 0;
    overflow: hidden;
  }

  /* Bigger stacked fractions while pinned, so the numbers can be read across the room. */
  .pinned .fraction {
    font-size: 0.75em;
  }

  .answer .q {
    opacity: 0;
    transform: rotate(90deg) scale(0.4);
  }

  .answer .eq {
    opacity: 1;
    transform: none;
  }

  @keyframes land {
    0% {
      transform: scale(1.4);
    }
    40% {
      transform: scale(0.9);
    }
  }

  /* Short screens: centred in DivisionProblem's 112px top row, under the progress row. */
  @media (max-height: 720px) {
    .pinned {
      top: 68px;
    }

    .answer {
      top: 120px;
    }
  }

  @media (max-height: 720px) and (max-width: 560px) {
    .pinned {
      top: 86px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ready.full .word,
    .result {
      animation: none;
    }
  }
</style>
