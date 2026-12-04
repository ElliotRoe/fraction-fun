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
    leftoverCutRight,
    leftoverShadeRight,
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
  /** Group: the divisor groups made, each by the strip it starts at, counted from the left. */
  let made = $state(new Set<number>())
  /** Group: the group being made, as the strips tapped into it so far; null when none is. */
  let picking = $state<{ start: number; length: number } | null>(null)
  /** The strips of the group just made, to flash. */
  let lit = $state(new Set<number>())
  /** Leftover cut and Leftover shade: a bar one divisor group long, under the leftover, to measure it against. */
  let groupBar = $state<Bar>({ denominator: 1, shaded: new Set() })
  /** The leftover measured: its part of a group shows. */
  let measured = $state(false)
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
        leftoverCut: 'divisorNumerator',
        leftoverShade: 'divisorNumerator',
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
      leftoverCut: `Cut one group of ${divisorText} into its strips.`,
      leftoverShade: 'What part of a group is left over?',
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
          divisorBars: 'Use ‹ › to cut every bar at once.',
          divisorShade: 'Tap or drag the strips to shade.',
          group:
            SIZE === 1
              ? 'Tap a shaded strip, then press the bracket to make a group. Tap a group’s bracket to take it away.'
              : `Tap the first and last strip of a group of ${SIZE} (or drag), then press the bracket. Tap a group’s bracket to take it away.`,
          leftoverCut: 'Use ‹ › to cut the group bar.',
          leftoverShade: 'Tap or drag the group bar’s strips to shade what’s left over.',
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
    if (step === 'leftoverCut' && groupBar.denominator !== SIZE) out.set(0, groupBar.denominator < SIZE ? 'up' : 'down')
    return out
  })

  /** Leftover shade's third hint: the group bar's strips to tap, unshaded ones when too few, shaded ones past the leftover when too many. */
  const groupPulse = $derived.by(() => {
    const out = new Set<number>()
    if (!hint?.pulse || step !== 'leftoverShade') return out
    range(groupBar.denominator).forEach((k) => groupBar.shaded.has(k) !== k < LEFT && out.add(k))
    return out
  })

  /** The strips to tap on the third hint: unshaded ones when too few, shaded ones past the goal when too many. */
  const pulseStrips = $derived.by(() => {
    const out = new Set<string>()
    if (!hint?.pulse) return out
    if (step === 'group') {
      // The next strip to tap into the group being made, until it's ready to press.
      const s = picking?.length === SIZE ? undefined : nextStrip()
      if (s !== undefined) out.add(`${Math.floor(s / d)}:${s % d}`)
      return out
    }
    if (step !== 'dividendShade' && step !== 'divisorShade') return out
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
    if (b <= at('leftoverShade')) measured = false
    if (b <= at('leftoverCut')) groupBar = { denominator: 1, shaded: new Set() }
    else if (b <= at('leftoverShade')) groupBar = { denominator: groupBar.denominator, shaded: new Set() }
    if (b <= at('group')) {
      made = new Set()
      picking = null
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

  /**
   * ‹ › for fewer or more strips: under one bar for the dividend, whose whole bars and
   * fraction bar differ; once for the whole row for the divisor, whose bars are all cut alike.
   */
  function cut(bar: number, delta: number) {
    // Once a step is confirmed it's playing out, and its bars must stay as checked.
    if (busy) return
    const bars = step === 'dividendBars' ? top : bottom
    if (!bars || (step !== 'dividendBars' && step !== 'divisorBars')) return
    const next = bars[bar].denominator + delta
    if (next < 1 || next > MAX_DENOMINATOR) return play('limit')
    const all = step === 'divisorBars'
    const changed = bars.map((b, i) => (all || i === bar ? { denominator: next, shaded: new Set<number>() } : b))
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

  /** The group a strip is in, by the strip that group starts at, or undefined. */
  const groupOf = (strip: number) => [...made].find((g) => strip >= g && strip < g + SIZE)
  /** A strip the student can tap into a group: shaded, and in no group yet. */
  const free = (strip: number) => strip >= 0 && strip < N && groupOf(strip) === undefined

  const lastOf = (run: { start: number; length: number }) => run.start + run.length - 1

  /**
   * Group: where a press began. `anchor` is the end of the group being made that stays put
   * while a drag moves the other; `end` is the end strip pressed, which a tap (a press
   * with no drag) takes back off.
   */
  let press: { anchor: number | null; end: number | null; moved: boolean } = { anchor: null, end: null, moved: false }

  /** The run from `anchor` towards `to`: unbroken shaded, ungrouped strips, a whole group at most. */
  function stretch(anchor: number, to: number) {
    const dir = to >= anchor ? 1 : -1
    let last = anchor
    while (last !== to && free(last + dir) && Math.abs(last + dir - anchor) < SIZE) last += dir
    return { start: Math.min(anchor, last), length: Math.abs(last - anchor) + 1 }
  }

  /** The group being made changes, with a pop for each strip added and a click for each taken off. */
  function setPicking(next: { start: number; length: number } | null) {
    const before = picking?.length ?? 0
    const after = next?.length ?? 0
    picking = next
    if (after > before) play('pop', { rate: Math.min(1.8, 0.9 + after * 0.08), volume: 0.6 })
    else if (after < before) play('click', { volume: 0.5 })
  }

  /**
   * Group, on the divisor row: a press ('start'), each strip a drag then reaches ('drag'),
   * and letting go ('end'). The group being made stays one run of shaded, ungrouped strips
   * side by side, a whole group at most.
   * - With none started, a press starts one.
   * - A press further along adds that strip and every strip between, if none of them is
   *   unshaded or grouped.
   * - A press on either end strip takes it off, unless the press drags: then it moves that end.
   * - A drag runs the group from the end that stays put to the strip under it, so dragging
   *   back takes strips off again.
   */
  function tapStrip(strip: number, how: 'start' | 'drag' | 'end' = 'start') {
    if (busy) return
    if (how === 'drag') {
      if (press.anchor === null) return
      press.moved = true
      return setPicking(stretch(press.anchor, strip))
    }
    if (how === 'end') {
      const p = picking
      if (p && press.end !== null && !press.moved) {
        const length = p.length - 1
        setPicking(length ? { start: press.end === p.start ? p.start + 1 : p.start, length } : null)
      }
      press = { anchor: null, end: null, moved: false }
      return
    }
    const p = picking
    press = { anchor: null, end: null, moved: false }
    if (p && (strip === p.start || strip === lastOf(p))) {
      press = { anchor: strip === p.start ? lastOf(p) : p.start, end: strip, moved: false }
      return
    }
    if (!free(strip)) return refuse()
    if (!p) {
      press.anchor = strip
      return setPicking({ start: strip, length: 1 })
    }
    if (strip > p.start && strip < lastOf(p)) return refuse()
    // Further along: the run's far end stays put, and every strip up to this one joins.
    const after = strip > lastOf(p)
    const [far, near] = after ? [p.start, lastOf(p)] : [lastOf(p), p.start]
    const dir = after ? 1 : -1
    for (let s = near + dir; s !== strip; s += dir) if (!free(s)) return refuse()
    if (p.length >= SIZE) return refuse()
    press.anchor = far
    setPicking(stretch(far, strip))
  }

  /** A whole tap, as Watch and the keyboard make one. */
  function tapOnce(strip: number) {
    tapStrip(strip, 'start')
    tapStrip(strip, 'end')
  }

  /** The strip + adds and a third hint points to: on from the group being made, or the start of the first room for a whole group. */
  function nextStrip(): number | undefined {
    if (picking) {
      if (picking.length >= SIZE) return undefined
      const end = picking.start + picking.length
      if (free(end)) return end
      if (free(picking.start - 1)) return picking.start - 1
      return undefined
    }
    for (let s = 0; s + SIZE <= N; s++) if (range(SIZE).every((k) => free(s + k))) return s
    return range(N).find(free)
  }

  /** Group: the ready bracket pressed, making the group being made a divisor group. */
  function makeGroup() {
    if (busy) return
    if (!picking || picking.length !== SIZE) return refuse()
    const { start } = picking
    made = new Set([...made, start])
    picking = null
    press = { anchor: null, end: null, moved: false }
    lit = new Set(range(SIZE).map((k) => start + k))
    // A blip that climbs with each group, not the fanfare: groups come many at a time.
    stepUp(made.size - 1)
  }

  /** Group: a made group's bracket pressed, taking the group apart. */
  function unmake(start: number) {
    if (busy || !made.has(start)) return
    const next = new Set(made)
    next.delete(start)
    made = next
    play('click', { volume: 0.5 })
    stepDown(0)
  }

  function refuse() {
    play('limit', { volume: 0.4 })
    shake()
  }

  const brackets: Bracket[] = $derived(
    [...made].sort((a, b) => a - b).map((g, i) => ({ start: g, length: SIZE, number: i + 1 })),
  )

  /** The group being made, as the screen shows it. */
  const pending = $derived(
    step === 'group' && picking
      ? { ...picking, size: SIZE, ready: picking.length === SIZE, pulse: !!hint?.pulse }
      : null,
  )

  function doneGrouping() {
    if (made.size !== GROUPS) return miss()
    play('success', { volume: 0.4 })
    // The groups slide together to the left, so whatever's left over sits at the end.
    picking = null
    made = new Set(range(GROUPS).map((g) => g * SIZE))
    advance(500)
  }

  // ——— Leftover cut and Leftover shade ———
  /** ‹ › under the group bar. */
  function cutGroupBar(delta: number) {
    if (busy || step !== 'leftoverCut') return
    const next = groupBar.denominator + delta
    if (next < 1 || next > MAX_DENOMINATOR) return play('limit')
    groupBar = { denominator: next, shaded: new Set() }
    if (delta > 0) stepUp(next - 1)
    else stepDown(next - 1)
  }

  function cutLeftover() {
    if (!leftoverCutRight(problem, groupBar)) return miss()
    play('chop')
    advance(600)
  }

  /** Shades or clears one of the group bar's strips. */
  function setGroupStrip(strip: number, on: boolean) {
    if (busy || step !== 'leftoverShade') return
    const shaded = new Set(groupBar.shaded)
    if (on === shaded.has(strip)) return
    if (on) shaded.add(strip)
    else shaded.delete(strip)
    groupBar = { denominator: groupBar.denominator, shaded }
    if (on) play('pop', { rate: Math.min(1.8, 0.9 + shaded.size * 0.06) })
    else stepDown(0)
  }

  /** The keyboard: shade the group bar's next strip, or clear its last. */
  function shadeGroupNext(on: boolean) {
    const order = range(groupBar.denominator)
    const next = on ? order.find((k) => !groupBar.shaded.has(k)) : order.reverse().find((k) => groupBar.shaded.has(k))
    if (next === undefined) return play('limit')
    setGroupStrip(next, on)
  }

  function shadeLeftover() {
    if (!leftoverShadeRight(problem, groupBar)) return miss()
    play('success', { volume: 0.4 })
    // The shading slides to the left, under the leftover's strips, and its part of a group shows.
    groupBar = { denominator: groupBar.denominator, shaded: new Set(range(LEFT)) }
    measured = true
    advance(1400)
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
    else if (step === 'leftoverCut') cutLeftover()
    else if (step === 'leftoverShade') shadeLeftover()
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
      tapStrip: tapOnce,
      makeGroup,
      groups: () => made.size,
      cutGroupBar,
      groupBar: () => groupBar,
      shadeGroupStrip: (k) => setGroupStrip(k, true),
      confirm: act,
      start,
      next,
      wait,
      current: () => run === epoch,
    })
  }

  function onKey(event: KeyboardEvent) {
    if (busy || autoplaying || (event.repeat && event.key === 'Enter')) return
    const more = ['+', '=', 'ArrowRight', 'ArrowUp'].includes(event.key)
    const less = ['-', '_', 'ArrowLeft', 'ArrowDown'].includes(event.key)
    if (more || less) {
      event.preventDefault()
      if (watch) return
      if (step === 'dividendBars') (more ? addBar : removeBar)()
      else if (step === 'divisorBars') cut(0, more ? 1 : -1)
      else if (step === 'dividendShade' || step === 'divisorShade') shadeNext(more)
      else if (step === 'leftoverCut') cutGroupBar(more ? 1 : -1)
      else if (step === 'leftoverShade') shadeGroupNext(more)
      else if (step === 'group' && more) {
        const s = nextStrip()
        if (s === undefined) play('limit')
        else tapOnce(s)
      } else if (step === 'group' && picking) {
        // − takes the last strip added back off.
        setPicking(picking.length > 1 ? { start: picking.start, length: picking.length - 1 } : null)
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      if ((event.target as Element).closest?.('button, a, input, [role="button"]')) return
      event.preventDefault()
      if (step === 'group' && !watch && picking?.length === SIZE) makeGroup()
      else confirm()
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
    leftoverCut: 'Cut!',
    leftoverShade: 'Shade!',
    answer: 'Next!',
  }
  const goHidden = $derived(
    (step === 'answer' && !showAnswer) ||
      (watch && autoplaying),
  )

  /** The leftover's bracket: over the strips left, and dashed ghosts for the rest of a group. */
  const leftover = $derived(
    LEFT && at(step) >= at('leftoverCut')
      ? { start: GROUPS * SIZE, length: LEFT, ghost: SIZE - LEFT, label: measured || step === 'answer' ? `${LEFT}/${SIZE}` : '?' }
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
            steppers={step === 'dividendBars' ? 'top' : null}
            onCut={watch || busy ? undefined : cut}
            {cutPulse}
            shadeRow={step === 'dividendShade' ? 'top' : step === 'divisorShade' ? 'bottom' : null}
            onShade={watch || busy ? undefined : setStrip}
            pulse={pulseStrips}
            pulseRow={step === 'group' ? 'bottom' : undefined}
            brackets={at(step) >= at('group') ? brackets : []}
            {leftover}
            onStripTap={step === 'group' && !watch && !busy ? tapStrip : undefined}
            {pending}
            onMake={step === 'group' && !watch && !busy ? makeGroup : undefined}
            onUnmake={step === 'group' && !watch && !busy ? unmake : undefined}
            bracketRoom={at(step) >= at('group')}
            focus={step === 'leftoverCut' || step === 'leftoverShade' ? { start: GROUPS * SIZE, length: LEFT } : null}
            groupBar={LEFT && at(step) >= at('leftoverCut') ? { start: GROUPS * SIZE, bar: groupBar, length: SIZE } : null}
            onShadeGroup={step === 'leftoverShade' && !watch && !busy ? setGroupStrip : undefined}
            {groupPulse}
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
    {:else if step === 'leftoverShade'}
      {@const n = groupBar.shaded.size}
      <div class="picked" aria-live="polite">
        {#key n}<span class="number">{n}</span>{/key}
        <span class="label">{stripsName(groupBar.denominator, n)} of a group shaded</span>
      </div>
    {:else if step === 'leftoverCut'}
      {@const den = groupBar.denominator}
      {@const word = den === 1 ? 'one group' : stripsName(den)}
      {#if watch}
        <div class="picked" aria-live="polite">
          {#key den}<span class="number">{den}</span>{/key}
          <span class="label">{word}</span>
        </div>
      {:else}
        {@const way = cutPulse.get(0) ?? null}
        <div class="slot">
          <div class="cutter">
            <button type="button" class:pulse={way === 'down'} aria-label="Fewer strips in the group bar" disabled={den <= 1} onclick={() => cutGroupBar(-1)}>‹</button>
            <span class="name" aria-live="polite">{word}</span>
            <button type="button" class:pulse={way === 'up'} aria-label="More strips in the group bar" onclick={() => cutGroupBar(1)}>›</button>
          </div>
        </div>
      {/if}
    {:else if step === 'divisorBars' && bottom}
      {@const den = bottom[0].denominator}
      {@const word = den === 1 ? 'whole' : stripsName(den)}
      {#if watch}
        <div class="picked" aria-live="polite">
          {#key den}<span class="number">{den}</span>{/key}
          <span class="label">{word}</span>
        </div>
      {:else}
        {@const way = cutPulse.size ? [...cutPulse.values()][0] : null}
        <!-- The same ‹ word › as under each dividend bar, larger: one for the whole row. -->
        <div class="slot">
          <div class="cutter">
            <button type="button" class:pulse={way === 'down'} aria-label="Fewer strips in every bar" disabled={den <= 1} onclick={() => cut(0, -1)}>‹</button>
            <span class="name" aria-live="polite">{word}</span>
            <button type="button" class:pulse={way === 'up'} aria-label="More strips in every bar" onclick={() => cut(0, 1)}>›</button>
          </div>
        </div>
      {/if}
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

  /* The same height at every step, every step’s controls included, so the stage above never resizes between steps. */
  .picked {
    display: grid;
    justify-items: center;
    line-height: 1;
    height: 100px;
    align-content: center;
  }

  /* The divisor row's ‹ word ›: the per-bar control's look, at the control's size. */
  .cutter {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .cutter button {
    width: 60px;
    height: 60px;
    flex: none;
    border: none;
    border-radius: 50%;
    background: var(--ink);
    color: #fff;
    font: 700 40px/1 var(--font);
    padding: 0 0 5px;
    box-shadow: 0 4px 0 #00000033;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .cutter button:active {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #00000033;
  }

  .cutter button:disabled {
    visibility: hidden;
  }

  .cutter button.pulse {
    animation: cutter-pulse 1s ease-in-out infinite;
  }

  @keyframes cutter-pulse {
    50% {
      transform: scale(1.15);
      box-shadow: 0 0 0 7px #ffd23f;
    }
  }

  /* As wide as "elevenths", so the arrows never move as the word changes. */
  .cutter .name {
    width: 5.4em;
    text-align: center;
    font: 700 30px/1 var(--font);
    color: var(--ink);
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
