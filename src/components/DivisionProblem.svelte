<script lang="ts">
  import { untrack } from 'svelte'
  import { fly, scale } from 'svelte/transition'
  // One Dividing fractions problem, worked through its steps on a bar model: build the
  // dividend from bars and shade it, build the same bars again cut into the divisor's
  // strips and shade them, bracket the divisor groups, say what part of a group is left,
  // and read off the quotient. The student page shows one of these for each problem.
  import BarModel, { type Bracket } from './BarModel.svelte'
  import Confetti from './Confetti.svelte'
  import DivisionIsland, { type DivisionHighlight } from './DivisionIsland.svelte'
  import {
    commonDenominator,
    divisionLines,
    dividendDenominator,
    MAX_DENOMINATOR,
    quotientFactor,
    quotientOf,
    shadedOver,
    stripsInDivisor,
    stripsName,
    type Bar,
    type Division,
  } from '../lib/division'
  import {
    DIVISION_STEPS,
    dividendBarsWrong,
    dividendInStrips,
    dividendShadeRight,
    divisionHint,
    divisionStepsFor,
    divisorBarsRight,
    divisorShadeRight,
    groupQuestion,
    leftoverRight,
    packed,
    playDivisionStep,
    writtenDivisor,
    type DivisionStep,
  } from '../lib/divisionSteps'
  import { formatFactor } from '../lib/product'
  import { isMuted, play, setMuted, stepDown, stepUp, unlockAudio } from '../lib/sound'

  type Props = {
    problem: Division
    /** The bars' shade. */
    colour: string
    /** Watch mode: no taps; each press plays the next step by itself. */
    watch: boolean
    /** This problem's place in the set, from 0, and how many there are. */
    index: number
    total: number
    /** The activity's title, shown with "Problem 2 of 5" on the question. */
    title?: string
    /** Next! on the answer: on to the next problem, or the end screen after the last. */
    onNext: () => void
  }

  const props: Props = $props()
  // A problem's props don't change: the student page makes a new one for each problem.
  const { problem, colour, watch, index, total, title = '', onNext } = untrack(() => props)
  const STEPS = divisionStepsFor(problem)
  const { dividend } = problem
  const d = problem.divisor.denominator
  const N = stripsInDivisor(problem)
  const { groups: GROUPS, left: LEFT, size: SIZE } = quotientOf(problem)
  const QUOTIENT = quotientFactor(problem)
  const lines = divisionLines(problem)
  const written = formatFactor(dividend)
  const divisorText = writtenDivisor(problem)
  /** The most bars the student can lay out while building. */
  const MOST_BARS = 12
  /** Room past the last bar for the leftover's ghost strips. */
  const ROOM = LEFT ? Math.ceil((GROUPS * SIZE + SIZE) / d) : 0
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

  const uncut = (): Bar => ({ denominator: 1, shaded: new Set() })
  const range = (n: number) => Array.from({ length: n }, (_, i) => i)

  let step = $state<DivisionStep>('question')
  /** The dividend's row, as the student builds and shades it. */
  let top = $state<Bar[]>([uncut()])
  /** The divisor's row, from Divisor bars on. */
  let bottom = $state<Bar[] | null>(null)
  /** Group: the divisor groups made, by their place from the left (group 0 is strips 0 to SIZE − 1). */
  let made = $state(new Set<number>())
  /** The strips of the group just made, to flash. */
  let lit = $state(new Set<number>())
  /** Leftover: the fraction typed. */
  let typedTop = $state('')
  let typedBottom = $state('')
  let attempts = $state(0)
  let wobble = $state(false)
  let busy = $state(false)
  let autoplaying = $state(false)
  let muted = $state(isMuted())
  let showAnswer = $state(false)
  let confetti: Confetti | undefined = $state()

  const at = (s: DivisionStep) => DIVISION_STEPS.indexOf(s)

  /** The row the step works on. */
  const row = $derived(at(step) >= at('divisorBars') ? (bottom ?? []) : top)

  const hint = $derived(divisionHint(problem, step, attempts, row))

  const highlight: DivisionHighlight = $derived(
    (
      {
        dividendBars: 'dividend',
        dividendShade: 'dividend',
        divisorBars: 'divisorDenominator',
        divisorShade: 'dividend',
        group: 'divisor',
        leftover: 'divisorNumerator',
      } as Partial<Record<DivisionStep, DivisionHighlight>>
    )[step] ?? null,
  )

  function promptFor(s: DivisionStep): string {
    return {
      question: '',
      dividendBars: `Build ${written} with bars.`,
      dividendShade: `Shade ${written}.`,
      divisorBars: `Cut every bar into strips for ${divisorText}.`,
      divisorShade: `Shade ${written} again.`,
      group: groupQuestion(problem),
      leftover: 'What part of a group is left over?',
      answer: '',
    }[s]
  }

  const instruction = $derived(
    watch
      ? ''
      : {
          question: '',
          dividendBars: 'Add bars, then use ‹ › to cut each one into strips.',
          dividendShade: 'Tap or drag the strips. Tap a bar that isn’t cut to shade all of it.',
          divisorBars: 'Use ‹ › under each bar to cut it.',
          divisorShade: 'Tap or drag the strips to shade.',
          group: 'Tap or drag across the shaded strips to make groups. Tap a group to take it away.',
          leftover: 'Type the fraction.',
          answer: '',
        }[step],
  )

  /** How much a row has shaded, as a mixed number in simplest form: "1 1/2". */
  function amount(bars: Bar[]): string {
    const over = commonDenominator(bars.map((b) => b.denominator))
    const n = shadedOver(bars, over)
    const whole = Math.floor(n / over)
    const rest = n % over
    if (!rest) return String(whole)
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
    const g = gcd(rest, over)
    return `${whole ? `${whole} ` : ''}${rest / g}/${over / g}`
  }

  // ——— third hints point the way ———
  const pulseBars = $derived(!!hint?.pulse && step === 'dividendBars' && dividendBarsWrong(problem, top) === 'count')

  const cutPulse = $derived.by(() => {
    const out = new Map<number, 'down' | 'up'>()
    if (!hint?.pulse) return out
    if (step === 'dividendBars' && dividendBarsWrong(problem, top) === 'fraction') {
      const last = top.length - 1
      out.set(last, top[last].denominator < dividendDenominator(dividend) ? 'up' : 'down')
    }
    if (step === 'divisorBars' && bottom) {
      bottom.forEach((b, i) => b.denominator !== d && out.set(i, b.denominator < d ? 'up' : 'down'))
    }
    return out
  })

  /** The strips to tap on the third hint: unshaded ones when too few, shaded ones past the goal when too many. */
  const pulseStrips = $derived.by(() => {
    const out = new Set<string>()
    if (!hint?.pulse || (step !== 'dividendShade' && step !== 'divisorShade')) return out
    const goal = goalShading()
    row.forEach((b, i) => range(b.denominator).forEach((s) => b.shaded.has(s) !== goal[i].shaded.has(s) && out.add(`${i}:${s}`)))
    return out
  })

  /** The shading a shade step wants, packed from the left. */
  function goalShading(): Bar[] {
    if (step === 'dividendShade') return packed(top, dividendInStrips(problem, top[top.length - 1].denominator))
    return packed(bottom ?? [], { whole: Math.floor(N / d), part: N % d })
  }

  function wait(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms))
  }

  function nextStepAfter(s: DivisionStep): DivisionStep {
    return STEPS[Math.min(STEPS.indexOf(s) + 1, STEPS.length - 1)]
  }

  async function advance(delay = 0, sound: 'whoosh' | 'intro' = 'whoosh') {
    busy = true
    const run = epoch
    await wait(delay)
    if (run !== epoch) return
    attempts = 0
    hintShown = false
    step = nextStepAfter(step)
    // The divisor's row: the same number of bars, not cut yet, under the dividend's.
    if (step === 'divisorBars' && !bottom) bottom = top.map(uncut)
    autoplaying = false
    pushStep(step)
    play(sound, { volume: sound === 'intro' ? 0.8 : 0.35 })
    busy = false
    if (step === 'answer') celebrate()
  }

  // ——— Browser history ———
  // Each step gets its own history entry, so Back returns to the step before. Forward
  // is ignored, because a later step can't be rebuilt from the address alone.
  let epoch = 0

  function urlFor(s: DivisionStep) {
    const url = new URL(location.href)
    if (s === 'question') url.searchParams.delete('step')
    else url.searchParams.set('step', s)
    return url
  }

  function pushStep(s: DivisionStep) {
    history.pushState({ step: s, p: index }, '', urlFor(s))
  }

  // A refresh always starts from the question.
  history.replaceState({ step: 'question', p: index }, '', urlFor('question'))

  let leaving = false

  function onHistory(event: PopStateEvent) {
    if ((event.state?.p ?? 0) !== index) return
    const back: DivisionStep = STEPS.includes(event.state?.step) ? event.state.step : 'question'
    if (leaving && back === 'question') {
      leaving = false
      return onNext()
    }
    if (STEPS.indexOf(back) > STEPS.indexOf(step)) history.back()
    else if (back !== step) goBackTo(back)
  }

  /** Puts everything back as it was when `back` began. */
  function goBackTo(back: DivisionStep) {
    epoch += 1
    busy = false
    autoplaying = false
    attempts = 0
    hintShown = false
    showAnswer = false
    confetti?.clear()
    const b = at(back)
    if (b <= at('leftover')) {
      typedTop = ''
      typedBottom = ''
    }
    if (b <= at('group')) {
      made = new Set()
      lit = new Set()
    }
    if (b <= at('divisorShade') && bottom) bottom = bottom.map((bar) => ({ denominator: bar.denominator, shaded: new Set() }))
    if (b <= at('divisorBars') && bottom) bottom = top.map(uncut)
    if (b < at('divisorBars')) bottom = null
    if (b <= at('dividendShade')) top = top.map((bar) => ({ denominator: bar.denominator, shaded: new Set() }))
    if (back === 'question') top = [uncut()]
    step = back
    play('whoosh', { volume: 0.35 })
  }

  // ——— Hints ———
  const HINT_SECONDS = 4
  let hintShown = $state(false)
  let hintTimer = 0

  function miss() {
    attempts += 1
    play('wrong')
    hintShown = true
    clearTimeout(hintTimer)
    hintTimer = setTimeout(() => (hintShown = false), HINT_SECONDS * 1000)
    shake()
  }

  function shake() {
    if (reduceMotion) return
    wobble = false
    requestAnimationFrame(() => (wobble = true))
    setTimeout(() => (wobble = false), 520)
  }

  // ——— the steps ———
  function start() {
    unlockAudio()
    advance(0, 'intro')
  }

  /** Add a bar and Remove, while building the dividend. */
  function addBar() {
    if (busy) return
    if (top.length >= MOST_BARS) return play('limit')
    top = [...top, uncut()]
    stepUp(top.length - 1)
  }

  function removeBar() {
    if (busy) return
    if (top.length <= 1) return play('limit')
    top = top.slice(0, -1)
    stepDown(top.length - 1)
  }

  /** ‹ › under a bar: fewer or more strips. */
  function cut(bar: number, delta: number) {
    // Once a step is confirmed it's playing out, and its bars must stay as checked.
    if (busy) return
    const bars = step === 'dividendBars' ? top : bottom
    if (!bars || (step !== 'dividendBars' && step !== 'divisorBars')) return
    const next = bars[bar].denominator + delta
    if (next < 1 || next > MAX_DENOMINATOR) return play('limit')
    const changed = bars.map((b, i) => (i === bar ? { denominator: next, shaded: new Set<number>() } : b))
    if (step === 'dividendBars') top = changed
    else bottom = changed
    if (delta > 0) stepUp(next - 1)
    else stepDown(next - 1)
  }

  function buildDividend() {
    if (dividendBarsWrong(problem, top)) return miss()
    play('chop')
    advance(600)
  }

  function cutDivisor() {
    if (!bottom || !divisorBarsRight(problem, bottom)) return miss()
    play('chop')
    advance(600)
  }

  /** Shades or clears one strip of the row being shaded. */
  function setStrip(bar: number, strip: number, on: boolean) {
    if (busy) return
    const bars = step === 'dividendShade' ? top : bottom
    if (!bars || (step !== 'dividendShade' && step !== 'divisorShade')) return
    const shaded = new Set(bars[bar].shaded)
    if (on === shaded.has(strip)) return
    if (on) shaded.add(strip)
    else shaded.delete(strip)
    const changed = bars.map((b, i) => (i === bar ? { denominator: b.denominator, shaded } : b))
    if (step === 'dividendShade') top = changed
    else bottom = changed
    if (on) play('pop', { rate: Math.min(1.8, 0.9 + changed.reduce((s, b) => s + b.shaded.size, 0) * 0.02) })
    else stepDown(0)
  }

  /** The keyboard: shade the next strip from the left, or clear the last. */
  function shadeNext(on: boolean) {
    const order = row.flatMap((b, i) => range(b.denominator).map((s) => [i, s] as const))
    const next = on ? order.find(([i, s]) => !row[i].shaded.has(s)) : order.reverse().find(([i, s]) => row[i].shaded.has(s))
    if (!next) return play('limit')
    setStrip(next[0], next[1], on)
  }

  function shade() {
    const right = step === 'dividendShade' ? dividendShadeRight(problem, top) : !!bottom && divisorShadeRight(problem, bottom)
    if (!right) return miss()
    play('success', { volume: 0.4 })
    // The shading slides to the left, so the two rows line up and groups run on from bar to bar.
    if (step === 'dividendShade') top = goalShading()
    else bottom = goalShading()
    advance(700)
  }

  /** Whether a press started by making groups or taking them away, so a drag keeps doing the same. */
  let grouping: 'add' | 'remove' = 'add'

  /**
   * Group: a press on a shaded strip brackets the group it falls in, and a drag goes on
   * bracketing each group it reaches; a press on a group takes it away, and so does the drag.
   */
  function tapStrip(strip: number, how: 'start' | 'drag' = 'start') {
    if (busy) return
    const g = Math.floor(strip / SIZE)
    if (how === 'start') grouping = made.has(g) ? 'remove' : 'add'
    if (grouping === 'remove') {
      if (!made.has(g)) return
      const next = new Set(made)
      next.delete(g)
      made = next
      return stepDown(0)
    }
    if (made.has(g)) return
    // Only a whole group of shaded strips makes a group.
    if (strip >= N || (g + 1) * SIZE > N) return how === 'start' ? refuse() : undefined
    made = new Set([...made, g])
    lit = new Set(range(SIZE).map((k) => g * SIZE + k))
    play('pop', { rate: Math.min(1.8, 0.95 + made.size * 0.06) })
  }

  function refuse() {
    play('limit', { volume: 0.4 })
    shake()
  }

  const brackets: Bracket[] = $derived(
    [...made].sort((a, b) => a - b).map((g, i) => ({ start: g * SIZE, length: SIZE, number: i + 1 })),
  )

  function doneGrouping() {
    if (made.size !== GROUPS) return miss()
    play('success', { volume: 0.4 })
    advance(500)
  }

  /** Leftover: digits only, two at most. */
  function onType(event: Event & { currentTarget: HTMLInputElement }, which: 'top' | 'bottom') {
    const text = event.currentTarget.value.replace(/\D/g, '').slice(0, 2)
    event.currentTarget.value = text
    if (which === 'top') typedTop = text
    else typedBottom = text
  }

  function checkLeftover() {
    if (typedTop === '' || typedBottom === '') return
    if (!leftoverRight(problem, Number(typedTop), Number(typedBottom))) return miss()
    play('success', { volume: 0.4 })
    advance(300)
  }

  /** Puts the cursor in the top box once it's on screen, opening a phone's number pad. */
  function focusOnStart(node: HTMLInputElement, on: boolean) {
    if (on) setTimeout(() => node.focus({ preventScroll: true }), 450)
  }

  // ——— Answer ———
  async function celebrate() {
    const run = epoch
    await wait(500)
    if (run !== epoch) return
    play('success')
    play('cheer', { volume: 0.7 })
    confetti?.burst({ few: reduceMotion })
    showAnswer = true
  }

  function next() {
    play('click')
    const steps = STEPS.indexOf(step)
    if (steps > 0) {
      leaving = true
      history.go(-steps)
    } else onNext()
  }

  // ——— Controls ———
  /** The step's own action, as a student's press of its button would run it. */
  function act() {
    if (step === 'question') start()
    else if (step === 'dividendBars') buildDividend()
    else if (step === 'divisorBars') cutDivisor()
    else if (step === 'dividendShade' || step === 'divisorShade') shade()
    else if (step === 'group') doneGrouping()
    else if (step === 'leftover') checkLeftover()
  }

  function confirm() {
    if (busy || autoplaying) return
    if (watch) return watchStep()
    if (step === 'answer') next()
    else act()
  }

  // ——— Watch mode ———
  function watchStep() {
    const run = epoch
    if (step !== 'question' && step !== 'answer') autoplaying = true
    if (step === 'question') unlockAudio()
    void playDivisionStep(step, problem, {
      bars: () => row,
      addBar,
      removeBar,
      cut,
      shadeStrip: (bar, strip) => setStrip(bar, strip, true),
      tapStrip,
      groups: () => made.size,
      type: (n, dd) => {
        typedTop = n
        typedBottom = dd
      },
      confirm: act,
      start,
      next,
      wait,
      current: () => run === epoch,
    })
  }

  function onKey(event: KeyboardEvent) {
    if (busy || autoplaying || (event.repeat && event.key === 'Enter')) return
    // The leftover's boxes handle their own keys.
    if ((event.target as Element).closest?.('input')) return
    const more = ['+', '=', 'ArrowRight', 'ArrowUp'].includes(event.key)
    const less = ['-', '_', 'ArrowLeft', 'ArrowDown'].includes(event.key)
    if (more || less) {
      event.preventDefault()
      if (watch) return
      if (step === 'dividendBars') (more ? addBar : removeBar)()
      else if (step === 'dividendShade' || step === 'divisorShade') shadeNext(more)
      else if (step === 'group' && more) {
        const free = range(GROUPS).find((g) => !made.has(g))
        if (free === undefined) play('limit')
        else tapStrip(free * SIZE)
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      if ((event.target as Element).closest?.('button, a, input, [role="button"]')) return
      event.preventDefault()
      confirm()
    }
  }

  function toggleMute() {
    muted = !muted
    setMuted(muted)
    if (!muted) play('click')
  }

  const LABELS: Record<DivisionStep, string> = {
    question: 'Start!',
    dividendBars: 'Build!',
    dividendShade: 'Shade!',
    divisorBars: 'Cut!',
    divisorShade: 'Shade!',
    group: 'Done!',
    leftover: 'Check!',
    answer: 'Next!',
  }
  const goHidden = $derived(
    (step === 'answer' && !showAnswer) ||
      (watch ? autoplaying : step === 'leftover' && (typedTop === '' || typedBottom === '')),
  )

  /** The leftover's bracket: over the strips left, and dashed ghosts for the rest of a group. */
  const leftover = $derived(
    step === 'leftover' || (step === 'answer' && LEFT)
      ? { start: GROUPS * SIZE, length: LEFT, ghost: SIZE - LEFT, label: step === 'answer' ? `${LEFT}/${SIZE}` : '?' }
      : null,
  )

  const shownSteps = STEPS.slice(1)
  const barColour = $derived(colour)
</script>

<svelte:window onkeydown={onKey} onpopstate={onHistory} />

<main class="app" class:started={step !== 'question'}>
  <DivisionIsland
    {problem}
    mode={step === 'question' ? 'full' : step === 'answer' ? 'answer' : 'pinned'}
    {highlight}
    answer={step === 'answer' ? QUOTIENT : null}
  />
  <Confetti bind:this={confetti} />

  <button class="mute" onclick={toggleMute} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
    {#if muted}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16 9l5 6M21 9l-5 6" class="line" /></svg>
    {:else}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" class="line" /></svg>
    {/if}
  </button>

  <a class="settings" href="/" aria-label="Teacher home: make your own activity">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  </a>

  {#if step === 'question' && (total > 1 || title)}
    <header class="set-label">
      {#if title}<p class="title">{title}</p>{/if}
      {#if total > 1}<p class="count">Problem {index + 1} of {total}</p>{/if}
    </header>
  {/if}

  {#if step !== 'question'}
    <div class="where" class:gone={step === 'answer'}>
      {#if total > 1}
        <p class="progress">Problem {index + 1} of {total}</p>
      {/if}
      <ol class="dots" aria-label="Steps">
        {#each shownSteps as s, i (s)}
          <li class:done={STEPS.indexOf(step) > i + 1} class:current={step === s}></li>
        {/each}
      </ol>
    </div>

    <section class="prompt" aria-live="polite">
      {#key step}
        <h2 class:blank={step === 'answer'} in:fly={{ y: 24, duration: 400, delay: 150 }}>{promptFor(step) || ' '}</h2>
      {/key}
    </section>

    <section class="stage" in:scale={{ start: 0.6, duration: 500, delay: 200 }}>
      <div class="fit">
        <div class="shake" class:wobble>
          <BarModel
            {top}
            {bottom}
            colour={barColour}
            most={d}
            room={leftover ? ROOM : 0}
            steppers={step === 'dividendBars' ? 'top' : step === 'divisorBars' ? 'bottom' : null}
            onCut={watch || busy ? undefined : cut}
            {cutPulse}
            shadeRow={step === 'dividendShade' ? 'top' : step === 'divisorShade' ? 'bottom' : null}
            onShade={watch || busy ? undefined : setStrip}
            pulse={pulseStrips}
            brackets={at(step) >= at('group') ? brackets : []}
            {leftover}
            onStripTap={step === 'group' && !watch && !busy ? tapStrip : undefined}
            bracketRoom={at(step) >= at('group')}
            {lit}
          />
        </div>
      </div>
    </section>
  {/if}

  <footer class="control">
    {#if step === 'answer'}
      <div class="summary" class:shown={showAnswer}>
        <p><strong>{lines.equation}</strong></p>
        <p>{lines.working}</p>
      </div>
    {/if}

    <div class="hint-spot" aria-live="polite">
      {#if hint && hintShown}
        {#key attempts}
          <p class="hint" in:fly={{ y: 16, duration: 280 }} out:fly={{ y: 16, duration: 320 }}>{hint.text}</p>
        {/key}
      {/if}
    </div>
    {#if step !== 'question'}
      <p class="instruction">{instruction || ' '}</p>
    {/if}
    {#if step === 'dividendBars'}
      {@const n = top.length}
      {#if watch}
        <div class="picked" aria-live="polite">
          {#key n}<span class="number">{n}</span>{/key}
          <span class="label">{n === 1 ? 'bar' : 'bars'}</span>
        </div>
      {:else}
        <div class="slot bars">
          <button type="button" class="pill" onclick={removeBar} disabled={n <= 1}>Remove</button>
          <div class="value" aria-live="polite">
            {#key n}<span class="number">{n}</span>{/key}
            <span class="label">{n === 1 ? 'bar' : 'bars'}</span>
          </div>
          <button type="button" class="pill add" class:pulse={pulseBars} onclick={addBar}>Add a bar</button>
        </div>
      {/if}
    {:else if step === 'dividendShade'}
      <div class="picked" aria-live="polite">
        {#key amount(top)}<span class="number">{amount(top)}</span>{/key}
        <span class="label">shaded</span>
      </div>
    {:else if step === 'divisorShade'}
      {@const n = (bottom ?? []).reduce((s, b) => s + b.shaded.size, 0)}
      <div class="picked" aria-live="polite">
        {#key n}<span class="number">{n}</span>{/key}
        <span class="label">{d === 1 ? (n === 1 ? 'whole' : 'wholes') : stripsName(d, n)} shaded</span>
      </div>
    {:else if step === 'group'}
      <div class="picked" aria-live="polite">
        {#key made.size}<span class="number">{made.size}</span>{/key}
        <span class="label">{made.size === 1 ? 'group' : 'groups'} of {divisorText}</span>
      </div>
    {:else if step === 'leftover'}
      <div class="picked typed">
        <span class="fraction">
          <input
            value={typedTop}
            inputmode="numeric"
            pattern="[0-9]*"
            autocomplete="off"
            readonly={watch}
            aria-label="Leftover: top number"
            use:focusOnStart={!watch}
            oninput={(e) => onType(e, 'top')}
            onkeydown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              ;(e.currentTarget.parentElement?.querySelector('input:last-child') as HTMLInputElement | null)?.focus()
            }}
          />
          <span class="line"></span>
          <input
            value={typedBottom}
            inputmode="numeric"
            pattern="[0-9]*"
            autocomplete="off"
            readonly={watch}
            aria-label="Leftover: bottom number"
            oninput={(e) => onType(e, 'bottom')}
            onkeydown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              confirm()
            }}
          />
        </span>
        <span class="label">of a group</span>
      </div>
    {:else if step === 'divisorBars' || step === 'answer'}
      <div class="picked" aria-hidden="true"><span class="number">&nbsp;</span><span class="label">&nbsp;</span></div>
    {/if}
    <button
      class="go"
      class:big={step === 'question'}
      class:waiting={goHidden}
      onclick={confirm}
      disabled={busy || goHidden}
      aria-hidden={goHidden}>{LABELS[step]}</button
    >
  </footer>
</main>

<style>
  .app {
    height: 100dvh;
    display: grid;
    grid-template-rows: 176px auto minmax(0, 1fr) auto;
    grid-template-columns: minmax(0, 1fr);
    overflow: hidden;
    position: relative;
  }

  .mute,
  .settings {
    position: fixed;
    top: 18px;
    right: 18px;
    z-index: 6;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    border: none;
    background: #fff;
    box-shadow: 0 4px 16px #2b2b3a1f;
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  .settings {
    right: 82px;
  }

  .mute svg {
    width: 26px;
    height: 26px;
    fill: var(--ink);
  }

  .mute .line {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.2;
    stroke-linecap: round;
  }

  .settings svg {
    width: 26px;
    height: 26px;
    fill: none;
    stroke: var(--ink);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .settings:focus-visible {
    outline: 4px solid #ffd23f;
    outline-offset: 3px;
  }

  @media (max-width: 560px) {
    .settings {
      top: 80px;
      right: 18px;
    }
  }

  .set-label {
    position: fixed;
    left: 0;
    right: 0;
    top: 18%;
    z-index: 4;
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 0 16px;
    text-align: center;
    pointer-events: none;
  }

  .set-label p {
    margin: 0;
  }

  .set-label .title {
    font: 700 clamp(22px, 3vw, 32px) / 1.2 var(--font);
  }

  .set-label .count {
    padding: 4px 16px;
    border-radius: 999px;
    background: #fff;
    box-shadow: 0 4px 16px #2b2b3a14;
    color: var(--ink-soft);
    font: 700 clamp(16px, 1.8vw, 20px) / 1.3 var(--font);
  }

  .where {
    grid-row: 1;
    align-self: start;
    margin-top: 22px;
    justify-self: center;
    display: flex;
    align-items: center;
    gap: 14px;
    transition: opacity 0.4s;
  }

  .where.gone {
    opacity: 0;
  }

  @media (max-width: 560px) {
    .where {
      flex-direction: column;
      gap: 8px;
      margin-top: 18px;
    }
  }

  .progress {
    margin: 0;
    color: var(--ink-soft);
    font: 700 15px/1 var(--font);
  }

  .dots {
    display: flex;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .dots li {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #2b2b3a26;
    transition:
      background-color 0.3s,
      transform 0.3s;
  }

  .dots .done {
    background: var(--accent);
  }

  .dots .current {
    background: var(--ink);
    transform: scale(1.3);
  }

  .prompt {
    grid-row: 2;
    text-align: center;
    padding: 18px 16px 0;
  }

  .prompt h2 {
    margin: 0;
    font: 700 clamp(22px, 3.2vw, 38px) / 1.2 var(--font);
  }

  .prompt h2.blank {
    visibility: hidden;
  }

  @media (max-width: 700px) {
    .prompt h2 {
      min-height: 2.4em;
      display: grid;
      align-items: center;
    }
  }

  .stage {
    position: relative;
    grid-row: 3;
    min-height: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    padding: 12px 16px 44px;
  }

  .fit {
    position: relative;
    min-height: 0;
  }

  .shake {
    position: absolute;
    inset: 0;
  }

  .wobble {
    animation: wobble 0.5s ease-in-out;
  }

  @keyframes wobble {
    20% {
      transform: rotate(-1.5deg);
    }
    40% {
      transform: rotate(1.5deg);
    }
    60% {
      transform: rotate(-1deg);
    }
    80% {
      transform: rotate(0.5deg);
    }
  }

  .control {
    position: relative;
    grid-row: 4;
    display: grid;
    justify-items: center;
    gap: 14px;
    padding: 8px 16px 28px;
    z-index: 4;
  }

  .hint-spot {
    position: absolute;
    left: 0;
    right: 0;
    bottom: calc(100% + 4px);
    display: grid;
    justify-items: center;
    padding: 0 16px;
    pointer-events: none;
  }

  .hint-spot > * {
    grid-area: 1 / 1;
  }

  .hint {
    margin: 0;
    box-shadow: 0 6px 20px #2b2b3a26;
    text-align: center;
    padding: 8px 18px;
    border-radius: 999px;
    background: #ffd23f;
    font: 700 clamp(17px, 2vw, 22px) / 1.3 var(--font-text);
  }

  .summary {
    position: absolute;
    left: 0;
    right: 0;
    margin-inline: auto;
    bottom: 96px;
    z-index: 2;
    width: max-content;
    max-width: calc(100vw - 32px);
    display: grid;
    justify-items: center;
    gap: 2px;
    padding: 8px 24px 10px;
    border-radius: 20px;
    background: #fff;
    box-shadow: 0 6px 24px #2b2b3a1a;
    font: 400 clamp(15px, 1.7vw, 19px) / 1.35 var(--font-text);
    text-align: center;
    opacity: 0;
    transform: translateY(12px);
    transition:
      opacity 0.45s,
      transform 0.45s;
  }

  .summary.shown {
    opacity: 1;
    transform: none;
  }

  .summary p {
    margin: 0;
  }

  .summary strong {
    color: var(--accent);
    font: 700 clamp(17px, 2vw, 23px) / 1.3 var(--font);
  }

  .go {
    min-width: 200px;
    padding: 14px 36px;
    border: none;
    border-radius: 999px;
    background: var(--go);
    color: #fff;
    font: 700 30px/1 var(--font);
    box-shadow: 0 6px 0 #00000033;
    cursor: pointer;
    touch-action: manipulation;
    transition:
      transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
      opacity 0.2s;
  }

  .go:active {
    transform: translateY(4px);
    box-shadow: 0 2px 0 #00000033;
  }

  .go:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .go.waiting {
    visibility: hidden;
    transform: scale(0.6);
  }

  .go.big {
    font-size: 40px;
    padding: 20px 56px;
  }

  @media (hover: hover) {
    .go.big:hover {
      animation: breathe 1.4s ease-in-out infinite;
    }
  }

  @keyframes breathe {
    50% {
      transform: scale(1.06);
    }
  }

  /* The same height at every step, typed boxes included, so the stage above never resizes between steps. */
  .picked {
    display: grid;
    justify-items: center;
    line-height: 1;
    height: 100px;
    align-content: center;
  }

  .slot {
    height: 100px;
    display: grid;
    place-items: center;
  }

  .slot.bars {
    display: flex;
    align-items: center;
    gap: 18px;
  }

  .pill {
    padding: 12px 20px;
    border: none;
    border-radius: 999px;
    background: var(--ink);
    color: #fff;
    font: 700 20px/1 var(--font);
    box-shadow: 0 5px 0 #00000033;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .pill.add {
    background: var(--accent);
  }

  .pill:active {
    transform: translateY(3px);
    box-shadow: 0 2px 0 #00000033;
  }

  .pill:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .pill.pulse {
    animation: pill-pulse 1s ease-in-out infinite;
  }

  @keyframes pill-pulse {
    50% {
      transform: scale(1.1);
      box-shadow: 0 0 0 6px #ffd23f;
    }
  }

  .value {
    display: grid;
    justify-items: center;
    min-width: 64px;
    line-height: 1;
  }

  .value .number,
  .picked .number {
    font: 700 56px/1 var(--font);
  }

  .value .label,
  .picked .label {
    font: 600 18px/1.2 var(--font);
    color: var(--ink-soft);
  }

  /* Leftover's boxes: a fraction, typed. */
  .typed .fraction {
    display: grid;
    justify-items: center;
    gap: 3px;
  }

  .typed .line {
    width: 64px;
    height: 4px;
    border-radius: 2px;
    background: var(--ink);
  }

  .typed input {
    width: 2.4ch;
    padding: 0 6px;
    border: 3px solid var(--ink);
    border-radius: 12px;
    background: #fff;
    color: var(--ink);
    text-align: center;
    font: 700 30px/1.1 var(--font);
    caret-color: var(--accent);
  }

  .typed input:focus-visible {
    outline: 4px solid #ffd23f;
    outline-offset: 2px;
  }

  .typed {
    grid-auto-flow: column;
    align-items: center;
    gap: 12px;
  }

  .instruction {
    margin: 0;
    font: 400 clamp(16px, 1.8vw, 20px) / 1.3 var(--font-text);
    color: var(--ink-soft);
    text-align: center;
  }

  .app:not(.started) {
    grid-template-rows: 1fr auto;
  }

  .app:not(.started) .control {
    grid-row: 2;
    padding-bottom: 8vh;
  }

  @media (max-width: 520px) {
    .control {
      gap: 8px;
      padding-bottom: 18px;
    }

    .picked,
    .slot {
      height: 84px;
    }

    .value .number,
    .picked .number {
      font-size: 46px;
    }

    .slot.bars {
      gap: 10px;
    }

    .pill {
      padding: 10px 14px;
      font-size: 17px;
    }

    .typed input {
      font-size: 26px;
    }
  }

  /* Short screens, such as a Chromebook with its browser bars (about 650px tall): everything round the stage tightens so the bars keep most of the height. */
  @media (max-height: 720px) {
    .app {
      grid-template-rows: 112px auto minmax(0, 1fr) auto;
    }

    .where {
      margin-top: 14px;
    }

    .prompt {
      padding-top: 4px;
    }

    .prompt h2 {
      font-size: clamp(20px, 2.4vw, 30px);
    }

    .stage {
      padding: 8px 16px 10px;
    }

    .control {
      gap: 8px;
      padding: 4px 16px 14px;
    }

    .picked,
    .slot {
      height: 78px;
    }

    .value .number,
    .picked .number {
      font-size: 44px;
    }

    .typed input {
      font-size: 24px;
    }
  }

  @media (max-height: 720px) and (max-width: 560px) {
    .app {
      grid-template-rows: 124px auto minmax(0, 1fr) auto;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .go.big,
    .wobble,
    .pill.pulse {
      animation: none;
    }
  }
</style>
